import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createOutcomesRuntime } from "../runtime/observability/outcomes-runtime.mjs";
import { authorityWaitSpans, humanWaitSpansOf, mergeWaitSpans, transcriptWaitSpans } from "../runtime/observability/human-wait.mjs";
import { packageHome, packagePath } from "../runtime/core/project-installation.mjs";
import {
  TTVO_CATEGORIES, operationIntervals, passingProofAt, ttvoBreakdown
} from "../runtime/observability/ttvo-breakdown.mjs";

const at = (seconds) => new Date(Date.UTC(2026, 10, 30, 0, 0, seconds)).toISOString();
const sum = (categories) => Object.values(categories).reduce((total, value) => total + value, 0);

test("overlapping prove and quality-run time counts once and categories sum to the window", () => {
  const operations = [
    { operation: "start", phase: "change", startedAt: at(0), finishedAt: at(2) },
    {
      operation: "advance", phase: "meta", startedAt: at(10), finishedAt: at(40),
      phaseSpans: [
        { phase: "build", startedAt: at(10), finishedAt: at(15) },
        { phase: "prove", startedAt: at(15), finishedAt: at(35) }
      ]
    },
    { operation: "quality-run", phase: "prove", startedAt: at(20), finishedAt: at(30) },
    { operation: "exec", phase: "build", startedAt: at(5), finishedAt: at(8) },
    { operation: "advance", phase: "land", startedAt: at(50), finishedAt: at(55),
      phaseSpans: [{ phase: "land", startedAt: at(50), finishedAt: at(55) }] }
  ];
  const value = ttvoBreakdown({
    operations, humanWaitSpans: [{ from: at(42), to: at(48) }],
    createdAt: at(0), provenAt: at(40), archivedAt: at(60)
  });
  assert.equal(value.windowMs, 60000);
  assert.equal(sum(value.categories), value.windowMs);
  assert.deepEqual(Object.keys(value.categories), TTVO_CATEGORIES);
  assert.equal(value.categories.prove, 20000);
  assert.equal(value.categories.build, 5000);
  assert.equal(value.categories.change, 2000);
  assert.equal(value.categories["agent-checks"], 3000);
  assert.equal(value.categories["harness-other"], 5000);
  assert.equal(value.categories["user-wait"], 6000);
  assert.equal(value.categories.land, 5000);
  assert.equal(value.categories["between-commands"], 14000);
  assert.equal(value.timeToProvenMs, 40000);
  assert.equal(value.timeToArchivedMs, 60000);
  assert.equal(value.largest.category, "prove");
});

test("a change without a passing proof or archive reports null times", () => {
  const value = ttvoBreakdown({
    operations: [{ operation: "start", phase: "change", startedAt: at(0), finishedAt: at(3) }],
    createdAt: at(0)
  });
  assert.equal(value.timeToProvenMs, null);
  assert.equal(value.timeToArchivedMs, null);
  assert.equal(value.categories.change, 3000);
});

test("no operations is unavailable, not zero", () => {
  const value = ttvoBreakdown({ createdAt: at(0), archivedAt: at(10) });
  assert.equal(value.measurement, "unavailable");
  assert.equal(value.categories, null);
  assert.equal(value.timeToArchivedMs, 10000);
});

test("slowest providers keep at most three measured durations", () => {
  const value = ttvoBreakdown({
    operations: [{ operation: "start", phase: "change", startedAt: at(0), finishedAt: at(1) }],
    providers: { a: { durationMs: 5 }, b: { durationMs: 50 }, c: { durationMs: null },
      d: { durationMs: 20 }, e: { durationMs: 10 } }
  });
  assert.deepEqual(value.slowestProviders.map((row) => row.provider), ["b", "d", "e"]);
});

test("an exec operation is agent-checks; malformed rows add nothing", () => {
  assert.equal(operationIntervals({ operation: "exec", startedAt: at(0), finishedAt: at(1) })[0].category,
    "agent-checks");
  assert.deepEqual(operationIntervals({ operation: "advance", startedAt: "x", finishedAt: at(1) }), []);
  assert.deepEqual(operationIntervals(null), []);
});

function store() {
  const root = mkdtempSync(join(tmpdir(), "ttvo-"));
  for (const dir of ["runtime", "evidence", "logs", "receipts"]) mkdirSync(join(root, dir));
  return root;
}

function archived(root, id, createdAt, archivedAt, provenAt) {
  writeFileSync(join(root, "runtime", `${id}.json`), JSON.stringify({
    id, status: "archived", createdAt, archivedAt, impact: "medium"
  }));
  if (provenAt) {
    mkdirSync(join(root, "receipts", id));
    writeFileSync(join(root, "receipts", id, "proof.json"),
      JSON.stringify({ status: "pass", createdAt: provenAt }));
  }
}

test("outcomes reports TTVO per change and a known-value mean per cohort", () => {
  const root = store();
  try {
    archived(root, "one", at(0), at(60), at(30));
    archived(root, "two", at(0), at(120), null);
    writeFileSync(join(root, "runtime", "three.json"),
      JSON.stringify({ id: "three", status: "archived", impact: "medium" }));
    const value = createOutcomesRuntime({
      runtimeDir: join(root, "runtime"), evidenceDir: join(root, "evidence"),
      logsDir: join(root, "logs"), receiptsDir: join(root, "receipts"),
      changeWorkTypes: () => ["feature"], reviewAttemptRecords: () => []
    }).outcomesValue();
    const byId = Object.fromEntries(value.changes.map((row) => [row.id, row]));
    assert.equal(byId.one.timeToProvenMs, 30000);
    assert.equal(byId.one.timeToArchivedMs, 60000);
    assert.equal(byId.two.timeToProvenMs, null);
    assert.equal(byId.three.timeToArchivedMs, null);
    const cohort = value.cohorts[0];
    assert.equal(cohort.timeToArchivedMs.mean, 90000);
    assert.equal(cohort.timeToArchivedMs.denominator, 2);
    assert.equal(cohort.timeToArchivedMs.unknownCount, 1);
    assert.equal(passingProofAt(join(root, "receipts"), "two"), null);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

const minute = (value) => `2026-11-30T00:${String(value).padStart(2, "0")}:00.000Z`;

test("an authority request waits until its next recorded answer; an unanswered one is not a wait", () => {
  const spans = authorityWaitSpans([
    { operation: "authority-request", finishedAt: minute(1) },
    { operation: "advance", startedAt: minute(2), finishedAt: minute(3) },
    { operation: "authority-record", startedAt: minute(5) },
    { operation: "authority-request", finishedAt: minute(6) }
  ]);
  assert.deepEqual(spans, [{ from: minute(1), to: minute(5), ms: 240000, sources: ["authority"] }]);
  assert.deepEqual(authorityWaitSpans([{ operation: "authority-request", finishedAt: "bad" },
    { operation: "authority-record", startedAt: minute(2) }]), [], "an unreadable time is not measured");
});

test("only a human message after the agent's turn in the same session is a transcript wait", () => {
  const events = [{ agentId: "orchestrator", sessionId: "s", timestamp: minute(1) },
    { agentId: "orchestrator", sessionId: "s", timestamp: minute(3) },
    { agentId: "worker", sessionId: "s", timestamp: minute(4) }];
  const spans = transcriptWaitSpans(events, [
    { kind: "human-message", sessionId: "s", timestamp: minute(6) },
    { kind: "human-message", sessionId: "other", timestamp: minute(7) },
    { kind: "tool-result", sessionId: "s", timestamp: minute(8) }
  ]);
  assert.deepEqual(spans, [{ from: minute(3), to: minute(6), ms: 180000, sources: ["transcript"] }]);
});

test("overlapping waits merge into one span with both sources; separate waits stay apart", () => {
  const merged = mergeWaitSpans([
    { from: minute(4), to: minute(9), ms: 0, sources: ["transcript"] },
    { from: minute(1), to: minute(5), ms: 0, sources: ["authority"] },
    { from: minute(6), to: minute(7), ms: 0, sources: ["authority"] },
    { from: minute(20), to: minute(21), ms: 60000, sources: ["authority"] }
  ]);
  assert.deepEqual(merged.map(({ from, to, ms, sources }) => [from, to, ms, sources.sort()]), [
    [minute(1), minute(9), 480000, ["authority", "transcript"]], [minute(20), minute(21), 60000, ["authority"]]]);
  assert.deepEqual(humanWaitSpansOf([], [], []), []);
});

// The package's own files live in src/ in the source checkout and in .claude/
// everywhere it is installed.
test("packagePath names a package file in the source checkout and in an installed copy", (t) => {
  const installed = mkdtempSync(join(tmpdir(), "package-home-"));
  t.after(() => rmSync(installed, { recursive: true, force: true }));
  assert.equal(packageHome(installed), ".claude");
  assert.equal(packagePath(installed, ".claude/harness/AGENT.md"), join(installed, ".claude/harness/AGENT.md"));
  mkdirSync(join(installed, "src/harness"), { recursive: true });
  writeFileSync(join(installed, "src/harness/protocol.json"), "{}");
  assert.equal(packageHome(installed), "src");
  assert.equal(packagePath(installed, ".claude/hooks/x.sh"), join(installed, "src/hooks/x.sh"));
  assert.equal(packagePath(installed, ".claudex/y"), join(installed, ".claudex/y"), "only the .claude segment maps");
  assert.equal(packagePath(installed, "VERSION"), join(installed, "VERSION"));
});
