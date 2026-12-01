// Split from proof-advance.test.mjs (file-size ceiling); the fixture is shared.
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProofExecutionRuntime } from "../runtime/evidence/proof-execution-runtime.mjs";
import { recordDeterministicReviewClosureOperation } from "../runtime/evidence/review-closure-receipts.mjs";
import { fixture, quiet, captured, within } from "./fixtures/proof-advance-fixture.mjs";

// A review wait must never prescribe a command the wave cap will refuse: with
// every allotted AI wave delivered, `authority run` is guaranteed to block, so
// the wait must route to the external recording template instead.
{
  // Two waves that did not pass on this same content exhaust the route.
  const capped = fixture({
    deliveredAiAttempts: [
      { digest: "wave-1", resultStatus: "fail", workspaceHash: "workspace-a" },
      { digest: "wave-2", resultStatus: "fail", workspaceHash: "workspace-a" }
    ]
  });
  const wait = await quiet(() => capped.runtime.proofAdvance("change-a"));
  assert.equal(wait.status, "WAITING_EXTERNAL");
  assert.equal(wait.stage, "review");
  const command = wait.next?.[0]?.command || "";
  assert.match(command, /authority status .* --template/,
    "an exhausted AI review route prescribes the external recording template");
  assert.doesNotMatch(command, /authority run/,
    "an exhausted AI review route must not prescribe a blocked authority run");
}

// A passing wave whose verdict expired because the code moved on does not
// consume the budget: the route runs one more AI wave instead of stopping.
{
  const moved = fixture({
    deliveredAiAttempts: [
      { digest: "wave-1", resultStatus: "fail", workspaceHash: "workspace-0" },
      { digest: "wave-2", resultStatus: "pass", workspaceHash: "workspace-0" }
    ]
  });
  const wait = await quiet(() => moved.runtime.proofAdvance("change-a"));
  assert.doesNotMatch(wait.next?.[0]?.command || "", /authority status .* --template/,
    "a moved-past passing wave leaves the AI route open");
}
const hostKeys = ["FOUNDATION_CLAUDE_SESSION_ID", "FOUNDATION_SESSION_ID", "CODEX_THREAD_ID",
  "FOUNDATION_MAIN_SESSION_ID", "FOUNDATION_MAIN_IDENTITY", "FOUNDATION_MAIN_PROVIDER_FAMILY",
  "FOUNDATION_MAIN_MODEL_FAMILY", "FOUNDATION_MODEL_ID"];
const withHostEnv = async (values, body) => {
  const prior = Object.fromEntries(hostKeys.map((key) => [key, process.env[key]]));
  for (const key of hostKeys) delete process.env[key];
  Object.assign(process.env, values);
  try { return await body(); } finally {
    for (const key of hostKeys) {
      if (prior[key] === undefined) delete process.env[key]; else process.env[key] = prior[key];
    }
  }
};
await withHostEnv({}, async () => {
  const open = fixture();
  const wait = await quiet(() => open.runtime.proofAdvance("change-a"));
  assert.equal(wait.status, "WAITING_EXTERNAL");
  assert.match(wait.next?.[0]?.command || "",
    /authority run .* --subject-actor implementation-agent$/,
    "an unexhausted AI review route prescribes an executable authority command");
});
// The printed command carries the complete AI subject provenance the host
// exposes, and names exactly what is unknowable instead of a generic placeholder.
await withHostEnv({
  FOUNDATION_CLAUDE_SESSION_ID: "sess-1", FOUNDATION_MODEL_ID: "opus-x",
  FOUNDATION_MAIN_MODEL_FAMILY: "Claude-Opus"
}, async () => {
  const { runtime } = fixture();
  const [row] = runtime.authorityNext("change-a", "review",
    [{ requestId: "review-1", provider: "review", status: "requested", workspaceHash: "workspace-a" }]);
  assert.match(row.command, / --subject-actor claude-main-session --subject-session sess-1 --subject-provider-family anthropic --subject-model-family claude-opus --subject-model opus-x$/);
  const [fallback] = runtime.authorityNext("change-a", "review", [{
    requestId: "review-1", provider: "review", status: "requested", workspaceHash: "workspace-a",
    mainSessionFallback: { status: "provenance-unavailable",
      subject: { identity: "impl", sessionId: "s0", providerFamily: "openai", modelFamily: "gpt", modelId: "g1" },
      missingProvenance: ["modelFamily", "modelId"] }
  }]);
  assert.match(fallback.command, /--subject-actor impl --subject-session s0 --subject-provider-family openai --subject-model-family gpt --subject-model g1 --main-session-model-family claude-opus --main-session-model opus-x$/);
  assert.deepEqual(fallback.placeholders ?? [], []);
});
await withHostEnv({}, async () => {
  const { runtime } = fixture();
  const [row] = runtime.authorityNext("change-a", "review", [{
    requestId: "review-1", provider: "review", status: "requested", workspaceHash: "workspace-a",
    mainSessionFallback: { status: "provenance-unavailable", subject: { identity: "impl" },
      missingProvenance: ["modelFamily", "modelId"] }
  }]);
  assert.match(row.command, /--subject-actor impl --main-session-model-family <main-session-model-family> --main-session-model <main-session-model>$/);
  assert.deepEqual(row.placeholders, ["main-session-model-family", "main-session-model"]);
});

// N5: during `advance --through proven|archived` the harness-runnable
// configured review starts beside the executable providers for the same
// workspace hash, is joined before classification, and reports its findings
// with failed evidence in one repair batch.
function concurrentFixture(options = {}) {
  let state = { version: 2, id: "change-a", status: "building" };
  let workspaceHash = "workspace-a";
  let proof = null;
  let testOutcome = options.testOutcome || "pass";
  let reviewOutcome = options.reviewOutcome || "pass";
  let testStarted = null;
  // A readiness read before the forced snapshot carries the hash of a snapshot
  // cached before the latest edits; forcing the snapshot refreshes the cache.
  let cachedHash = options.staleCache ? "workspace-stale" : null;
  const discriminationStarted = Promise.withResolvers();
  const discriminationCalls = [];
  const readHash = () => cachedHash || workspaceHash;
  const receipts = {};
  if (options.reusedTests) receipts.test = { status: "pass", hash: workspaceHash };
  const requests = [];
  const delivered = [...(options.deliveredAiAttempts || [])];
  const events = [];
  const reviewCommands = [];
  const testRunIds = [];
  const validity = (provider, hash = workspaceHash) => {
    const receipt = receipts[provider];
    if (!receipt) return "missing";
    if (receipt.hash !== hash) return "stale";
    return receipt.status === "pass" ? "valid" : receipt.status;
  };
  const readiness = () => {
    const pending = ["test", "review"].filter((provider) => validity(provider) !== "valid");
    return {
      version: 1, changeId: "change-a", workspaceHash: readHash(), issues: [],
      status: pending.length ? "NEEDS_USER_DECISION" : "READY",
      externalProviders: pending.filter((provider) => provider === "review"),
      unavailableProviders: [], pendingTasks: [], next: []
    };
  };
  const runtime = createProofExecutionRuntime({
    proofReadinessValue: readiness,
    relevantSnapshot: (_id, _workspace, force) => {
      if (force && cachedHash) cachedHash = null;
      return { id: `snapshot-${workspaceHash}`, workspaceHash };
    },
    loadRuntime: () => state,
    saveRuntime: (next) => { state = next; },
    now: () => "2026-10-01T00:00:00.000Z",
    requiredProviders: () => ["test", "review"],
    receiptValidity: (_id, provider, hash) => ({ provider, validity: validity(provider, hash) }),
    rebindReusableReceipt: () => {},
    executionNodes: () => ({
      nodes: validity("test") === "valid" ? []
        : [{ provider: "test", covers: ["test"], dependsOn: [] }],
      unconfigured: [], unavailable: []
    }),
    collectableExecutionNodes: (_id, nodes) => ({ nodes, blocked: [] }),
    startRequiredServices: async () => [],
    runExecutionDag: async (_id, nodes, proofRunId) => {
      if (!nodes.length) return [];
      const hash = workspaceHash;
      testRunIds.push(proofRunId);
      events.push("test:start");
      testStarted?.resolve();
      await new Promise((resolve) => setImmediate(resolve));
      events.push("test:end");
      if (testOutcome === "interrupted") throw new Error("simulated provider interruption");
      receipts.test = { status: testOutcome, hash };
      return [{ provider: "test", status: testOutcome }];
    },
    durableArtifact: () => { throw new Error("no service artifacts expected"); },
    pendingTasks: () => [],
    proofPreflight: () => {},
    prove: () => {
      proof = { version: 2, status: "pass", proofRunId: "proof-1", workspaceHash,
        providers: ["test", "review"] };
      state = { ...state, status: "proven" };
    },
    proofAudit: () => proof?.workspaceHash === workspaceHash
      ? { valid: true, proof } : { valid: false, reason: "missing-proof" },
    readJson: () => proof,
    proofPath: () => "proof.json",
    providerCapability: (provider) => provider,
    providerConfig: (_id, provider) => ({ adapter: provider === "test" ? "command" : "external" }),
    deliveredAiAttempts: () => delivered,
    authorityStatusValue: () => ({ requests: requests.map((request) => ({ ...request })) }),
    requestAuthority: (_id, flags) => {
      const existing = requests.find((request) => request.workspaceHash === workspaceHash &&
        ["requested", "dispatched", "pending"].includes(request.status));
      if (existing) return existing;
      const request = { requestId: `review-${requests.length + 1}`, type: flags.type,
        provider: "review", status: "requested", workspaceHash };
      requests.push(request);
      return request;
    },
    startConcurrentReview: options.agentRunnable === false ? () => null
      : (_id, request, command, proofRun) => {
        reviewCommands.push({ command, workspaceHash: request.workspaceHash, proofRun });
        testStarted = Promise.withResolvers();
        events.push("review:start");
        return (async () => {
          // Finishes only after the providers started: a serial controller
          // never resolves this and the bounded wait below fails the test.
          if (!options.reusedTests) await testStarted.promise;
          testStarted = null;
          // With `overlapDiscrimination` the review can only finish after the
          // base-source discrimination run began: a controller that joins the
          // review first never lets it finish and the bounded wait fails.
          if (options.overlapDiscrimination) await discriminationStarted.promise;
          events.push("review:end");
          const stored = requests.find((row) => row.requestId === request.requestId);
          stored.status = reviewOutcome === "pass" ? "completed" : "rejected";
          receipts.review = { status: reviewOutcome, hash: request.workspaceHash };
          delivered.push({
            digest: `attempt-${delivered.length + 1}`, resultStatus: reviewOutcome,
            workspaceHash: request.workspaceHash,
            scope: { mode: delivered.length ? "delta" : "full" },
            findings: reviewOutcome === "pass" ? [] : [{
              id: `R${delivered.length + 1}`, severity: "major", path: "src/a.js",
              message: "review blocker",
              claimIds: [], verificationCaseIds: [], ...(options.findingBinding || {})
            }]
          });
        })();
      },
    testDiscrimination: (_id, hash) => {
      discriminationCalls.push(hash);
      events.push("discrimination");
      discriminationStarted.resolve();
      if (options.discriminationError) throw new Error("discrimination infrastructure error");
      return options.discrimination || { status: "pass", findings: [] };
    },
    recordDeterministicReviewClosure: options.closure
      ? (...args) => options.closure({ delivered, receipts, validity }, ...args)
      : undefined,
    markBlocked: () => {}, ...(options.visualReceipt ? { visualReceipt: options.visualReceipt } : {}),
    die: (message, _code, context) => { throw Object.assign(new Error(message), { details: context?.details }); }
  });
  return {
    runtime, events, reviewCommands, receipts, testRunIds, discriminationCalls,
    advance: () => quiet(() => within(
      runtime.proofAdvance("change-a", { concurrentReview: true }), 2000,
      "concurrent review and providers must overlap, not run serially")),
    setTestOutcome: (value) => { testOutcome = value; },
    setReviewOutcome: (value) => { reviewOutcome = value; },
    repair: (next) => { workspaceHash = next; }
  };
}

{
  const run = concurrentFixture();
  const passed = await run.advance();
  assert.equal(passed.status, "PASS");
  assert.deepEqual(run.events.slice(0, 2), ["review:start", "test:start"],
    "review and test providers both start before either finishes");
  assert.equal(run.reviewCommands.length, 1);
  assert.match(run.reviewCommands[0].command,
    /^cloop authority run change-a --request review-1 --subject-actor implementation-agent$/);
  assert.equal(run.reviewCommands[0].workspaceHash, "workspace-a",
    "the review binds to the same workspace hash as the providers");
}

{
  // A readiness hash read from a snapshot cached before the latest edits must
  // not disable the overlap: the pass re-derives it from the forced snapshot.
  const run = concurrentFixture({ staleCache: true });
  const passed = await run.advance();
  assert.equal(passed.status, "PASS");
  assert.deepEqual(run.events.slice(0, 2), ["review:start", "test:start"]);
  assert.equal(run.reviewCommands[0].workspaceHash, "workspace-a",
    "the review binds to the fresh hash, never the cached one");
}

{
  // The base-source discrimination run starts while the review is in flight
  // and is evaluated once, for the workspace hash the review is bound to.
  const run = concurrentFixture({ overlapDiscrimination: true });
  const passed = await run.advance();
  assert.equal(passed.status, "PASS");
  assert.deepEqual(run.events.filter((event) => event !== "test:end"),
    ["review:start", "test:start", "discrimination", "review:end"]);
  assert.deepEqual(run.discriminationCalls, ["workspace-a"]);
}

{
  const run = concurrentFixture({ reusedTests: true, overlapDiscrimination: true });
  const passed = await run.advance();
  assert.equal(passed.status, "PASS");
  assert.deepEqual(run.events, ["review:start", "discrimination", "review:end"],
    "reused Build checks still allow review to overlap the base-source check");
  assert.equal(run.testRunIds.length, 0, "valid Build evidence is not executed again");
  assert.equal(run.reviewCommands.length, 1);
  assert.deepEqual(run.discriminationCalls, ["workspace-a"]);
}

{
  const run = concurrentFixture({ overlapDiscrimination: true, discriminationError: true });
  await assert.rejects(run.advance(), /discrimination infrastructure error/);
  assert.ok(run.events.includes("review:end"),
    "a discrimination exception joins the reviewer before returning recovery");
}

{
  // Non-discriminating tests found beside the review stop with the repair
  // route only after the reviewer finished: no dangling reviewer, and the
  // delivered verdict stays bound to its workspace hash.
  const priorExitCode = process.exitCode;
  const run = concurrentFixture({ overlapDiscrimination: true, discrimination: {
    status: "fail",
    findings: [{ id: "test-discrimination:root", provider: "test", repositoryId: "root",
      message: "tests pass on the base source" }]
  } });
  const stop = await run.advance();
  process.exitCode = priorExitCode;
  assert.equal(stop.stage, "tests-not-discriminating");
  assert.ok(run.events.includes("review:end"), "the reviewer finished before the stop returned");
  assert.notEqual(stop.status, "PASS");
}

{
  // Plain `proof advance` (no advance flag) keeps the serial route.
  const run = concurrentFixture();
  const wait = await quiet(() => within(run.runtime.proofAdvance("change-a"), 2000, "serial"));
  assert.equal(run.reviewCommands.length, 0);
  assert.equal(wait.status, "WAITING_EXTERNAL");
  assert.equal(wait.stage, "review");
}

{
  // A route the harness cannot run stays the same WAIT handoff.
  const run = concurrentFixture({ agentRunnable: false });
  const wait = await run.advance();
  assert.equal(run.reviewCommands.length, 0);
  assert.equal(wait.status, "WAITING_EXTERNAL");
  assert.equal(wait.stage, "review");
}

{
  // The wave cap never starts a concurrent AI review (two waves that did not pass).
  const run = concurrentFixture({ deliveredAiAttempts: [
    { digest: "wave-1", resultStatus: "fail" }, { digest: "wave-2", resultStatus: "fail" }
  ] });
  const wait = await run.advance();
  assert.equal(run.reviewCommands.length, 0);
  assert.equal(wait.status, "WAITING_EXTERNAL");
}

{
  const priorExitCode = process.exitCode;
  // Failed tests and a rejected review at one hash are one REPAIR batch.
  const run = concurrentFixture({ testOutcome: "fail", reviewOutcome: "fail" });
  const stop = await run.advance();
  assert.equal(stop.status, "ACTION_REQUIRED");
  assert.equal(stop.stage, "review-rejected");
  assert.equal(stop.route, "AUTO_REPAIR");
  const plan = JSON.stringify(stop.repairPlan);
  assert.match(plan, /R1/, "the review finding is in the batch");
  assert.match(plan, /test:fail/, "the failed test is in the same batch");

  // A repair that changes the diff invalidates the review exactly as before.
  run.repair("workspace-b");
  run.setTestOutcome("pass");
  run.setReviewOutcome("pass");
  const passed = await run.advance();
  assert.equal(passed.status, "PASS");
  assert.equal(run.reviewCommands.length, 2);
  assert.equal(run.reviewCommands[1].workspaceHash, "workspace-b");
  process.exitCode = priorExitCode;
}

{
  const priorExitCode = process.exitCode;
  // Tests failed, review passed: the failure carries its log digest (no owner); the verdict is reused.
  const log = join(mkdtempSync(join(tmpdir(), "proof-digest-")), "test.log"); writeFileSync(log, "✖ rejects an empty title (1ms)\n");
  const run = concurrentFixture({ testOutcome: "fail", visualReceipt: (_id, provider) => ({ provider, status: "fail", artifacts: [{ type: "command-log", path: log }] }) });
  await assert.rejects(run.advance(), (error) => /evidence collection failed: test:fail/.test(error.message) && error.details?.failureDigests?.[0]?.failures?.[0] === "rejects an empty title");
  assert.equal(run.reviewCommands.length, 1);
  assert.deepEqual(run.receipts.review, { status: "pass", hash: "workspace-a" });
  const stop = await run.advance();
  assert.equal(stop.stage, "evidence-failed");
  assert.doesNotMatch(JSON.stringify(stop.repairPlan), /R1|review/);
  assert.equal(run.reviewCommands.length, 1, "a current review verdict is reused, not rerun");
  // Once the repair changes the diff, the review is invalidated and rerun.
  run.repair("workspace-b");
  run.setTestOutcome("pass");
  const passed = await run.advance();
  assert.equal(passed.status, "PASS");
  assert.equal(run.reviewCommands.length, 2);
  process.exitCode = priorExitCode;
}

// The real deterministic closure over the fixture's stub reviewer history.
function realClosure(criticalCases) {
  return ({ delivered, receipts, validity }, id, provider, workspaceHash) =>
    recordDeterministicReviewClosureOperation({
      providerConfig: (_id, name) => name === "test"
        ? { capability: "test", adapter: "command", criticalCases }
        : { capability: "review", adapter: "external" },
      providerCapability: (_name, config) => config?.capability,
      deliveredAiAttempts: () => delivered,
      receiptPath: (_id, name) => `/receipts/${name}.json`,
      exists: (path) => Boolean(receipts[path.split("/").pop().replace(".json", "")]),
      readJson: (path) => {
        const name = path.split("/").pop().replace(".json", "");
        const receipt = receipts[name] || {};
        return {
          status: receipt.status, workspaceHash: receipt.hash,
          contractFingerprint: "contract",
          review: {
            attemptDigest: delivered.find((row) => row.workspaceHash === receipt.hash)?.digest,
            subjects: []
          }
        };
      },
      reviewAttemptByDigest: () => null,
      reviewAttemptIsValid: () => false,
      contractFingerprint: () => "contract",
      loadRuntime: () => ({}),
      groundingForReview: () => null,
      requiredProviders: () => ["test", "review"],
      receiptValidity: (_id, name, hash) => ({ validity: validity(name, hash) }),
      claimsForProvider: () => [{ id: "claim-a" }],
      stableHash: (value) => JSON.stringify(value),
      relativeReceipt: (path) => path,
      recordRepairClosureAttempt: () => ({ digest: "closure-1" }),
      recordReceipt: (_id, name, status, flags) => {
        receipts[name] = { status, hash: flags.workspaceHash };
      }
    }, id, provider, workspaceHash);
}

{
  const priorExitCode = process.exitCode;
  // R1 regression: a rapid change (no declared critical case) whose two AI
  // waves both failed. After the repair of the final delta's finding, proof
  // used to return the same impossible REPAIR ("bind each blocker to a
  // current declared critical case") forever with the old finding.
  const run = concurrentFixture({
    reviewOutcome: "fail",
    findingBinding: { claimIds: ["claim-a"], verificationCaseIds: ["T001", "npm test"] },
    closure: realClosure(undefined)
  });
  const first = await run.advance();
  assert.equal(first.stage, "review-rejected");
  assert.equal(first.route, "AUTO_REPAIR");
  // The explicit run/snapshot binding reaches the concurrent review.
  assert.deepEqual(run.reviewCommands[0].proofRun, {
    proofRunId: run.testRunIds[0],
    workspaceSnapshotId: "snapshot-workspace-a",
    workspaceHash: "workspace-a"
  }, "the concurrent review receipt names the collection run, not whatever run is active when it finishes");
  assert.match(run.testRunIds[0], /^collect-/);

  run.repair("workspace-b");
  const second = await run.advance();
  assert.equal(run.reviewCommands.length, 2, "the repaired diff gets its delta review wave");
  assert.equal(run.reviewCommands[1].workspaceHash, "workspace-b");
  assert.equal(second.route, "AUTO_REPAIR", "the unrepaired final finding is agent work");
  assert.match(second.next[0].reason, /still describes the current workspace/);

  run.repair("workspace-c");
  const closure = await run.advance();
  assert.equal(run.reviewCommands.length, 2,
    "deterministic closure is tried before any closure review");
  assert.equal(closure.status, "WAITING_EXTERNAL", JSON.stringify(closure));
  assert.deepEqual(closure.requests.map((request) =>
    [request.type, request.workspaceHash]), [["review", "workspace-c"]],
  "the repaired final delta is requested for its one closure review");
  process.exitCode = priorExitCode;
}

{
  const priorExitCode = process.exitCode;
  // The same loop closes deterministically when the final finding binds to a
  // declared critical case with current passing evidence.
  const run = concurrentFixture({
    reviewOutcome: "fail",
    findingBinding: { claimIds: ["claim-a"], verificationCaseIds: ["CASE-A"] },
    closure: realClosure(["CASE-A"])
  });
  await run.advance();
  run.repair("workspace-b");
  await run.advance();
  run.repair("workspace-c");
  const closed = await run.advance();
  assert.equal(closed.status, "PASS");
  assert.equal(run.reviewCommands.length, 2);
  assert.deepEqual(run.receipts.review, { status: "pass", hash: "workspace-c" });
  process.exitCode = priorExitCode;
}

{
  const priorExitCode = process.exitCode;
  // A delta review that no longer reports the first wave's finding closes it.
  const run = concurrentFixture({ reviewOutcome: "fail" });
  await run.advance();
  run.repair("workspace-b");
  run.setReviewOutcome("pass");
  const passed = await run.advance();
  assert.equal(passed.status, "PASS");
  assert.equal(run.reviewCommands.length, 2);
  process.exitCode = priorExitCode;
}

{
  const priorExitCode = process.exitCode;
  // Before the repair, the closure stop says what is unmet instead of the
  // generic binding demand.
  const run = concurrentFixture({
    closure: () => ({ closed: false, route: "AUTO_REPAIR",
      reason: "The final AI delta still describes the current workspace; repair its blocker/major findings before advancing." }),
    deliveredAiAttempts: [
      { digest: "wave-1", resultStatus: "fail", workspaceHash: "workspace-0" },
      { digest: "wave-2", resultStatus: "fail", workspaceHash: "workspace-a" }
    ]
  });
  const stop = await run.advance();
  assert.equal(stop.route, "AUTO_REPAIR");
  assert.match(stop.next[0].reason, /still describes the current workspace/);
  assert.doesNotMatch(stop.next[0].reason, /bind each blocker/);
  process.exitCode = priorExitCode;
}

{
  const priorExitCode = process.exitCode;
  // Once the closure wave is delivered and still failed, the repaired result
  // is the user gate; with only two waves it is a closure review request.
  const exhaustedClosure = () => ({ closed: false, route: "REVIEW_ROUTE_EXHAUSTED",
    findingIds: ["R3"], reason: "no wave remains" });
  const waves = [
    { digest: "wave-1", resultStatus: "fail", workspaceHash: "workspace-0" },
    { digest: "wave-2", resultStatus: "fail", workspaceHash: "workspace-1" },
    { digest: "wave-3", resultStatus: "fail", workspaceHash: "workspace-2",
      findings: [{ id: "R3", severity: "major" }] }
  ];
  const twoWaves = await concurrentFixture({
    closure: exhaustedClosure, deliveredAiAttempts: waves.slice(0, 2)
  }).advance();
  assert.equal(twoWaves.status, "WAITING_EXTERNAL", JSON.stringify(twoWaves));
  const threeWaves = await concurrentFixture({
    closure: exhaustedClosure, deliveredAiAttempts: waves
  }).advance();
  assert.equal(threeWaves.status, "NEEDS_USER_DECISION", JSON.stringify(threeWaves));
  assert.equal(threeWaves.decision.kind, "review-route-exhausted");
  assert.match(threeWaves.decision.summary, /All 3 AI review wave\(s\).*R3/);
  process.exitCode = priorExitCode;
}

{
  // Behavior-changing work whose tests pass on the base source is an agent
  // repair before the proof is finalized; changed tests are progress, an
  // unchanged rerun returns a change-strategy repair, and tests that
  // fail on base let the same gate finalize.
  const priorExitCode = process.exitCode;
  let verdict = "fail";
  const calls = [];
  const flow = fixture({
    phase: "ready", executionNeeded: false,
    testDiscrimination: (hash) => {
      calls.push(hash);
      return verdict === "fail" ? {
        status: "fail",
        findings: [{
          id: "test-discrimination:root", provider: "test", repositoryId: "root",
          classification: "product", severity: "error", rootCause: "tests-pass-on-base",
          message: "test file(s) test/new.test.js in repository 'root' pass on the original code",
          paths: ["test/new.test.js"]
        }]
      } : { status: "pass", findings: [] };
    }
  });
  const repair = await quiet(() => flow.runtime.proofAdvance("change-a"));
  assert.equal(repair.status, "ACTION_REQUIRED", JSON.stringify(repair));
  assert.equal(repair.route, "AUTO_REPAIR");
  assert.equal(repair.stage, "tests-not-discriminating");
  assert.match(repair.next[0].reason, /pass on the original code/);
  assert.deepEqual(repair.repairPlan.tasks[0].paths, ["test/new.test.js"]);
  assert.equal(flow.counters().finalizations, 0);
  const unchanged = await quiet(() => flow.runtime.proofAdvance("change-a"));
  assert.equal(unchanged.status, "ACTION_REQUIRED");
  assert.equal(unchanged.route, "AUTO_REPAIR");
  assert.equal(unchanged.progressed, false);
  assert.equal(unchanged.next[0].kind, "change-strategy");
  assert.deepEqual(unchanged.next[0].findingIds, ["test-discrimination:root"]);
  flow.moveWorkspace("workspace-b");
  flow.setPhase("ready");
  verdict = "pass";
  const proven = await quiet(() => flow.runtime.proofAdvance("change-a"));
  assert.equal(proven.status, "PASS", JSON.stringify(proven));
  assert.deepEqual(calls, ["workspace-a", "workspace-a", "workspace-b"]);
  assert.equal(flow.counters().finalizations, 1);
  process.exitCode = priorExitCode;
}

// A caller that finds the proof running sees where it is: the wave's running
// providers, finished providers with status and duration, and elapsed time.
{
  let release;
  let entered;
  const gate = new Promise((resolve) => { release = resolve; });
  const enteredRun = new Promise((resolve) => { entered = resolve; });
  const progressFlow = fixture({
    phase: "ready",
    runExecutionDag: async (_id, nodes, _proofRunId, options = {}) => {
      options.onProgress?.({ event: "wave", wave: 1, providers: ["lint"], startedAt: "2026-08-14T00:00:00.000Z" });
      options.onProgress?.({ event: "provider", provider: "lint", status: "pass", durationMs: 12 });
      options.onProgress?.({ event: "wave", wave: 2, providers: ["test"], startedAt: "2026-08-14T00:00:01.000Z" });
      entered();
      await gate;
      return nodes.map((node) => ({ provider: node.provider, status: "pass" }));
    }
  });
  const running = quiet(() => progressFlow.runtime.proofAdvance("change-a"));
  await within(enteredRun, 5_000, "proof advance never reached provider execution");
  const contended = await captured(() =>
    progressFlow.runtime.guardProofMutation("change-a", "evidence receipt", () => "must-not-run"));
  assert.equal(contended.result.status, "IN_PROGRESS");
  const progress = contended.result.progress;
  assert.ok(progress, JSON.stringify(contended.result));
  assert.equal(progress.wave, 2);
  assert.deepEqual(progress.running, ["test"]);
  assert.deepEqual(progress.finished, [{ provider: "lint", status: "pass", durationMs: 12 }]);
  assert.equal(typeof progress.elapsedMs, "number");
  release();
  await running;
}

process.exitCode = 0;

console.log("proof advance tests (part 2): PASS");

