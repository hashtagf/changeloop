import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { createAdvanceRuntime, hasValidLandGrant, prepareAdvanceBuild, runAdvanceProof } from "../runtime/workflow/advance/advance-runtime.mjs";
import { advanceFailureAction } from "../runtime/workflow/advance/advance-envelope.mjs";
import { coordinatorAction, proofOperationAction } from "../runtime/workflow/advance/advance-actions.mjs";
import { advanceRuntimeDeps } from "./fixtures/runtime-deps.mjs";
import { stableHash, base } from "./fixtures/advance-runtime-fixture.mjs";

test("a running proof's WORKING action carries its progress to the caller", () => {
  const progress = { startedAt: "2026-10-16T00:00:00.000Z", wave: 2, running: ["test"],
    finished: [{ provider: "lint", status: "pass", durationMs: 12 }], elapsedMs: 4000 };
  const action = proofOperationAction("change-a", {
    status: "IN_PROGRESS", owner: { pid: process.pid }, next: [], progress
  });
  assert.equal(action.action, "WORKING");
  assert.deepEqual(action.wait.progress, progress);
  // Without recorded progress the wait keeps its previous shape.
  const bare = proofOperationAction("change-a", { status: "IN_PROGRESS", owner: { pid: process.pid } });
  assert.equal("progress" in bare.wait, false);
});

test("exhausted AI review asks the user; a review no reviewer can start keeps waiting", () => {
  const requests = [{ type: "review", status: "requested", requestId: "r1" }];
  const template = "cloop authority status change-a --request r1 --template";
  const asked = proofOperationAction("change-a", {
    status: "WAITING_EXTERNAL", requests,
    next: [{ requestId: "r1", command: template,
      aiReviewExhausted: { delivered: 2, maxAiAttempts: 2 } }]
  });
  assert.equal(asked.action, "ASK_USER");
  assert.equal(asked.decision.kind, "review-exhausted");
  assert.match(asked.decision.summary, /2\/2 AI review waves/);
  const options = Object.fromEntries(asked.decision.options.map((row) => [row.id, row]));
  assert.deepEqual(Object.keys(options).sort(), ["human-verdict", "one-more-ai-attempt", "pause"]);
  assert.match(options["human-verdict"].command,
    /authority dispatch change-a --request r1 --scope full --reviewer-type human/);
  assert.match(options["one-more-ai-attempt"].command,
    /authority extend-review change-a --decision-ref <user-decision>/);
  assert.equal(asked.decision.options.some((row) => /waive/.test(row.command || "")), false,
    "exhausted review is never waived");

  const waiting = proofOperationAction("change-a", {
    status: "WAITING_EXTERNAL", requests, next: [{ requestId: "r1", command: template }]
  });
  assert.equal(waiting.action, "WAIT");
  assert.match(waiting.reason, /no configured reviewer can start review request r1/);
});

test("advance phase operations measure harness-owned Build and Prove work", async () => {
  const calls = [];
  const measureAsync = async (stage, operation) => {
    calls.push(stage);
    return operation();
  };
  const runQuietly = (operation) => operation();
  await prepareAdvanceBuild({
    measureAsync, runQuietly,
    prepareBuildSandbox: (id) => calls.push(["sandbox", id]),
    prepareExecution: (id, options) => calls.push(["execution", id, options])
  }, "change-a");
  await runAdvanceProof({
    measureAsync, runQuietly,
    prepareExecution: (id, options) => calls.push(["execution", id, options]),
    proofAdvance: (id, options) => calls.push(["proof", id, options])
  }, "change-a");
  assert.deepEqual(calls, [
    "build.prepare", ["sandbox", "change-a"],
    ["execution", "change-a", { stage: "build" }],
    "prove.execute", ["execution", "change-a", { stage: "prove" }],
    ["proof", "change-a", { quiet: true, concurrentReview: true }]
  ]);
});

test("advance land grant adapter projects only current validity", () => {
  assert.equal(hasValidLandGrant({ valid: () => ({ valid: true }) }, "change-a"), true);
  assert.equal(hasValidLandGrant({ valid: () => ({ valid: false }) }, "change-a"), false);
});

test("advance returns bounded Build work without invoking a model", () => {
  const value = coordinatorAction({
    ...base,
    dispatch: { action: "run-in-session", packetCommand: "packet",
      task: { taskId: "T001" } },
    plan: { tasks: [{ id: "T001", text: "Implement behavior",
      repository: "root", paths: ["src/**", "test/**"] }] }
  });
  assert.equal(value.action, "EDIT");
  assert.equal(value.legacyAction, "EXECUTE_TASK");
  assert.equal(value.boundary, "host-execution");
  assert.equal(value.resume, "cloop advance change-a");
  assert.equal("resumeCommand" in value, false, "advance protocol 7 names one resume route");
});

test("a single-task EDIT carries the whole recipe so the agent reads no Build doc", () => {
  const value = coordinatorAction({
    ...base,
    dispatch: { action: "run-in-session", reason: "one repository" },
    plan: { groups: [["T001"]], tasks: [
      { id: "T001", text: "Add it — verify: `node --test`", repository: "root", paths: ["a.js"] }] }
  });
  const notes = value.instructions.join(" ");
  assert.match(notes, /^Implement T001 inside the workspace\./);
  assert.match(notes, /resume command once: advance runs every task's verify check/);
  assert.match(notes, /checkCommand .* just to diagnose/);
});

test("each Build task carries its focused check in the pre-allowed harness exec form", () => {
  const value = coordinatorAction({
    ...base,
    dispatch: { action: "run-in-session", reason: "one repository" },
    plan: {
      groups: [["T001"], ["T002"], ["T003"]],
      tasks: [
        { id: "T001", text: "Add it — verify: `node --test`", repository: "root", paths: ["a.js"] },
        { id: "T002", text: "Pipe it — verify: `npm test -- --grep 'it isn''t' | tail -5`",
          repository: "root", paths: ["b.js"] },
        { id: "T003", text: "No verify", repository: "root", paths: ["c.js"] }
      ]
    }
  });
  const [plain, shell, none] = value.tasks;
  // The installed allowlist grants `Bash(cloop *)`; a bare
  // `node --test` would cost a host approval prompt on every Build.
  assert.equal(plain.checkCommand, "cloop exec change-a --task T001 -- node --test");
  // Shell text stays one quoted `sh -c` operand: the host shell hands exec
  // exactly the verify string advance itself runs.
  const prefix = "cloop exec change-a --task T002 -- sh -c ";
  assert.ok(shell.checkCommand.startsWith(prefix));
  assert.equal(spawnSync("sh", ["-c", `printf %s ${shell.checkCommand.slice(prefix.length)}`],
    { encoding: "utf8" }).stdout, "npm test -- --grep 'it isn''t' | tail -5");
  assert.equal(none.checkCommand, undefined);
  for (const task of [plain, shell]) assert.match(task.checkCommand, /^cloop /);
  assert.deepEqual(value.verification, ["node --test", "npm test -- --grep 'it isn''t' | tail -5"]);
  assert.match(value.instructions.join(" "), /checkCommand/);
});

test("a verify that starts with an environment assignment runs through sh -c", () => {
  const value = coordinatorAction({
    ...base,
    dispatch: { action: "run-in-session", reason: "one repository" },
    plan: {
      groups: [["T001"], ["T002"]],
      tasks: [
        { id: "T001", text: "Env — verify: `CI=1 npm test`", repository: "root", paths: ["a.js"] },
        { id: "T002", text: "No verify", repository: "root", paths: ["b.js"] }
      ]
    }
  });
  const [assigned] = value.tasks;
  const prefix = "cloop exec change-a --task T001 -- ";
  assert.ok(assigned.checkCommand.startsWith(prefix));
  // The host shell splits the tail into exec's argv: a leading `NAME=value`
  // word must not become the program exec spawns.
  const argv = spawnSync("sh", ["-c", `printf '%s\\n' ${assigned.checkCommand.slice(prefix.length)}`],
    { encoding: "utf8" }).stdout.split("\n").slice(0, -1);
  assert.deepEqual(argv, ["sh", "-c", "CI=1 npm test"]);
  // Only tasks with a verify carry a checkCommand, and the instruction says so.
  // Advance itself runs every check, so the agent resumes instead of
  // spending a round trip on each check first.
  assert.match(value.instructions.join(" "), /present only where it has a verify/);
  assert.match(value.instructions.join(" "), /resume command once: advance runs every/);
});

test("a task with a stale execution record is handed back as re-verification, not new work", () => {
  const value = coordinatorAction({
    ...base,
    dispatch: { action: "run-in-session", reason: "one repository" },
    plan: {
      tasks: [{ id: "T002", text: "Add it — verify: `go test ./...`", repository: "root",
        paths: ["api.go"] }],
      verification: [
        { taskId: "T002", reason: "stale or invalid result authority: taskAuthority" },
        { taskId: "T009", reason: "not selected" }
      ]
    }
  });
  assert.equal(value.action, "EDIT");
  assert.deepEqual(value.reverification, [
    { taskId: "T002", reason: "stale or invalid result authority: taskAuthority" }
  ]);
  const notes = value.instructions.join(" ");
  assert.match(notes, /T002 is already implemented; its execution record is stale/);
  assert.match(notes, /Do not re-implement it or split the diff per task/);
  assert.doesNotMatch(notes, /T009/);
});

test("a sequential session plan hands every pending task in dependency order", () => {
  const value = coordinatorAction({
    ...base,
    dispatch: { action: "run-in-session", reason: "one repository" },
    plan: {
      groups: [["T001"], ["T002"]],
      tasks: [
        { id: "T002", text: "Use it — verify: `npm test -- b`", repository: "root", paths: ["src/b.js"] },
        { id: "T001", text: "Add it — verify: `npm test -- a`", repository: "root", paths: ["src/a.js"] }
      ]
    }
  });
  assert.equal(value.action, "EDIT");
  assert.equal(value.legacyAction, "EXECUTE_TASK");
  assert.deepEqual(value.tasks.map((task) => task.id), ["T001", "T002"]);
  assert.deepEqual(value.verification, ["npm test -- a", "npm test -- b"]);
  assert.deepEqual(value.execution, { mode: "session", leases: [] });
  assert.match(value.instructions.join(" "), /T001, T002 in this order/);
  // Parallel groups still hand one wave to leased workers.
  const group = coordinatorAction({
    ...base,
    dispatch: { action: "spawn-group", workers: [{ taskId: "T001" }, { taskId: "T002" }] },
    plan: { groups: [["T001", "T002"], ["T003"]], tasks: ["T001", "T002", "T003"].map((id) =>
      ({ id, text: id, repository: "root", paths: [`src/${id}.js`] })) }
  });
  assert.deepEqual(group.tasks.map((task) => task.id), ["T001", "T002"]);
  assert.equal(group.execution.mode, "parallel");
  assert.equal(group.instructions, undefined);
});

test("advance exposes current review findings as a repair graph", () => {
  const value = coordinatorAction({
    ...base,
    latestReview: {
      digest: "attempt-a", workspaceHash: "workspace-a", resultStatus: "fail",
      findings: [{
        id: "F1", severity: "major", path: "src/a.mjs",
        claimIds: ["claim-a"], verificationCaseIds: ["case-a"]
      }]
    }
  });
  assert.equal(value.action, "REPAIR");
  assert.equal(value.legacyAction, "EXECUTE_REPAIR_BATCH");
  assert.equal(value.repairGraph.nodes[0].findingIds[0], "F1");
  assert.equal(value.repairGraph.nodes[0].sourceAttemptDigest, "attempt-a");
});

test("changed repair workspace routes to invalidated evidence", () => {
  const value = coordinatorAction({
    ...base,
    workspaceHash: "workspace-b",
    latestReview: {
      digest: "attempt-a", workspaceHash: "workspace-a", resultStatus: "fail",
      findings: [{ id: "F1", severity: "major", path: "src/a.mjs" }]
    }
  });
  assert.equal(value.action, "RUN_EXTERNAL");
  assert.equal(value.legacyAction, "RUN_INVALIDATED_EVIDENCE");
  assert.equal(value.boundary, null);
  assert.equal(value.command, "cloop advance change-a --through proven");
});

test("advance returns configured review and user authority boundaries", () => {
  const review = coordinatorAction({
    ...base,
    authorityRequests: [{
      requestId: "review-1", type: "review", status: "requested"
    }],
    authorityActions: [{
      requestId: "review-1",
      command: "cloop authority run change-a --request review-1 --subject-actor implementation-agent"
    }]
  });
  assert.equal(review.action, "RUN_EXTERNAL");
  assert.equal(review.legacyAction, "RUN_CONFIGURED_REVIEW");
  assert.equal(review.boundary, "external-authority");

  const decision = coordinatorAction({
    ...base,
    proofCursor: { status: "NEEDS_USER_DECISION", decision: {
      id: "D1", kind: "work-decision", summary: "Choose the product behavior"
    } }
  });
  assert.equal(decision.action, "ASK_USER");
  assert.equal(decision.legacyAction, "REQUEST_DECISION");
  assert.equal(decision.boundary, "user-authority");
});

test("a contract decision boundary names the command that opens the decision revision", () => {
  const command = "cloop advance change-a --approve-spec --decision-ref <ref>";
  const value = coordinatorAction({
    ...base,
    proofCursor: {
      status: "ACTION_REQUIRED", route: "CONTRACT_DECISION_REQUIRED",
      next: [{ kind: "contract-decision", reason: "agreement changed", command }]
    }
  });
  assert.equal(value.action, "ASK_USER");
  assert.equal(value.command, command);
  assert.equal(value.reason, "agreement changed");
});

test("Land readiness forbids implicit delivery authority", () => {
  const value = coordinatorAction({
    ...base, state: { status: "proven" },
    proofCursor: { status: "PASS", workspaceHash: "workspace-a" }
  });
  assert.equal(value.action, "ASK_USER");
  assert.equal(value.legacyAction, "LAND_READY");
  assert.deepEqual(value.forbidden, ["commit", "push", "publish", "open-pr", "waive"]);
  assert.equal(value.command, "cloop advance change-a --through archived",
    "Land readiness names the public advance route, never `land advance`");
});

test("the retired `landing` status is not read as proven", () => {
  const value = coordinatorAction({ ...base, state: { status: "landing" }, proofIsCurrent: false });
  assert.notEqual(value.legacyAction, "RUN_INVALIDATED_EVIDENCE");
  assert.notEqual(value.legacyAction, "LAND_READY");
});

test("a shared resource another change holds queues Build as a harness wait", () => {
  const value = coordinatorAction({ ...base, state: { status: "building" }, dispatch: {
    action: "wait", waitKind: "cross-change-resource", reason: "queued behind active change other",
    holders: ["other"], resourceWaits: [{ changeId: "other", key: "resource:staging-db <> resource:staging-db" }]
  } });
  assert.equal(value.action, "WAIT");
  assert.equal(value.legacyAction, "WAIT_RESOURCE");
  assert.equal(value.owner, "harness");
  assert.equal(value.wait.kind, "cross-change-resource");
  assert.deepEqual(value.wait.holders, ["other"]);
  assert.match(value.wait.condition, /other lands/);
  assert.equal(value.wait.checkCommand, "cloop advance change-a");
  assert.equal(value.userState, "WORKING", "a queued change never reaches the user");
});

test("a held lease resource is a harness wait, not a runtime repair", () => {
  const error = Object.assign(new Error("scope 'resource:db' conflicts with 'resource:db' held by other/T001"), {
    code: "LEASE_RESOURCE_HELD", owner: "harness", boundary: "resource",
    wait: { owner: "harness", kind: "lease-resource", holder: { changeId: "other", taskId: "T001" },
      condition: "other/T001 releases resource:db" }
  });
  const value = advanceFailureAction("change-a", error, { stage: "build", through: "build" });
  assert.equal(value.action, "WAIT");
  assert.equal(value.legacyAction, "WAIT_RESOURCE");
  assert.equal(value.owner, "harness");
  assert.equal(value.wait.holder.changeId, "other");
  assert.equal(value.wait.checkCommand, "cloop advance change-a --through build");
});

test("successful proof and current review request supersede stale review failure", () => {
  const failedReview = {
    digest: "attempt-a", workspaceHash: "workspace-a", resultStatus: "fail",
    findings: [{ id: "F1", severity: "major", path: "src/a.mjs" }]
  };
  const proven = coordinatorAction({
    ...base, workspaceHash: "workspace-b", latestReview: failedReview,
    proofCursor: { status: "PASS", workspaceHash: "workspace-b" }
  });
  assert.equal(proven.action, "ASK_USER");
  assert.equal(proven.legacyAction, "LAND_READY");

  const requested = coordinatorAction({
    ...base, workspaceHash: "workspace-b", latestReview: failedReview,
    authorityRequests: [{ requestId: "review-2", type: "review", status: "requested" }],
    authorityActions: [{
      requestId: "review-2",
      command: "cloop authority run change-a --request review-2 --subject-actor implementation-agent"
    }]
  });
  assert.equal(requested.action, "RUN_EXTERNAL");
  assert.equal(requested.legacyAction, "RUN_CONFIGURED_REVIEW");
  assert.equal(requested.requestId, "review-2");
});

test("advance rejects stale proof and stops when bounded review needs an external verdict", () => {
  const stale = coordinatorAction({
    ...base, state: { status: "proven" },
    proofCursor: { status: "PASS", workspaceHash: "workspace-old" }
  });
  assert.equal(stale.action, "RUN_EXTERNAL");
  assert.equal(stale.legacyAction, "RUN_PROOF");

  const capped = coordinatorAction({
    ...base,
    authorityRequests: [{ requestId: "review-3", type: "review", status: "requested" }],
    authorityActions: [{ requestId: "review-3", command: "cloop authority status change-a --request review-3 --template" }]
  });
  assert.equal(capped.action, "WAIT");
  assert.equal(capped.legacyAction, "WAIT_EXTERNAL");
  assert.equal(capped.actor, "external-authority");
  assert.match(capped.reason, /external verdict is pending/);
  assert.match(capped.command, /authority status/);
  // A request nobody can start says so and names the request (issue #39).
  assert.match(capped.reason, /no configured reviewer can start review request review-3/);
  assert.match(capped.reason, /authority status change-a --request review-3/);
});

test("exhausted review infrastructure names the supported reset (issue #39)", () => {
  const exhausted = coordinatorAction({
    ...base,
    authorityRequests: [{ requestId: "review-4", type: "review", status: "infrastructure-exhausted",
      infrastructureError: "reviewer process exited 127" }]
  });
  assert.equal(exhausted.action, "REPAIR");
  assert.equal(exhausted.legacyAction, "REPAIR_REVIEW_INFRASTRUCTURE");
  const guidance = JSON.stringify(exhausted);
  assert.match(guidance, /cloop authority reset-infra change-a --decision-ref <user-decision>/);
  assert.match(guidance, /reviewer process exited 127/);
});

test("advance stops on proof preflight before starting expensive evidence", () => {
  const unavailable = coordinatorAction({
    ...base,
    proofPreflight: {
      status: "INFRASTRUCTURE_ERROR",
      unavailableProviders: ["browser"],
      next: [{ command: "cloop doctor --stage prove --change change-a" }]
    }
  });
  assert.equal(unavailable.action, "REPAIR");
  assert.equal(unavailable.legacyAction, "REPAIR_PROVIDER_ENVIRONMENT");
  assert.equal(unavailable.boundary, "resource");
  assert.match(unavailable.command, /doctor --stage prove/);

  const invalid = coordinatorAction({
    ...base,
    proofPreflight: {
      status: "CONFIGURATION_ERROR", issues: ["critical case missing"], next: []
    }
  });
  assert.equal(invalid.action, "REPAIR");
  assert.equal(invalid.legacyAction, "REPAIR_PROOF_CONTRACT");
  assert.equal(invalid.boundary, "contract");
});

test("advance fails at construction when the composition root omits a collaborator", () => {
  const deps = advanceRuntimeDeps({ loadRuntime: () => ({ status: "building" }) });
  delete deps.recordPhase;
  delete deps.prepareBuild;
  assert.throws(() => createAdvanceRuntime(deps),
    /createAdvanceRuntime: missing required dependencies prepareBuild, recordPhase/);
});

test("advance uses proof readiness hash and does not hash failed infrastructure again", () => {
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => ({ status: "building" }),
    agentDispatchValue: () => ({ action: "build-complete" }),
    proofReadinessValue: () => ({
      status: "INFRASTRUCTURE_ERROR",
      workspaceHash: null,
      issues: ["selected repository 'api' isolated workspace is missing"],
      repositoryIssues: ["selected repository 'api' isolated workspace is missing"],
      unavailableProviders: [],
      next: [{
        command: "cloop sandbox create change-a --all"
      }]
    }),
    relevantHash: assert.fail,
    deliveredAiAttempts: () => [], authorityStatusValue: () => ({ requests: [] }),
    readJson: () => ({}), proofAdvancePath: () => "/proof.json", stableHash
  }));
  const value = runtime.advanceValue("change-a");
  assert.equal(value.action, "REPAIR");
  assert.equal(value.legacyAction, "REPAIR_PROVIDER_ENVIRONMENT");
  assert.equal(value.command,
    "cloop advance change-a");
});

test("a reached target reports the latest AI review's spec gaps without changing the outcome", async () => {
  const gaps = [{ scenario: "fractional count", reason: "not named" }];
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => ({ status: "archived" }), stableHash,
    deliveredAiAttempts: () => [{ specGaps: [{ scenario: "stale" }] }, { specGaps: gaps }]
  }));
  const result = await runtime.advanceThrough("change-a", "archived");
  assert.equal(result.action, "DONE");
  assert.equal(result.reached, "archived");
  assert.deepEqual(result.reviewAdvisories.specGaps, gaps);
  assert.match(result.reviewAdvisories.handling, /^report-only: .*do not edit code or tests for an advisory/,
    "the envelope tells the agent not to rework a proven change for an advisory");
  const clean = await createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => ({ status: "archived" }), stableHash, deliveredAiAttempts: () => [{}]
  })).advanceThrough("change-a", "archived");
  assert.equal(clean.reviewAdvisories, undefined, "no gaps add no advisory field");
});

test("explicit archive continuation recovers the moved packet before active approval checks", async () => {
  const state = { status: "applied" };
  let recoveries = 0;
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => state, stableHash,
    assertApproval: () => assert.fail("active packet is already archived"),
    recoverArchive: () => { recoveries += 1; state.status = "archived"; return true; }
  }));
  const result = await runtime.advanceThrough("change-a", "archived");
  assert.equal(result.action, "DONE");
  assert.equal(result.reached, "archived");
  assert.equal(recoveries, 1);
});

test("archive recovery respects a user pause", async () => {
  const state = { status: "applied", advanceRecovery: {
    pending: { paused: true, through: "archived", decision: { summary: "pause" } }
  } };
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => state, stableHash,
    recoverArchive: () => assert.fail("paused recovery must not run")
  }));
  const result = await runtime.advanceThrough("change-a", "archived");
  assert.equal(result.action, "WAIT");
  assert.equal(result.boundary, "user-paused");
});

test("an archived checkpoint must finish its audit and cleanup before reporting completion", async () => {
  const state = { status: "archived" };
  let invalid = true, recoveries = 0;
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => state, stableHash, relevantHash: () => "retained",
    readJson: () => ({}), proofAdvancePath: () => "/proof.json",
    recoverArchive: () => {
      recoveries += 1;
      if (invalid) throw new Error("archived specs do not match the change delta");
      return true;
    }
  }));
  const rejected = await runtime.advanceThrough("change-a", "archived");
  assert.notEqual(rejected.action, "DONE");
  invalid = false;
  const resumed = await runtime.advanceThrough("change-a", "archived");
  assert.equal(resumed.action, "DONE");
  assert.equal(recoveries, 2);
});

test("advance --through runs deterministic proof and Land until archived", async () => {
  const state = { status: "building", workspace: { path: "/tmp/change" } };
  let proofRuns = 0;
  let landRuns = 0;
  let grants = 0;
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => state,
    agentDispatchValue: () => ({ action: "build-complete" }),
    relevantHash: () => "workspace-a",
    deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }),
    readJson: () => proofRuns ? { status: "PASS", workspaceHash: "workspace-a" } : {},
    proofAdvancePath: () => "/proof.json",
    stableHash,
    hasLandGrant: () => grants > 0,
    authorizeLand: () => { assert.equal(state.status, "proven"); grants += 1; },
    runProof: async () => {
      proofRuns += 1;
      state.status = "proven";
      return { progressed: true, completed: true };
    },
    runLand: async () => {
      landRuns += 1;
      state.status = "archived";
    }
  }));
  const value = await runtime.advanceThrough("change-a", "archived");
  assert.equal(value.action, "DONE");
  assert.equal(value.reached, "archived");
  assert.equal(proofRuns, 1);
  assert.equal(landRuns, 1);
  assert.equal(grants, 1);
});

test("a Land grant over a change returned to Build re-proves before Land in the same call", async () => {
  // Root-pointer staging or a target-edit/sandbox sync sent the change back
  // to Build while a Land transaction holds a valid grant: proof is stale.
  const state = { status: "building", workspace: { path: "/tmp/change" } };
  let hash = "workspace-b";
  let proofRuns = 0;
  let landRuns = 0;
  let saves = 0;
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => structuredClone(state),
    saveRuntime: (next) => { saves += 1; Object.assign(state, next); },
    agentDispatchValue: () => ({ action: "build-complete" }),
    relevantHash: () => hash,
    deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }),
    readJson: () => ({ status: "PASS", workspaceHash: proofRuns ? hash : "workspace-a" }),
    proofAdvancePath: () => "/proof.json",
    stableHash,
    hasLandGrant: () => true,
    proofIsCurrent: () => proofRuns > 0,
    authorizeLand: () => { throw new Error("the retained grant is reused, never reissued"); },
    runProof: async () => {
      assert.equal(landRuns, 0, "stale proof is refreshed before Land");
      proofRuns += 1;
      state.status = "proven";
      return { progressed: true, completed: true };
    },
    runLand: async () => {
      assert.equal(state.status, "proven", "Land only runs on current proof");
      landRuns += 1;
      state.status = "archived";
    }
  }));
  const value = await runtime.advanceThrough("change-a", "archived");
  assert.equal(value.action, "DONE");
  assert.equal(value.reached, "archived");
  assert.equal(proofRuns, 1);
  assert.equal(landRuns, 1);
  assert.equal(state.advanceRecovery, undefined, "re-proving never enters the recovery ladder");
  assert.ok(saves >= 1);
});

test("advance --through build stops before proof and preserves one resume route", async () => {
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => ({ status: "building", workspace: { path: "/tmp/change" } }),
    agentDispatchValue: () => ({ action: "build-complete" }),
    relevantHash: () => "workspace-a",
    deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }),
    readJson: () => ({}),
    proofAdvancePath: () => "/proof.json",
    stableHash
  }));
  const value = await runtime.advanceThrough("change-a", "build");
  assert.equal(value.action, "DONE");
  assert.equal(value.reached, "build");
  assert.equal(value.resume, null);
  assert.equal(value.next, "cloop advance change-a --through proven");
});

test("advance records the furthest requested target once, never lowering it", async () => {
  const state = { status: "building", workspace: { path: "/tmp/change" } };
  let saves = 0;
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => state,
    saveRuntime: (value) => { saves += 1; Object.assign(state, value); },
    agentDispatchValue: () => ({ action: "build-complete" }),
    relevantHash: () => "workspace-a",
    deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }),
    readJson: () => ({}), proofAdvancePath: () => "/proof.json", stableHash,
    output: () => {}
  }));
  await runtime.advanceThrough("change-a", "build");
  assert.equal(state.requestedThrough, "build");
  await runtime.advanceThrough("change-a", "proven");
  assert.equal(state.requestedThrough, "proven");
  const before = saves;
  await runtime.advanceThrough("change-a", "build");
  assert.equal(state.requestedThrough, "proven", "a later shorter request never lowers the target");
  assert.equal(saves, before, "an unchanged target is not rewritten");
});

test("advance --through records each phase once", async () => {
  const state = { status: "change", workspace: { path: "/tmp/change" } };
  const phases = [];
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => state,
    prepareBuild: async () => { state.status = "building"; },
    agentDispatchValue: () => ({ action: "build-complete" }),
    relevantHash: () => "workspace-a",
    deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }),
    readJson: () => ({}), proofAdvancePath: () => "/proof.json", stableHash,
    recordPhase: (_id, phase) => phases.push(phase),
    output: () => {}
  }));
  await runtime.showAdvance("change-a", { through: "build" });
  assert.deepEqual(phases, ["build"]);
});

test("plain advance prepares the amended agreement before choosing work", async () => {
  let prepared = false;
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => ({ status: "building", workspace: { path: "/tmp/change" } }),
    prepareBuild: async () => { prepared = true; },
    agentDispatchValue: () => {
      assert.equal(prepared, true);
      return { action: "run-in-session", packetCommand: "packet", task: { taskId: "T002" } };
    },
    agentPlanValue: () => ({ tasks: [{ id: "T002", text: "New amended task",
      repository: "root", paths: ["src/**", "test/**"] }] }),
    relevantHash: () => "workspace-a", deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }),
    readJson: () => ({}), proofAdvancePath: () => "/proof.json", stableHash,
    output: () => {}
  }));
  const value = await runtime.advanceThrough("change-a", null);
  assert.equal(value.action, "EDIT", JSON.stringify(value));
});

test("one coordinator read plans the task graph once for dispatch and Build", () => {
  const plan = { tasks: [{ id: "T001", text: "Implement", repository: "root", paths: ["src/**", "test/**"] }] };
  let plans = 0;
  const handed = [];
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => ({ status: "building", workspace: { path: "/tmp/change" } }),
    agentPlanValue: () => { plans += 1; return plan; },
    agentDispatchValue: (_id, _options, planned) => {
      handed.push(planned);
      return { action: "run-in-session", packetCommand: "packet", task: { taskId: "T001" } };
    },
    relevantHash: () => "workspace-a", deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }),
    readJson: () => ({}), proofAdvancePath: () => "/proof.json", stableHash
  }));
  const value = runtime.advanceValue("change-a");
  assert.equal(value.action, "EDIT", JSON.stringify(value));
  assert.equal(plans, 1);
  assert.deepEqual(handed, [plan]);
  // A second read re-plans: reuse never outlives the read that compiled it.
  runtime.advanceValue("change-a");
  assert.equal(plans, 2);
});

test("a planning failure still reaches dispatch, which reports it", () => {
  const handed = [];
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => ({ status: "building" }),
    agentPlanValue: () => { throw new Error("task dependency cycle: T001 -> T001"); },
    agentDispatchValue: (_id, _options, planned) => {
      handed.push(planned);
      throw new Error("task dependency cycle: T001 -> T001");
    },
    relevantHash: () => "workspace-a", deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }),
    readJson: () => ({}), proofAdvancePath: () => "/proof.json", stableHash
  }));
  const value = runtime.advanceValue("change-a");
  assert.deepEqual(handed, [null]);
  assert.match(value.reason, /task dependency cycle/);
});

test("advance preserves exact runtime failures in a repair envelope", () => {
  const reason = "isolated runtime state is missing repository 'api'; repair it with 'cloop sandbox create change-a --all'";
  const runtime = createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => ({ status: "building" }),
    agentDispatchValue: () => { throw new Error(reason); },
    relevantHash: () => "workspace-a",
    deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }),
    readJson: () => ({}), proofAdvancePath: () => "/proof.json", stableHash
  }));
  const value = runtime.advanceValue("change-a");
  assert.equal(value.action, "REPAIR");
  assert.equal(value.legacyAction, "REPAIR_BUILD_RUNTIME");
  assert.equal(value.reason, reason.replace("sandbox create change-a --all", "advance change-a"),
    "a primitive named in diagnostic text is routed through advance");
  assert.equal(value.command,
    "cloop advance change-a");
  assert.equal(value.resume, "cloop advance change-a");
});
