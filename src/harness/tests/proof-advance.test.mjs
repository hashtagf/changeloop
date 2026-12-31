import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  assertProofCollectionOutcomes, beginProofCollection, persistProofCollectionArtifacts, proofCollectionOutcome, proofCursorToken, rebindProofCollectionReceipts, settleProofCollection, stopProofCollection
} from "../runtime/evidence/proof-execution-steps.mjs";
import { createReceiptValidity } from "../runtime/evidence/receipt-validity.mjs";
import { fixture, quiet, captured, within } from "./fixtures/proof-advance-fixture.mjs";

{
  const priorExitCode = process.exitCode;
  const blockedRun = fixture({ phase: "blocked" });
  const blocked = await quiet(() => blockedRun.runtime.proofRun("change-a"));
  assert.equal(blocked.status, "CONFIGURATION_ERROR");
  assert.equal(blockedRun.counters().blocked, 1);
  assert.equal(process.exitCode, 2);
  process.exitCode = priorExitCode;

  const successfulRun = fixture({ phase: "ready" });
  const passed = await quiet(() => successfulRun.runtime.proofRun("change-a"));
  assert.equal(passed.status, "PASS");
  assert.equal(passed.completed, true);
  assert.equal(passed.workspaceHash, "workspace-a");
  assert.deepEqual(passed.providers, ["test", "review", "acceptance"]);
  assert.deepEqual(successfulRun.counters(), {
    executions: 1, finalizations: 1, blocked: 0, closures: 0
  });

  const invalidRun = fixture({ phase: "ready", invalidAudit: true });
  const actionRequired = await quiet(() => invalidRun.runtime.proofRun("change-a"));
  assert.equal(actionRequired.status, "ACTION_REQUIRED");
  assert.match(actionRequired.proofRunId, /^proof-/);
}

{
  const readiness = { status: "CONFIGURATION_ERROR", issues: ["missing adapter"] };
  const printed = [];
  let blocked = 0;
  const runtimeProcess = { exitCode: 0 };
  assert.equal(stopProofCollection({
    printOutcome: (outcome) => printed.push(outcome),
    markBlocked: () => { blocked += 1; },
    runtimeProcess
  }, readiness), readiness);
  assert.deepEqual(printed, [{
    ...readiness, command: "proof collect", completed: false
  }]);
  assert.equal(blocked, 1);
  assert.equal(runtimeProcess.exitCode, 2);
  stopProofCollection({
    printOutcome: () => assert.fail("quiet collection stop must not print"),
    markBlocked: () => { blocked += 1; },
    runtimeProcess
  }, readiness, { quiet: true });
  assert.equal(blocked, 2);
}

{
  let state = { status: "building" };
  const snapshot = { id: "snapshot-a", workspaceHash: "workspace-a" };
  const proofRunId = beginProofCollection({
    loadRuntime: () => state,
    saveRuntime: (next) => { state = next; },
    now: () => "2026-08-27T00:00:00.000Z",
    timestamp: () => 42
  }, "change-a", snapshot);
  assert.equal(proofRunId, "collect-42");
  assert.deepEqual(state.activeProofRun, {
    id: "collect-42",
    snapshotId: "snapshot-a",
    workspaceHash: "workspace-a",
    startedAt: "2026-08-27T00:00:00.000Z",
    mode: "collect"
  });
}

{
  const rebound = [];
  const validities = {
    inputs: "reusable-inputs",
    diff: "reusable-diff",
    current: "valid"
  };
  const snapshot = { workspaceHash: "workspace-a" };
  rebindProofCollectionReceipts({
    requiredProviders: () => Object.keys(validities),
    receiptValidity: (_id, provider) => ({ validity: validities[provider], provider }),
    rebindReusableReceipt: (_id, row) => rebound.push(`inputs:${row.provider}`),
    rebindDiffBoundReceipt: (_id, row) => rebound.push(`diff:${row.provider}`)
  }, "change-a", snapshot, "collect-42");
  assert.deepEqual(rebound, ["inputs:inputs", "diff:diff"]);
}

{
  assert.doesNotThrow(() => assertProofCollectionOutcomes([
    { provider: "test", status: "pass" }
  ]));
assert.throws(() => assertProofCollectionOutcomes([
  { provider: "test", status: "fail" },
  { provider: "lint", status: "error" }
]), /evidence collection failed: test:fail, lint:error/);

assert.throws(() => assertProofCollectionOutcomes([{
  provider: "test",
  status: "fail",
  observations: [
    { kind: "critical-case", id: "CC001", status: "missing" },
    { kind: "critical-case", id: "CC002", status: "pass" }
  ]
}]), /critical cases non-passing: CC001=missing; tag each covering test title with its literal \[case-id\] and resume advance --through proven/);
}

{
  let state = { activeProofRun: { id: "collect-42" } };
  const durableCalls = [];
  persistProofCollectionArtifacts({
    stopAll: () => [{ path: "service-a.log" }, { path: "service-b.log" }],
    durableArtifact: (id, kind, runId, artifact) => {
      durableCalls.push({ id, kind, runId, artifact });
      return { path: artifact.path, digest: `digest-${durableCalls.length}` };
    },
    loadRuntime: () => state,
    saveRuntime: (next) => { state = next; }
  }, "change-a", "collect-42", [{ pid: 1 }]);
  assert.equal(durableCalls.length, 2);
  assert.deepEqual(durableCalls[0], {
    id: "change-a",
    kind: "service",
    runId: "collect-42",
    artifact: { path: "service-a.log", type: "service-log", required: true }
  });
  assert.deepEqual(state.collectedServiceArtifacts, [
    { path: "service-a.log", digest: "digest-1" },
    { path: "service-b.log", digest: "digest-2" }
  ]);
}

{
  const readiness = { status: "NEEDS_USER_DECISION", externalProviders: ["review"] };
  const outcome = proofCollectionOutcome(
    "change-a",
    { workspaceHash: "workspace-a" },
    "collect-42",
    [{ provider: "test", status: "pass" }],
    { blocked: ["browser"] },
    readiness
  );
  assert.deepEqual(outcome.executedProviders, ["test"]);
  assert.deepEqual(outcome.blockedExecutableProviders, ["browser"]);
  assert.deepEqual(outcome.remainingExternalProviders, ["review"]);
  const writes = [];
  const prints = [];
  const managed = settleProofCollection({
    writeAdvance: (_id, value) => {
      writes.push(value);
      return { ...value, progressed: true };
    },
    printOutcome: (value) => prints.push(value)
  }, "change-a", outcome, readiness, { includeReadiness: true });
  assert.equal(writes[0].stage, "evidence-collected");
  assert.equal(managed.progressed, true);
  assert.equal(managed.readiness, readiness);
  assert.equal(prints.length, 1);
  const unmanaged = settleProofCollection({
    writeAdvance: () => assert.fail("unmanaged collection must not write an advance"),
    printOutcome: () => assert.fail("quiet collection must not print")
  }, "change-a", outcome, readiness, {
    manageReservation: false,
    quiet: true,
    includeReadiness: false
  });
  assert.equal(unmanaged, outcome);
}

const serialized = fixture();
let releaseMutation;
let mutationStarted;
const mutationStartedPromise = new Promise((resolve) => { mutationStarted = resolve; });
const mutationGate = new Promise((resolve) => { releaseMutation = resolve; });
const mutationHolder = serialized.runtime.guardProofMutation(
  "change-a", "authority record", async () => {
    mutationStarted();
    await mutationGate;
    return "recorded";
  });
await within(mutationStartedPromise, 5_000,
  "guardProofMutation never entered its critical section");
const contendedMutation = await captured(() =>
  serialized.runtime.guardProofMutation(
    "change-a", "evidence receipt", () => "must-not-run"));
assert.equal(contendedMutation.result.status, "IN_PROGRESS");
assert.equal(JSON.parse(contendedMutation.output).status, "IN_PROGRESS");
releaseMutation();
assert.equal(await mutationHolder, "recorded",
  "all public proof mutations must share one per-change lock");

const flow = fixture();
const first = await quiet(() => flow.runtime.proofAdvance("change-a"));
assert.equal(first.status, "WAITING_EXTERNAL");
assert.equal(first.stage, "review");
assert.equal(first.progressed, true);
assert.equal(flow.counters().executions, 1,
  "the first advance executes available project evidence once");
assert.deepEqual(flow.requests.map((request) => request.type), ["review"],
  "review is requested before acceptance");

const unchangedReview = await quiet(() => flow.runtime.proofAdvance("change-a"));
assert.equal(unchangedReview.status, "WAITING_EXTERNAL");
assert.equal(unchangedReview.stage, "review");
assert.equal(unchangedReview.progressed, false,
  "an unchanged wait must be reported as a resumable no-op");
assert.equal(flow.counters().executions, 1,
  "an unchanged wait must not rerun executable evidence");
assert.equal(flow.requests.length, 1,
  "an unchanged wait must reuse the open authority request");

flow.requests[0].status = "completed";
flow.setPhase("acceptance");
const acceptance = await quiet(() => flow.runtime.proofAdvance("change-a"));
assert.equal(acceptance.stage, "acceptance");
assert.deepEqual(flow.requests.map((request) => request.type), ["review", "acceptance"]);
const unchangedAcceptance = await quiet(() => flow.runtime.proofAdvance("change-a"));
assert.equal(unchangedAcceptance.progressed, false);
assert.equal(flow.requests.length, 2,
  "acceptance waiting must also reuse its open request");

const externalEvidence = fixture({ phase: "external", executionNeeded: false });
const externalWait = await quiet(() =>
  externalEvidence.runtime.proofAdvance("change-a"));
assert.equal(externalWait.status, "WAITING_EXTERNAL");
assert.equal(externalWait.stage, "external-evidence");
assert.deepEqual(externalWait.providers, ["external"]);

const unclassified = fixture({
  phase: "unclassified",
  executionNeeded: false,
  receiptOverrides: { acceptance: "valid" }
});
await assert.rejects(() => quiet(() =>
  unclassified.runtime.proofAdvance("change-a")),
/could not classify readiness/,
"an unclassified decision state fails instead of spinning");

flow.requests[1].status = "completed";
flow.setPhase("ready");
const passed = await quiet(() => flow.runtime.proofAdvance("change-a"));
assert.equal(passed.status, "PASS");
assert.equal(flow.counters().finalizations, 1);
const alreadyPassed = await quiet(() => flow.runtime.proofAdvance("change-a"));
assert.equal(alreadyPassed.status, "PASS");
assert.equal(alreadyPassed.reused, true);
assert.equal(flow.counters().finalizations, 1,
  "a fresh existing proof must not be finalized again");

flow.moveWorkspace("workspace-b");
const movedWorkspace = await quiet(() => flow.runtime.proofAdvance("change-a"));
assert.equal(movedWorkspace.status, "WAITING_EXTERNAL");
assert.equal(movedWorkspace.stage, "review");
assert.equal(flow.counters().executions, 2,
  "a proof whose audited artifacts are intact but whose workspace moved is not reused");
assert.equal(flow.counters().finalizations, 1,
  "the moved workspace must earn fresh authority before finalization");

// Receipts re-earned on an unchanged workspace (a 3.7.0 change re-reviewed
// after its retired review policy was upgraded) leave the retained proof
// binding old receipts. Advance must finalize a new proof, not reuse the old
// one forever.
let retainedProofCurrent = true;
const reEarned = fixture({ phase: "ready", executionNeeded: false,
  deliveryProofCurrent: () => retainedProofCurrent });
assert.equal((await quiet(() => reEarned.runtime.proofAdvance("change-a"))).status, "PASS");
assert.equal((await quiet(() => reEarned.runtime.proofAdvance("change-a"))).reused, true);
retainedProofCurrent = false;
const refinalized = await quiet(() => reEarned.runtime.proofAdvance("change-a"));
assert.equal(refinalized.status, "PASS");
assert.notEqual(refinalized.reused, true);
assert.equal(reEarned.counters().finalizations, 2,
  "a proof that no longer binds the current receipts is finalized again");

const rejected = fixture({
  requests: [{
    requestId: "review-rejected", type: "review", provider: "review",
    status: "rejected", workspaceHash: "workspace-a"
  }]
});
const rejectedResult = await quiet(() => rejected.runtime.proofAdvance("change-a"));
assert.equal(rejectedResult.status, "ACTION_REQUIRED");
assert.equal(rejectedResult.stage, "review-rejected");
assert.equal(rejectedResult.cursor.stage, "review-rejected");
assert.deepEqual(rejectedResult.cursor.requestIds, ["review-rejected"]);
assert.equal(rejected.requests.length, 1,
  "a rejected unchanged review must not create a doomed follow-up request");
// One unchanged repair cycle is a strategy change for the agent, never a
// user question: repetition counting belongs to the advance recovery ladder.
const rejectedAgain = await quiet(() => rejected.runtime.proofAdvance("change-a"));
assert.equal(rejectedAgain.status, "ACTION_REQUIRED");
assert.notEqual(rejectedAgain.route, "NO_PROGRESS_DECISION");
assert.equal(rejectedAgain.route, rejectedResult.route,
  "the no-progress cycle keeps the gate's own route");
assert.equal(rejectedAgain.progressed, false);
assert.equal(rejectedAgain.decision, undefined,
  "an unchanged coding repair cycle raises no user decision");
assert.equal(rejectedAgain.noProgress.reason, "NO_PROGRESS");
assert.equal(rejectedAgain.noProgress.progressFingerprint, rejectedAgain.progressFingerprint);
assert.equal(rejectedAgain.next[0].kind, "change-strategy");
assert.equal(rejectedAgain.next[0].unchanged, true);
assert.equal(rejectedAgain.next[0].progressFingerprint, rejectedAgain.progressFingerprint,
  "the strategy change carries the unchanged fingerprint the gate returned");
assert.ok(Array.isArray(rejectedAgain.next[0].findings),
  "the strategy change carries the findings the gate returned");
assert.deepEqual(rejectedAgain.cursor.next, rejectedAgain.next,
  "the durable cursor preserves the exact resume choices");
assert.equal(rejectedAgain.next[0].command,
  "cloop packet change-a --phase build",
  "an unchanged rejected review returns to Build with a different strategy");

// Two overlapping advances (issue #42): B decided to run proof from the cursor
// before A's failing pass; A's pass is not B's "no progress".
const overlapping = fixture({
  requests: [{
    requestId: "review-rejected", type: "review", provider: "review",
    status: "rejected", workspaceHash: "workspace-a"
  }]
});
const readByB = proofCursorToken({});
const passA = await quiet(() => overlapping.runtime.proofAdvance("change-a",
  { "cursor-token": proofCursorToken({}) }));
assert.equal(passA.status, "ACTION_REQUIRED");
const passB = await quiet(() => overlapping.runtime.proofAdvance("change-a",
  { "cursor-token": readByB }));
assert.equal(passB.status, "ACTION_REQUIRED",
  "a pass another process recorded after this decision is not a no-progress round");
assert.notEqual(passB.route, "NO_PROGRESS_DECISION");
const passC = await quiet(() => overlapping.runtime.proofAdvance("change-a",
  { "cursor-token": proofCursorToken(passB.cursor) }));
assert.equal(passC.progressed, false,
  "an unchanged rerun decided from the current cursor is still a no-progress round");
assert.equal(passC.next[0].kind, "change-strategy");

const failedReceipt = fixture({
  receiptOverrides: { review: "fail" },
  deliveredAiAttempts: [{
    digest: "attempt-failed", attempt: 1, workspaceHash: "review-subject-a",
    resultStatus: "fail", findings: [{
      id: "F-BLOCK", severity: "major", path: "src/app.mjs", line: 1,
      message: "repair this", claimIds: ["claim-a"],
      verificationCaseIds: ["CASE-A"]
    }]
  }],
  providerHashes: { review: "review-subject-a" }
});
const failedReceiptResult = await quiet(() =>
  failedReceipt.runtime.proofAdvance("change-a"));
assert.equal(failedReceiptResult.route, "AUTO_REPAIR");
assert.deepEqual(failedReceiptResult.repairBatch.findingIds, ["F-BLOCK"],
  "a real failed review receipt reaches the bounded repair route");
const failedReceiptAgain = await quiet(() =>
  failedReceipt.runtime.proofAdvance("change-a"));
assert.equal(failedReceiptAgain.status, "ACTION_REQUIRED",
  "a repeated failed receipt returns a strategy change against the stable review subject");
assert.equal(failedReceiptAgain.route, "AUTO_REPAIR");
assert.equal(failedReceiptAgain.progressed, false);
assert.equal(failedReceiptAgain.next[0].kind, "change-strategy");
assert.deepEqual(failedReceiptAgain.next[0].findingIds, ["F-BLOCK"],
  "the strategy change carries the findings the gate returned");
assert.equal(failedReceiptAgain.repairPlan.tasks.length, 1,
  "the no-progress repair preserves the claim-bound repair plan");
assert.deepEqual(failedReceiptAgain.cursor.repairPlan, failedReceiptAgain.repairPlan,
  "the durable cursor preserves the repair plan across process restarts");

const failedTestEvidence = fixture({
  executionNeeded: false,
  receiptOverrides: { test: "fail" }
});
const failedTestResult = await quiet(() =>
  failedTestEvidence.runtime.proofAdvance("change-a"));
assert.equal(failedTestResult.status, "ACTION_REQUIRED");
assert.equal(failedTestResult.route, "AUTO_REPAIR");
assert.equal(failedTestResult.stage, "evidence-failed");
assert.equal(failedTestResult.repairPlan.tasks[0].findingIds[0], "test:fail");
const failedTestAgain = await quiet(() =>
  failedTestEvidence.runtime.proofAdvance("change-a"));
assert.equal(failedTestAgain.status, "ACTION_REQUIRED");
assert.equal(failedTestAgain.route, "AUTO_REPAIR");
assert.equal(failedTestAgain.decision, undefined,
  "unchanged failed evidence never asks the user after one cycle");
assert.equal(failedTestAgain.progressed, false,
  "unchanged failed evidence asks for a different strategy instead of repeating an identical repair");
assert.equal(failedTestAgain.next[0].kind, "change-strategy");
assert.equal(failedTestAgain.next[0].command,
  "cloop packet change-a --phase build");

const productiveRepairs = fixture({
  receiptOverrides: { review: "fail" },
  deliveredAiAttempts: [{
    digest: "attempt-repairable", attempt: 1, workspaceHash: "workspace-a",
    resultStatus: "fail", findings: [{
      id: "F-PRODUCT", severity: "major", path: "src/app.mjs", line: 1,
      message: "repair this", claimIds: ["claim-a"],
      verificationCaseIds: ["CASE-A"]
    }]
  }]
});
const productiveFirst = await quiet(() =>
  productiveRepairs.runtime.proofAdvance("change-a"));
assert.equal(productiveFirst.status, "ACTION_REQUIRED");
assert.equal(productiveFirst.cursor.repairCycle, 1);
productiveRepairs.moveWorkspace("workspace-b");
const productiveSecond = await quiet(() =>
  productiveRepairs.runtime.proofAdvance("change-a"));
assert.equal(productiveSecond.status, "ACTION_REQUIRED");
assert.equal(productiveSecond.progressed, true);
assert.equal(productiveSecond.cursor.repairCycle, 2);
productiveRepairs.moveWorkspace("workspace-c");
const productiveThird = await quiet(() =>
  productiveRepairs.runtime.proofAdvance("change-a"));
assert.equal(productiveThird.status, "ACTION_REQUIRED");
assert.equal(productiveThird.progressed, true);
assert.equal(productiveThird.cursor.repairCycle, 3,
  "productive repairs continue without a fixed cycle limit");

const subjectRequest = fixture({
  requests: [{
    requestId: "review-subject-request", type: "review", provider: "review",
    status: "rejected", workspaceHash: "review-subject-a"
  }],
  providerHashes: { review: "review-subject-a" }
});
const subjectRequestResult = await quiet(() =>
  subjectRequest.runtime.proofAdvance("change-a"));
assert.equal(subjectRequestResult.stage, "review-rejected",
  "proof matches unscoped authority requests in the review-hash domain");

const blocked = fixture({ phase: "blocked" });
const blockedResult = await quiet(() => blocked.runtime.proofAdvance("change-a"));
assert.equal(blockedResult.status, "CONFIGURATION_ERROR");
assert.equal(blocked.counters().blocked, 1,
  "a real configuration blocker remains a blocked operation");
assert.equal(blocked.counters().executions, 0);

process.exitCode = 0;
const blockedCollection = fixture({ phase: "blocked" });
const blockedCollectionResult = await quiet(() =>
  blockedCollection.runtime.proofCollect("change-a"));
assert.equal(blockedCollectionResult.status, "CONFIGURATION_ERROR");
assert.equal(blockedCollection.counters().blocked, 1,
  "proof collect preserves a typed readiness stop without starting providers");
assert.equal(blockedCollection.counters().executions, 0);
process.exitCode = 0;

process.exitCode = 0;
const interrupted = fixture({ phase: "ready", failExecutionOnce: true });
await assert.rejects(
  quiet(() => interrupted.runtime.proofAdvance("change-a")),
  /simulated provider interruption/);
const indeterminate = await quiet(() =>
  interrupted.runtime.proofAdvance("change-a"));
assert.equal(indeterminate.status, "ACTION_REQUIRED");
assert.equal(indeterminate.stage, "execution-indeterminate");
assert.equal(interrupted.counters().executions, 0,
  "an interrupted reservation must not retry provider side effects automatically");
process.exitCode = 0;
const recovered = await quiet(() => interrupted.runtime.proofAdvance("change-a", {
  "retry-indeterminate": true,
  "decision-ref": "host:user-inspected-provider-side-effects"
}));
assert.equal(recovered.status, "PASS");
assert.equal(interrupted.counters().executions, 1,
  "an indeterminate run resumes only after an explicit durable decision reference");

for (const command of ["proofCollect", "proofExecute", "proofRun"]) {
  process.exitCode = 0;
  const lowerLevelInterrupted = fixture({ phase: "ready", failExecutionOnce: true });
  await assert.rejects(
    quiet(() => lowerLevelInterrupted.runtime[command]("change-a")),
    /simulated provider interruption/);
  const lowerLevelRecovery = await quiet(() =>
    lowerLevelInterrupted.runtime.proofAdvance("change-a"));
  assert.equal(lowerLevelRecovery.status, "ACTION_REQUIRED");
  assert.equal(lowerLevelRecovery.stage, "execution-indeterminate");
  assert.equal(lowerLevelInterrupted.counters().executions, 0,
    `a crashed retained ${command} command must reserve before execution and must not be retried automatically by proof advance`);
}

// A provider that ran to its end and failed is a result, not an interrupted
// run. When its configuration is then repaired (which does not move the
// workspace hash), advance runs it again without asking the user to inspect
// side effects; a consumer's change waited 13 hours on that question.
for (const command of ["proofAdvance", "proofCollect", "proofExecute", "proofRun"]) {
  process.exitCode = 0;
  let failing = true;
  const settled = fixture({ phase: "ready", runExecutionDag: async (_id, nodes) =>
    nodes.map((node) => ({ provider: node.provider, status: failing ? "fail" : "pass" })) });
  if (command === "proofAdvance" || command === "proofCollect")
    await assert.rejects(quiet(() => settled.runtime[command]("change-a")), /evidence collection failed: test:fail/);
  else await quiet(() => settled.runtime[command]("change-a"));
  failing = false;
  const next = await quiet(() => settled.runtime.proofAdvance("change-a"));
  assert.notEqual(next.stage, "execution-indeterminate", `${command}: a finished failure is not an interrupted run`);
  assert.equal(next.status, "PASS");
}
process.exitCode = 0;

const twiceInterrupted = fixture({ phase: "ready", failExecutionCount: 2 });
await assert.rejects(
  quiet(() => twiceInterrupted.runtime.proofAdvance("change-a")),
  /simulated provider interruption/);
await quiet(() => twiceInterrupted.runtime.proofAdvance("change-a"));
process.exitCode = 0;
await assert.rejects(quiet(() => twiceInterrupted.runtime.proofAdvance("change-a", {
  "retry-indeterminate": true,
  "decision-ref": "host:first-inspection"
})), /simulated provider interruption/);
await quiet(() => twiceInterrupted.runtime.proofAdvance("change-a"));
process.exitCode = 0;
await assert.rejects(quiet(() => twiceInterrupted.runtime.proofAdvance("change-a", {
  "retry-indeterminate": true,
  "decision-ref": "host:first-inspection"
})), /decision was already consumed/,
"one decision reference must not authorize repeated crash retries");
const secondRecovery = await quiet(() =>
  twiceInterrupted.runtime.proofAdvance("change-a", {
    "retry-indeterminate": true,
    "decision-ref": "host:second-inspection"
  }));
assert.equal(secondRecovery.status, "PASS");

const rejectedAcceptance = fixture({
  phase: "acceptance",
  requests: [{
    requestId: "acceptance-rejected", type: "acceptance", provider: "acceptance",
    status: "rejected", workspaceHash: "workspace-a"
  }]
});
const rejectedAcceptanceResult = await quiet(() =>
  rejectedAcceptance.runtime.proofAdvance("change-a"));
assert.equal(rejectedAcceptanceResult.status, "ACTION_REQUIRED");
assert.equal(rejectedAcceptanceResult.stage, "acceptance-rejected");
assert.equal(rejectedAcceptance.requests.length, 1,
  "a terminal acceptance outcome must not create another request automatically");

process.exitCode = 0;
const staleCompletedReview = fixture({
  executionNeeded: false,
  receiptOverrides: { review: "review-version-stale" },
  requests: [{
    requestId: "review-old-version", type: "review", provider: "review",
    status: "completed", workspaceHash: "workspace-a"
  }]
});
const staleCompletedResult = await quiet(() =>
  staleCompletedReview.runtime.proofAdvance("change-a"));
assert.equal(staleCompletedResult.status, "WAITING_EXTERNAL");
assert.equal(staleCompletedResult.stage, "review");
assert.equal(staleCompletedReview.requests.length, 2,
  "a completed request whose receipt protocol is stale must create one fresh request instead of being misclassified as a rejection");

process.exitCode = 0;
const failedProvider = fixture({
  phase: "ready",
  executionNeeded: false,
  receiptOverrides: { test: "fail" }
});
const failedProviderResult = await quiet(() =>
  failedProvider.runtime.proofAdvance("change-a"));
assert.equal(failedProviderResult.status, "ACTION_REQUIRED");
assert.equal(failedProviderResult.stage, "evidence-failed");
assert.equal(failedProvider.counters().executions, 0,
  "a known failed provider result must not be rerun in an automatic fix loop");

process.exitCode = 0;
const finalDeltaClosure = fixture({
  executionNeeded: false,
  providerHashes: { review: "review-provider-workspace" },
  deliveredAiAttempts: [
    { resultStatus: "pass" },
    { resultStatus: "fail" }
  ],
  closureResult: {
    closed: true,
    route: "REVIEW_ROUTE_COMPLETE",
    findingIds: ["F-FINAL"]
  }
});
const closedDeltaResult = await quiet(() =>
  finalDeltaClosure.runtime.proofAdvance("change-a"));
assert.equal(closedDeltaResult.status, "PASS");
assert.equal(finalDeltaClosure.counters().closures, 1);
assert.deepEqual(finalDeltaClosure.closureWorkspaceHashes(),
  ["review-provider-workspace"],
  "deterministic closure must bind the review provider hash, not the global workspace hash");
assert.equal(finalDeltaClosure.requests.length, 0,
  "current critical-case evidence closes the final AI delta without a third review request");

process.exitCode = 0;
const repairedProviderClosure = fixture({
  executionNeeded: false,
  providerHashes: { review: "review-provider-repaired" },
  deliveredAiAttempts: [
    { resultStatus: "fail", workspaceHash: "review-provider-base" },
    { resultStatus: "fail", workspaceHash: "workspace-a" }
  ],
  closureResult: { closed: false, route: "REVIEW_ROUTE_EXHAUSTED", findingIds: ["F-FINAL"] }
});
const repairedProviderResult = await quiet(() =>
  repairedProviderClosure.runtime.proofAdvance("change-a"));
assert.equal(repairedProviderResult.status, "WAITING_EXTERNAL",
  "closure availability compares the repaired provider subject with the final review, not the global hash");
assert.equal(repairedProviderClosure.requests.length, 1);

process.exitCode = 0;
// fail, pass, fail, then a repair: the passing wave the code moved past is
// free, so the repaired delta gets its closure review instead of a user stop.
const passBetweenFailures = fixture({
  executionNeeded: false,
  providerHashes: { review: "review-provider-repaired" },
  deliveredAiAttempts: [
    { resultStatus: "fail", workspaceHash: "review-provider-w1" },
    { resultStatus: "pass", workspaceHash: "review-provider-w2" },
    { resultStatus: "fail", workspaceHash: "review-provider-w3" }
  ],
  closureResult: { closed: false, route: "REVIEW_ROUTE_EXHAUSTED", findingIds: ["F-FINAL"] }
});
const passBetweenResult = await quiet(() => passBetweenFailures.runtime.proofAdvance("change-a"));
assert.equal(passBetweenResult.status, "WAITING_EXTERNAL",
  "fail/pass/fail then repair reviews the repaired delta instead of stopping the user");
assert.equal(passBetweenFailures.requests.length, 1);

process.exitCode = 0;
const unchangedProviderClosure = fixture({
  executionNeeded: false,
  providerHashes: { review: "review-provider-unchanged" },
  deliveredAiAttempts: [
    { resultStatus: "fail", workspaceHash: "review-provider-base" },
    { resultStatus: "fail", workspaceHash: "review-provider-unchanged" }
  ],
  closureResult: { closed: false, route: "REVIEW_ROUTE_EXHAUSTED", findingIds: ["F-FINAL"] }
});
const unchangedProviderResult = await quiet(() =>
  unchangedProviderClosure.runtime.proofAdvance("change-a"));
assert.equal(unchangedProviderResult.status, "NEEDS_USER_DECISION",
  "a different global hash never grants another wave for an unchanged review subject");
assert.equal(unchangedProviderClosure.requests.length, 0);

process.exitCode = 0;
const unmappedDelta = fixture({
  executionNeeded: false,
  deliveredAiAttempts: [
    { resultStatus: "fail" },
    { resultStatus: "fail" }
  ],
  closureResult: {
    closed: false,
    route: "AUTO_REPAIR",
    reason: "finding is not yet bound to a passing critical case"
  }
});
const unmappedDeltaResult = await quiet(() =>
  unmappedDelta.runtime.proofAdvance("change-a"));
assert.equal(unmappedDeltaResult.status, "ACTION_REQUIRED");
assert.equal(unmappedDeltaResult.route, "AUTO_REPAIR");
assert.equal(unmappedDelta.requests.length, 0,
  "an unproven final fix returns to Build without asking the user or dispatching another reviewer");

process.exitCode = 0;
const singleDocument = fixture();
const capturedResult = await captured(() =>
  singleDocument.runtime.proofAdvance("change-a"));
assert.deepEqual(JSON.parse(capturedResult.output), capturedResult.result,
  "proof advance stdout must be exactly one parseable JSON document");
assert.ok(Buffer.byteLength(capturedResult.output) < 8_192,
  "proof advance output must fit in a compact host-control response");

const hugeAuthority = fixture({
  executionNeeded: false,
  requests: [{
    requestId: "review-large-packet",
    type: "review",
    provider: "review",
    status: "requested",
    workspaceHash: "workspace-a",
    packetDigest: "a".repeat(64),
    packet: { payload: "x".repeat(64_000) }
  }]
});
const compactAuthority = await captured(() =>
  hugeAuthority.runtime.proofAdvance("change-a"));
const compactDocument = JSON.parse(compactAuthority.output);
assert.ok(Buffer.byteLength(compactAuthority.output) < 8_192,
  "proof advance must not echo full authority packets");
assert.equal(compactDocument.requests[0].packet, undefined);
assert.equal(compactDocument.requests[0].packetDigest, "a".repeat(64));
assert.match(compactDocument.requests[0].packetCommand, /authority status/);

const receiptFixture = mkdtempSync(join(tmpdir(), "proof-advance-receipt-"));
try {
  const staleFailedReceiptPath = join(receiptFixture, "review.json");
  writeFileSync(staleFailedReceiptPath, `${JSON.stringify({
    providerProtocolVersion: "1",
    reviewProtocolVersion: "1",
    contractFingerprint: "contract-a",
    provider: "review",
    status: "fail",
    workspaceHash: "workspace-before-correction",
    review: { findings: { unresolvedBlockers: 4 } }
  })}\n`);
  const validity = createReceiptValidity({
    evidenceVault: receiptFixture,
    providerProtocolVersion: "1",
    adapterProtocolVersion: "1",
    reviewProtocolVersion: "1",
    acceptanceProtocolVersion: "1",
    receiptPath: () => staleFailedReceiptPath,
    readJson: (path) => JSON.parse(readFileSync(path, "utf8")),
    receiptPrototypeEvidence: () => false,
    contractFingerprint: () => "contract-a",
    providerConfig: () => ({ adapter: "external" }),
    providerCapability: () => "review",
    reviewProvenanceResult: () => ({ complete: true, independent: true, diverse: true }),
    reviewPolicy: () => ({ independence: "required", diversity: "preferred" }),
    reviewAttemptByDigest: () => null,
    reviewAttemptIsValid: () => true,
    resolvedAcceptance: () => ({}),
    claimsForProvider: () => [],
    stableHash: (value) => JSON.stringify(value),
    adapterFingerprint: () => "adapter",
    providerWorkspaceHash: () => "workspace-after-correction",
    providerInputIdentity: () => ({ mode: "workspace", fingerprint: "inputs" }),
    validateArtifact: () => true,
    relevantHash: () => "workspace-after-correction"
  }).receiptValidity("change-a", "review", "workspace-after-correction");
  assert.equal(validity.validity, "stale",
    "a failed review from the pre-correction workspace must become stale before its blockers are considered");
} finally {
  rmSync(receiptFixture, { recursive: true, force: true });
}

process.exitCode = 0;

console.log("proof advance tests (part 1): PASS");
