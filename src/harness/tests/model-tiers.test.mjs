// Outcomes per actual model tier, and the next tier for a repair that
// stopped making progress.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { changeTier, modelEscalation, tierOfModel, tierOutcomes } from "../runtime/core/model-tiers.mjs";
import { createOutcomesRuntime } from "../runtime/observability/outcomes-runtime.mjs";
import { proofOperationAction } from "../runtime/workflow/advance/advance-actions.mjs";

const MODELS = { routing: true, fast: { family: "haiku" }, standard: { family: "sonnet" }, deep: { family: "opus" } };

test("a model maps to the configured tier whose family it names", () => {
  assert.equal(tierOfModel("claude-opus-5-5", MODELS), "deep");
  assert.equal(tierOfModel("claude-sonnet-5", MODELS), "standard");
  assert.equal(tierOfModel("gpt-9", MODELS), "unknown");
  assert.equal(tierOfModel(null, MODELS), "unknown");
  assert.equal(tierOfModel("claude-opus-5-5", null), "unknown");
  assert.deepEqual(changeTier([{ actualModel: "claude-haiku-4" }, { actualModel: "claude-opus-5-5" },
    { actualModel: "claude-opus-5-5" }, { actualModel: null }], MODELS), { tier: "deep", model: "claude-opus-5-5" });
});

test("outcomes report each change's tier and a per-tier rollup, unknown when no model is recorded", (t) => {
  const root = mkdtempSync(join(tmpdir(), "model-tiers-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const dir of ["runtime", "evidence", "logs"]) mkdirSync(join(root, dir));
  const archive = (id, model, minutes) => {
    writeFileSync(join(root, "runtime", `${id}.json`), JSON.stringify({ id, status: "archived", impact: "medium",
      createdAt: "2026-11-30T00:00:00.000Z", archivedAt: new Date(Date.UTC(2026, 10, 30, 0, minutes)).toISOString() }));
    if (!model) return;
    mkdirSync(join(root, "logs", id));
    writeFileSync(join(root, "logs", id, "phase-context.jsonl"), `${JSON.stringify({ phase: "build", actualModel: model })}\n`);
  };
  archive("one", "claude-opus-5-5", 10);
  archive("two", "claude-sonnet-5", 20);
  archive("three", null, 30);
  const value = createOutcomesRuntime({
    runtimeDir: join(root, "runtime"), evidenceDir: join(root, "evidence"), logsDir: join(root, "logs"),
    modelPolicy: () => MODELS, changeWorkTypes: () => ["feature"], reviewAttemptRecords: () => []
  }).outcomesValue();
  const tiers = Object.fromEntries(value.changes.map((row) => [row.id, row.tier]));
  assert.deepEqual(tiers, { one: "deep", two: "standard", three: "unknown" });
  assert.deepEqual(value.byTier.map((row) => [row.tier, row.changes, row.meanTimeToArchivedMs]),
    [["standard", 1, 1200000], ["deep", 1, 600000], ["unknown", 1, 1800000]]);
});

test("a repair that stopped progressing recommends the next tier; progress or deep recommends none", () => {
  assert.deepEqual(modelEscalation({ noProgress: { reason: "same" } }, "prove").to, "standard");
  assert.equal(modelEscalation({ noProgress: { reason: "same" } }, "prove").from, "fast");
  // The tier is recommended, not observed: the hint never tells a stronger session to switch down.
  assert.match(modelEscalation({ noProgress: { reason: "same" } }, "prove").reason, /if this session runs below the standard tier/);
  assert.equal(modelEscalation({ noProgress: { reason: "same" } }, "build").to, "deep");
  assert.equal(modelEscalation({ noProgress: { reason: "same" } }, "change"), undefined, "deep has no next tier");
  assert.equal(modelEscalation({}, "prove"), undefined);
  assert.equal(tierOutcomes([]).length, 0);
});

test("the REPAIR envelope carries the escalation only without progress", () => {
  const base = { status: "ACTION_REQUIRED", next: [{ reason: "repair" }], repairPlan: { tasks: [] } };
  assert.equal(proofOperationAction("c", { ...base, noProgress: { reason: "same" } }).modelEscalation.to, "standard");
  assert.equal(proofOperationAction("c", base).modelEscalation, undefined);
});
