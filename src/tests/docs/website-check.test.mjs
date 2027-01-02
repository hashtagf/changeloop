// The website states only what the source says: counts and defaults match the
// code, commands and flags exist, JSON examples parse, links and anchors
// resolve, and an English page and its Thai counterpart share structure.
import assert from "node:assert/strict";
import test from "node:test";

import {
  anchorsOf, cliSurface, commandFindings, factFindings, jsonFindings, landingCapabilityFindings, landingStripFindings,
  linkFindings, main, nameFindings, parityFindings, shippedNames, slugify, statedFacts
} from "../../../scripts/docs/website-check.mjs";
import { main as docDrift } from "../../../scripts/docs/doc-drift.mjs";
import { numberText, websiteFacts } from "../../../scripts/docs/website-facts.mjs";
import { freshness, liveCommit } from "../../../scripts/docs/site-freshness.mjs";

const quiet = { log() {}, error() {} };
const page = (slug, text) => ({ file: `${slug}.md`, slug, text });

test("the committed website agrees with the source", async () => {
  assert.equal(await main(undefined, quiet), 0);
});

test("facts come from the code that owns them", async () => {
  const facts = await websiteFacts();
  for (const name of ["hostCommands", "adapters", "evidenceCapabilities", "readinessLayers", "qualityContextKiB"])
    assert.match(facts[name], /^\d+(\.\d+)?$/, name);
});

test("a stated count that drifts from the code is a finding, in digits or words", () => {
  const facts = { hostCommands: "9", readinessLayers: "6", crapTolerancePoints: "1", crapTolerancePercent: "10" };
  assert.equal(numberText("หก"), "6");
  assert.equal(numberText("Nine"), "9");
  assert.deepEqual(factFindings("p", "8 agent slash commands", facts).map((row) => row.detail),
    ["hostCommands is 9, the page says 8"]);
  assert.equal(factFindings("p", "scores the project in six layers", facts).length, 0);
  assert.equal(factFindings("p", "ให้คะแนนโปรเจกต์เจ็ดชั้น", facts).length, 1);
  assert.equal(factFindings("p", "`max(1 point, 12% of the baseline)`", facts).length, 1);
  assert.equal(factFindings("p", "<!-- fact:readinessLayers -->6<!-- /fact -->", facts).length, 0);
  assert.equal(factFindings("p", '<b data-fact="missing">1</b>', facts)[0].detail, "unknown fact 'missing'");
});

test("the landing capability list names exactly the capabilities the code has", () => {
  const list = (...names) => `<ul id="capability-list">${names.map((name) => `<li>${name}</li>`).join("")}</ul>`;
  const details = (text) => landingCapabilityFindings(text, ["test", "visual"]).map((row) => row.detail);
  assert.deepEqual(details(list("visual", "test")), []);
  assert.deepEqual(details(list("test", "vibes")),
    ["the capability list omits visual", "the capability list names vibes, which does not exist"]);
  assert.deepEqual(details("<p>none</p>"), ["the capability list (ul#capability-list) is missing"]);
});

test("every number in the landing fact strip is a marked fact or says why it is exempt", () => {
  const strip = (attrs) => `<div class="fact reveal"><strong${attrs}>8</strong><span>x</span></div>`;
  assert.equal(landingStripFindings(strip("")).length, 1);
  assert.equal(landingStripFindings(strip(' data-fact="hostCommands"')).length, 0);
  assert.equal(landingStripFindings(strip(' data-fact-exempt="design rule"')).length, 0);
});

test("a command or flag the CLI does not have is a finding", () => {
  const surface = cliSurface();
  const details = (text) => commandFindings("p", text, surface).map((row) => row.detail);
  assert.deepEqual(details("`cloop quality run --touched`"), []);
  assert.deepEqual(details("`cloop quality runn`"), ["unknown command: quality runn"]);
  assert.deepEqual(details("`cloop quality run --touchd`"), ["cloop quality run: unknown flag --touchd"]);
  assert.deepEqual(details("```bash\ncloop init . --yes   # install.sh options pass through\n```"), []);
  assert.deepEqual(details("`cloop quality run|readinesss`"), ["unknown command: quality readinesss"]);
  assert.deepEqual(details("`cloop <command>`"), []);
});

test("a JSON example that does not parse is a finding; an object member fragment parses", async () => {
  assert.equal((await jsonFindings("p", '```json\n"lane": { "command": ["npm", "test"] }\n```')).length, 0);
  assert.equal((await jsonFindings("p", '```json\n{ "a": 1,, }\n```')).length, 1);
});

test("a link to a missing page or heading is a finding", () => {
  const pages = [page("/docs/", "[a](/docs/install/#homebrew) [b](/docs/gone/) [c](/docs/install/#nope)"),
    page("/docs/install/", "## Homebrew\n")];
  assert.deepEqual(linkFindings(pages, "").map((row) => row.detail), ["no page at /docs/gone/", "no #nope on /docs/install/"]);
  assert.equal(linkFindings(pages, '<a href="./docs/gone/">x</a>').length, 3);
});

test("heading anchors follow the site's slug rules", () => {
  assert.equal(slugify("Approval package, previews, and role lanes"), "approval-package-previews-and-role-lanes");
  assert.equal(slugify("`quality run` --touched"), "quality-run---touched");
  assert.ok(anchorsOf("## Repeat\n## Repeat\n").has("repeat-1"));
  assert.ok(!anchorsOf("```md\n## Inside a block\n```\n").has("inside-a-block"));
});

test("English and Thai pages differ only in translated text", () => {
  const english = page("/docs/x/", "## One\n`cloop changes`\n[d](/docs/install/#homebrew) ![](/docs/d-en.svg)\n## Two\n");
  const same = page("/docs/th/x/", "## หนึ่ง\n`cloop changes`\n[d](/docs/th/install/#ไทย) ![](/docs/d-th.svg)\n## สอง\n");
  assert.deepEqual(parityFindings([english, same]), []);
  const drifted = page("/docs/th/x/", "## หนึ่ง\n`cloop current`\n");
  assert.deepEqual(parityFindings([english, drifted]).map((row) => row.detail).sort(), [
    "command only in the English page: cloop changes",
    "command only in the Thai page: cloop current",
    "link only in the English page: /docs/d.svg/",
    "link only in the English page: /docs/install/",
    "sections only in the English page: 2",
    "sections only in the Thai page: 1"
  ]);
  assert.equal(statedFacts("8 agent slash commands")[0].name, "hostCommands");
});

test("slash commands, installed paths, and variables must exist; former names stay in their section", () => {
  const names = shippedNames();
  assert.ok(names.commands.has("/change") && names.commands.has("/changeloop") && names.commands.has("/reload"));
  const details = (text) => nameFindings("p", text, names).map((row) => row.detail);
  assert.deepEqual(details("`/change` `.claude/harness/lifecycle/change.md` `.claude/skills/<name>/` FOUNDATION_GUARDRAIL_MODE"), []);
  assert.deepEqual(details("`/nope` `.claude/harness/gone.md` FOUNDATION_NOPE"), [
    "no slash command /nope", ".claude/harness/gone.md is not installed (no src/ counterpart)",
    "FOUNDATION_NOPE is not read by the shipped source"
  ]);
  assert.deepEqual(details("## Upgrade from claude-foundation\nrun it in claude-foundation\n"), []);
  assert.deepEqual(details("## Install\nformerly claude-foundation\n"), ["former name 'claude-foundation' outside a section about it"]);
  assert.deepEqual(details('"alternateName": ["claude-foundation"]'), []);
});

test("doc drift is advice: it lists features and never fails", () => {
  const lines = [];
  assert.equal(docDrift(["--base", "HEAD"], undefined, { log: (line) => lines.push(line), error() {} }), 0);
  assert.match(lines.at(-1), /^doc drift: 0 changed file\(s\), 0 feature\(s\)/);
});

test("the live site is stale until it serves the latest commit that changed it", async () => {
  const contains = (ancestor, descendant) => descendant === "c2" && ancestor === "c1";
  assert.equal(freshness({ latest: "c1", live: "c1", contains }).status, "fresh");
  assert.equal(freshness({ latest: "c1", live: "c2", contains }).status, "fresh");
  assert.equal(freshness({ latest: "c2", live: "c1", contains }).status, "stale");
  assert.equal(freshness({ latest: "c1", live: null, contains }).status, "stale");
  assert.equal(freshness({ latest: null, live: "c1", contains }).status, "unknown");
  const answer = (status, body) => async () => ({ status, ok: status === 200, json: async () => body });
  assert.equal(await liveCommit("https://site", answer(200, { commit: "abc" })), "abc");
  assert.equal(await liveCommit("https://site", answer(404)), null);
  await assert.rejects(liveCommit("https://site", answer(503)), /answered 503/);
});
