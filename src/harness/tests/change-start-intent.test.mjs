// The foundation lane (2026-12-17 plan F3): a low-risk change starts from one
// `change start --intent` command; anything the harness does not classify as
// rapid is refused with the full-draft route, and no harness-written draft is
// left behind.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { rapidEvidenceOnly } from "../runtime/evidence/review-policy.mjs";
import {
  intentDraft, intentDraftFolder, intentDraftIssues, intentNotRapidMessage, intentPaths, intentRiskTerms
} from "../runtime/workflow/change/intent-draft.mjs";
import { installConsumer } from "./fixtures/installed-consumer.mjs";

const SOURCE = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

test("the intent draft is the minimal v5 folder: one requirement, one scenario, one task", () => {
  const flags = { intent: "Return the cart item count", paths: "src/cart.js, test/cart.test.js", verify: "node --test" };
  assert.deepEqual(intentDraftIssues(flags), []);
  const draft = intentDraft(flags);
  assert.equal(draft.version, 5);
  assert.equal(draft.requirements[0].description, "The system SHALL return the cart item count.");
  assert.equal(draft.requirements[0].scenarios.length, 1);
  assert.deepEqual(draft.tasks, [{ outcome: "Return the cart item count", verify: "node --test",
    paths: ["src/cart.js", "test/cart.test.js"] }]);
  assert.equal(intentDraft({ ...flags, intent: "Search SHALL be fast" }).requirements[0].description,
    "Search SHALL be fast", "an intent that states SHALL keeps its words");
  assert.deepEqual(Object.keys(intentDraftFolder(flags)), ["change.json", "proposal.md"]);
  assert.deepEqual(intentPaths(" a, ,b "), ["a", "b"]);
  assert.equal(intentDraftIssues({}).length, 3);
  assert.match(intentNotRapidMessage(["data work"]), /low-risk changes only \(data work\).*change start --template/);
});

// Paid run 2026-12-23: ten of 24 lanes were refused for the punctuation of the
// outcome, and the shorter retries dropped conditions such as these.
test("an outcome that lists several conditions keeps every one, the first as the requirement", () => {
  const scenario = (intent) => intentDraft({ intent, paths: "a", verify: "b" }).requirements[0].scenarios[0];
  const listed = "The timeout SHALL default to 5000; REQUEST_TIMEOUT_MS wins; and any other value is rejected";
  assert.equal(intentDraft({ intent: listed, paths: "a", verify: "b" }).requirements[0].description,
    "The timeout SHALL default to 5000");
  assert.deepEqual(scenario(listed), { when: "the change is in place", then: "The timeout SHALL default to 5000",
    and: ["REQUEST_TIMEOUT_MS wins", "any other value is rejected"] });
  assert.deepEqual(scenario("A failed job SHALL log once. errorCode is error.code or UNKNOWN. Payloads stay out.").and,
    ["errorCode is error.code or UNKNOWN", "Payloads stay out"], "sentences, one opening with an identifier");
  for (const whole of ["Reject versions below 2.4.0, e.g. Beta builds", "Join the fields with ';' by default"])
    assert.deepEqual(scenario(whole), { when: "the change is in place", then: whole }, whole);
});

// Paid round 2 (2026-12-17): a refund endpoint started this way skipped review
// and regression fixes lost `fixes`. The outcome's words now send those to a
// full draft, where the agent declares the signal.
test("an intent naming a declared risk is sent to a full draft", () => {
  assert.deepEqual(intentRiskTerms("Add POST /payments/:id/refunds with Idempotency-Key replay"),
    ["financial", "persisted-data-change"]);
  assert.deepEqual(intentRiskTerms("Only the owner or an admin may delete a note"), ["access-control"]);
  assert.deepEqual(intentRiskTerms("Fix the 1000-point boundary regression"), ["fixes"]);
  assert.deepEqual(intentRiskTerms("Search runs faster on large catalogs"), ["performance-slo"]);
  for (const safe of ["Return the cart item count", "Add discount(total, percent) to src/cart.js with tests",
    "Show the user's display name in the header"])
    assert.deepEqual(intentRiskTerms(safe), [], safe);
});

test("a low-tier rapid change is exempt from review unless it started from --intent", () => {
  const input = { signals: { diversityTriggers: [] }, riskRoute: { tier: "low" }, signalled: false };
  assert.equal(rapidEvidenceOnly({ ...input, state: { schema: "foundation-rapid" } }), true);
  assert.equal(rapidEvidenceOnly({ ...input, state: { schema: "foundation-rapid", startedFrom: "intent" } }), false);
});

function consumer(t) {
  const temp = mkdtempSync(join(tmpdir(), "foundation-intent-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const project = join(temp, "consumer");
  mkdirSync(project);
  installConsumer(project, { sourceRoot: SOURCE });
  for (const [path, content] of Object.entries({
    "package.json": "{\"type\":\"module\"}\n",
    "src/cart.js": "export const total = (items) => items.reduce((sum, item) => sum + item.price, 0);\n",
    "test/cart.test.js": "import test from 'node:test';\ntest('cart', () => {});\n"
  })) {
    mkdirSync(dirname(join(project, path)), { recursive: true });
    writeFileSync(join(project, path), content);
  }
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (/^(FOUNDATION_|CLAUDE_)/.test(key)) delete env[key];
  delete env.NODE_TEST_CONTEXT;
  const run = (...args) => spawnSync("node", [".claude/harness/foundation.mjs", ...args],
    { cwd: project, encoding: "utf8", env });
  const start = (...args) => run("start", ...args);
  const drafts = () => existsSync(join(project, ".foundation/drafts"))
    ? readdirSync(join(project, ".foundation/drafts")) : [];
  return { project, run, start, drafts };
}

test("change start --intent starts a rapid change with one spec delta and consumes its draft", (t) => {
  const { project, start, drafts } = consumer(t);
  const started = start("--intent", "Return the cart item count",
    "--paths", "src/cart.js,test/cart.test.js", "--verify", "node --test test/cart.test.js");
  assert.equal(started.status, 0, started.stderr || started.stdout);
  assert.match(started.stdout, /^CREATED return-the-cart-item-count$/m);
  assert.match(started.stdout, /schema: foundation-rapid/);
  // It could not declare riskSignals or fixes, so one low-tier review stands in.
  assert.match(started.stdout, /review: risk-tiered AI review \(low tier, fast model\)/);
  assert.doesNotMatch(started.stdout, /review: not required/);
  const state = JSON.parse(readFileSync(join(project, ".foundation/runtime/return-the-cart-item-count.json"), "utf8"));
  assert.equal(state.startedFrom, "intent");
  const change = join(project, "openspec/changes/return-the-cart-item-count");
  const specs = readdirSync(join(change, "specs"));
  assert.equal(specs.length, 1, "archive merges one requirement into the living spec");
  assert.match(readFileSync(join(change, "specs", specs[0], "spec.md"), "utf8"), /SHALL return the cart item count/);
  assert.deepEqual(drafts(), [], "the harness-written draft is consumed");
});

test("change start --intent starts from a long list of conditions, and a risk named late still needs a full draft", (t) => {
  const { project, start, drafts } = consumer(t);
  const conditions = ["an empty cart counts as zero", "an item without a quantity counts as one",
    "a quantity that is not a positive whole number is rejected with a RangeError that names the item",
    "the order of the items never changes the count and the items passed in are left exactly as they were",
    "the existing total function and its export name stay unchanged for every caller in the project"];
  const flags = ["--paths", "src/cart.js,test/cart.test.js", "--verify", "node --test test/cart.test.js"];
  const started = start("--intent", ["Return the cart item count", ...conditions].join("; "), ...flags);
  assert.equal(started.status, 0, started.stderr || started.stdout);
  const changes = join(project, "openspec/changes");
  const change = readdirSync(changes).find((name) => name.startsWith("return-the-cart"));
  const specs = join(changes, change, "specs");
  const spec = readFileSync(join(specs, readdirSync(specs)[0], "spec.md"), "utf8");
  for (const condition of conditions) assert.ok(spec.includes(`- **AND** ${condition}\n`), condition);
  const usage = start("--intent", "cart <file> --json SHALL print the item count; --delimiter <char> SHALL stay accepted", ...flags);
  assert.equal(usage.status, 0, usage.stderr || usage.stdout);
  const late = start("--intent", "Show the cart count; only an admin sees the total", ...flags);
  assert.match(late.stdout + late.stderr, /low-risk changes only \(the outcome names access-control\)/);
  assert.deepEqual(drafts(), []);
});

// Paid run 2026-12-23: 34 of 37 lanes read a task file again in the sandbox.
test("the first EDIT names the task files that still match the project, and an edited one drops out", (t) => {
  const { project, start, run } = consumer(t);
  const started = start("--intent", "Return the cart item count", "--paths", "src/cart.js,test/cart.test.js,src/new.js",
    "--verify", "node -e \"process.exit(1)\"", "--approve-spec", "--decision-ref", "user:go", "--through", "proven");
  const edit = (output) => JSON.parse(output.split("\n").find((line) => line.startsWith("{") && line.includes("contextFiles")));
  const first = edit(started.stdout);
  assert.equal(first.action, "EDIT", started.stderr);
  const names = (value) => (value.unchangedFiles || []).map((file) => file.slice(first.workspace.length + 1));
  assert.deepEqual(names(first), ["src/cart.js", "test/cart.test.js"], "a file to create is not listed");
  assert.ok(first.unchangedFiles.every((file) => first.contextFiles.includes(file)), "contextFiles keeps its meaning");
  assert.ok(first.instructions.some((line) => /unchangedFiles have the same bytes.*edit its workspace path directly/.test(line)));
  // Same length, other bytes: a size comparison alone would miss it.
  const file = join(first.workspace, "src/cart.js");
  writeFileSync(file, readFileSync(file, "utf8").replace("sum + item", "sum - item"));
  const next = edit(run("advance", "return-the-cart-item-count", "--through", "proven").stdout);
  assert.deepEqual(names(next), ["test/cart.test.js"]);
});

test("change start --intent refuses a change the harness does not keep rapid, and leaves no draft", (t) => {
  const { project, start, drafts } = consumer(t);
  const risky = start("--intent", "Store cart totals", "--paths",
    "src/cart.js,db/migrations/001.sql,test/cart.test.js", "--verify", "node --test");
  assert.notEqual(risky.status, 0);
  assert.match(risky.stdout + risky.stderr, /low-risk changes only \(.*db\/migrations\/001\.sql.*\).*change start --template/);
  const untested = start("--intent", "Round totals", "--paths", "src/cart.js", "--verify", "node --test");
  assert.notEqual(untested.status, 0);
  assert.match(untested.stdout + untested.stderr, /has no test file.*corrected --paths or --verify/);
  const money = start("--intent", "Refund a payment", "--paths", "src/cart.js,test/cart.test.js", "--verify", "node --test");
  assert.match(money.stdout + money.stderr, /low-risk changes only \(the outcome names financial\).*declare its riskSignals/);
  const usage = start("--intent", "x", "draft.json");
  assert.match(usage.stdout + usage.stderr, /takes no draft path/);
  assert.deepEqual(drafts(), []);
  assert.equal(existsSync(join(project, "openspec/changes/store-cart-totals")), false);
});

// Rounds 2-3: a refund and a speed-up started from full drafts that named the
// risk in words but declared nothing, so the rapid exemption skipped review.
test("a named risk the draft did not declare costs the rapid review exemption", async (t) => {
  const { undeclaredNamedRisks } = await import("../runtime/core/named-risk.mjs");
  assert.deepEqual(undeclaredNamedRisks("Make catalog search faster"), ["performance-slo"]);
  assert.deepEqual(undeclaredNamedRisks("Make catalog search faster", ["performance-slo"]), []);
  assert.deepEqual(undeclaredNamedRisks("Fix the boundary regression", [], ["add-loyalty"]), []);
  assert.deepEqual(undeclaredNamedRisks("Return the cart item count"), []);
  const { project, start } = consumer(t);
  const folder = (name, intent) => {
    const dir = join(project, ".foundation/drafts", name);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "change.json"), JSON.stringify({ version: 5, intent, workType: ["feature"],
      requirements: [{ description: `The system SHALL ${intent.toLowerCase()}`,
        scenarios: [{ when: "the cart has two items", then: "it reports the result" }] }],
      tasks: [{ outcome: intent, verify: "node --test test/cart.test.js", paths: ["src/cart.js", "test/cart.test.js"] }] }));
    writeFileSync(join(dir, "proposal.md"), `## Why\n\n${intent}\n`);
    return `.foundation/drafts/${name}`;
  };
  const named = start(folder("cart-speed", "Make the cart total faster to compute"));
  assert.equal(named.status, 0, named.stderr || named.stdout);
  assert.match(named.stdout, /schema: foundation-rapid/);
  assert.match(named.stdout, /review: risk-tiered AI review \(low tier, fast model\)/);
  const plain = start(folder("cart-count", "Report how many items the cart holds"));
  assert.equal(plain.status, 0, plain.stderr || plain.stdout);
  assert.match(plain.stdout, /review: not required/);
});
