import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createAdvanceRuntime } from "../runtime/workflow/advance/advance-runtime.mjs";
import { advanceFailureAction } from "../runtime/workflow/advance/advance-envelope.mjs";
import { targetHeadMovedDecision } from "../runtime/workflow/transaction/apply-recovery.mjs";
import { gateDigest, noProgressDecision } from "../runtime/core/convergent-gate.mjs";
import { actionableGuidance } from "../runtime/workflow/advance/advance-recovery.mjs";
import { lifecycleOutcome } from "../runtime/core/lifecycle-outcome.mjs";
import { advanceRuntimeDeps } from "./fixtures/runtime-deps.mjs";
import { fixture, answer, recoveryHarness } from "./fixtures/advance-recovery-fixture.mjs";

test("fresh recovery lets Build repair missing repository bindings before hashing", async () => {
  let prepared = false;
  const f = fixture({
    prepareBuild: () => { prepared = true; },
    relevantHash: () => {
      assert.equal(prepared, true, "partial repository topology cannot be hashed before preparation");
      return "original";
    }
  });
  const value = await f.runtime().advanceThrough("demo", "proven");
  assert.equal(prepared, true);
  assert.equal(value.legacyAction, "REPAIR_PROOF_RESULT");
});

test("unrecordable recovery state is a harness repair carrying the original value, never a user question", async () => {
  const f = fixture({ saveRuntime: () => { throw new Error("disk full"); } });
  const value = await f.runtime().advanceThrough("demo", "proven");
  assert.equal(value.action, "REPAIR");
  assert.equal(value.owner, "harness");
  assert.equal(value.legacyAction, "REPAIR_RECOVERY_STATE");
  assert.match(value.reason, /recovery state could not be retained: disk full/);
  assert.equal(value.details.error, "disk full");
  assert.ok(value.details.original?.action, "the original outcome is preserved");
  assert.equal(value.command, "cloop advance demo --through proven");
  assert.equal(value.decision, undefined);
});

test("typed automatic sync stays harness-owned and arbitrary commands never become automatic", () => {
  const decision = targetHeadMovedDecision({ changeId: "demo", recordedBase: "a", currentHead: "b" });
  const value = advanceFailureAction("demo", { message: decision.summary, decision }, { stage: "land", through: "archived" });
  assert.equal(value.action, "REPAIR");
  assert.equal(value.owner, "harness");
  assert.equal(value.recovery.type, "AUTO_RECOVER");
  assert.equal(value.command, "cloop advance demo --through archived",
    "the agent is never handed the sandbox sync primitive; advance performs the sync");
  assert.equal(value.automaticRecovery.kind, "sandbox-sync");
  const unknown = advanceFailureAction("demo", { decision: {
    kind: "unknown", automaticRecovery: "run-arbitrary-shell", summary: "do something"
  } });
  assert.equal(unknown.action, "ASK_USER");
  assert.equal(unknown.command, undefined);
});

test("Land sync executes then reaches archived without asking again", async () => {
  let moved = true;
  let syncs = 0;
  const f = fixture({
    hasLandGrant: () => true,
    recoverSandbox: async () => { syncs++; moved = false; f.setContent("synced"); f.setCursor({ status: "PASS", workspaceHash: "synced" }); },
    runLand: async () => {
      if (moved) throw Object.assign(new Error("target moved"), {
        decision: targetHeadMovedDecision({ changeId: "demo", recordedBase: "a", currentHead: "b" })
      });
      f.setState({ status: "archived" });
      return { archived: true };
    }
  });
  f.setState({ status: "proven" });
  f.setCursor({ status: "PASS", workspaceHash: "original" });
  const value = await f.runtime().advanceThrough("demo", "archived");
  assert.equal(value.userState, "DELIVERED");
  assert.equal(syncs, 1);
});

test("restarted advance restores an interrupted amendment before checking approval", async () => {
  for (const status of ["building", "proven"]) {
    let restored = false;
    let approvals = 0;
    const approval = { required: true, revision: 1, identity: "approved-amended-packet" };
    const f = fixture({
      recoverWorkspace: () => {
        restored = true;
        f.setState({ workspace: { path: "/restored-sandbox" } });
      },
      assertApproval: (_id, state) => {
        approvals++;
        if (!restored) throw new Error("approval packet is still in staging");
        assert.deepEqual(state.specApproval, approval);
      },
      hasLandGrant: () => true,
      runLand: () => { f.setState({ status: "archived" }); return { archived: true }; }
    });
    f.setState({ status, specApproval: approval,
      workspace: { path: "/missing-sandbox", amendmentReplay: { packetHash: "retained" } } });
    f.setCursor({ status: "PASS", workspaceHash: "original" });
    f.runtime().advanceValue("demo", { inspect: true });
    assert.equal(restored, false, "inspection cannot restore or mutate the workspace");
    const value = await f.runtime().advanceThrough("demo", status === "building" ? "build" : "archived");
    assert.equal(restored, true);
    assert.ok(approvals > 0);
    assert.equal(value.action, "DONE");
    assert.deepEqual(f.state().specApproval, approval);
  }
});

// A sync conflict is the agent's to resolve first; only repeated conflict
// without progress reaches the user.
test("repeated sync conflicts stay agent repair with a changed strategy, never a question", async () => {
  let syncs = 0;
  const f = fixture({ hasLandGrant: () => true,
    recoverSandbox: async () => { syncs++; return { status: "CONFLICT", conflicts: ["app.js"] }; },
    runLand: async () => ({ status: "BLOCKED", decision: targetHeadMovedDecision({ changeId: "demo" }) })
  });
  f.setState({ status: "proven" }); f.setCursor({ status: "PASS", workspaceHash: "original" });
  const value = await f.runtime().advanceThrough("demo", "archived");
  assert.equal(value.action, "REPAIR");
  assert.equal(value.owner, "agent");
  assert.equal(value.legacyAction, "REPAIR_SYNC_CONFLICT");
  assert.equal(value.details.status, "CONFLICT");
  let last = value;
  for (let index = 0; index < 4; index++) {
    last = await f.runtime().advanceThrough("demo", "archived");
    assert.notEqual(last.action, "ASK_USER", "a coding conflict is never the user's decision");
  }
  assert.equal(last.action, "REPAIR");
  assert.equal(last.owner, "agent");
  assert.equal(last.legacyAction, "NO_PROGRESS_BOUNDARY");
  assert.equal(last.repeatedAction, "REPAIR_SYNC_CONFLICT");
  assert.equal(last.repetition.rounds, 5, "the repetition count keeps growing and stays visible");
  assert.match(last.instruction, /not listed in attemptedStrategies/);
  assert.match(last.instruction, /belief the attempted repairs share.*experiment/);
  assert.equal(f.state().status, "proven");
});

// A user-owned boundary that repeats unchanged. Only these reach the user.
const userBoundaryFixture = (calls = { count: 0 }) => fixture({ prepareBuild: async () => {
  calls.count++;
  throw Object.assign(new Error("model spend for this run is unapproved"), { boundary: "spend" });
} });

test("repeated product repair changes strategy with its evidence instead of asking the user", async () => {
  const f = fixture();
  assert.equal((await f.runtime().advanceThrough("demo", "archived")).action, "REPAIR");
  const alternate = await f.runtime().advanceThrough("demo", "archived");
  assert.equal(alternate.action, "REPAIR", "the agent tries one different approach first");
  assert.equal(alternate.legacyAction, "TRY_ALTERNATE_APPROACH");
  assert.equal(alternate.owner, "agent");
  const changed = await f.runtime().advanceThrough("demo", "archived");
  assert.equal(changed.action, "REPAIR", "the third unchanged round is still the agent's repair");
  assert.equal(changed.owner, "agent");
  assert.equal(changed.legacyAction, "NO_PROGRESS_BOUNDARY");
  assert.equal(changed.boundary, "repeated-no-progress");
  assert.equal(changed.repeatedAction, "REPAIR_PROOF_RESULT");
  assert.equal(changed.attemptedStrategies[0].observations, 3);
  assert.equal(changed.repetition.rounds, 3);
  assert.match(changed.repetition.output, /test failed/);
  assert.match(changed.instruction, /3 times without progress/);
  assert.equal(changed.decision, null, "no question is attached");
  const calls = f.calls();
  const state = f.state();
  assert.notEqual(f.runtime().advanceValue("demo", { inspect: true }).action, "ASK_USER");
  assert.deepEqual(f.state(), state, "inspection must not count as an attempt");
  const repeated = await f.runtime().advanceThrough("demo", "archived");
  assert.equal(repeated.repetition.rounds, 4, "the count survives runtime recreation");
  assert.ok(f.calls() > calls, "the harness keeps running the repaired work");
  assert.equal(f.state().advanceRecovery.pending ?? null, null);
});

test("a repeated user-owned boundary asks once and persists across runtime recreation", async () => {
  const calls = { count: 0 };
  const f = userBoundaryFixture(calls);
  assert.equal((await f.runtime().advanceThrough("demo", "archived")).action, "REPAIR");
  assert.equal((await f.runtime().advanceThrough("demo", "archived")).legacyAction, "TRY_ALTERNATE_APPROACH");
  const stopped = await f.runtime().advanceThrough("demo", "archived");
  assert.equal(stopped.action, "ASK_USER");
  assert.equal(stopped.boundary, "spend");
  assert.equal(stopped.decision.repetition.rounds, 3);
  const before = calls.count;
  const repeated = await f.runtime().advanceThrough("demo", "archived");
  assert.equal(repeated.decision.fingerprint, stopped.decision.fingerprint);
  assert.equal(calls.count, before, "pending decision does not repeat failed work");
  const state = f.state();
  assert.equal(f.runtime().advanceValue("demo", { inspect: true }).action, "ASK_USER");
  assert.deepEqual(f.state(), state, "inspection must not count as an attempt");
  const resumed = await f.runtime().showAdvance("demo", answer(stopped));
  assert.equal(resumed.action, "REPAIR");
  assert.equal(resumed.resume, "cloop advance demo --through archived");
  assert.equal(f.state().advanceRecovery.answers.length, 1);
});

test("a repetition question recorded before the strategy rung no longer holds delivery", () => {
  const legacy = { key: "old", through: "proven", decision: { kind: "repair-no-progress",
    fingerprint: "f", summary: "old", options: [{ id: "retry", outcome: "r" }, { id: "pause", outcome: "p" }],
    recommended: "retry" } };
  const record = (pending) => ({ advanceRecovery: { version: 1, subject: "content-a",
    attempts: [], answers: [], pending } });
  assert.equal(recoveryHarness(record(legacy)).recovery.pending("demo"), null);
  assert.equal(recoveryHarness(record({ ...legacy, paused: true })).recovery.pending("demo").paused, true,
    "a recorded user pause is still honored");
  const typed = { ...legacy, legacyAction: "NO_PROGRESS_BOUNDARY", boundary: "spend" };
  assert.equal(recoveryHarness(record(typed)).recovery.pending("demo").boundary, "spend");
});

// The proof gate's own no-progress question used to point at `packet`, which
// records nothing, so the same question returned forever (issue #39).
test("a proof gate's no-progress question is answered through advance and resumes repair", async () => {
  const gate = noProgressDecision({
    changeId: "demo", phase: "prove", gate: "test",
    findings: [{ id: "f1", message: "test failed" }],
    resumeCommand: "cloop packet demo --phase build"
  });
  const flagsSeen = [];
  const f = fixture({ runProof: async (_id, flags = null) => {
    flagsSeen.push(flags);
    return flags?.["reset-progress"]
      ? { status: "ACTION_REQUIRED", next: [{ reason: "test failed" }] }
      : { status: "NEEDS_USER_DECISION", route: "NO_PROGRESS_DECISION",
        decision: gate.decision, next: gate.next };
  } });
  const asked = await f.runtime().advanceThrough("demo", "proven");
  assert.equal(asked.action, "ASK_USER");
  assert.equal(asked.decision.kind, "repair-no-progress");
  assert.ok(asked.decision.fingerprint);
  assert.deepEqual(asked.decision.options.map((row) => row.id),
    gate.decision.options.map((row) => row.id), "every option the gate offered stays answerable");
  for (const row of asked.decision.options)
    assert.match(row.command, new RegExp(`^cloop advance demo --decision ${row.id} `));
  assert.doesNotMatch(JSON.stringify(asked.next || []), /packet/);

  const calls = flagsSeen.length;
  assert.equal((await f.runtime().advanceThrough("demo", "proven")).decision.fingerprint,
    asked.decision.fingerprint, "an unanswered question is asked again without rerunning proof");
  assert.equal(flagsSeen.length, calls);
  await assert.rejects(f.runtime().showAdvance("demo", {
    ...answer(asked, "change-strategy"), "decision-fingerprint": "stale" }), /stale/);

  const resumed = await f.runtime().showAdvance("demo", answer(asked, "change-strategy"));
  assert.equal(resumed.action, "REPAIR");
  const { "cursor-token": _token, ...answered } = flagsSeen.at(-1);
  assert.deepEqual(answered, { "reset-progress": true, "decision-ref": "user:answer-1" });
  assert.equal(f.state().advanceRecovery.answers.at(-1).kind, "repair-no-progress");
});

test("a pause answer keeps a proof gate question paused, and gate options with commands stay as written", () => {
  const h = recoveryHarness();
  const gate = noProgressDecision({ changeId: "demo", phase: "prove", gate: "test",
    findings: [{ id: "f1" }], resumeCommand: "cloop packet demo --phase build" });
  const asked = h.recovery.observe("demo", { action: "ASK_USER", changeId: "demo",
    reason: gate.decision.summary, decision: gate.decision, next: gate.next });
  h.recovery.resolve("demo", { decision: "pause", "decision-fingerprint": asked.decision.fingerprint,
    "decision-ref": "user:pause", reason: "inspect first" });
  assert.equal(h.recovery.pending("demo").paused, true);

  const exhausted = recoveryHarness();
  const review = noProgressDecision({ changeId: "demo", phase: "prove", gate: "review",
    options: [{ id: "accept-review-risk", outcome: "Accept",
      command: "cloop change waive demo --capability review" },
    { id: "pause", outcome: "Keep" }] });
  const value = { action: "ASK_USER", changeId: "demo", decision: review.decision };
  const observed = exhausted.recovery.observe("demo", value);
  assert.equal(observed.decision.fingerprint, undefined);
  assert.equal(observed.decision.options[0].command, "cloop change waive demo --capability review");
  assert.equal(exhausted.recovery.pending("demo"), null);
});

test("changed content expires a pending recovery decision and stale answers cannot authorize work", async () => {
  const f = userBoundaryFixture();
  let value;
  for (let index = 0; index < 4; index++) value = await f.runtime().advanceThrough("demo", "proven");
  assert.equal(value.action, "ASK_USER");
  f.setContent("actual repair");
  await assert.rejects(f.runtime().showAdvance("demo", answer(value)), /stale/);
  assert.equal((await f.runtime().advanceThrough("demo", "proven")).action, "REPAIR");
});

test("changing diagnostic text alone cannot reset the no-progress boundary", async () => {
  let attempt = 0;
  const f = fixture({ prepareBuild: async () => {
    throw new Error(`tool unavailable on connection attempt ${++attempt}`);
  } });
  let value;
  for (let index = 0; index < 3; index++) value = await f.runtime().advanceThrough("demo", "archived");
  assert.equal(value.action, "REPAIR");
  assert.equal(value.legacyAction, "NO_PROGRESS_BOUNDARY");
  assert.match(value.reason, /connection attempt 3/);
  assert.equal(value.attemptedStrategies[0].observations, 3);
});

test("repeated setup failures stay harness-owned with a visible count; pause prevents setup writes", async () => {
  let preparations = 0;
  const f = fixture({ prepareBuild: async () => { preparations++; throw new Error("tool unavailable"); } });
  let value;
  for (let index = 0; index < 5; index++) {
    value = await f.runtime().advanceThrough("demo", "archived");
    assert.notEqual(value.action, "ASK_USER", "setup the harness owns is never the user's decision");
  }
  assert.equal(value.action, "REPAIR");
  assert.equal(value.owner, "harness");
  assert.equal(value.repeatedAction, "REPAIR_BUILD_RUNTIME");
  assert.equal(value.repetition.rounds, 5);
  assert.match(value.instruction, /Do not rerun the same step unchanged/);
  assert.ok(value.command, "a harness-owned strategy change keeps its own step");
  assert.equal(preparations, 5, "the harness keeps retrying its own setup");

  const asked = userBoundaryFixture();
  for (let index = 0; index < 3; index++) value = await asked.runtime().advanceThrough("demo", "archived");
  assert.equal(value.action, "ASK_USER");
  assert.match(value.decision.summary, /unapproved/);
  const paused = await asked.runtime().showAdvance("demo", answer(value, "pause"));
  assert.equal(paused.userState, "PAUSED");
  assert.equal(paused.user.decision, undefined, "a recorded pause does not ask the same question again");
  assert.equal((await asked.runtime().advanceThrough("demo", "archived")).userState, "PAUSED");
});

test("recovery snapshots after a setup exception stay inside the runtime failure trap", async () => {
  let trapped = false;
  const f = fixture({
    prepareBuild: () => { throw new Error("setup unavailable"); },
    capture: (operation) => {
      trapped = true;
      try { return operation(); } finally { trapped = false; }
    },
    relevantHash: () => {
      assert.equal(trapped, true, "runtime fail must throw rather than exit while retaining recovery");
      return "original";
    }
  });
  const value = await f.runtime().advanceThrough("demo", "archived");
  assert.equal(value.action, "REPAIR");
  assert.equal(f.state().advanceRecovery.attempts.length, 1);
});

test("external waiting is the default without a question, and completion resumes automatically", async () => {
  let available = false;
  const f = fixture({ runProof: async () => {
    if (!available) return { status: "WAITING_EXTERNAL", requests: [{ requestId: "r1", owner: "CI team" }],
      next: [{ reason: "CI team must publish the signed result" }] };
    f.setState({ status: "proven" });
    return { status: "PASS" };
  } });
  for (let index = 0; index < 4; index++) {
    const waiting = await f.runtime().advanceThrough("demo", "proven");
    assert.equal(waiting.action, "WAIT", "a named external owner is waited on, never turned into a question");
    assert.equal(waiting.wait.owner, "CI team");
    assert.match(waiting.wait.checkCommand, /advance demo/);
  }
  available = true;
  assert.equal((await f.runtime().advanceThrough("demo", "proven")).reached, "proven");
});

test("repair counters and fresh proof IDs alone do not manufacture progress", async () => {
  let calls = 0;
  const f = fixture({ runProof: async () => {
    calls++;
    f.setCursor({ proofRunId: `run-${calls}`, repairCycle: calls });
    return { progressed: false };
  } });
  const value = await f.runtime().advanceThrough("demo", "proven");
  assert.equal(calls, 2);
  assert.equal(value.action, "REPAIR", "the agent gets the stuck step");
  assert.equal(value.owner, "agent");
  assert.equal(value.recovery.type, "HANDOFF");
  let last = value;
  for (let index = 0; index < 4; index++) {
    last = await f.runtime().advanceThrough("demo", "proven");
    assert.notEqual(last.action, "ASK_USER", "an idempotent automated step is agent work");
  }
  assert.equal(last.action, "REPAIR");
  assert.equal(last.owner, "agent");
  assert.equal(last.repeatedAction, "NO_PROGRESS_BOUNDARY");
  assert.equal(last.repetition.rounds, 5);
  assert.ok(calls > 2, "repetition is counted on unchanged rounds, not used to stop work");
});

test("malformed legacy decisions retain honest choices and advance v6 rejects empty guidance", () => {
  const value = advanceFailureAction("demo", { decision: { kind: "needs-help", summary: "Needs a decision", options: [] } });
  assert.deepEqual(value.decision.options.map((row) => row.id), ["investigate", "pause"]);
  assert.equal(value.decision.recommended, "investigate");
  assert.throws(() => lifecycleOutcome({ protocol: 6, action: "ASK_USER", actor: "user", decision: { kind: "empty" } }), /actionable/);
  assert.throws(() => lifecycleOutcome({ protocol: 6, action: "WAIT", actor: "external-authority" }), /named owner/);
  const normalized = actionableGuidance({ action: "ASK_USER", decision: {
    kind: "human-acceptance", options: [{ id: "pass", outcome: "Accept" }, { id: "reject", outcome: "Reject" }]
  } });
  assert.equal(normalized.decision.recommended, "pause", "missing recommendation never defaults to a passing verdict");
});

// A proof lock changing hands is not a dead worker (issue #42).
test("a proof lock whose owner is unreadable or initializing reports working", async () => {
  const future = new Date(Date.now() + 60_000).toISOString();
  for (const owner of [null, { pid: null, state: "initializing", recoverableAfter: future }]) {
    const f = fixture({ runProof: async () => ({ status: "IN_PROGRESS", owner }) });
    const value = await f.runtime().advanceThrough("demo", "proven");
    assert.equal(value.action, "WORKING", JSON.stringify(owner));
    assert.equal(f.state().advanceRecovery?.attempts?.length || 0, 0,
      "a lock hand-over is never counted toward no progress");
  }
});

test("advance passes proof the cursor token it decided from (issue #42)", async () => {
  const seen = [];
  const f = fixture({ runProof: async (_id, flags = null) => {
    seen.push(flags);
    return { status: "ACTION_REQUIRED", next: [{ reason: "test failed" }] };
  } });
  f.setCursor({ repairCycle: 2, progressFingerprint: "fp-2", updatedAt: "2026-10-15T00:00:00.000Z" });
  await f.runtime().advanceThrough("demo", "proven");
  assert.equal(seen.at(-1)["cursor-token"], "2:fp-2:2026-10-15T00:00:00.000Z");
});

test("a dead proof worker cannot leave delivery looking active indefinitely", async () => {
  const f = fixture({ runProof: async () => ({ status: "IN_PROGRESS", owner: { pid: -1 } }) });
  let value;
  for (let index = 0; index < 4; index++) value = await f.runtime().advanceThrough("demo", "proven");
  assert.equal(value.action, "REPAIR", "a dead worker's lock is the harness's to recover, not a question");
  assert.equal(value.owner, "harness");
  assert.equal(value.repeatedAction, "REPAIR_PROOF_LOCK");
  assert.match(value.reason, /no longer live/);
  assert.equal(value.repetition.rounds, 4);
});

test("a genuinely live proof worker stays a verified wait without consuming repair attempts", async () => {
  const f = fixture({ runProof: async () => ({ status: "IN_PROGRESS", owner: { pid: process.pid } }) });
  for (let index = 0; index < 4; index++) {
    const value = await f.runtime().advanceThrough("demo", "proven");
    assert.equal(value.action, "WORKING");
    assert.ok(value.wait.checkCommand);
  }
  assert.equal(f.state().advanceRecovery, undefined);
});

test("an authorized live configured reviewer does not ask permission to keep waiting", async () => {
  const f = fixture({ authorityStatusValue: () => ({ requests: [{
    type: "review", requestId: "r1", status: "dispatched",
    configuredController: { pid: process.pid, reviewer: "configured independent reviewer" }
  }] }) });
  for (let index = 0; index < 4; index++) {
    const value = await f.runtime().advanceThrough("demo", "proven");
    assert.equal(value.action, "WAIT");
    assert.equal(value.owner, "harness");
    assert.equal(value.wait.owner, "configured independent reviewer");
    assert.match(value.wait.condition, /r1/);
  }
  assert.equal(f.calls(), 0);
});

test("stopped configured reviewers return the bounded run route with retained subject provenance", async () => {
  for (const checkpointed of [false, true]) {
    const subject = { subjectActor: "implementation-agent", subjectSession: "original-session",
      subjectProvider: "openai", subjectFamily: "gpt", subjectModel: "model" };
    const request = { type: "review", requestId: "r1", status: "dispatched",
      ...(checkpointed ? { configuredResult: { subject } } : {
        configuredController: { pid: 2147483647, reviewer: "configured", subject }
      }) };
    const f = fixture({ authorityStatusValue: () => ({ requests: [request] }) });
    for (let index = 0; index < 4; index++) {
      const value = await f.runtime().advanceThrough("demo", "proven");
      assert.equal(value.action, "RUN_EXTERNAL");
      assert.equal(value.legacyAction, "RUN_CONFIGURED_REVIEW");
      assert.equal(value.requestId, "r1");
      assert.match(value.command, /^cloop authority run demo --request r1 /);
      assert.match(value.command, /--subject-session original-session/);
      assert.match(value.command, /--subject-model model/);
    }
    assert.equal(f.state().advanceRecovery, undefined);
    assert.equal(f.calls(), 0, "the host must complete the returned authority route before proof resumes");
  }
});

test("external waiting follows its current owner, condition and checking route", async () => {
  for (const field of ["owner", "condition", "checkCommand"]) {
    let wait = { owner: "CI team", condition: "Publish signed result", checkCommand: "check-ci" };
    const f = fixture({ runProof: async () => ({ status: "WAITING_EXTERNAL", wait }) });
    assert.equal((await f.runtime().advanceThrough("demo", "proven")).action, "WAIT");
    wait = { ...wait, [field]: `changed ${field}` };
    const changed = await f.runtime().advanceThrough("demo", "proven");
    assert.equal(changed.action, "WAIT");
    assert.equal(changed.wait[field], wait[field]);
  }
});

test("partial Land checkpoints converge, and a stuck checkpoint stays counted agent repair", async () => {
  for (const progresses of [true, false]) {
    let runs = 0;
    const f = fixture({ hasLandGrant: () => true, runLand: async () => {
      runs++;
      if (progresses) {
        f.setState({ land: { status: `checkpoint-${runs}` }, ...(runs === 3 ? { status: "archived" } : {}) });
      }
      return { status: "PENDING", reason: "finish the current transaction" };
    } });
    f.setState({ status: "proven" }); f.setCursor({ status: "PASS", workspaceHash: "original" });
    const value = await f.runtime().advanceThrough("demo", "archived");
    assert.equal(value.action, progresses ? "DONE" : "REPAIR");
    assert.equal(runs, progresses ? 3 : 2);
    if (progresses) continue;
    assert.equal(value.owner, "agent");
    let last = value;
    for (let index = 0; index < 4; index++)
      last = await f.runtime().advanceThrough("demo", "archived");
    assert.equal(last.action, "REPAIR", "a stuck checkpoint is repaired, not asked");
    assert.equal(last.legacyAction, "NO_PROGRESS_BOUNDARY");
    assert.equal(last.repetition.rounds, 5, "repeating is visible, never silent");
  }
});

test("retry does not grant Land, waive evidence or extend model/review budgets", async () => {
  const f = userBoundaryFixture();
  let value;
  for (let index = 0; index < 4; index++) value = await f.runtime().advanceThrough("demo", "proven");
  await assert.rejects(f.runtime().showAdvance("demo", answer(value, "land")), /not offered/);
  await assert.rejects(f.runtime().showAdvance("demo", { ...answer(value), "decision-ref": "" }), /explicit user/);
  await f.runtime().showAdvance("demo", answer(value));
  for (const key of ["landGrant", "waivers", "reviewWindow", "budgetContinuation"])
    assert.equal(f.state()[key], undefined);
  assert.equal(f.state().status, "building");
});

test("separate CLI host processes retain decisions, protect inspection, and resume old runtime records", () => {
  const directory = mkdtempSync(join(tmpdir(), "advance-recovery-process-"));
  const statePath = join(directory, "runtime.json");
  const scriptPath = join(directory, "host.mjs");
  const moduleUrl = new URL("../runtime/workflow/advance/advance-runtime.mjs", import.meta.url).href;
  const digestUrl = new URL("../runtime/core/convergent-gate.mjs", import.meta.url).href;
  const depsUrl = new URL("./fixtures/runtime-deps.mjs", import.meta.url).href;
  try {
    writeFileSync(statePath, JSON.stringify({ version: 2, id: "demo", status: "building", contractRevision: 1 }));
    writeFileSync(scriptPath, `
      import { readFileSync, writeFileSync } from "node:fs";
      import { createAdvanceRuntime } from ${JSON.stringify(moduleUrl)};
      import { gateDigest } from ${JSON.stringify(digestUrl)};
      import { advanceRuntimeDeps } from ${JSON.stringify(depsUrl)};
      const path = ${JSON.stringify(statePath)};
      const runtime = createAdvanceRuntime(advanceRuntimeDeps({
        loadRuntime: () => JSON.parse(readFileSync(path, "utf8")),
        saveRuntime: value => writeFileSync(path, JSON.stringify(value)),
        agentDispatchValue: () => ({ action: "build-complete" }),
        relevantHash: () => "unchanged", stableHash: gateDigest,
        deliveredAiAttempts: () => [], authorityStatusValue: () => ({ requests: [] }),
        readJson: () => ({}), proofAdvancePath: () => "unused",
        prepareBuild: async () => {
          throw Object.assign(new Error("fixture spend is unapproved"), { boundary: "spend" });
        }
      }));
      await runtime.showAdvance("demo", JSON.parse(process.argv[2]));
    `);
    const run = (flags) => JSON.parse(execFileSync(process.execPath, [scriptPath, JSON.stringify(flags)], {
      encoding: "utf8", timeout: 10_000
    }));
    for (let index = 0; index < 2; index++)
      assert.equal(run({ through: "archived" }).action, "REPAIR");
    const stopped = run({ through: "archived" });
    assert.equal(stopped.action, "ASK_USER");
    const before = readFileSync(statePath, "utf8");
    assert.equal(run({ inspect: true }).decision.fingerprint, stopped.decision.fingerprint);
    assert.equal(readFileSync(statePath, "utf8"), before);
    assert.equal(run(answer(stopped, "pause")).userState, "PAUSED");
    assert.match(run({ through: "archived" }).reason, /paused/);
    const resumed = run(answer(stopped, "retry", "user:retry-after-pause"));
    assert.equal(resumed.action, "REPAIR");
    assert.equal(resumed.resume, "cloop advance demo --through archived");
    const saved = JSON.parse(readFileSync(statePath, "utf8"));
    assert.equal(saved.advanceRecovery.answers.length, 2);
    assert.equal(saved.version, 2, "legacy runtime schema is accepted without a migration");
    assert.equal(saved.status, "building");
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
