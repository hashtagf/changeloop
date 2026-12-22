// Split from advance-runtime.test.mjs (file-size ceiling); the fixture is shared.
import assert from "node:assert/strict";
import test from "node:test";
import { createAdvanceRuntime } from "../runtime/workflow/advance/advance-runtime.mjs";
import { envelopeContextFiles, noProgressOutput } from "../runtime/workflow/advance/advance-envelope.mjs";
import { coordinatorAction } from "../runtime/workflow/advance/advance-actions.mjs";
import { advanceRuntimeDeps } from "./fixtures/runtime-deps.mjs";
import {
  feedbackSnapshotValue, operationCauseCoverage, reviewRepairIntervals, intervalDuration
} from "../runtime/observability/feedback-runtime.mjs";
import { stableHash, base } from "./fixtures/advance-runtime-fixture.mjs";

test("advance --through converts prepare and Land failures without rejecting", async () => {
  const preparing = { status: "change" };
  const prepareRuntime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => preparing,
    prepareBuild: async () => { throw new Error("root sandbox unavailable"); },
    agentDispatchValue: () => ({ action: "build-complete" }),
    relevantHash: () => "workspace-a", deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }), readJson: () => ({}),
    proofAdvancePath: () => "/proof.json", stableHash
  }));
  const prepare = await prepareRuntime.advanceThrough("change-a", "archived");
  assert.equal(prepare.action, "REPAIR");
  assert.equal(prepare.legacyAction, "REPAIR_BUILD_RUNTIME");
  assert.equal(prepare.reason, "root sandbox unavailable");
  assert.equal(prepare.resume,
    "cloop advance change-a --through archived");

  const landing = { status: "proven" };
  const landRuntime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => landing,
    agentDispatchValue: () => ({ action: "build-complete" }),
    relevantHash: () => "workspace-a", deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }),
    readJson: () => ({ status: "PASS", workspaceHash: "workspace-a" }),
    proofAdvancePath: () => "/proof.json", stableHash,
    hasLandGrant: () => true,
    runLand: async () => { throw new Error("land conflict route"); }
  }));
  const land = await landRuntime.advanceThrough("change-a", "archived");
  assert.equal(land.action, "REPAIR");
  assert.equal(land.legacyAction, "REPAIR_LAND_RUNTIME");
  assert.equal(land.reason, "land conflict route");
  // Land's fallback is the Land route itself, never the internal `land check`.
  assert.equal(land.command, "cloop advance change-a --through archived");
  assert.doesNotMatch(JSON.stringify(land), /land check/);
});

// 2026-11-16: a stopped Land left the session under Land rules for 12 hours.
test("a Land that stops before applying returns the session to prove", async () => {
  for (const [label, after, last] of [["still proven", "proven", "prove"],
    ["mid-apply", "applied", "land"]]) {
    const state = { status: "proven" };
    const phases = [];
    const runtime = createAdvanceRuntime(advanceRuntimeDeps({
      loadRuntime: () => state,
      agentDispatchValue: () => ({ action: "build-complete" }),
      relevantHash: () => "workspace-a", deliveredAiAttempts: () => [],
      authorityStatusValue: () => ({ requests: [] }),
      readJson: () => ({ status: "PASS", workspaceHash: "workspace-a" }),
      proofAdvancePath: () => "/proof.json", stableHash,
      hasLandGrant: () => true,
      recordPhase: (_id, phase) => phases.push(phase),
      runLand: async () => { state.status = after; throw new Error("target edited outside the sandbox"); }
    }));
    const value = await runtime.advanceThrough("change-a", "archived");
    assert.equal(value.action, "REPAIR", label);
    assert(phases.includes("land"), `${label}: Land was entered`);
    assert.equal(phases.at(-1), last, label);
  }
});

test("advance convergence follows semantic progress beyond 32 proof runs", async () => {
  const state = { status: "building", revision: 0 };
  let proofRuns = 0;
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => state,
    agentDispatchValue: () => ({ action: "build-complete" }),
    relevantHash: () => `workspace-${state.revision}`,
    deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }),
    readJson: () => ({}), proofAdvancePath: () => "/proof.json", stableHash,
    runProof: async () => {
      proofRuns += 1;
      state.revision += 1;
      if (proofRuns === 40) state.status = "proven";
      return { progressed: true, completed: proofRuns === 40 };
    }
  }));
  const value = await runtime.advanceThrough("change-a", "proven");
  assert.equal(value.action, "DONE");
  assert.equal(value.reached, "proven");
  assert.equal(proofRuns, 40);
});

test("advance convergence stops only after repeated unchanged automation", async () => {
  const state = { status: "building", revision: 1 };
  let proofRuns = 0;
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => state,
    agentDispatchValue: () => ({ action: "build-complete" }),
    relevantHash: () => "workspace-a", deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }), readJson: () => ({}),
    proofAdvancePath: () => "/proof.json", stableHash,
    runProof: async () => {
      proofRuns += 1;
      return { progressed: false, issues: ["provider 'test' has no command in execution.yaml"],
        next: [{ reason: "wire the test provider", command: "cloop evidence init change-a --write" }] };
    }
  }));
  const value = await runtime.advanceThrough("change-a", "proven");
  // Unchanged automation hands the stuck step to the agent with what it
  // returned; repeated rounds stay agent repair (the ladder changes strategy).
  assert.equal(value.action, "REPAIR");
  assert.equal(value.owner, "agent");
  assert.equal(value.boundary, "repeated-no-progress");
  assert.equal(value.recovery.type, "HANDOFF");
  assert.match(value.reason, /RUN_PROOF/);
  assert.equal(value.command, undefined, "no constant inspect-only route");
  assert.match(value.instruction, /provider 'test' has no command in execution\.yaml/);
  assert.match(value.instruction, /wire the test provider/);
  assert.match(value.step.output, /no command in execution\.yaml/);
  assert.doesNotMatch(value.instruction, /cloop evidence init/,
    "a primitive the step named is routed through advance");
  assert.equal(proofRuns, 2);
});

test("unchanged-step output is one bounded actionable line", () => {
  assert.equal(noProgressOutput(null), "");
  assert.equal(noProgressOutput({ reason: " r ", issues: ["a", { message: "b" }],
    next: [{ reason: "c", command: "x" }, { command: "y" }, {}] }), "r; a; b; c (x); next (y)");
  const clipped = noProgressOutput({ issues: ["z".repeat(5000)] });
  assert.ok(clipped.length <= 2000);
  assert.match(clipped, /… \[truncated \d+ chars\]$/, "a cut reason says it was cut");
});

test("a weak host can finish by reading one action and calling its resume", async () => {
  const state = { status: "building", workspace: { path: "/tmp/change" } };
  let edited = false;
  let landGranted = false;
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => state,
    agentDispatchValue: () => edited
      ? { action: "build-complete" }
      : { action: "run-in-session", task: { taskId: "T001" } },
    agentPlanValue: () => ({
      tasks: [{
        id: "T001", text: "Implement bounded behavior — verify: `npm test`",
        paths: ["src/**", "test/**"], repository: "root"
      }]
    }),
    relevantHash: () => "workspace-a",
    deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }),
    readJson: () => state.status === "proven"
      ? { status: "PASS", workspaceHash: "workspace-a" } : {},
    proofAdvancePath: () => "/proof.json", stableHash,
    hasLandGrant: () => landGranted,
    authorizeLand: async () => { landGranted = true; },
    runProof: async () => { state.status = "proven"; return { progressed: true }; },
    runLand: async () => { state.status = "archived"; }
  }));
  const first = await runtime.advanceThrough("change-a", "archived");
  assert.equal(first.action, "EDIT");
  assert.deepEqual(first.allowedPaths, ["src/**", "test/**"]);
  assert.deepEqual(first.verification, ["npm test"]);
  assert.equal(first.resume, "cloop advance change-a --through archived");
  assert.ok(JSON.stringify(first).length < 8192, "action stays within the bounded host context");
  edited = true;
  const second = await runtime.advanceThrough("change-a", "archived");
  assert.equal(second.action, "DONE");
  assert.equal(second.reached, "archived");
});

test("feedback classifies observed review repair without inventing wait", () => {
  const operations = [{
    version: 3, operation: "proof-advance", status: "completed",
    startedAt: "2026-09-03T06:10:51.110Z"
  }];
  const attempts = [
    {
      status: "completed", resultStatus: "fail", digest: "review-a",
      timestamp: "2026-09-03T05:31:14.991Z",
      completedAt: "2026-09-03T05:40:00.506Z", workspaceHash: "workspace-a",
      findings: [{ id: "F1", severity: "major" }]
    },
    {
      status: "completed", resultStatus: "fail", digest: "review-b",
      timestamp: "2026-09-03T06:14:12.373Z",
      completedAt: "2026-09-03T06:19:28.083Z", workspaceHash: "workspace-b",
      findings: []
    }
  ];
  const intervals = reviewRepairIntervals(operations, attempts);
  assert.equal(intervals.length, 1);
  assert.equal(intervals[0].durationMs, 1_850_604);
  assert.match(intervals[0].basis, /later-changed-workspace/);

  const snapshot = feedbackSnapshotValue({
    changeId: "change-a",
    metrics: {
      unattributedWaitMs: 2_000_000, humanWaitMs: null,
      evidenceObservationGroups: [{
        commandExecutionId: "exec-1", providers: ["test", "compatibility"],
        independent: false
      }]
    },
    operations,
    reviewAttempts: attempts,
    nextAction: { action: "RUN_PROOF" }
  });
  assert.equal(snapshot.timing.repairMs, 1_850_604);
  assert.equal(snapshot.timing.humanWaitMs, null);
  assert.equal(snapshot.timing.unattributedMs, 149_396);
  assert.equal(snapshot.evidenceObservationGroups[0].independent, false);
});

test("feedback derives repair on advance and excludes resumes after the next review", () => {
  const attempts = [
    { status: "completed", resultStatus: "fail", digest: "a", workspaceHash: "a",
      completedAt: "2026-09-11T00:00:00Z", findings: [{ id: "F1", severity: "major" }] },
    { status: "completed", resultStatus: "pass", workspaceHash: "b",
      timestamp: "2026-09-11T00:05:00Z" }
  ];
  const operation = { operation: "advance", startedAt: "2026-09-11T00:03:00Z" };
  const intervals = reviewRepairIntervals([operation], attempts);
  assert.equal(intervals.length, 1);
  assert.equal(intervals[0].durationMs, 180000);
  assert.deepEqual(reviewRepairIntervals([
    { ...operation, startedAt: "2026-09-11T00:06:00Z" }
  ], attempts), []);
  const snapshot = feedbackSnapshotValue({ changeId: "a", metrics: {},
    operations: [operation], reviewAttempts: attempts });
  assert.equal(snapshot.timing.repairTimingAvailability, "derived");
  const overlapped = feedbackSnapshotValue({ changeId: "a", operations: [operation],
    reviewAttempts: attempts, metrics: {
      unattributedWaitMs: 600000, humanWaitMs: 60000,
      humanWaitSpans: [{ from: "2026-09-11T00:01:00Z", to: "2026-09-11T00:02:00Z" }]
    } });
  assert.equal(overlapped.timing.unattributedMs, 420000,
    "human wait inside repair is subtracted only once");
  const activeOverlap = feedbackSnapshotValue({ changeId: "a",
    operations: [operation, { operation: "exec", startedAt: "2026-09-11T00:01:00Z",
      finishedAt: "2026-09-11T00:02:00Z" }], reviewAttempts: attempts,
    metrics: { unattributedWaitMs: 600000 } });
  assert.equal(activeOverlap.timing.unattributedMs, 480000,
    "repair overlapping an observed operation is not subtracted from idle twice");
  const legacy = feedbackSnapshotValue({ changeId: "a", operations: [operation],
    reviewAttempts: attempts, metrics: { unattributedWaitMs: 600000, humanWaitMs: 60000 } });
  assert.equal(legacy.timing.unattributedMs, null,
    "legacy totals cannot establish overlap without boundaries");
});

test("timing unions duplicate and overlapping intervals without inventing measurements", () => {
  const row = (from, to) => ({ from: `2026-09-11T00:00:${from}Z`, to: `2026-09-11T00:00:${to}Z` });
  assert.equal(intervalDuration([row("00", "10"), row("05", "15"),
    row("00", "10"), row("20", "25")]), 20000);
  assert.equal(intervalDuration([row("00", "00")]), 0);
  assert.equal(intervalDuration([{ from: "invalid", to: null }]), null);
});

test("feedback keeps missing timing unknown and retains measured zero", () => {
  const snapshot = (reviewAttempts) => feedbackSnapshotValue({
    changeId: "change-a", metrics: {}, reviewAttempts
  }).timing;
  assert.equal(snapshot([]).reviewerExecutionMs, null);
  assert.equal(snapshot([]).repairMs, null);
  assert.equal(snapshot([{ timestamp: "invalid" }]).reviewerExecutionMs, null);
  const measured = { timestamp: "2026-09-05T00:00:00Z",
    completedAt: "2026-09-05T00:00:00Z" };
  assert.equal(snapshot([measured]).reviewerExecutionMs, 0);
  assert.equal(snapshot([measured]).reviewerTimingAvailability, "complete");
  assert.equal(snapshot([measured, {}]).reviewerTimingAvailability, "partial");
});

test("feedback keeps legacy blocker cause explicitly unavailable", () => {
  assert.deepEqual(operationCauseCoverage([
    { version: 2, status: "blocked" },
    { version: 3, status: "blocked", blocker: { code: "budget-exhausted" } },
    { version: 3, status: "failed" }
  ]), { blocked: 2, typed: 1, legacyUnavailable: 1, untypedCurrent: 0 });
});

// S1: the agent issues only `change start` and `advance`; the harness performs
// the wiring, sync, and configured-review primitives it used to hand back.
function selfDrivingRuntime(overrides = {}) {
  const state = { status: "building", workspace: { path: "/tmp/change" } };
  const calls = [];
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => state,
    agentDispatchValue: () => ({ action: "build-complete" }),
    relevantHash: () => "workspace-a",
    deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }),
    readJson: () => state.status === "proven" ? { status: "PASS", workspaceHash: "workspace-a" } : {},
    proofAdvancePath: () => "/proof.json",
    stableHash,
    runProof: async () => { calls.push("proof"); state.status = "proven"; return { completed: true }; },
    ...overrides(state, calls)
  }));
  return { state, calls, runtime };
}

test("automatic review accepts only an exact harness-generated authority run route", async () => {
  const { automaticReviewRun } = await import("../runtime/workflow/advance/advance-recovery.mjs");
  assert.deepEqual(automaticReviewRun("change-a",
    "cloop authority run change-a --request review-1 --subject-actor implementation-agent"),
  { request: "review-1", "subject-actor": "implementation-agent" });
  for (const route of [
    "cloop authority run change-a --request review-1 --subject-actor <original-implementer>",
    "cloop authority run change-a --request review-1 --subject-actor x --main-session-model <model>",
    "cloop authority run other --request review-1 --subject-actor x",
    "cloop authority run change-a --request review-1",
    "cloop authority status change-a --request review-1 --template",
    "cloop authority run change-a --request r1 --subject-actor x; rm -rf /"
  ]) assert.equal(automaticReviewRun("change-a", route), null, route);
});

test("advance wires detected evidence itself, then proves without an agent command", async () => {
  let wired = 0;
  const { runtime, calls } = selfDrivingRuntime(() => ({
    proofReadinessValue: () => wired ? { status: "READY", workspaceHash: "workspace-a", next: [] } : {
      status: "NEEDS_USER_DECISION", workspaceHash: "workspace-a",
      authorityPreflight: { status: "READY" },
      next: [{ provider: "test", kind: "user-decision",
        wiring: { kind: "configure-provider", command: "cloop evidence init change-a --write" },
        decision: { kind: "external-evidence", summary: "wire test", options: [] } }]
    },
    wireEvidence: async (id, wiring) => { wired += 1; assert.deepEqual(wiring.providers, ["test"]); }
  }));
  const value = await runtime.advanceThrough("change-a", "proven");
  assert.equal(value.action, "DONE");
  assert.equal(value.reached, "proven");
  assert.equal(wired, 1);
  assert.deepEqual(calls, ["proof"]);
});

test("wiring that does not clear the gap falls back to the evidence decision once", async () => {
  let wired = 0;
  const { runtime, calls } = selfDrivingRuntime(() => ({
    proofReadinessValue: () => ({
      status: "NEEDS_USER_DECISION", workspaceHash: "workspace-a",
      next: [{ provider: "test", wiring: { kind: "configure-provider" },
        decision: { kind: "external-evidence", summary: "Provider 'test' needs evidence", options: [] } }]
    }),
    wireEvidence: async () => { wired += 1; }
  }));
  const value = await runtime.advanceThrough("change-a", "proven");
  assert.equal(value.action, "ASK_USER");
  assert.equal(value.decision.kind, "external-evidence");
  assert.equal(wired, 1);
  assert.deepEqual(calls, []);
  // The Build target never performs Prove-side wiring.
  const build = await runtime.advanceThrough("change-a", "build");
  assert.equal(build.reached, "build");
  assert.equal(wired, 1);
});

test("advance runs an agent-runnable configured reviewer inline and keeps placeholders a handoff", async () => {
  const request = { requestId: "review-1", type: "review", status: "requested" };
  const reviews = [];
  const { runtime, calls } = selfDrivingRuntime(() => ({
    authorityStatusValue: () => ({ requests: request.status === "requested" ? [request] : [] }),
    authorityNext: () => [{ requestId: "review-1",
      command: "cloop authority run change-a --request review-1 --subject-actor implementation-agent" }],
    runReview: async (id, flags) => { reviews.push([id, flags]); request.status = "completed"; }
  }));
  const value = await runtime.advanceThrough("change-a", "proven");
  assert.equal(value.reached, "proven");
  assert.deepEqual(reviews, [["change-a", { request: "review-1", "subject-actor": "implementation-agent" }]]);
  assert.deepEqual(calls, ["proof"]);

  const fallback = { requestId: "review-2", type: "review", status: "requested" };
  const handoff = selfDrivingRuntime(() => ({
    authorityStatusValue: () => ({ requests: [fallback] }),
    authorityNext: () => [{ requestId: "review-2",
      command: "cloop authority run change-a --request review-2 --subject-actor x --main-session-model <model>" }],
    runReview: async () => { throw new Error("placeholder routes must not run"); }
  }));
  const stopped = await handoff.runtime.advanceThrough("change-a", "proven");
  assert.equal(stopped.action, "RUN_EXTERNAL");
  assert.equal(stopped.legacyAction, "RUN_CONFIGURED_REVIEW");
  assert.equal(stopped.automaticReview, undefined);
});

test("a reviewer run that changes nothing stops at the no-progress boundary", async () => {
  const request = { requestId: "review-1", type: "review", status: "requested" };
  let runs = 0;
  const { runtime } = selfDrivingRuntime(() => ({
    authorityStatusValue: () => ({ requests: [request] }),
    authorityNext: () => [{ requestId: "review-1",
      command: "cloop authority run change-a --request review-1 --subject-actor implementation-agent" }],
    runReview: async () => { runs += 1; }
  }));
  const value = await runtime.advanceThrough("change-a", "proven");
  assert.equal(value.boundary, "repeated-no-progress");
  assert.equal(runs, 2);
});

test("a proven change with a revised agreement is synchronized by advance itself", async () => {
  const synced = [];
  const { runtime } = selfDrivingRuntime((state) => {
    state.status = "proven";
    return { synchronizeAgreement: async (id) => { synced.push(id); return true; } };
  });
  await runtime.advanceThrough("change-a", "proven");
  assert.deepEqual(synced, ["change-a"]);
});

test("a rapid two-task EDIT names the files to open: packet, existing task paths, new files", async (t) => {
  const { mkdtempSync, mkdirSync, rmSync, writeFileSync, existsSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join, isAbsolute } = await import("node:path");
  const root = mkdtempSync(join(tmpdir(), "advance-context-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const packet = join(root, "openspec", "changes", "change-a");
  const workspace = join(root, "box");
  mkdirSync(packet, { recursive: true });
  mkdirSync(join(workspace, "src"), { recursive: true });
  writeFileSync(join(packet, "proposal.md"), "# Proposal\n");
  writeFileSync(join(packet, "tasks.md"), "- [ ] **T001** a\n- [ ] **T002** b\n");
  writeFileSync(join(workspace, "src", "a.js"), "");
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => ({ status: "building", workspace: { path: workspace } }),
    changePath: () => packet,
    agentDispatchValue: () => ({ action: "run-in-session", reason: "one repository" }),
    agentPlanValue: () => ({ groups: [["T001"], ["T002"]], tasks: [
      { id: "T001", text: "Edit a — verify: `true`", repository: "root", paths: ["src/a.js"] },
      { id: "T002", text: "Add b — verify: `true`", repository: "root", paths: ["src/b.js", "src/**"] }
    ] }),
    relevantHash: () => "workspace-a", deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }),
    readJson: () => ({}), proofAdvancePath: () => "/proof.json", stableHash,
    output: () => {}
  }));
  const value = await runtime.advanceThrough("change-a", "build");
  assert.equal(value.action, "EDIT", JSON.stringify(value));
  assert.deepEqual(value.tasks.map((task) => task.id), ["T001", "T002"]);
  assert.deepEqual(value.contextFiles, [
    join(packet, "proposal.md"), join(packet, "tasks.md"), join(workspace, "src", "a.js")]);
  assert.ok(value.contextFiles.every((file) => isAbsolute(file) && existsSync(file)));
  assert.ok(!value.contextFiles.some((file) => file.includes(`${join("change-a", "specs")}`)));
  assert.deepEqual(value.newFiles, [join(workspace, "src", "b.js")]);
  assert.deepEqual(value.contextScope, { paths: "absolute", specs: "none" });
  // Existing fields stay.
  assert.deepEqual(value.allowedPaths, ["src/a.js", "src/b.js", "src/**"]);
});

// Submodule smoke: lib's T001 passed and was ticked in the isolated ledger,
// but the EDIT for root's T002 pointed at the main checkout's unticked
// tasks.md and named only the root workspace, so the agent concluded lib was
// never built. The envelope now reads the live ledger and names finished
// dependency work and where it lives.
test("an EDIT names the live ledger and the completed dependency's workspace", async (t) => {
  const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const root = mkdtempSync(join(tmpdir(), "advance-completed-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const packet = join(root, "openspec", "changes", "change-a");
  const box = join(root, "box");
  const ledger = join(box, "openspec", "changes", "change-a");
  const libBox = join(root, "lib-box");
  for (const dir of [packet, ledger, libBox]) mkdirSync(dir, { recursive: true });
  writeFileSync(join(packet, "proposal.md"), "# Proposal\n");
  writeFileSync(join(packet, "tasks.md"), "- [ ] **T001** lib\n- [ ] **T002** app\n");
  writeFileSync(join(ledger, "tasks.md"), "- [x] **T001** lib\n- [ ] **T002** app\n");
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => ({ status: "building", workspace: { mode: "copy", path: box },
      repositories: { lib: { path: libBox } } }),
    changePath: () => packet,
    agentDispatchValue: () => ({ action: "run-in-session", reason: "one repository" }),
    agentPlanValue: () => ({
      groups: [["T002"]],
      tasks: [{ id: "T002", text: "app — verify: `npm test`", repository: "root",
        paths: ["main.js"], dependsOn: ["T001"] }],
      graph: { nodes: [
        { id: "task:T001", kind: "task", repository: "lib", dependsOn: [] },
        { id: "task:T002", kind: "task", repository: "root", dependsOn: ["task:T001"] }
      ] }
    }),
    relevantHash: () => "workspace-a", deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }),
    readJson: () => ({}), proofAdvancePath: () => "/proof.json", stableHash,
    output: () => {}
  }));
  const value = await runtime.advanceThrough("change-a", "build");
  assert.equal(value.action, "EDIT", JSON.stringify(value));
  assert.deepEqual(value.workspaces, { root: box });
  assert.deepEqual(value.completed, [{ id: "T001", repository: "lib", workspace: libBox }]);
  assert.ok(value.contextFiles.includes(join(ledger, "tasks.md")));
  assert.ok(!value.contextFiles.includes(join(packet, "tasks.md")));
  assert.ok(value.contextFiles.includes(join(packet, "proposal.md")));
});

test("envelope context keeps only files inside the workspace or repository bases", async (t) => {
  const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const root = mkdtempSync(join(tmpdir(), "advance-context-bound-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const packet = join(root, "packet");
  const workspace = join(root, "box");
  const service = join(root, "service");
  const outside = join(root, "secret.txt");
  for (const dir of [packet, join(workspace, "src"), service]) mkdirSync(dir, { recursive: true });
  writeFileSync(join(workspace, "src", "a.js"), "");
  writeFileSync(join(service, "b.js"), "");
  writeFileSync(outside, "");
  const value = envelopeContextFiles({
    packetDir: packet,
    state: { workspace: { path: workspace }, repositories: { service: { path: service } } },
    tasks: [{ repository: "service", allowedPaths: ["b.js", "../box/src/a.js", "../secret.txt"] }],
    // Repair-node paths: relative, absolute inside, absolute outside, escaping.
    paths: ["src/a.js", join(service, "b.js"), outside, "../secret.txt", "/etc/passwd", "src/new.js"]
  });
  assert.deepEqual(value.contextFiles, [join(service, "b.js"), join(workspace, "src", "a.js")]);
  assert.deepEqual(value.newFiles, [join(workspace, "src", "new.js")]);
  assert.ok(![...value.contextFiles, ...value.newFiles].some((file) =>
    file === outside || file === "/etc/passwd"));
});

// A bound prototype is read-only context for the work it constrains.
async function prototypePacket(t, { withBinding = true, excludes = null } = {}) {
  const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const root = mkdtempSync(join(tmpdir(), "advance-context-prototype-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const packet = join(root, "packet");
  const workspace = join(root, "box");
  mkdirSync(join(workspace, "src"), { recursive: true });
  mkdirSync(join(packet, "prototype"), { recursive: true });
  writeFileSync(join(packet, "proposal.md"), "# Proposal\n");
  writeFileSync(join(workspace, "src", "board.js"), "");
  if (withBinding) {
    writeFileSync(join(packet, "prototype", "board.html"), "<main></main>\n");
    writeFileSync(join(packet, "prototype", "binding.json"), JSON.stringify({
      version: 1, file: "prototype/board.html", sha256: "x", mode: "strict",
      requirements: ["board"], claims: ["board-renders"], tasks: ["T001"],
      ...(excludes ? { excludes } : {})
    }));
  }
  return { packet, workspace, file: join(packet, "prototype", "board.html"),
    record: join(packet, "prototype", "binding.json") };
}

test("a task covering a bound requirement opens the prototype without gaining write scope", async (t) => {
  const { packet, workspace, file } = await prototypePacket(t);
  const task = { id: "T001", allowedPaths: ["src/board.js"] };
  const value = envelopeContextFiles({ packetDir: packet, state: { workspace: { path: workspace } }, tasks: [task] });
  assert.ok(value.contextFiles.includes(file));
  assert.deepEqual(task.allowedPaths, ["src/board.js"]);
  assert.ok(!value.newFiles.includes(file));
});

test("a binding that excludes prototype elements is opened with the prototype", async (t) => {
  const plain = await prototypePacket(t);
  const task = { id: "T001", allowedPaths: ["src/board.js"] };
  assert.ok(!envelopeContextFiles({ packetDir: plain.packet, state: { workspace: { path: plain.workspace } },
    tasks: [task] }).contextFiles.includes(plain.record));
  const { packet, workspace, record } = await prototypePacket(t, { excludes: ["BETA banner: legal forbids it"] });
  const value = envelopeContextFiles({ packetDir: packet, state: { workspace: { path: workspace } }, tasks: [task] });
  assert.ok(value.contextFiles.includes(record));
  assert.ok(!value.newFiles.includes(record));
});

test("a task outside the prototype's requirements does not open it", async (t) => {
  const { packet, workspace, file } = await prototypePacket(t);
  const value = envelopeContextFiles({ packetDir: packet, state: { workspace: { path: workspace } },
    tasks: [{ id: "T002", allowedPaths: ["src/board.js"] }] });
  assert.ok(!value.contextFiles.includes(file));
});

test("repair on a bound claim opens the prototype", async (t) => {
  const { packet, workspace, file } = await prototypePacket(t);
  const state = { workspace: { path: workspace } };
  assert.ok(envelopeContextFiles({ packetDir: packet, state, repairClaims: ["board-renders"] })
    .contextFiles.includes(file));
  assert.ok(!envelopeContextFiles({ packetDir: packet, state, repairClaims: ["export-csv"] })
    .contextFiles.includes(file));
});

test("a change without a prototype keeps the previous context exactly", async (t) => {
  const { join } = await import("node:path");
  const { packet, workspace } = await prototypePacket(t, { withBinding: false });
  const value = envelopeContextFiles({ packetDir: packet, state: { workspace: { path: workspace } },
    tasks: [{ id: "T001", allowedPaths: ["src/board.js"] }] });
  assert.deepEqual(value.contextFiles, [join(packet, "proposal.md"), join(workspace, "src", "board.js")]);
});

// A Build EDIT names skills from typed change data and the project's
// installed skills; prose and missing skills select nothing.
async function skillEdit(t, {
  workType, riskSignals = [], proposal = "# Proposal\n", skills = [],
  dispatch = { action: "run-in-session", reason: "one repository" }, root: withRoot = true,
  claims = {}
}) {
  // A ledger line links one claim per scenario: "a [claims:x,y] — verify: ...".
  const linked = (id) => claims[id] ? ` [claims:${Array.from({ length: claims[id] },
    (_, index) => `${id}-c${index}`).join(",")}]` : "";
  const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const root = mkdtempSync(join(tmpdir(), "advance-skills-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const packet = join(root, "openspec", "changes", "change-a");
  mkdirSync(packet, { recursive: true });
  writeFileSync(join(packet, "proposal.md"), proposal);
  writeFileSync(join(packet, "design.md"), `# Design\n\n## Work type\n\n${workType}\n`);
  writeFileSync(join(packet, "tasks.md"), "- [ ] **T001** a\n- [ ] **T002** b\n");
  for (const name of skills) {
    mkdirSync(join(root, ".claude", "skills", name), { recursive: true });
    writeFileSync(join(root, ".claude", "skills", name, "SKILL.md"), `# ${name}\n`);
  }
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => ({ status: "building", workspace: { path: join(root, "box") }, riskSignals }),
    changePath: () => packet,
    ...(withRoot ? { projectRoot: root } : {}),
    agentDispatchValue: () => dispatch,
    agentPlanValue: () => ({ groups: [["T001", "T002"]], tasks: [
      { id: "T001", text: `a${linked("T001")} — verify: \`true\``, repository: "root", paths: ["src/a.js"] },
      { id: "T002", text: `b${linked("T002")} — verify: \`true\``, repository: "root", paths: ["src/b.js"] }
    ] }),
    relevantHash: () => "workspace-a", deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }),
    readJson: () => ({}), proofAdvancePath: () => "/proof.json", stableHash,
    output: () => {}
  }));
  return runtime.advanceThrough("change-a", "build");
}

const ALL_SKILLS = ["debug-fundamentals", "performance-investigation", "queue-fundamentals",
  "security-fundamentals", "testing-fundamentals"];

const LOAD = /^First, load these skills by name: /;

// Build EDITs name no skills: routed skills were skipped in every observed
// paid run wherever the action put them. Agents choose from the descriptions.
test("a Build EDIT names no skills even when the project has matching ones", async (t) => {
  const value = await skillEdit(t, {
    workType: "bugfix", riskSignals: ["performance-slo"], skills: ALL_SKILLS
  });
  const plain = await skillEdit(t, {
    workType: "bugfix", riskSignals: ["performance-slo"], skills: ALL_SKILLS, root: false
  });
  assert.equal(value.action, "EDIT", JSON.stringify(value));
  assert.equal("skills" in value, false);
  assert.deepEqual(value.instructions, plain.instructions);
  assert.ok(!value.instructions.some((line) => LOAD.test(line)));
  for (const task of value.tasks) assert.doesNotMatch(task.instruction, /skills:/);
  assert.match(value.instructions[0], /^Implement T001, T002 in this order inside the workspace\./);
  assert.ok(value.contextFiles.length > 0);
});

// A thin spec yields thin tests, so a behavior-changing Build EDIT states how
// many scenarios each task owns and the one rule that makes a test count.
test("a behavior-changing Build EDIT states each task's scenario count and the test rule", async (t) => {
  const value = await skillEdit(t, {
    workType: "feature", skills: ALL_SKILLS, claims: { T001: 4, T002: 1 }
  });
  assert.equal(value.action, "EDIT", JSON.stringify(value));
  const line = value.instructions.at(-1);
  assert.match(line, /^T001 covers 4 scenarios, T002 covers 1 scenario: write at least one test per scenario /);
  assert.match(line, /fails on the code before your change and passes after it\.$/);
  assert.equal("skills" in value, false);
  assert.doesNotMatch(line, /skill|fundamentals/i);
  assert.ok(!value.instructions.some((entry) => LOAD.test(entry)));
});

test("Build EDIT test guidance is absent for behavior-neutral work and for tasks without claims", async (t) => {
  const plainLines = (await skillEdit(t, { workType: "feature" })).instructions;
  for (const options of [
    { workType: "refactor", claims: { T001: 3 } },
    { workType: "docs", claims: { T001: 3 } },
    { workType: "feature" }
  ]) {
    const value = await skillEdit(t, options);
    assert.equal(value.action, "EDIT", JSON.stringify(value));
    assert.deepEqual(value.instructions, plainLines, JSON.stringify(options));
    assert.ok(!value.instructions.some((entry) => /scenario/.test(entry)));
  }
});

test("test guidance counts only tasks that link claims and never prints zero", async (t) => {
  const value = await skillEdit(t, { workType: "bugfix", claims: { T002: 2 } });
  assert.match(value.instructions.at(-1), /^T002 covers 2 scenarios: /);
  assert.doesNotMatch(value.instructions.at(-1), /T001/);
  assert.doesNotMatch(value.instructions.join(" "), /covers 0/);
});

test("a parallel spawn-group EDIT names no skills", async (t) => {
  const value = await skillEdit(t, {
    workType: "bugfix", skills: ALL_SKILLS,
    dispatch: { action: "spawn-group", workers: [{ taskId: "T001" }, { taskId: "T002" }] }
  });
  assert.equal(value.action, "EDIT", JSON.stringify(value));
  assert.equal(value.legacyAction, "EXECUTE_TASK_GROUP");
  assert.equal("skills" in value, false);
  assert.equal(value.instructions, undefined);
});

test("spec approval carries authority gates the change already needs", async () => {
  const state = { status: "change", workspace: { path: "/tmp/change" } };
  const approval = Object.assign(new Error("approve"), {
    code: "SPEC_APPROVAL_REQUIRED", owner: "user", boundary: "spec-approval-required",
    decision: { kind: "spec-approval-required", summary: "approve",
      options: [{ id: "approve", outcome: "Approve" }], recommended: "approve" }
  });
  const fixture = (pendingApprovalDecisions) => createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => state,
    prepareBuild: async () => { throw approval; },
    agentDispatchValue: () => ({ action: "build-complete" }),
    relevantHash: () => "workspace-a", deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }),
    readJson: () => ({}), proofAdvancePath: () => "/proof.json", stableHash,
    pendingApprovalDecisions, output: () => {}
  }));
  const ci = { code: "SIGNED_CI_CONFIGURATION_REQUIRED", summary: "needs CI", next: "configure" };
  const asked = await fixture(() => [ci]).advanceThrough("change-a", "build");
  assert.equal(asked.action, "ASK_USER", JSON.stringify(asked));
  assert.deepEqual(asked.decision.alongside, [ci]);
  assert.match(asked.decision.summary, /^approve Ask in the same question, before Build: needs CI \(configure\)$/);
  approval.decision = { ...approval.decision, summary: "approve" };
  delete approval.decision.alongside;
  const plain = await fixture(() => { throw new Error("unresolvable"); })
    .advanceThrough("change-a", "build");
  assert.equal(plain.action, "ASK_USER");
  assert.equal(plain.decision.alongside, undefined);
});

// After a sync that invalidated proof the checkpoint is gone: a building
// change with no cursor is never offered Land authority.
test("a building change without a proof cursor is not Land-ready", () => {
  const value = coordinatorAction({ ...base, state: { status: "building" }, proofCursor: {} });
  assert.notEqual(value.legacyAction, "LAND_READY");
  assert.notEqual(value.action, "ASK_USER");
});

// A second advance used to return WORKING while another process proved the
// change, and agents re-ran advance every few seconds until it finished.
test("advance waits for a live proof owner, then reads its result instead of returning WORKING", async () => {
  const owner = process.ppid;
  const build = ({ waits, finishes }) => {
    const state = { status: "building" };
    let proofRuns = 0;
    const runProof = async () => {
      proofRuns += 1;
      if (proofRuns === 1) return { status: "IN_PROGRESS", owner: { pid: owner }, next: [] };
      state.status = "proven";
      return { completed: true };
    };
    const waiting = waits ? { waitForProofOwner: (pid, ms) => { waits.push([pid, ms > 0]); return finishes; } } : {};
    const runtime = createAdvanceRuntime(advanceRuntimeDeps({ ...waiting, runProof, stableHash,
      loadRuntime: () => state, agentDispatchValue: () => ({ action: "build-complete" }),
      relevantHash: () => "workspace-a", deliveredAiAttempts: () => [], readJson: () => ({}),
      authorityStatusValue: () => ({ requests: [] }), proofAdvancePath: () => "/proof.json" }));
    return { runtime, runs: () => proofRuns };
  };
  const waits = [];
  const waited = build({ waits, finishes: true });
  const value = await waited.runtime.advanceThrough("change-a", "proven");
  assert.equal(value.action, "DONE");
  assert.equal(value.reached, "proven");
  assert.deepEqual(waits, [[owner, true]]);
  assert.equal(waited.runs(), 2, "the owner's result is read on the next pass");

  const timedOut = build({ waits: [], finishes: false });
  assert.equal((await timedOut.runtime.advanceThrough("change-a", "proven")).legacyAction, "PROOF_IN_PROGRESS");
  const unwired = build({});
  assert.equal((await unwired.runtime.advanceThrough("change-a", "proven")).legacyAction, "PROOF_IN_PROGRESS");
});

// Round 1 (2026-12-17): a fix kept the regression at the analogous boundary
// because the archived spec it restores was never in front of the builder.
test("a change that fixes an archived change opens that change's spec and says to agree with it", async (t) => {
  const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { fixedChangeInstruction } = await import("../runtime/workflow/advance/fixed-change-context.mjs");
  const root = mkdtempSync(join(tmpdir(), "fixed-change-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const packet = join(root, "openspec/changes/fix-boundary");
  const archived = join(root, "openspec/changes/archive/2026-10-01-add-loyalty/specs/pricing/spec.md");
  mkdirSync(packet, { recursive: true });
  mkdirSync(join(archived, ".."), { recursive: true });
  writeFileSync(archived, "10% from 5000 points\n");
  const value = envelopeContextFiles({ packetDir: packet, state: { fixes: ["add-loyalty"] } });
  assert.ok(value.contextFiles.includes(archived));
  assert.equal(envelopeContextFiles({ packetDir: packet, state: {} }).contextFiles.includes(archived), false);
  assert.match(fixedChangeInstruction(["add-loyalty"]), /fixes add-loyalty: .*analogous boundary/);
  assert.equal(fixedChangeInstruction([]), null);
});
