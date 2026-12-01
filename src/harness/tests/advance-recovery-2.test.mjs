// Split from advance-recovery.test.mjs (file-size ceiling); the fixture is shared.
import assert from "node:assert/strict";
import test from "node:test";
import { advanceFailureAction, withSignals } from "../runtime/workflow/advance/advance-envelope.mjs";
import { drainSignals, emitSignal, recordSignal } from "../runtime/core/signals.mjs";
import { manualRecoveryDecision } from "../runtime/workflow/transaction/apply-recovery.mjs";
import { gateDigest } from "../runtime/core/convergent-gate.mjs";
import {
  actionableGuidance, agentSafeRoutes, automaticRecoveryAction, createAdvanceRecovery, currentDeliveryProof, environmentCause, userEnvironmentCause
} from "../runtime/workflow/advance/advance-recovery.mjs";
import { userDecisionError } from "../runtime/core/user-decisions.mjs";
import { lifecycleOutcome } from "../runtime/core/lifecycle-outcome.mjs";
import { fixture, answer, recoveryHarness } from "./fixtures/advance-recovery-fixture.mjs";

test("proof target and explicit Land both refresh stale evidence before delivery", async () => {
  let current = false;
  let proofs = 0;
  const prove = fixture({ proofIsCurrent: () => current,
    runProof: async () => { proofs++; current = true; return { status: "PASS" }; }
  });
  prove.setState({ status: "proven" });
  prove.setCursor({ status: "PASS", workspaceHash: "original" });
  assert.equal((await prove.runtime().advanceThrough("demo", "proven")).reached, "proven");
  assert.equal(proofs, 1);

  // Land's gate requires current proof, so a grant never short-circuits
  // past stale evidence; the same call re-proves, then lands.
  let lands = 0;
  let landCurrent = false;
  let landProofs = 0;
  const land = fixture({ proofIsCurrent: () => landCurrent, hasLandGrant: () => true,
    runProof: async () => { landProofs++; landCurrent = true; return { status: "PASS" }; },
    runLand: async () => {
      assert.equal(landCurrent, true, "Land runs only on current proof");
      lands++; land.setState({ status: "archived" });
    }
  });
  land.setState({ status: "proven" });
  land.setCursor({ status: "PASS", workspaceHash: "original" });
  assert.equal((await land.runtime().advanceThrough("demo", "archived")).reached, "archived");
  assert.equal(landProofs, 1);
  assert.equal(lands, 1);
});

test("current proof requires durable audit, matching content, current receipts and the proven manifest", () => {
  const context = {
    proofAudit: () => ({ valid: true, proof: { workspaceHash: "current", receipts: [{ provider: "test", sha256: "digest" }] } }),
    relevantHash: () => "current", requiredProviders: () => ["test"],
    receiptValidity: () => ({ validity: "valid" }), receiptPath: () => "receipt", fileDigest: () => "digest"
  };
  assert.equal(currentDeliveryProof(context, "demo"), true);
  for (const patch of [
    { proofAudit: () => ({ valid: false }) }, { relevantHash: () => "changed" },
    { requiredProviders: () => ["new-provider"] }, { fileDigest: () => "changed" },
    ...["missing", "stale", "fail", "error", "inconclusive"].map((validity) => ({ receiptValidity: () => ({ validity }) }))
  ]) assert.equal(currentDeliveryProof({ ...context, ...patch }, "demo"), false);
});

test("successful archive never re-hashes a sandbox that Land has already cleaned up", async () => {
  let cleaned = false;
  const f = fixture({
    relevantHash: () => { if (cleaned) throw new Error("sandbox no longer exists"); return "original"; },
    hasLandGrant: () => true,
    runLand: async () => { f.setState({ status: "archived" }); cleaned = true; return { archived: true }; }
  });
  f.setState({ status: "proven" }); f.setCursor({ status: "PASS", workspaceHash: "original" });
  assert.equal((await f.runtime().advanceThrough("demo", "archived")).userState, "DELIVERED");
  assert.equal((await f.runtime().advanceThrough("demo", "archived")).userState, "DELIVERED",
    "re-entering an archived change also avoids the retired workspace");
});

// S2: every non-terminal advance outcome carries its own recovery. A REPAIR
// without a command or instruction is rejected at the lifecycle boundary.
function assertActionable(value, label) {
  const hasText = (item) => typeof item === "string" && item.trim().length > 0;
  if (value.action === "DONE") return;
  if (value.action === "REPAIR")
    assert.ok(hasText(value.command) || hasText(value.instruction), `${label}: REPAIR lacks command/instruction`);
  else if (value.action === "ASK_USER")
    assert.ok(value.decision?.options?.length >= 2, `${label}: ASK_USER lacks options`);
  else if (value.action === "WAIT")
    assert.ok(hasText(value.wait?.checkCommand), `${label}: WAIT lacks checkCommand`);
  else assert.ok(hasText(value.command) || hasText(value.instruction) ||
    (value.tasks?.length && hasText(value.resume)), `${label}: ${value.action} lacks a route`);
  assert.doesNotMatch(`${value.instruction || ""} ${value.reason || ""}`,
    /read (?:the )?(?:harness )?source|\.mjs\b/, `${label}: points the agent at harness source`);
}

test("REPAIR outcomes require an actionable command or instruction", () => {
  assert.throws(() => lifecycleOutcome({ action: "REPAIR", actor: "agent" }), /actionable 'command' or 'instruction'/);
  assert.throws(() => lifecycleOutcome({ action: "REPAIR", actor: "agent", command: " " }), /actionable/);
  assert.equal(lifecycleOutcome({ action: "REPAIR", actor: "agent", instruction: "Fix x" }).action, "REPAIR");
  const filled = actionableGuidance({ action: "REPAIR", legacyAction: "REPAIR_PROOF_RESULT", reason: "test failed",
    next: [{ command: "cloop proof readiness demo" }] });
  assert.match(filled.instruction, /test failed/);
  assert.match(filled.instruction, /proof readiness demo/);
});

test("every coordinator legacyAction and readiness status yields an actionable recovery", async () => {
  const { coordinatorAction } = await import("../runtime/workflow/advance/advance-actions.mjs");
  const base = { id: "demo", state: { status: "building" }, dispatch: { action: "build-complete" },
    workspaceHash: "w1", proofCursor: {}, authorityRequests: [], stableHash: gateDigest };
  const plan = { tasks: [{ id: "T001", text: "do — verify: `npm test`", repository: "root", paths: ["src/a.js"] }] };
  const failedReview = { digest: "a1", workspaceHash: "w1", resultStatus: "fail",
    findings: [{ id: "F1", severity: "major", path: "src/a.mjs" }] };
  const scenarios = {
    archived: { state: { status: "archived" } },
    buildPlanMissing: { dispatch: { action: "run-in-session" } },
    buildTask: { dispatch: { action: "run-in-session", task: { taskId: "T001" } }, plan },
    buildWait: { dispatch: { action: "wait", reason: "lease held" } },
    buildBlocked: { dispatch: { action: "blocked", reason: "graph cycle" } },
    buildBlockedCommand: { dispatch: { action: "blocked", reason: "x", nextCommand: "cloop change validate demo" } },
    staleProof: { state: { status: "proven" }, proofIsCurrent: false },
    landReady: { state: { status: "proven" }, proofCursor: { status: "PASS", workspaceHash: "w1" } },
    reviewExhausted: { authorityRequests: [{ requestId: "r1", type: "review", status: "infrastructure-exhausted" }] },
    reviewReady: { authorityRequests: [{ requestId: "r1", type: "review", status: "requested" }],
      authorityActions: [{ requestId: "r1", command: "cloop authority run demo --request r1" }] },
    externalPending: { authorityRequests: [{ requestId: "r1", type: "acceptance", status: "pending" }] },
    repairBatch: { latestReview: failedReview },
    invalidated: { latestReview: failedReview, workspaceHash: "w2" },
    proofDecision: { proofCursor: { status: "NEEDS_USER_DECISION", decision: { kind: "work-decision", summary: "pick" } } },
    runProof: {}
  };
  for (const status of ["NEEDS_CODE_CHANGE", "CONFIGURATION_ERROR", "BLOCKED_BY_ACTIVE_WORK",
    "INFRASTRUCTURE_ERROR", "NEEDS_USER_DECISION", "UNKNOWN_STATUS"]) {
    scenarios[`readiness:${status}`] = { proofPreflight: { status, issues: [`${status} issue`], next: [] } };
    scenarios[`readiness:${status}:next`] = { proofPreflight: { status, issues: ["x"],
      next: [{ reason: "wire provider", command: "cloop evidence init demo --write" }] } };
  }
  scenarios["readiness:READY"] = { proofPreflight: { status: "READY", issues: [], next: [] } };
  const seen = new Set();
  for (const [label, overrides] of Object.entries(scenarios)) {
    const value = coordinatorAction({ ...base, ...overrides });
    seen.add(value.legacyAction);
    assertActionable(value, label);
  }
  for (const legacyAction of ["ARCHIVED", "REPAIR_BUILD_PLAN", "EXECUTE_TASK", "WAIT_RESOURCE",
    "RUN_INVALIDATED_EVIDENCE", "LAND_READY", "REPAIR_REVIEW_INFRASTRUCTURE", "RUN_CONFIGURED_REVIEW",
    "WAIT_EXTERNAL", "EXECUTE_REPAIR_BATCH", "REQUEST_DECISION", "RUN_PROOF", "REPAIR_PROOF_CONTRACT",
    "REPAIR_PROVIDER_ENVIRONMENT", "REPAIR_PROOF_PREFLIGHT"])
    assert.ok(seen.has(legacyAction), `scenario matrix no longer reaches ${legacyAction}`);

  for (const stage of ["build", "prove", "land"]) {
    for (const error of [new Error("root sandbox unavailable"),
      Object.assign(new Error("agent-owned failure"), { owner: "agent" }),
      new Error("semantic draft validation failed:\n  - semantic draft capabilityOverviews must be an array of { capability, title, overview } or an object keyed by capability")])
      assertActionable(advanceFailureAction("demo", error, { stage }), `failure:${stage}:${error.message}`);
  }
});

test("runtime failures without an exact command name the field and expected shape", () => {
  const shape = advanceFailureAction("demo", new Error(
    "semantic draft validation failed:\n  - semantic draft capabilityOverviews must be an array of { capability, title, overview } or an object keyed by capability"));
  assert.equal(shape.repairTarget.field, "capabilityOverviews");
  assert.match(shape.repairTarget.expected, /^an array of/);
  assert.match(shape.instruction, /Set 'capabilityOverviews' to an array/);
  const typed = advanceFailureAction("demo", Object.assign(new Error("bad"),
    { details: { field: "evidence.test.minimum", value: 0, expected: "an integer >= 1" } }));
  assert.deepEqual(typed.repairTarget, { field: "evidence.test.minimum", value: 0, expected: "an integer >= 1" });
  const exact = advanceFailureAction("demo", new Error("fix with 'cloop sandbox create demo --all'"));
  assert.equal(exact.command, "cloop advance demo",
    "an exact primitive named by an error is routed through advance");
  assert.equal(exact.instruction, undefined);
  const unknown = advanceFailureAction("demo", new Error("root sandbox unavailable"));
  assert.equal(unknown.repairTarget, null);
  assert.match(unknown.instruction, /root sandbox unavailable/);
});

test("proof repair and alternate-approach outcomes carry instructions", async () => {
  const f = fixture();
  const first = await f.runtime().advanceThrough("demo", "proven");
  assert.equal(first.legacyAction, "REPAIR_PROOF_RESULT");
  assertActionable(first, "REPAIR_PROOF_RESULT");
  const alternate = await f.runtime().advanceThrough("demo", "proven");
  assert.equal(alternate.legacyAction, "TRY_ALTERNATE_APPROACH");
  assert.match(alternate.instruction, /materially different/);
  assertActionable(alternate, "TRY_ALTERNATE_APPROACH");
});

// An interrupted apply never stops for the user: the harness settles what Land
// wrote, keeps divergent target content, and hands the paths to the agent.
function pendingApplyDecision(kind, resolution, divergentPaths = []) {
  return kind === "manual-recovery"
    ? manualRecoveryDecision("/transactions/tx", { changeId: "demo", divergentPaths })
    : { kind, summary: "An earlier apply is unresolved.", divergentPaths,
      options: [{ id: resolution, outcome: "recover" }, { id: "pause", outcome: "pause" }],
      recommended: resolution, automaticRecovery: resolution };
}

test("interrupted apply resolutions are typed automatic routes; restore-backup never is", () => {
  const settle = automaticRecoveryAction("demo", pendingApplyDecision("apply-pending-recovery", "settle"));
  assert.deepEqual([settle.kind, settle.resolution, settle.command],
    ["apply-recovery", "settle", "cloop advance demo --through archived"]);
  const keep = automaticRecoveryAction("demo",
    pendingApplyDecision("manual-recovery", "keep-current", ["src/a.js"]));
  assert.equal(keep.resolution, "keep-current");
  assert.deepEqual(keep.divergentPaths, ["src/a.js"]);
  assert.equal(automaticRecoveryAction("demo",
    pendingApplyDecision("apply-pending-recovery", "restore-backup")), null);
  const value = advanceFailureAction("demo", { message: "pending",
    decision: pendingApplyDecision("apply-pending-recovery", "settle") },
  { stage: "land", through: "archived" });
  assert.equal(value.action, "REPAIR");
  assert.equal(value.legacyAction, "RECOVER_APPLY_TRANSACTION");
  assert.equal(value.recovery.type, "AUTO_RECOVER");
});

test("Land settles, keeps divergent content, and archives without a user stop", async () => {
  let journal = "applying";
  const recovered = [];
  const f = fixture({
    hasLandGrant: () => true,
    recoverApply: async (_id, resolution) => {
      recovered.push(resolution);
      // Settling meets divergent content: the journal becomes a manual recovery.
      if (resolution === "settle") {
        journal = "manual-recovery";
        throw new Error("rollback requires manual recovery at 'src/a.js'");
      }
      journal = "settled-current";
    },
    runLand: async () => {
      if (journal === "applying") throw Object.assign(new Error("pending"), {
        decision: pendingApplyDecision("apply-pending-recovery", "settle") });
      if (journal === "manual-recovery") throw Object.assign(new Error("manual"), {
        decision: pendingApplyDecision("manual-recovery", "keep-current", ["src/a.js"]) });
      f.setState({ status: "archived" });
      return { archived: true };
    }
  });
  f.setState({ status: "proven" });
  f.setCursor({ status: "PASS", workspaceHash: "original" });
  const value = await f.runtime().advanceThrough("demo", "archived");
  assert.equal(value.userState, "DELIVERED");
  assert.deepEqual(recovered, ["settle", "keep-current"]);
  assert.ok(value.notices.some((notice) => /keep-current.*src\/a\.js/.test(notice)));
});

test("an automatic apply recovery that cannot finish goes to the agent, not the user", async () => {
  const f = fixture({
    hasLandGrant: () => true,
    recoverApply: async () => { throw new Error("backup unreadable"); },
    runLand: async () => {
      throw Object.assign(new Error("manual"), {
        decision: pendingApplyDecision("manual-recovery", "keep-current", ["src/a.js"]) });
    }
  });
  f.setState({ status: "proven" });
  f.setCursor({ status: "PASS", workspaceHash: "original" });
  const value = await f.runtime().advanceThrough("demo", "archived");
  assert.equal(value.action, "REPAIR");
  assert.equal(value.actor, "agent");
  assert.equal(value.legacyAction, "REPAIR_APPLY_RECOVERY");
  assert.deepEqual(value.details.divergentPaths, ["src/a.js"]);
  assert.match(value.reason, /backup unreadable/);
});

// --- User-only causes, loop cap, forbidden routes, typed advance decisions ---

const FORBIDDEN = /cloop (?:proof (?:run|advance)|land (?:check|advance)|sandbox sync|sandbox create)/;

test("a cause only the user can clear asks on the first observation with the fix and resume", async () => {
  const disk = fixture({ prepareBuild: async () => {
    throw Object.assign(new Error("write failed"), { code: "ENOSPC" });
  } });
  const full = await disk.runtime().advanceThrough("demo", "build");
  assert.equal(full.action, "ASK_USER", "no agent repair rounds for a full disk");
  assert.equal(full.boundary, "user-environment");
  assert.equal(full.decision.cause, "disk-full");
  assert.match(full.decision.fix, /Free disk space/);
  assert.equal(full.decision.options[0].command, "cloop advance demo --through build");
  assert.equal(disk.state().advanceRecovery?.attempts?.length || 0, 0, "nothing is counted or pending");

  const login = fixture({ prepareBuild: async () => {
    throw Object.assign(new Error("reviewer failed"), { details: { handoff: {
      step: "reviewer", command: "claude -p", log: "Invalid API key · Please run /login" } } });
  } });
  const reviewer = await login.runtime().advanceThrough("demo", "proven");
  assert.equal(reviewer.action, "ASK_USER");
  assert.equal(reviewer.decision.cause, "reviewer-login");
  assert.match(reviewer.reason, /claude \/login/);
  assert.equal(reviewer.resume, "cloop advance demo --through proven");

  const cases = [
    [{ action: "REPAIR", legacyAction: "REPAIR_BUILD_RUNTIME", reason: "npm ERR! code E401 Unable to authenticate" }, "registry-auth"],
    [{ action: "REPAIR", legacyAction: "REPAIR_BUILD_RUNTIME", reason: "getaddrinfo ENOTFOUND registry.internal" }, "network"],
    [{ action: "REPAIR", legacyAction: "REPAIR_PROVIDER_ENVIRONMENT", reason: "GITHUB_TOKEN has expired" }, "credential"],
    [{ action: "REPAIR", legacyAction: "REPAIR_REVIEW_INFRASTRUCTURE", reason: "reviewer exhausted",
      requests: [{ infrastructureError: "tunneling socket could not be established, statusCode=407" }] }, "network"]
  ];
  for (const [value, cause] of cases) assert.equal(userEnvironmentCause(value)?.cause, cause, value.reason);
  assert.equal(userEnvironmentCause({ action: "REPAIR", legacyAction: "REPAIR_PROOF_RESULT",
    reason: "test expected 401 Unauthorized from the login route" }), null,
  "credential words in failing product output stay a product repair");
  assert.equal(userEnvironmentCause({ action: "REPAIR", legacyAction: "REPAIR_PROOF_RESULT",
    reason: "ENOSPC: no space left on device" })?.cause, "disk-full");
  assert.equal(userEnvironmentCause({ action: "REPAIR", legacyAction: "REPAIR_BUILD_RUNTIME",
    reason: "tool unavailable on connection attempt 2" }), null);
});


test("a queued resource wait is never counted by the recovery ladder", () => {
  const h = recoveryHarness();
  const wait = { action: "WAIT", changeId: "demo", actor: "harness", legacyAction: "WAIT_RESOURCE",
    boundary: "resource", reason: "queued behind active change other",
    wait: { owner: "harness", condition: "other lands", checkCommand: "cloop advance demo" } };
  for (let index = 0; index < 6; index++)
    assert.equal(h.recovery.observe("demo", wait).action, "WAIT");
  assert.deepEqual(h.state().advanceRecovery?.attempts || [], []);
  assert.equal(h.recovery.pending("demo"), null);
});

test("a Build verify that keeps failing identically is counted; changed output or content resets", () => {
  const h = recoveryHarness();
  const edit = (output, ms = 12) => ({ action: "EDIT", changeId: "demo", legacyAction: "EXECUTE_TASK",
    reason: "implement T001", resume: "cloop advance demo --through build",
    verificationFailures: [{ taskId: "T001", command: "npm test", exitCode: 1,
      output: `${output} (${ms}ms) at 2026-10-0${ms % 9}T01:02:03.000Z` }] });
  assert.equal(h.recovery.observe("demo", edit("expected 2 got 3", 10)).action, "EDIT");
  const alternate = h.recovery.observe("demo", edit("expected 2 got 3", 31));
  assert.equal(alternate.legacyAction, "TRY_ALTERNATE_APPROACH", "durations and timestamps are not progress");
  const changedStrategy = h.recovery.observe("demo", edit("expected 2 got 3", 47));
  assert.equal(changedStrategy.action, "REPAIR", "a failing verify is the agent's code work");
  assert.equal(changedStrategy.owner, "agent");
  assert.equal(changedStrategy.boundary, "repeated-no-progress");
  assert.equal(changedStrategy.repeatedAction, "EXECUTE_TASK");
  assert.equal(changedStrategy.repetition.rounds, 3);
  assert.equal(changedStrategy.repetition.verification[0].command, "npm test");
  assert.equal(h.recovery.pending("demo"), null, "nothing waits on the user");
  assert.equal(h.recovery.observe("demo", edit("expected 2 got 3", 52)).repetition.rounds, 4);

  const changed = recoveryHarness();
  changed.recovery.observe("demo", edit("expected 2 got 3"));
  changed.recovery.observe("demo", edit("expected 2 got 3"));
  assert.equal(changed.recovery.observe("demo", edit("expected 2 got 4")).action, "EDIT",
    "a different verify output is progress");
  changed.setSubject("content-b");
  assert.equal(changed.recovery.observe("demo", edit("expected 2 got 3")).action, "EDIT",
    "changed content starts a new count");
  assert.equal(changed.recovery.observe("demo", { action: "EDIT", changeId: "demo", reason: "next task" }).action,
    "EDIT", "ordinary Build work is never counted");
});

test("budget windows that keep reopening without progress ask with the evidence; an answer resets the count", () => {
  const h = recoveryHarness({ budget: { autoContinuation: { count: 1 } } });
  const working = { action: "EDIT", changeId: "demo", reason: "implement T001",
    resume: "cloop advance demo --through build" };
  assert.equal(h.recovery.observe("demo", working).action, "EDIT");
  h.set({ budget: { autoContinuation: { count: 3, at: "2026-10-06T00:00:00.000Z" } } });
  assert.equal(h.recovery.observe("demo", working).action, "EDIT", "two reopened windows still continue");
  h.set({ budget: { autoContinuation: { count: 4, at: "2026-10-06T00:00:00.000Z" } } });
  const asked = h.recovery.observe("demo", working);
  assert.equal(asked.action, "ASK_USER");
  assert.equal(asked.boundary, "budget-no-progress");
  assert.equal(asked.decision.repetition.rounds, 3);
  assert.match(asked.decision.options[0].command, /^cloop advance demo --decision retry /);
  const answer = h.recovery.resolve("demo", { decision: "retry", "decision-fingerprint": asked.decision.fingerprint,
    "decision-ref": "user:keep-going", reason: "narrow the scope" });
  assert.equal(answer.through, "build");
  assert.equal(h.recovery.observe("demo", working).action, "EDIT", "the answer starts a new count");

  const progressed = recoveryHarness({ budget: { autoContinuation: { count: 0 } } });
  progressed.recovery.observe("demo", working);
  progressed.setSubject("content-b");
  progressed.set({ budget: { autoContinuation: { count: 5 } } });
  assert.equal(progressed.recovery.observe("demo", working).action, "EDIT", "progress resets the baseline");
});

test("no agent-facing route names a forbidden lifecycle primitive", () => {
  const routed = agentSafeRoutes({ changeId: "demo", action: "REPAIR",
    resume: "cloop advance demo --through archived",
    command: "cloop sandbox sync demo --resolve openspec/changes/demo",
    reason: "run 'cloop land check demo' after repair",
    next: [{ kind: "land", command: "cloop land check demo" },
      { kind: "retry", command: "cloop proof advance demo --retry-indeterminate --decision-ref <ref>" }],
    decision: { kind: "x", summary: "then 'cloop proof run demo'",
      options: [{ id: "sync", outcome: "replay: 'cloop sandbox sync demo'" }] } });
  assert.doesNotMatch(JSON.stringify(routed), FORBIDDEN);
  assert.equal(routed.command, "cloop advance demo --through archived");
  assert.equal(routed.next[1].command, "cloop advance demo --through archived");
  const building = agentSafeRoutes({ changeId: "demo", action: "REPAIR",
    resume: "cloop advance demo --through build",
    command: "cloop proof run demo", reason: "rerun 'cloop sandbox sync demo'" });
  assert.equal(building.command, "cloop advance demo --through proven");
  assert.match(building.reason, /cloop advance demo --through build/,
    "a sandbox primitive never widens the route to Land");
  const inspect = agentSafeRoutes({ changeId: "demo", action: "ASK_USER",
    command: "cloop land advance demo" });
  assert.equal(inspect.command, "cloop advance demo --through archived");
  const authority = agentSafeRoutes({ changeId: "demo", action: "RUN_EXTERNAL",
    command: "cloop authority run demo --request r1 --subject-actor a" });
  assert.equal(authority.command, "cloop authority run demo --request r1 --subject-actor a",
    "harness-runnable reviewer routes are unchanged");
});

test("an indeterminate provider run is a recorded advance decision whose retry reaches the proof run", async () => {
  const flags = [];
  let indeterminate = true;
  const f = fixture({ runProof: async (_id, received) => {
    flags.push(received || null);
    if (indeterminate) return { status: "ACTION_REQUIRED", stage: "execution-indeterminate",
      providers: ["test"], next: [{ kind: "decide-indeterminate-execution",
        reason: "A prior controller stopped after reserving provider execution.",
        command: "cloop advance demo --through proven" }] };
    f.setState({ status: "proven" });
    return { status: "PASS" };
  } });
  const asked = await f.runtime().advanceThrough("demo", "proven");
  assert.equal(asked.action, "ASK_USER");
  assert.equal(asked.legacyAction, "DECIDE_INDETERMINATE_EXECUTION");
  assert.doesNotMatch(JSON.stringify(asked), FORBIDDEN);
  assert.match(asked.decision.options.find((row) => row.id === "retry").command,
    /^cloop advance demo --decision retry --decision-fingerprint /);
  assert.equal((await f.runtime().advanceThrough("demo", "proven")).decision.fingerprint,
    asked.decision.fingerprint, "the question stays pending until answered");
  assert.equal(flags.length, 1, "a pending decision never re-runs provider side effects");
  indeterminate = false;
  const done = await f.runtime().showAdvance("demo", { decision: "retry",
    "decision-fingerprint": asked.decision.fingerprint, "decision-ref": "user:inspected",
    reason: "side effects inspected" });
  assert.equal(done.reached, "proven");
  const { "cursor-token": token, ...answer } = flags.at(-1);
  assert.deepEqual(answer, { "retry-indeterminate": true, "decision-ref": "user:inspected" });
  assert.equal(typeof token, "string", "the proof run carries the cursor it was decided from");
});

test("an amended-agreement conflict is answered through advance and resolves the sync, never sandbox sync", async () => {
  const synchronized = [];
  let conflict = true;
  const f = fixture({
    prepareBuild: async () => {
      if (conflict) throw userDecisionError("AMENDED_AGREEMENT_CONFLICT", "The target agreement changed.", [
        { id: "merge", outcome: "Merge, approve, then synchronize.", command: "cloop sandbox sync demo --resolve openspec/changes/demo" },
        { id: "retain", outcome: "Keep the isolated agreement.", command: "cloop sandbox sync demo --resolve openspec/changes/demo" },
        { id: "pause", outcome: "Pause." }], "merge");
    },
    synchronizeAgreement: async (id, flags) => { synchronized.push([id, flags]); conflict = false; return true; }
  });
  const asked = await f.runtime().advanceThrough("demo", "build");
  assert.equal(asked.action, "ASK_USER");
  assert.equal(asked.legacyAction, "RESOLVE_AGREEMENT_CONFLICT");
  assert.doesNotMatch(JSON.stringify(asked), FORBIDDEN);
  assert.deepEqual(asked.decision.options.map((row) => row.id), ["merge", "retain", "pause"]);
  await f.runtime().showAdvance("demo", { decision: "retain",
    "decision-fingerprint": asked.decision.fingerprint, "decision-ref": "user:retain", reason: "keep isolated" });
  assert.deepEqual(synchronized[0], ["demo", { resolve: "openspec/changes/demo" }]);
});

// --- Typed user-only boundaries at the failure source, and envelope signals ---

test("a full disk in a harness handoff asks the user at the source, even on inspection", () => {
  const value = advanceFailureAction("demo", Object.assign(new Error("setup failed"), {
    code: "EXECUTION_PREPARATION_FAILED",
    details: { handoff: { step: "sandbox setup", command: "npm ci", cwd: "/w",
      log: "npm ERR! code ENOSPC\nnpm ERR! nospc ENOSPC: no space left on device, write" } }
  }), { stage: "build", through: "build" });
  assert.equal(value.action, "ASK_USER");
  assert.equal(value.boundary, "user-environment");
  assert.equal(value.decision.cause, "disk-full");
  assert.equal(value.decision.category, "resource");
  assert.doesNotMatch(value.instruction || "", /foundation\.json/,
    "no repair of workspace or foundation.json is handed out for a full disk");
  assert.equal(value.decision.options[0].command, "cloop advance demo --through build");
  assert.equal(value.userState, "NEEDS_DECISION");

  const typed = advanceFailureAction("demo", Object.assign(new Error("write failed"), {
    cause: { code: "EDQUOT" } }), { stage: "prove", through: "proven" });
  assert.equal(typed.decision?.cause, "disk-full", "a typed code wins without any message text");

  const agentOwned = advanceFailureAction("demo", Object.assign(new Error("setup failed"), {
    details: { handoff: { step: "sandbox setup", command: "npm ci", log: "ERESOLVE could not resolve" } }
  }));
  assert.equal(agentOwned.action, "REPAIR", "an agent-fixable setup failure stays the agent's handoff");
  assert.equal(agentOwned.recovery.type, "HANDOFF");
});

test("a rejected credential is the user's, not an open external wait", () => {
  const forbidden = advanceFailureAction("demo", Object.assign(new Error(
    "git push: remote: Permission to acme/app.git denied to bot. The requested URL returned error: 403"),
  { owner: "external" }), { stage: "land", through: "archived" });
  assert.equal(forbidden.action, "ASK_USER");
  assert.equal(forbidden.decision.category, "credential");
  assert.equal(forbidden.decision.cause, "remote-permission");
  assert.match(forbidden.reason, /returned error: 403/);

  const pending = advanceFailureAction("demo", Object.assign(new Error("the deploy approver has not answered"), {
    owner: "external" }));
  assert.equal(pending.action, "WAIT", "ordinary external waiting keeps its owner and condition");
  assert.ok(pending.wait.condition);
});

test("a local process timeout is not a network cause; a socket timeout is", () => {
  const repair = (reason) => ({ action: "REPAIR", legacyAction: "REPAIR_REVIEW_INFRASTRUCTURE", reason });
  assert.equal(userEnvironmentCause(repair("spawn ETIMEDOUT")), null);
  assert.equal(userEnvironmentCause({ action: "REPAIR", legacyAction: "REPAIR_BUILD_RUNTIME",
    reason: "setup failed", errorCode: "ETIMEDOUT" }), null);
  assert.equal(userEnvironmentCause(repair("connect ETIMEDOUT 10.0.0.1:443"))?.cause, "network");
  assert.equal(environmentCause({ codes: ["ENOTFOUND"] })?.category, "network");
});

test("signals raised during a command ride on the advance envelope and keep their stream line", async () => {
  drainSignals();
  const lines = [];
  emitSignal("budget-warning", "WARNING: BUDGET demo: 72.0% warn continue (tokens)", (line) => lines.push(line));
  assert.deepEqual(lines, ["WARNING: BUDGET demo: 72.0% warn continue (tokens)"]);
  recordSignal("budget-warning", "WARNING: BUDGET demo: 72.0% warn continue (tokens)");
  let printed = null;
  const f = fixture({ output: (text) => { printed = JSON.parse(text); } });
  await f.runtime().showAdvance("demo", { through: "proven" });
  assert.deepEqual(printed.signals, [
    { code: "budget-warning", message: "BUDGET demo: 72.0% warn continue (tokens)" }]);
  await f.runtime().showAdvance("demo", { through: "proven" });
  assert.equal(printed.signals, undefined, "a signal is reported once and absent when there is none");
  assert.deepEqual(withSignals({ action: "DONE" }), { action: "DONE" });
});

test("an archive recovery that finds the change already archived signals it in the envelope", async () => {
  drainSignals();
  let printed = null;
  const f = fixture({
    output: (text) => { printed = JSON.parse(text); },
    hasLandGrant: () => true,
    recoverArchive: async (id) => {
      // apply-runtime's recovery line is quiet under advance; the signal is not.
      emitSignal("already-archived", `ALREADY ARCHIVED ${id}\n  archived: 2026-10-06`, () => {});
      return true;
    }
  });
  f.setState({ status: "archived" });
  await f.runtime().showAdvance("demo", { through: "archived" });
  assert.equal(printed.action, "DONE");
  assert.equal(printed.signals[0].code, "already-archived");
  assert.match(printed.signals[0].message, /^ALREADY ARCHIVED demo/);
});

test("visual drift is an advance-owned decision whose answer carries the user's reason", () => {
  let stored = { id: "demo" };
  const recovery = createAdvanceRecovery({
    loadRuntime: () => structuredClone(stored),
    saveRuntime: (state) => { stored = structuredClone(state); },
    subject: () => "subject-1",
    now: () => "t"
  });
  const asked = recovery.observe("demo", {
    action: "ASK_USER", reason: "visual drift",
    decision: { kind: "visual-drift", summary: "1 difference remains", recommended: "repair-more",
      options: [{ id: "repair-more", outcome: "more" }, { id: "accept", outcome: "accept" },
        { id: "amend-agreement", outcome: "amend" }, { id: "pause", outcome: "pause" }] }
  });
  assert.equal(asked.legacyAction, "DECIDE_VISUAL_DRIFT");
  assert.match(asked.decision.options.find((row) => row.id === "accept").command,
    /^cloop advance demo --decision accept --decision-fingerprint /);
  const resolved = recovery.resolve("demo", { decision: "accept",
    "decision-fingerprint": asked.decision.fingerprint, "decision-ref": "user:accept",
    reason: "intended" });
  assert.deepEqual(resolved, { choice: "accept", through: null, kind: "visual-drift",
    reference: "user:accept", reason: "intended" });
});
