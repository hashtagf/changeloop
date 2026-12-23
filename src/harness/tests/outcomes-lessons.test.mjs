import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { createOutcomesRuntime, onboardingComparison, outcomesText } from "../runtime/observability/outcomes-runtime.mjs";
import {
  adoptionDraft, createLessonsRuntime, enforcementFor, lessonsReadiness, lessonsText,
  minChangesValue, suggestedCheck
} from "../runtime/observability/lessons-runtime.mjs";
import { enforcementKind } from "../runtime/contracts/lesson-enforcement.mjs";
import { normalizeSemanticDraft } from "../runtime/workflow/draft/semantic-draft.mjs";
import { expandMinimalSemanticDraft } from "../runtime/workflow/draft/semantic-draft-minimal.mjs";

const FOUNDATION = fileURLToPath(new URL("../foundation.mjs", import.meta.url));
// Directories every runtime invocation ensures exist; a real store has them.
const STORE_DIRECTORIES = ["runtime", "receipts", "logs", "evidence", "snapshots",
  "transactions", "plans", "leases", "attestations", "authority", "handoffs",
  "instruction-manifests"];

function write(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof content === "string" ? content : `${JSON.stringify(content)}\n`);
}

// A project whose .foundation store the test fills directly.
function project(t) {
  const root = mkdtempSync(join(tmpdir(), "foundation-outcomes-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  write(join(root, "openspec", "config.yaml"), "schema: spec-driven\n");
  write(join(root, ".claude", "harness", "foundation.mjs"), "// project marker\n");
  mkdirSync(join(root, "openspec", "changes"), { recursive: true });
  for (const name of STORE_DIRECTORIES) mkdirSync(join(root, ".foundation", name), { recursive: true });
  const store = join(root, ".foundation");
  const change = (id, state, { proofRuns = null, attempts = [], events = null,
    operations = null, workType = "feature", runPrefix = "proof-" } = {}) => {
    const archivedChangePath = `openspec/changes/archive/2026-10-01-${id}`;
    write(join(root, archivedChangePath, "design.md"), `# Design\n\n## Work type\n\n${workType}\n`);
    write(join(store, "runtime", `${id}.json`), {
      version: 2, id, status: "archived", impact: "medium", archivedChangePath, ...state
    });
    if (proofRuns !== null) {
      mkdirSync(join(store, "evidence", id), { recursive: true });
      for (let run = 1; run <= proofRuns; run += 1)
        mkdirSync(join(store, "evidence", id, `${runPrefix}${run}`), { recursive: true });
    }
    attempts.forEach((attempt, index) => write(join(store, "evidence", id, "review-attempts",
      `${String(index + 1).padStart(4, "0")}-attempt.json`), { changeId: id, attempt: index + 1, ...attempt }));
    if (events) write(join(store, "logs", id, "events.jsonl"),
      events.map((row) => JSON.stringify(row)).join("\n") + "\n");
    if (operations) write(join(store, "logs", id, "operations.jsonl"),
      operations.map((row) => JSON.stringify(row)).join("\n") + "\n");
  };
  return { root, store, change };
}

function attemptRecords(store) {
  return (id) => {
    const dir = join(store, "evidence", id, "review-attempts");
    try {
      return readdirSync(dir).sort().map((name) => JSON.parse(readFileSync(join(dir, name), "utf8")));
    } catch { return []; }
  };
}

function outcomes(fixture) {
  return createOutcomesRuntime({
    runtimeDir: join(fixture.store, "runtime"), evidenceDir: join(fixture.store, "evidence"),
    logsDir: join(fixture.store, "logs"),
    changeWorkTypes: (_id, state) => state.testWorkTypes || ["feature"],
    reviewAttemptRecords: attemptRecords(fixture.store)
  }).outcomesValue();
}

function lessons(fixture, minChanges, lessonsDocument = null) {
  return createLessonsRuntime({
    runtimeDir: join(fixture.store, "runtime"), evidenceDir: join(fixture.store, "evidence"),
    logsDir: join(fixture.store, "logs"), reviewAttemptRecords: attemptRecords(fixture.store),
    lessonsDocument, projectFileExists: (path) => existsSync(join(fixture.root, path)),
    fail: (message) => { throw new Error(message); }
  }).lessonsValue(minChanges);
}

function run(fixture, ...args) {
  return spawnSync(process.execPath, [FOUNDATION, ...args], {
    cwd: fixture.root, encoding: "utf8",
    env: { ...process.env, CLAUDE_FOUNDATION_PROJECT: fixture.root, FOUNDATION_TELEMETRY: "1" }
  });
}

// Every path and file byte under .foundation.
function storeDigest(store) {
  const hash = createHash("sha256");
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      hash.update(`${relative(store, path)}\0`);
      if (statSync(path).isDirectory()) walk(path);
      else hash.update(readFileSync(path));
    }
  };
  walk(store);
  return hash.digest("hex");
}

test("outcomes counts advance collect-* proof runs like proof-* runs", (t) => {
  const fixture = project(t);
  fixture.change("once", {}, { proofRuns: 1, runPrefix: "collect-" });
  fixture.change("twice", {}, { proofRuns: 2, runPrefix: "collect-" });
  const [once, twice] = outcomes(fixture).changes;
  assert.deepEqual([once.proofRuns, once.firstProofPass], [1, true]);
  assert.deepEqual([twice.proofRuns, twice.firstProofPass], [2, false]);
});

test("a finalized proof manifest is not a second run; the first execution's exit statuses decide", (t) => {
  const fixture = project(t);
  // The advance route: an execution root with provider logs, then the
  // finalized proof root (manifest only). Later re-proofs do not count against it.
  const advance = (id, statuses) => {
    statuses.forEach((status, index) => {
      write(join(fixture.store, "evidence", id, `collect-${100 + index}`, "artifacts", "test",
        `x-command-${100 + index}-1-test.log`), `status=${status} signal= timedOut=false\n`);
      write(join(fixture.store, "evidence", id, `proof-${101 + index}`, "manifest.json"), { status: "pass" });
    });
  };
  fixture.change("clean", {});
  fixture.change("reproved", {});
  fixture.change("failed-first", {});
  advance("clean", [0]);
  advance("reproved", [0, 0, 0]);
  advance("failed-first", [1, 0]);
  const rows = Object.fromEntries(outcomes(fixture).changes.map((row) => [row.id, row]));
  assert.deepEqual([rows.clean.proofRuns, rows.clean.firstProofPass], [1, true]);
  assert.deepEqual([rows.reproved.proofRuns, rows.reproved.firstProofPass], [3, true],
    "re-proving after later edits is not a failed first proof");
  assert.deepEqual([rows["failed-first"].proofRuns, rows["failed-first"].firstProofPass], [2, false]);
});

test("outcomes summarizes archived changes and a cohort rate over known values", (t) => {
  const fixture = project(t);
  fixture.change("a", {}, { proofRuns: 1, attempts: [{ status: "completed", resultStatus: "pass" }],
    events: [{ cost: 0.25 }, { cost: "0.5" }, { cost: null }] });
  fixture.change("b", {}, { proofRuns: 2, events: [{ cost: 1 }] });
  fixture.change("c", { status: "building" }, { proofRuns: 1 });
  const value = outcomes(fixture);
  assert.deepEqual(value.changes.map((row) => row.id), ["a", "b"], "only archived changes count");
  const [a, b] = value.changes;
  assert.equal(a.firstProofPass, true);
  assert.equal(a.proofRuns, 1);
  assert.equal(a.reviewRepairRounds, 0);
  assert.equal(a.cost, 0.75);
  assert.equal(b.firstProofPass, false);
  assert.equal(value.cohorts.length, 1);
  assert.equal(value.cohorts[0].key, "feature|medium|none");
  assert.deepEqual(value.cohorts[0].firstProofPass, { rate: 0.5, denominator: 2, unknownCount: 0 });
});

test("a review repair round prevents a first-proof pass", (t) => {
  const fixture = project(t);
  fixture.change("a", {}, { proofRuns: 1, attempts: [
    { status: "completed", resultStatus: "fail" }, { status: "completed", resultStatus: "pass" }] });
  const [row] = outcomes(fixture).changes;
  assert.equal(row.reviewRepairRounds, 1);
  assert.equal(row.firstProofPass, false);
});

test("unknown values stay null and count as unknown, never as 0", (t) => {
  const fixture = project(t);
  fixture.change("a", {}, { proofRuns: 1, events: [{ cost: 2 }] });
  fixture.change("b", {}, { proofRuns: 1 });
  fixture.change("c", {});
  const value = outcomes(fixture);
  const byId = Object.fromEntries(value.changes.map((row) => [row.id, row]));
  assert.equal(byId.b.cost, null, "no events.jsonl means unknown cost");
  assert.equal(byId.c.firstProofPass, null, "no evidence directory means unknown");
  assert.equal(byId.c.proofRuns, null);
  const [cohort] = value.cohorts;
  assert.deepEqual(cohort.cost, { total: 2, mean: 2, denominator: 1, unknownCount: 2 });
  assert.deepEqual(cohort.firstProofPass, { rate: 1, denominator: 2, unknownCount: 1 });
});

test("escaped defects come from later changes that declared fixes", (t) => {
  const fixture = project(t);
  fixture.change("a", {}, { proofRuns: 1 });
  fixture.change("b", { fixes: ["a"] }, { proofRuns: 1 });
  const value = outcomes(fixture);
  const byId = Object.fromEntries(value.changes.map((row) => [row.id, row]));
  assert.equal(byId.a.escapedDefects, 1);
  assert.deepEqual(byId.a.fixedBy, ["b"]);
  assert.equal(byId.b.escapedDefects, 0);
  assert.equal(value.availability.escapedDefects, "declared-only");
});

test("user decisions count recorded answers, waivers, and grounding reopens", (t) => {
  const fixture = project(t);
  fixture.change("a", {
    advanceRecovery: { answers: [{ choice: "retry" }], attempts: [{ action: "REPAIR" }] },
    waivers: [{ capability: "review" }],
    groundingReopens: [{ reason: "x" }, { reason: "y" }],
    amendments: [{ revision: 1 }],
    riskSignals: ["security", "data"], impact: "high",
    testWorkTypes: ["feature", "api"]
  }, { proofRuns: 1 });
  const [row] = outcomes(fixture).changes;
  assert.equal(row.userDecisions, 4);
  assert.equal(row.amendments, 1);
  assert.equal(row.cohort, "api+feature|high|data+security");
});

test("an unparseable runtime state is skipped with a reason", (t) => {
  const fixture = project(t);
  fixture.change("a", {}, { proofRuns: 1 });
  write(join(fixture.store, "runtime", "broken.json"), "{not json");
  const value = outcomes(fixture);
  assert.deepEqual(value.skipped, [{ id: "broken", reason: "runtime-state-unparseable" }]);
  assert.deepEqual(value.changes.map((row) => row.id), ["a"]);
});

test("outcomes with no history exits 0 with empty lists and writes nothing", (t) => {
  const fixture = project(t);
  const before = storeDigest(fixture.store);
  const result = run(fixture, "outcomes");
  assert.equal(result.status, 0, result.stderr);
  const value = JSON.parse(result.stdout);
  assert.deepEqual(value.changes, []);
  assert.deepEqual(value.cohorts, []);
  assert.equal(storeDigest(fixture.store), before);
});

test("before/after onboarding reports measured sides only once each has enough changes", () => {
  const row = (id, archivedAt, firstProofPass, cohort = "feature|medium|none") => ({ id, archivedAt, firstProofPass,
    cohort, reviewRepairRounds: firstProofPass ? 0 : 1, userDecisions: 1, leadTimeHours: firstProofPass ? 2 : 6,
    cost: null, escapedDefects: 0 });
  const at = "2026-10-10T00:00:00Z";
  assert.equal(onboardingComparison([], null).status, "unavailable");
  const few = onboardingComparison([row("a", "2026-10-01T00:00:00Z", false), row("b", "2026-10-11T00:00:00Z", true)], { at });
  assert.equal(few.status, "insufficient");
  assert.match(few.reason, /1 change\(s\) before and 1 after/);
  assert.equal(few.difference, undefined, "no difference is reported below the minimum");

  const changes = [
    row("b1", "2026-10-01T00:00:00Z", false), row("b2", "2026-10-02T00:00:00Z", true),
    row("b3", "2026-10-03T00:00:00Z", false), row("b4", "2026-10-04T00:00:00Z", true, "docs|low|none"),
    row("a1", "2026-10-11T00:00:00Z", true), row("a2", "2026-10-12T00:00:00Z", true),
    row("a3", "2026-10-13T00:00:00Z", false), { ...row("u", null, true) }];
  const value = onboardingComparison(changes, { at, source: "git" });
  assert.equal(value.status, "measured");
  assert.deepEqual([value.before.changes, value.after.changes, value.undated], [4, 3, 1]);
  assert.equal(value.before.firstProofPass.rate, 0.5);
  assert.equal(value.difference.firstProofPassRate, 0.1667);
  assert.equal(value.cost?.mean, undefined);
  assert.equal(value.after.cost.mean, null, "an unmeasured cost stays unknown, never zero");
  assert.equal(value.difference.meanCost, null);
  assert.deepEqual(value.matched.cohorts, ["feature|medium|none"], "only cohorts on both sides are matched");
  assert.equal(value.matched.before.firstProofPass.rate, 0.3333);
  assert.equal(value.difference.matchedFirstProofPassRate, 0.3334, "0.6667 - 0.3333");
  assert.match(outcomesText({ changes: [], cohorts: [], skipped: [], onboarding: value }), /Before\/after onboarding .*measured/);
});

test("outcomes dates onboarding from the first commit of the quality configuration, with lead time per change", (t) => {
  const fixture = project(t);
  fixture.change("a", { createdAt: "2026-10-01T00:00:00Z", archivedAt: "2026-10-01T03:00:00Z" }, { proofRuns: 1 });
  let value = JSON.parse(run(fixture, "outcomes").stdout);
  assert.equal(value.changes[0].leadTimeHours, 3);
  assert.equal(value.onboarding.status, "unavailable");
  const git = (...args) => spawnSync("git", args, { cwd: fixture.root, encoding: "utf8" });
  git("init", "-q");
  write(join(fixture.root, "quality", "foundation-quality.json"), { version: 1 });
  git("add", "quality/foundation-quality.json");
  git("-c", "user.email=a@b", "-c", "user.name=t", "commit", "-qm", "onboard");
  value = JSON.parse(run(fixture, "outcomes").stdout);
  assert.equal(value.onboarding.status, "insufficient");
  assert.match(value.onboarding.source, /first committed/);
  assert.equal(value.onboarding.before.changes, 1);
});

test("each onboarded repository is compared on the changes that selected it, at its own date", (t) => {
  const fixture = project(t);
  const day = (n) => `2026-10-${String(n).padStart(2, "0")}T00:00:00Z`;
  for (const [id, n, repositories] of [["a1", 1, ["api"]], ["a2", 2, ["api", "web"]], ["a3", 3, ["api"]],
    ["a4", 11, ["api"]], ["a5", 12, ["api"]], ["a6", 13, ["api"]], ["w1", 14, ["web"]]])
    fixture.change(id, { createdAt: day(n), archivedAt: day(n),
      repositories: Object.fromEntries(repositories.map((repository) => [repository, {}])) }, { proofRuns: 1 });
  const value = createOutcomesRuntime({
    runtimeDir: join(fixture.store, "runtime"), evidenceDir: join(fixture.store, "evidence"),
    logsDir: join(fixture.store, "logs"), changeWorkTypes: () => ["feature"],
    reviewAttemptRecords: attemptRecords(fixture.store),
    repositoryOnboardedAt: () => ({ api: day(10), web: day(10), idle: day(10) })
  }).outcomesValue();
  assert.deepEqual(value.changes.find((row) => row.id === "a2").repositories, ["api", "web"]);
  const byId = Object.fromEntries(value.onboardingByRepository.map((row) => [row.repository, row]));
  assert.deepEqual(Object.keys(byId), ["api", "web"], "a repository with no changes is not listed");
  assert.equal(byId.api.status, "measured");
  assert.deepEqual([byId.api.before.changes, byId.api.after.changes], [3, 3]);
  assert.equal(byId.web.status, "insufficient");
  assert.match(outcomesText(value), /\[api\] Before\/after onboarding/);
});

test("outcomes and lessons leave the store digest unchanged", (t) => {
  const fixture = project(t);
  fixture.change("a", {}, { proofRuns: 1, events: [{ cost: 1 }],
    operations: [{ status: "blocked", blocker: { code: "contract-invalid", reason: "r" } }] });
  fixture.change("b", { fixes: ["a"] }, { proofRuns: 2,
    attempts: [{ status: "completed", resultStatus: "fail", findings: [{ id: "F", code: "missing-authz" }] }] });
  write(join(fixture.store, "runtime", "broken.json"), "{not json");
  const before = storeDigest(fixture.store);
  for (const args of [["outcomes"], ["outcomes", "--pretty"], ["lessons"],
    ["lessons", "--pretty", "--min-changes", "2"]]) {
    const result = run(fixture, ...args);
    assert.equal(result.status, 0, `${args.join(" ")}: ${result.stderr}`);
    assert.equal(storeDigest(fixture.store), before, `${args.join(" ")} changed the store`);
  }
  const pretty = run(fixture, "outcomes", "--pretty").stdout;
  assert.match(pretty, /Outcomes: 2 archived change\(s\)/);
  assert.match(pretty, /broken \(runtime-state-unparseable\)/);
  const json = JSON.parse(run(fixture, "outcomes").stdout);
  assert.equal(json.changes.find((row) => row.id === "a").cohort, "feature|medium|none",
    "the composition root reads the archived design's work type");
});

test("a blocker code recurring across three changes becomes a lesson", (t) => {
  const fixture = project(t);
  for (const id of ["a", "b", "c"])
    fixture.change(id, {}, { operations: [
      { status: "blocked", blocker: { code: "contract-invalid", reason: "secret /tmp/path detail" } },
      { status: "completed", blocker: null }
    ] });
  const value = lessons(fixture, 3);
  assert.equal(value.lessons.length, 1);
  assert.deepEqual(value.lessons[0], {
    code: "contract-invalid", source: "blocker", changeCount: 3, changes: ["a", "b", "c"],
    occurrences: 3, suggestedCheck: "contract-compatibility-check", route: "/change",
    enforcement: { layer: "test",
      how: "add a contract test that fails when the published shape changes incompatibly" },
    adoption: {
      intent: "Add a permanent contract-compatibility-check for recurring blocker code 'contract-invalid' (seen in 3 changes)",
      mustFailOn: ["a", "b", "c"],
      draft: adoptionDraft({ code: "contract-invalid", source: "blocker", changes: ["a", "b", "c"] },
        "contract-compatibility-check", enforcementFor("contract-compatibility-check"))
    },
    enforcedBy: null,
    status: "open"
  });
  assert.doesNotMatch(JSON.stringify(value), /secret|\/tmp\/path/,
    "free-text reasons are never exported");
});

test("generic policy-guard history regroups as a quality-gate lesson enforced by the gate", (t) => {
  const fixture = project(t);
  for (const id of ["a", "b", "c"])
    fixture.change(id, {}, { operations: [
      { status: "blocked", blocker: { code: "policy-guard", reason: "consumer quality gate fail" } }
    ] });
  const value = lessons(fixture, 3);
  assert.equal(value.lessons.length, 1);
  const [lesson] = value.lessons;
  assert.equal(lesson.code, "quality-gate");
  assert.equal(lesson.changeCount, 3);
  assert.equal(lesson.status, "enforced");
  assert.equal(lesson.enforcedBy, "the consumer quality gate that raised it");
  assert.equal(lesson.adoption.draft, null);
  assert.equal(value.lessons.some((row) => row.code === "policy-guard"), false);
});

test("usage-invalid and unknown-change refusals are their own enforcement", (t) => {
  const fixture = project(t);
  for (const id of ["a", "b", "c"])
    fixture.change(id, {}, { operations: [
      { status: "blocked", blocker: { code: "authority-required",
        reason: "quality baseline does not support --change supported: --decision-ref <value>" } },
      { status: "blocked", blocker: { code: "unknown-change", reason: `unknown change '${id}'` } }
    ] });
  const value = lessons(fixture, 3);
  assert.deepEqual(value.lessons.map((row) => [row.code, row.status]).sort(),
    [["unknown-change", "enforced"], ["usage-invalid", "enforced"]]);
  assert.match(value.lessons.find((row) => row.code === "usage-invalid").enforcedBy, /lists the supported flags/);
  assert.equal(value.lessons.some((row) => row.code === "authority-required"), false);
});

test("regrouped unknown-change and unmatched history stay below the lesson floor", (t) => {
  const fixture = project(t);
  for (const id of ["a", "b"])
    fixture.change(id, {}, { operations: [
      { status: "blocked", blocker: { code: "policy-guard", reason: `unknown change '${id}'` } }
    ] });
  fixture.change("c", {}, { operations: [
    { status: "blocked", blocker: { code: "policy-guard", reason: "advance decision metadata requires --decision" } }
  ] });
  assert.deepEqual(lessons(fixture, 3).lessons, []);
  const [lesson] = lessons(fixture, 2).lessons;
  assert.equal(lesson.code, "unknown-change");
  // The refusal names change start for the draft: it is its own enforcement.
  assert.equal(lesson.status, "enforced");
});

test("a recorded code other than the policy guard is regrouped only from a usage error", (t) => {
  const fixture = project(t);
  for (const id of ["a", "b", "c"])
    fixture.change(id, {}, { operations: [
      { status: "blocked", blocker: { code: "contract-invalid", reason: "consumer quality gate fail" } }
    ] });
  const [lesson] = lessons(fixture, 3).lessons;
  assert.equal(lesson.code, "contract-invalid");
  assert.equal(lesson.status, "open");
});

test("a lesson recorded as enforced in openspec/lessons.md names its check", (t) => {
  const fixture = project(t);
  for (const id of ["a", "b"])
    fixture.change(id, {}, { operations: [{ status: "blocked", blocker: { code: "workspace-boundary" } }] });
  const document = join(fixture.store, "lessons.md");
  const table = (cell) => write(document, "| Date | Lesson | Incident | Enforced by |\n|---|---|---|---|\n" +
    `| 2026-11-17 | ui must not import data (workspace-boundary) | [i](x) | ${cell} |\n` +
    "| 2026-11-16 | contract-invalid seen | [i](y) |  |\n");
  table("quality:module-boundaries lane");
  const [lesson] = lessons(fixture, 2, document).lessons;
  assert.equal(lesson.suggestedCheck, "dependency-rule");
  assert.equal(lesson.enforcement.layer, "architecture");
  assert.match(lesson.enforcement.how, /module-boundaries/);
  assert.equal(lesson.enforcedBy, "quality:module-boundaries lane");
  assert.equal(lesson.status, "enforced");
  assert.equal(lesson.adoption.draft, null);
  assert.equal(lessons(fixture, 2).lessons[0].enforcedBy, null);
  assert.match(lessonsText(lessons(fixture, 2, document)), /enforced by quality:module-boundaries lane/);
  // Prose is the last layer: a reminder keeps the lesson open with its draft.
  table("see AGENTS.md");
  const prose = lessons(fixture, 2, document).lessons[0];
  assert.equal(prose.status, "prose-only");
  assert.ok(prose.adoption.draft);
  assert.match(lessonsText(lessons(fixture, 2, document)), /only prose \(see AGENTS\.md\); dependency-rule/);
  table("judgment: imports are reviewed by the owning team");
  assert.equal(lessons(fixture, 2, document).lessons[0].status, "judgment");
  write(join(fixture.root, "test", "boundary.test.js"), "x\n");
  table("`test/boundary.test.js`");
  assert.equal(lessons(fixture, 2, document).lessons[0].status, "enforced");
});

test("an Enforced by cell counts only a project file, a quality lane, or a reasoned judgment", () => {
  const exists = (path) => ["test/a.test.js", "eslint.config.js"].includes(path);
  assert.equal(enforcementKind("", exists), "open");
  assert.equal(enforcementKind("test/a.test.js:12", exists), "check");
  assert.equal(enforcementKind("rule in ./eslint.config.js#L4", exists), "check");
  assert.equal(enforcementKind("quality:duplication", exists), "check");
  assert.equal(enforcementKind("judgment: needs a person", exists), "judgment");
  assert.equal(enforcementKind("judgment:", exists), "prose");
  assert.equal(enforcementKind("AGENTS.md section 3", () => true), "prose");
  assert.equal(enforcementKind("test/missing.test.js", exists), "prose");
  assert.equal(enforcementKind("../outside.test.js", () => true), "prose");
});

// The adoption draft is the start of the change that adds the check: the
// agent adds tasks (files and command) and nothing it carries needs repair.
test("an adoption draft compiles once the agent adds its tasks", () => {
  for (const [code, source] of [["contract-invalid", "blocker"], ["missing-authorization-check", "review"],
    ["a".repeat(64), "review"]]) {
    const check = suggestedCheck(code) === "investigate" ? "lint-rule" : suggestedCheck(code);
    const draft = adoptionDraft({ code, source, changes: ["2026-10-01-add-a-very-long-change-identifier-for-the-report", "b"] },
      check, enforcementFor(check));
    const json = draft["change.json"];
    assert.ok(json.intent.length <= 70, json.intent);
    assert.doesNotMatch(JSON.stringify(json), /;/);
    const expanded = expandMinimalSemanticDraft({ ...json,
      tasks: [{ outcome: "Add the check", verify: "npm test", paths: ["test/**"] }] }, {});
    const { issues } = normalizeSemanticDraft(expanded, (value) => String(value).toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), { defaultRapidEvidence: true });
    assert.deepEqual(issues, [], code);
  }
  assert.equal(adoptionDraft({ code: "x", source: "review", changes: ["a"] }, "investigate",
    enforcementFor("investigate")), null);
});

// Prose is the last layer: a change adopting a lesson's check must change a
// file that can fail, or the lesson is recorded as a judgment call instead.
test("a draft that enforces a lesson needs a task path that is not prose", () => {
  const draft = (paths, enforces = ["contract-invalid"]) => {
    const json = adoptionDraft({ code: "contract-invalid", source: "blocker", changes: ["a", "b"] },
      "contract-compatibility-check", enforcementFor("contract-compatibility-check"))["change.json"];
    return expandMinimalSemanticDraft({ ...json, enforces,
      tasks: [{ outcome: "Add the check", verify: "npm test", paths }] }, {});
  };
  const issues = (value) => normalizeSemanticDraft(value, (text) => String(text).toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), { defaultRapidEvidence: true }).issues;
  assert.match(issues(draft(["AGENTS.md", "docs/rules.md"])).join("\n"),
    /enforces 'contract-invalid' but no task changes a file that can fail: every task path is prose \(AGENTS\.md, docs\/rules\.md\); add the check itself/);
  assert.deepEqual(issues(draft(["AGENTS.md", "test/contract.test.js"])), []);
  assert.deepEqual(issues(draft(["test/**"])), []);
  assert.match(issues(draft(["test/**"], ["Not A Code"])).join("\n"), /enforces must be a non-empty array of lesson codes/);
  assert.deepEqual(normalizeSemanticDraft(draft(["test/**"]), (text) => text, { defaultRapidEvidence: true })
    .draft?.enforces, ["contract-invalid"]);
});

test("doctor warns about recurring lessons without a check and names the next step", () => {
  const value = (statuses) => ({ lessons: statuses.map((status, index) => ({ code: `c${index}`, status })) });
  assert.deepEqual(lessonsReadiness(value([])), { id: "lessons-enforcement", level: "ok",
    detail: "no recurring lessons yet", next: null });
  assert.equal(lessonsReadiness(value(["enforced", "judgment"])).level, "ok");
  const pending = lessonsReadiness(value(["open", "prose-only", "enforced", "open", "open"]));
  assert.equal(pending.level, "warn");
  assert.equal(pending.detail, "4 recurring lesson(s) without a check: c0, c1, c3 (+1 more)");
  assert.match(pending.next, /cloop lessons --pretty; adopt each check through \/change/);
});

test("a code below the threshold is not a lesson", (t) => {
  const fixture = project(t);
  for (const id of ["a", "b"])
    fixture.change(id, {}, { proofRuns: 1, attempts: [{ status: "completed",
      resultStatus: "fail", findings: [{ id: "F1", severity: "major", code: "missing-authz",
        message: "private reviewer prose" }] }] });
  assert.deepEqual(lessons(fixture, 3).lessons, []);
  const lowered = lessons(fixture, 2).lessons;
  assert.equal(lowered.length, 1);
  assert.equal(lowered[0].source, "review");
  assert.equal(lowered[0].suggestedCheck, "authorization-test");
  assert.doesNotMatch(JSON.stringify(lowered), /private reviewer prose/);
});

test("uncoded findings and untyped blockers are reported apart from lessons", (t) => {
  const fixture = project(t);
  const findings = Array.from({ length: 33 }, (_, index) =>
    ({ id: `F${index}`, severity: "minor", message: "m" }));
  for (const id of ["a", "b", "c"])
    fixture.change(id, {}, { proofRuns: 1,
      attempts: [{ status: "completed", resultStatus: "fail", findings }],
      operations: [{ status: "blocked", blocker: { code: "untyped" } },
        { status: "blocked", blocker: null },
        { status: "blocked", blocker: { code: "Not A Code" } }] });
  const value = lessons(fixture, 3);
  assert.equal(value.uncoded.review, 99);
  assert.equal(value.uncoded.blocker, 9);
  assert.deepEqual(value.lessons, []);
});

test("min-changes must be an integer of at least 2", (t) => {
  assert.equal(minChangesValue(undefined), 2);
  assert.equal(minChangesValue("2"), 2);
  for (const raw of ["0", "1", "2.5", "-3", "x", true]) assert.equal(minChangesValue(raw), null);
  const fixture = project(t);
  const result = run(fixture, "lessons", "--min-changes", "0");
  assert.notEqual(result.status, 0);
  assert.match(`${result.stderr}${result.stdout}`, /min-changes must be an integer of at least 2/);
  const empty = run(fixture, "lessons");
  assert.equal(empty.status, 0, empty.stderr);
  assert.deepEqual(JSON.parse(empty.stdout),
    { version: 1, minChanges: 2, lessons: [], uncoded: { blocker: 0, review: 0 }, recorded: [], retirable: [] });
  assert.notEqual(run(fixture, "outcomes", "some-change").status, 0,
    "outcomes takes no change id");
});

test("the code to check mapping is fixed", () => {
  assert.equal(suggestedCheck("authority-required"), "authorization-test");
  assert.equal(suggestedCheck("permission-denied"), "authorization-test");
  assert.equal(suggestedCheck("missing-authz"), "authorization-test");
  assert.equal(suggestedCheck("contract-invalid"), "contract-compatibility-check");
  assert.equal(suggestedCheck("workspace-boundary"), "dependency-rule");
  assert.equal(suggestedCheck("idempotency-missing"), "idempotency-test");
  assert.equal(suggestedCheck("resource-conflict"), "investigate");
  assert.equal(suggestedCheck("import-cycle"), "dependency-rule");
  assert.equal(suggestedCheck("type-mismatch"), "type-rule");
  assert.equal(suggestedCheck("lint-violation"), "lint-rule");
  assert.equal(enforcementFor("lint-rule").layer, "lint");
  assert.equal(enforcementFor("unknown").layer, "investigate");
});
