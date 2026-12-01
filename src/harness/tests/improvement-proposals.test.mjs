// `cloop outcomes` proposals: fixed rules over archived changes, each with
// numeric evidence and a draft seed; below five measured changes, none.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { MIN_MEASURED_CHANGES, buildParallelism, improvementProposals } from "../runtime/observability/improvement-proposals.mjs";
import { createOutcomesRuntime, outcomesText } from "../runtime/observability/outcomes-runtime.mjs";

const row = (prove, extra = {}) => ({
  ttvoShares: { prove, "between-commands": 0.2 }, reviewRepairRounds: 0, firstProofPass: true, tier: "standard", ...extra
});

test("prove over 40% in at least five changes proposes verification with its evidence", () => {
  const value = improvementProposals(Array.from({ length: 6 }, () => row(0.5)));
  assert.equal(value.status, "measured");
  const verification = value.proposals.find((proposal) => proposal.area === "verification");
  assert.equal(verification.evidence.changes, 6);
  assert.equal(verification.evidence.median, 0.5);
  assert.ok(verification.draftSeed.intent);
});

test("fewer than five measured changes is insufficient data with no proposal", () => {
  const value = improvementProposals([row(0.9), row(0.9), row(0.9), { firstProofPass: false }]);
  assert.deepEqual(value, { status: "insufficient-data", measured: 3, required: MIN_MEASURED_CHANGES, proposals: [] });
});

test("below every threshold there is no proposal", () => {
  const value = improvementProposals(Array.from({ length: 6 }, () => row(0.1, { reviewRepairRounds: 0.2 })));
  assert.equal(value.status, "measured");
  assert.deepEqual(value.proposals, []);
});

test("repair, first-proof, and routing rules fire on their thresholds, ordered by changes", () => {
  const rows = [
    ...Array.from({ length: 5 }, () => row(0.1, { tier: "fast", firstProofPass: false, reviewRepairRounds: 3 })),
    ...Array.from({ length: 6 }, () => row(0.1, { tier: "deep", firstProofPass: true, reviewRepairRounds: 1 }))
  ];
  const areas = improvementProposals(rows).proposals.map((proposal) => proposal.area);
  assert.deepEqual(areas.sort(), ["first-proof", "repair", "routing"]);
  const routing = improvementProposals(rows).proposals.find((proposal) => proposal.area === "routing");
  assert.match(routing.suggestion, /fast tier/);
});

test("build parallelism counts each serialized wave once; no events is null", () => {
  const wave = (wave, readyNodes, executedNodes) => ({ schedulerEvents: [{ scheduler: "build-task-plan", wave, readyNodes, executedNodes }] });
  assert.deepEqual(buildParallelism([wave(1, 2, 1), wave(1, 2, 1), wave(1, 2, 1), wave(2, 1, 1),
    { schedulerEvents: [{ scheduler: "provider", wave: 1, readyNodes: 9, executedNodes: 1 }] }]),
  { maxReadyTasks: 2, serializedWaves: 1 });
  assert.equal(buildParallelism([{ operation: "start" }]), null);
  assert.equal(buildParallelism(), null);
});

test("serialized waves in at least five changes propose parallelism", () => {
  const rows = [...Array.from({ length: 5 }, () => row(0.1, { buildParallelism: { maxReadyTasks: 3, serializedWaves: 1 } })),
    row(0.1, { buildParallelism: { maxReadyTasks: 1, serializedWaves: 0 } })];
  const parallelism = improvementProposals(rows).proposals.find((proposal) => proposal.area === "parallelism");
  assert.equal(parallelism.evidence.changes, 5);
  assert.equal(parallelism.evidence.of, 6);
  assert.equal(improvementProposals(rows.slice(1)).proposals.some((proposal) => proposal.area === "parallelism"), false);
});

test("outcomes carries the proposals computed from archived changes' operations", (t) => {
  const root = mkdtempSync(join(tmpdir(), "proposals-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const dir of ["runtime", "evidence", "logs"]) mkdirSync(join(root, dir));
  for (let index = 0; index < 6; index += 1) {
    const id = `c${index}`;
    writeFileSync(join(root, "runtime", `${id}.json`), JSON.stringify({ id, status: "archived", impact: "medium",
      createdAt: "2026-11-30T00:00:00.000Z", archivedAt: "2026-11-30T00:10:00.000Z" }));
    mkdirSync(join(root, "logs", id));
    writeFileSync(join(root, "logs", id, "operations.jsonl"), `${JSON.stringify({ operation: "advance", phase: "meta",
      startedAt: "2026-11-30T00:00:00.000Z", finishedAt: "2026-11-30T00:06:00.000Z",
      phaseSpans: [{ phase: "prove", startedAt: "2026-11-30T00:00:00.000Z", finishedAt: "2026-11-30T00:06:00.000Z" }] })}\n`);
  }
  const value = createOutcomesRuntime({
    runtimeDir: join(root, "runtime"), evidenceDir: join(root, "evidence"), logsDir: join(root, "logs"),
    changeWorkTypes: () => ["feature"], reviewAttemptRecords: () => []
  }).outcomesValue();
  assert.equal(value.changes[0].ttvoShares.prove, 0.6);
  assert.equal(value.changes[0].ttvoShares["user-wait"], null, "no ingested transcript: user wait is unmeasured, not 0");
  assert.equal(value.changes[0].buildParallelism, null, "no scheduler events");
  assert.equal(value.proposals.proposals[0].area, "verification");
  assert.match(outcomesText(value), /Proposals:\n- verification \(6 changes\)/);
});

// Outcomes reported user-wait 0 for every change because it never read the
// ingested host transcript; a person's wait after the agent's turn now counts.
test("outcomes counts user wait from the ingested host transcript", (t) => {
  const root = mkdtempSync(join(tmpdir(), "user-wait-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const dir of ["runtime", "evidence", "logs/c0"]) mkdirSync(join(root, dir), { recursive: true });
  writeFileSync(join(root, "runtime", "c0.json"), JSON.stringify({ id: "c0", status: "archived", impact: "low",
    createdAt: "2026-11-30T00:00:00.000Z", archivedAt: "2026-11-30T00:10:00.000Z" }));
  writeFileSync(join(root, "logs", "c0", "operations.jsonl"), `${JSON.stringify({ operation: "advance", phase: "meta",
    startedAt: "2026-11-30T00:00:00.000Z", finishedAt: "2026-11-30T00:01:00.000Z" })}\n`);
  writeFileSync(join(root, "logs", "c0", "events.jsonl"), `${JSON.stringify({ agentId: "orchestrator",
    sessionId: "s", timestamp: "2026-11-30T00:02:00.000Z" })}\n`);
  writeFileSync(join(root, "logs", "c0", "user-transitions.jsonl"), `${JSON.stringify({ kind: "human-message",
    sessionId: "s", timestamp: "2026-11-30T00:07:00.000Z" })}\n`);
  const value = createOutcomesRuntime({
    runtimeDir: join(root, "runtime"), evidenceDir: join(root, "evidence"), logsDir: join(root, "logs"),
    changeWorkTypes: () => ["feature"], reviewAttemptRecords: () => []
  }).outcomesValue();
  assert.equal(value.changes[0].ttvoShares["user-wait"], 0.5, "five of ten minutes waited on the person");
});
