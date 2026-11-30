import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { REPO_ROOT, checkIssues, markdown, pyramid, registryIssues, scorecard } from "../scorecard.mjs";

function fixture(t, files) {
  const root = mkdtempSync(join(tmpdir(), "scorecard-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof text === "string" ? text : JSON.stringify(text));
  }
  return root;
}

// The repository's own scorecard takes about two seconds of CPU to compute
// and every test here only reads it, so it is computed once per file and
// frozen: a test that tried to change it would fail instead of leaking.
let repositoryCard = null;
function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}
const repositoryScorecard = () => (repositoryCard ||= deepFreeze(scorecard(REPO_ROOT)));

// The scorecard reads what `cloop quality readiness` reads: recurring lessons
// from the change store and the test lane's recorded runs, unmeasured without them.
test("recurring lessons come from the change store, and none without one", async (t) => {
  const { repositoryLessons } = await import("../scorecard.mjs");
  const empty = fixture(t, { "openspec/lessons.md": "# Lessons\n" });
  assert.equal(repositoryLessons(empty), null, "no store is unmeasured, not met");
  const files = { ".foundation/runtime/.keep": "" };
  for (const id of ["a", "b", "c"])
    files[`.foundation/logs/${id}/operations.jsonl`] = `${JSON.stringify({ status: "blocked", blocker: { code: "authority-required" } })}\n`;
  assert.deepEqual(repositoryLessons(fixture(t, files)), { recurring: 1, pending: 1 }, "a recurring code without a check is pending");
});

test("the test lane's recorded runs time it; without them a green build's pass has no history", async (t) => {
  const { testLaneFacts } = await import("../scorecard.mjs");
  assert.deepEqual(testLaneFacts(fixture(t, {})), { statuses: { test: "pass" }, histories: {} });
  const history = [{ status: "pass", durationMs: 128000, workspaceDigest: "a" }];
  const root = fixture(t, { ".foundation/quality/results/root/test.status.json": { status: "pass", durationMs: 128000, history } });
  const facts = testLaneFacts(root);
  assert.deepEqual(facts.histories.test, history);
  const { pyramidReadiness } = await import("../../../.claude/harness/runtime/quality/pyramid-readiness.mjs");
  const row = pyramidReadiness({ configured: true, lanes: { test: "configured" }, ...facts })
    .criteria.find((criterion) => criterion.id === "tests-fast");
  assert.equal(row.status, "unmet", "a 128-second run is over the 120-second target, as readiness reports");
});

// One source of facts: on a checkout whose quality lanes have run (a
// maintainer's), every scorecard row has the status `cloop quality readiness`
// gives it, so the two cannot drift apart again. A checkout without lane
// results (CI, a fresh sandbox) has readiness report every lane as not run,
// which is not a comparison of the same facts, so the test is skipped there.
const laneResults = existsSync(join(REPO_ROOT, ".foundation/quality/results/root/lint.status.json"));
test("every scorecard row matches cloop quality readiness on this repository", { skip: !laneResults && "no recorded quality lane results" }, () => {
  const run = spawnSync(process.execPath, [join(REPO_ROOT, ".claude/harness/foundation.mjs"), "quality-readiness"],
    { cwd: REPO_ROOT, encoding: "utf8", env: { ...process.env, CLAUDE_FOUNDATION_PROJECT: REPO_ROOT } });
  assert.equal(run.status, 0, run.stderr);
  const readiness = JSON.parse(run.stdout.slice(run.stdout.indexOf("{")));
  const byId = new Map(readiness.criteria.map((row) => [row.id, row.status]));
  const differing = repositoryScorecard().readiness.criteria
    .filter((row) => byId.get(row.id) !== row.status).map((row) => `${row.id}: ${row.status} vs ${byId.get(row.id)}`);
  assert.deepEqual(differing, [], "the scorecard and readiness disagree");
});

// The same facts on both sides: one fixture project with a change store
// (three changes hitting one blocker, so one recurring lesson without a check),
// a test lane whose recorded run took 128s, the gate's coverage baseline but
// no coverage lane. The scorecard's rows and `cloop quality readiness`'s
// rows for lessons, tests-fast, and coverage must agree.
const CARD = { code: { lintFindings: 0, typeFindings: 0, workaroundComments: 0 },
  pyramid: { rules: 0, proseOnly: [], registryIssues: [], unregistered: [] } };
test("the scorecard and readiness give lessons, tests-fast, and coverage the same status from one fixture", async (t) => {
  const { repositoryReadiness } = await import("../scorecard.mjs");
  const { createPyramidReadinessCommand } = await import("../../../.claude/harness/runtime/composition/pyramid-readiness-command.mjs");
  const { createLessonsRuntime } = await import("../../../.claude/harness/runtime/observability/lessons-runtime.mjs");
  const history = [{ status: "pass", durationMs: 128000, workspaceDigest: "a", at: "2026-11-29T00:00:00.000Z" }];
  const files = {
    "quality/foundation-quality.json": { version: 1, repositories: [{ id: "root", providers: {
      test: { kind: "command", command: ["node", "--test"] } } }] },
    "quality/baselines/harness-coverage-v1.json": { version: 1, lines: 90, branches: 80, functions: 85 },
    ".foundation/runtime/.keep": "",
    ".foundation/quality/results/root/test.status.json": { ...history[0], history }
  };
  for (const id of ["a", "b", "c"])
    files[`.foundation/logs/${id}/operations.jsonl`] = `${JSON.stringify({ status: "blocked", blocker: { code: "authority-required" } })}\n`;
  const root = fixture(t, files);
  const { lessonsValue } = createLessonsRuntime({ runtimeDir: join(root, ".foundation/runtime"), evidenceDir: join(root, ".foundation/evidence"),
    logsDir: join(root, ".foundation/logs"), reviewAttemptRecords: () => [], lessonsDocument: join(root, "openspec/lessons.md"),
    projectFileExists: () => false, fail: (message) => { throw new Error(message); } });
  const readiness = createPyramidReadinessCommand({ root, log: () => {}, lessonsValue, outcomesValue: () => ({ changes: [] }),
    laneStates: () => ({ lanes: { test: "configured" }, statuses: { test: "pass" }, histories: { test: history }, findings: {} })
  }).readinessValue();
  const card = repositoryReadiness(root, CARD);
  const status = (value, id) => value.criteria.find((row) => row.id === id).status;
  for (const id of ["lessons", "tests-fast", "coverage"])
    assert.equal(status(card, id), status(readiness, id), id);
  assert.equal(status(card, "lessons"), "unmet", "a recurring lesson without a check");
  assert.equal(status(card, "tests-fast"), "unmet", "a 128-second run");
  assert.equal(status(card, "coverage"), "unmet", "the gate's coverage baseline is not a coverage lane");
});

test("the shared repository scorecard is computed once and cannot be changed", () => {
  assert.strictEqual(repositoryScorecard(), repositoryScorecard());
  assert.throws(() => { repositoryScorecard().readiness.layers.push({}); }, TypeError);
});

const GUIDE = "# Guide\n\nAlways keep the root small.\nNever ship\nsecrets.\nAsk before you push.\nWrite tidy prose.\n";

test("the repository's rule registry matches its guides and holds its prose-only ceiling", () => {
  assert.deepEqual(checkIssues(repositoryScorecard()), []);
});

test("registry issues name a stale quote, a missing check file, and a judgment without a reason", (t) => {
  const root = fixture(t, { "GUIDE.md": GUIDE, "check.test.mjs": "" });
  const rules = [
    { id: "root", source: "GUIDE.md", quote: "Always keep the root small.", layer: "test", enforcedBy: ["check.test.mjs"] },
    { id: "secrets", source: "GUIDE.md", quote: "Never ship secrets.", layer: "lint", enforcedBy: ["gone.mjs"] },
    { id: "push", source: "GUIDE.md", quote: "Ask before you push.", layer: "judgment" },
    { id: "stale", source: "GUIDE.md", quote: "A sentence that was edited away.", layer: "prose" },
    { id: "odd", source: "GUIDE.md", quote: "Write tidy prose.", layer: "vibes" }
  ];
  assert.deepEqual(registryIssues(root, { rules }), [
    "rules[1] secrets: enforcedBy gone.mjs does not exist",
    "rules[2] push: a judgment says why no check can catch it",
    "rules[3] stale: quote is no longer in GUIDE.md; update the quote or remove the rule",
    "rules[4] odd: layer must be one of architecture, type, lint, test, mutation, judgment, prose"
  ]);
});

test("the pyramid share counts checks over checks plus prose, and the ceiling ratchets both ways", (t) => {
  const registry = (proseOnlyCeiling) => ({ proseOnlyCeiling, rules: [
    { id: "a", source: "GUIDE.md", quote: "Always keep the root small.", layer: "architecture", enforcedBy: ["GUIDE.md"] },
    { id: "b", source: "GUIDE.md", quote: "Never ship secrets.", layer: "test", enforcedBy: ["GUIDE.md"] },
    { id: "c", source: "GUIDE.md", quote: "Ask before you push.", layer: "judgment", judgment: "needs a person" },
    { id: "d", source: "GUIDE.md", quote: "Write tidy prose.", layer: "prose" }
  ] });
  const card = (ceiling) => ({ pyramid: pyramid(fixture(t, { "GUIDE.md": GUIDE, "quality/rule-enforcement.json": registry(ceiling) })) });
  const value = card(1).pyramid;
  assert.equal(value.enforcedShare, 67);
  assert.deepEqual(value.proseOnly, ["d"]);
  assert.deepEqual(checkIssues(card(1)), []);
  assert.match(checkIssues(card(0))[0], /prose-only rules grew to 1 \(ceiling 0\): enforce the new rule with a check/);
  assert.match(checkIssues(card(2))[0], /prose-only rules fell to 1: lower proseOnlyCeiling/);
});

test("the markdown summary lists every layer and the prose-only rules", () => {
  const text = markdown(repositoryScorecard());
  for (const layer of ["architecture", "type", "lint", "test", "mutation", "judgment", "prose"])
    assert.match(text, new RegExp(`\\| ${layer} \\| \\d+ \\|`));
  assert.match(text, /\| Enforced share of checkable rules \| \d+% \|/);
  assert.match(text, /\| Files nesting over 5 levels \| \d+ \(deepest \d+\) \|/);
});

test("the repository scorecard shows every codebase criterion with its sublayer", async () => {
  const { CRITERIA } = await import("../../../.claude/harness/runtime/quality/pyramid-readiness.mjs");
  const card = repositoryScorecard();
  const codebase = card.readiness.criteria.filter((row) => row.layer === "codebase");
  const expected = CRITERIA.filter((row) => row.layer === "codebase" && row.id !== "ui-tokens").map((row) => row.id);
  for (const id of expected) assert.ok(codebase.some((row) => row.id === id), id);
  for (const id of ["function-size", "cognitive-complexity", "import-cycles", "dead-code", "feature-ownership", "data-domains"])
    assert.notEqual(codebase.find((row) => row.id === id).detail, `${id}: no-lane`, `${id} is configured`);
  assert.ok(codebase.every((row) => row.sublayer), "each codebase row names its sublayer");
  // A codebase gap is listed under its sublayer; once one sublayer is fully met
  // (data-domains reached 0) the next gap names another one.
  assert.match(markdown(card), /\[codebase\/(?:domain|code-architecture|code)\]|1 codebase\s+\| 100%/);
});

test("a configured secret-scan lane with a matching baseline makes the row met", async (t) => {
  const { codebaseFacts } = await import("../scorecard.mjs");
  const { pyramidReadiness } = await import("../../../.claude/harness/runtime/quality/pyramid-readiness.mjs");
  const { FINDINGS_ADAPTERS } = await import("../../../.claude/harness/runtime/quality/findings-ratchet.mjs");
  const provider = { kind: "builtin", adapter: "generic-findings-json", isolation: "read-only",
    command: ["node", "scripts/quality/repository-findings.mjs", "secret-scan"], inputs: { report: "-" } };
  const baseline = FINDINGS_ADAPTERS["generic-findings-json"].run({ repository: { id: "root", path: "/r" }, provider,
    inputs: { report: "{\"findings\":[]}" } });
  const root = fixture(t, { "scripts/tool.mjs": "export const a = 1;\n",
    "quality/foundation-quality.json": { version: 1, repositories: [{ id: "root", providers: { "secret-scan": provider } }] },
    "quality/baselines/root/secret-scan-v1.json": baseline });
  const facts = codebaseFacts(root);
  assert.equal(facts.lanes["secret-scan"], "ratcheting");
  assert.equal(facts.findings["secret-scan"], 0);
  const row = pyramidReadiness({ configured: true, ...facts }).criteria.find((criterion) => criterion.id === "secret-scan");
  assert.equal(row.status, "met");
});

test("the repository scorecard measures the verification facts rather than leaving them unread", () => {
  const card = repositoryScorecard();
  const row = (id) => card.readiness.criteria.find((criterion) => criterion.id === id);
  assert.doesNotMatch(row("critical-journeys").detail, /not read/);
  assert.doesNotMatch(row("test-environment").detail, /not read/);
  assert.match(row("invariant-properties").detail, /property-based test/, "the repository's declared invariants are checked");
});

// What this repository set up is pinned as met, so deleting the dev
// container, an ADR, a journey's end-to-end file, or a static lane's baseline
// fails here instead of quietly lowering the score.
test("the repository scorecard keeps its static lanes, journeys, environment, invariants, and ADRs met", () => {
  const card = repositoryScorecard();
  const row = (id) => card.readiness.criteria.find((criterion) => criterion.id === id);
  for (const id of ["dependency-vulnerabilities", "security-scan", "api-compatibility", "security-scan-clear",
    "api-compatibility-clear", "critical-journeys", "test-environment", "invariant-properties", "decision-records"])
    assert.equal(row(id).status, "met", `${id}: ${row(id).detail}`);
});

test("the repository scorecard measures every prose document from the repository", () => {
  const card = repositoryScorecard();
  const row = (id) => card.readiness.criteria.find((criterion) => criterion.id === id);
  for (const id of ["guide-map", "domain-language", "decision-records", "security-guide", "runbooks"])
    assert.doesNotMatch(row(id).detail, /not read/, id);
  assert.equal(row("guide-map").status, "met", "CLAUDE.md and AGENTS.md stay short with working links");
  assert.equal(row("security-guide").status, "met");
});

test("the repository's REVIEW.md declares risk levels, approvals, and a critical approver with rollback", () => {
  const card = repositoryScorecard();
  const row = (id) => card.readiness.criteria.find((criterion) => criterion.id === id);
  for (const id of ["risk-levels", "review-policy", "critical-approval"]) assert.equal(row(id).status, "met", `${id}: ${row(id).detail}`);
});

test("the review layer is measured from a local change store and unmeasured without one", async (t) => {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { repositoryOutcomes } = await import("../scorecard.mjs");
  const root = mkdtempSync(join(tmpdir(), "scorecard-outcomes-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.equal(repositoryOutcomes(root), null);
  const put = (path, text) => { mkdirSync(join(root, path, ".."), { recursive: true }); writeFileSync(join(root, path), text); };
  put(".foundation/runtime/a.json", JSON.stringify({ id: "a", status: "archived" }));
  put(".foundation/runtime/b.json", JSON.stringify({ id: "b", status: "archived", fixes: ["a"] }));
  put(".foundation/evidence/a/collect-1/artifacts/test/x.log", "status=0\n");
  put(".foundation/evidence/b/collect-1/artifacts/test/x.log", "status=1\n");
  put(".foundation/evidence/b/collect-2/artifacts/test/x.log", "status=0\n");
  const { changes, ...summary } = repositoryOutcomes(root);
  assert.deepEqual(summary, { archived: 2, measured: 2, firstProofPasses: 1, escapedDefects: 1 });
  assert.deepEqual(changes.map((change) => change.id).sort(), ["a", "b"], "the changes feed the repeat-mistakes row");
});

test("the repository scorecard has a sixth feedback layer with its lesson rows", () => {
  const card = repositoryScorecard();
  assert.equal(card.readiness.layers.at(-1).layer, "feedback");
  const row = (id) => card.readiness.criteria.find((criterion) => criterion.id === id);
  assert.equal(row("lesson-enforcement").status, "met", row("lesson-enforcement").detail);
  assert.ok(Number(row("lesson-enforcement").detail.split(" ")[0]) >= 8, "the lessons of the quality-layer changes are recorded");
  assert.match(markdown(card), /\| 6 feedback \|/);
});
