import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createOutcomesRuntime } from "../runtime/observability/outcomes-runtime.mjs";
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
