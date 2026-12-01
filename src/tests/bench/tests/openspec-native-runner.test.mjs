import assert from "node:assert/strict";
import {
  chmodSync, cpSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import {
  assertDisposableProject, backendLandArgs, collectNativeScorecard, discoverChangeId, watchedStatusReached, observedOutcome, pendingTaskCount, runBenchmarkOracle, runClaude
} from "../openspec-native/run.mjs";
import { projectProcessIds } from "../openspec-native/project-processes.mjs";
import {
  BENCHMARK_VERIFY_AUTHORITY, benchmarkLandAuthority, changeLoopAuthority, oracleRepairPrompt
} from "../openspec-native/run-prompts.mjs";
import {
  provenLandReady
} from "../openspec-native/run-boundaries.mjs";
import {
  operationRowsInWindow, mergeHostExecutions, remainingTimeoutMs, terminalChangeId
} from "../openspec-native/host-stream.mjs";
import { benchmarkEvaluationWorkspace, collectBenchmarkQuality } from "../openspec-native/quality.mjs";
import { validate, write, projectFixture, runRunner, stubHost, outputScratch, removeAll, crapSandbox, statusHost } from "./fixtures/openspec-native-runner-fixture.mjs";

test("disposable marker and unambiguous runtime identity protect live runs", () => {
  const project = projectFixture();
  try {
    assert.doesNotThrow(() => assertDisposableProject(project));
    assert.equal(discoverChangeId(project), "todo");
    write(join(project, ".foundation/runtime/second.json"), { id: "second" });
    assert.equal(discoverChangeId(project), null);
    assert.equal(discoverChangeId(project, "todo"), "todo");
    write(join(project, ".foundation-benchmark.json"), { disposable: false });
    assert.throws(() => assertDisposableProject(project), /disposable=true/);
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("paid Land runner stops the host after backend reaches archived", async () => {
  const project = projectFixture();
  write(join(project, ".foundation/runtime/todo.json"), { id: "todo", status: "proven" });
  const fakeClaude = statusHost(project, "fake-claude.sh", ["archived"]);
  const started = Date.now();
  try {
    const result = await runClaude({
      project, prompt: "finish", claudeBin: fakeClaude, claudeArgs: [],
      timeoutMs: 10000, stopOnArchived: true
    });
    assert.equal(result.terminalReached?.status, "archived");
    assert.equal(result.exitCode, 0);
    assert.equal(result.timedOut, false);
    assert.ok(Date.now() - started < 15000, // well under the host's 30s idle; teardown is slow when loaded
      "runner waited for host narration after terminal backend state");
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("oracle-backed runner stops at proven before allowing Land", async () => {
  const project = projectFixture();
  write(join(project, ".foundation/runtime/todo.json"), { id: "todo", status: "building" });
  const fakeClaude = statusHost(project, "fake-prover.sh", ["proven"]);
  try {
    const result = await runClaude({
      project, prompt: "prove", claudeBin: fakeClaude, claudeArgs: [],
      timeoutMs: 10000, stopOnProven: true
    });
    assert.equal(result.terminalReached?.status, "proven");
    assert.equal(result.exitCode, 0);
    assert.equal(result.timedOut, false);
  } finally { rmSync(project, { recursive: true, force: true }); }
});

// A fake host shaped like Claude Code: the lifecycle command runs as a Bash
// tool call in its own process group (so stopping the host group does not stop
// it) and its tool_result is printed only after it exits.
function hostWithDetachedLifecycle(project, runtime, statuses, { reportResult = true } = {}) {
  const host = join(project, "fake-lifecycle-host.mjs");
  const lifecycle = statuses.map((status) =>
    `await new Promise((done) => setTimeout(done, 700));` +
    `writeFileSync(${JSON.stringify(runtime)}, JSON.stringify({ id: "todo", status: ${JSON.stringify(status)} }));`
  ).join("\n");
  write(host, [
    "#!/usr/bin/env node",
    'import { spawn } from "node:child_process";',
    "const say = (row) => process.stdout.write(`${JSON.stringify(row)}\\n`);",
    'say({ type: "assistant", message: { id: "msg-1", content: [{ type: "tool_use", id: "tool-advance", name: "Bash", input: { command: "cloop advance todo --through archived" } }] } });',
    `const child = spawn(process.execPath, ["--input-type=module", "-e", ${JSON.stringify(
      'import { writeFileSync } from "node:fs";\n' + lifecycle)}], { cwd: ${JSON.stringify(project)}, detached: true, stdio: "ignore" });`,
    reportResult
      ? 'child.on("exit", () => { say({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: "tool-advance", content: "DONE" }] } }); setTimeout(() => {}, 30000); });'
      : "process.exit(0);"
  ].join("\n"));
  chmodSync(host, 0o755);
  return host;
}

// typescript-react-state, paid wave 5: the host's single `advance --through
// archived` passed `proven`, the runner stopped the host there, the orphaned
// Land kept running, and the backend Land raced it (land-grant-session-mismatch)
// until cleanup removed the project mid-archive, leaving `applied`.
test("oracle-backed runner lets an in-flight lifecycle command finish Land before stopping", async () => {
  const project = projectFixture();
  const runtime = join(project, ".foundation/runtime/todo.json");
  write(runtime, { id: "todo", status: "building" });
  const host = hostWithDetachedLifecycle(project, runtime, ["proven", "applied", "archived"]);
  try {
    const result = await runClaude({
      project, prompt: "prove", claudeBin: host, claudeArgs: [],
      timeoutMs: 20000, stopOnProven: true, settleTimeoutMs: 5000
    });
    assert.equal(result.terminalReached?.status, "archived");
    assert.equal(JSON.parse(readFileSync(runtime, "utf8")).status, "archived",
      "the host was stopped while its Land was still running");
    assert.deepEqual(projectProcessIds(project), []);
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("runner waits for a host-orphaned project process before scoring", async () => {
  const project = projectFixture();
  const runtime = join(project, ".foundation/runtime/todo.json");
  write(runtime, { id: "todo", status: "proven" });
  const host = hostWithDetachedLifecycle(project, runtime, ["applied", "archived"],
    { reportResult: false });
  try {
    const result = await runClaude({
      project, prompt: "land", claudeBin: host, claudeArgs: [],
      timeoutMs: 20000, settleTimeoutMs: 10000
    });
    // Only Linux can observe host-orphaned processes (/proc), so only Linux
    // waits for the detached lifecycle to finish before scoring.
    if (process.platform === "linux") {
      assert.equal(JSON.parse(readFileSync(runtime, "utf8")).status, "archived");
      assert.match(result.stderr, /waited for 1 host-orphaned project process/);
    }
    assert.deepEqual(projectProcessIds(project), []);
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("a proven watcher accepts the Land states one advance moves through", () => {
  assert.equal(watchedStatusReached("proven", "proven"), true);
  assert.equal(watchedStatusReached("proven", "applied"), true);
  assert.equal(watchedStatusReached("proven", "archived"), true);
  assert.equal(watchedStatusReached("proven", "building"), false);
  assert.equal(watchedStatusReached("archived", "applied"), false);
});

test("a paid benchmark lane approves the spec explicitly so hosts never stop or self-approve", () => {
  const paid = changeLoopAuthority({ selfReviewAuthorized: true, landAuthorized: true, oracleConfigured: true });
  assert.match(paid, /approves the compiled spec \(decision ref benchmark:spec-approval\)/);
  assert.doesNotMatch(changeLoopAuthority({}), /approves the compiled spec/);
  assert.doesNotMatch(changeLoopAuthority({ landAuthorized: true }), /approves the compiled spec/);
});

test("an oracle-backed benchmark keeps Land with the backend", () => {
  assert.equal(benchmarkLandAuthority({ landAuthorized: false }), "");
  const backendOwned = benchmarkLandAuthority({ landAuthorized: true, oracleConfigured: true });
  assert.match(backendOwned, /does not grant Land authority/);
  assert.match(backendOwned, /--through proven/);
  assert.doesNotMatch(backendOwned, /continue until the change is landed/);
  assert.match(benchmarkLandAuthority({ landAuthorized: true, oracleConfigured: false }),
    /authorizes Land; continue until the change is landed and archived/);
});

test("repair continuation must leave the initial proven state before it can finish", async () => {
  const project = projectFixture();
  write(join(project, ".foundation/runtime/todo.json"), { id: "todo", status: "proven" });
  const fakeClaude = statusHost(project, "fake-repair.sh", ["building", "proven"]);
  try {
    const result = await runClaude({
      project, prompt: "repair", claudeBin: fakeClaude, claudeArgs: [],
      timeoutMs: 10000, stopOnProven: true
    });
    assert.equal(result.terminalReached?.status, "proven");
    assert.ok(result.stopwatch.wallMs >= 1500,
      "runner mistook the pre-existing proven state for repaired proof");
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("host continuation accounting preserves total requests and wall time", () => {
  const merged = mergeHostExecutions({
    stdout: "first\n", stderr: "", observedModelRequests: 3,
    stopwatch: { wallMs: 100, startedAt: "start", finishedAt: "middle" }
  }, {
    exitCode: 0, timedOut: false, stdout: "second\n", stderr: "warning\n",
    observedModelRequests: 4, terminalReached: { status: "proven" },
    stopwatch: { wallMs: 250, startedAt: "middle", finishedAt: "finish" }
  });
  assert.equal(merged.observedModelRequests, 7);
  assert.equal(merged.stopwatch.wallMs, 350);
  assert.equal(merged.stopwatch.startedAt, "start");
  assert.equal(merged.stopwatch.finishedAt, "finish");
  assert.equal(merged.stdout, "first\nsecond\n");
});

test('composite oracle evaluates repository sandboxes without altering the shared seed or targets', () => {
  const project=projectFixture();
  const rootBox=join(project,'.foundation/sandboxes/todo');
  const repoBox=join(project,'.foundation/repository-sandboxes/todo/backend');
  write(join(project,'backend/value.txt'),'target seed');
  write(join(rootBox,'backend/value.txt'),'shared seed');
  write(join(rootBox,'backend/removed.txt'),'obsolete');
  write(join(rootBox,'package.json'),'{}');
  write(join(repoBox,'value.txt'),'proven repository bytes');
  write(join(repoBox,'.git'),'gitdir: outside\n');
  write(join(project,'.foundation/runtime/todo.json'),{id:'todo',status:'proven',
    repositories:{backend:{path:repoBox,targetPath:join(project,'backend'),mode:'worktree'}}});
  const oracle=join(project,'oracle.sh');
  write(oracle, `#!/bin/sh
if [ "$(cat "$1/backend/value.txt")" = "proven repository bytes" ] && [ ! -e "$1/backend/removed.txt" ] && [ ! -e "$1/backend/.git" ]; then
  echo '{"verdict":"pass","score":1,"max":1,"results":{"CURRENT":"pass"}}'
else
  echo '{"verdict":"fail","score":0,"max":1,"results":{"CURRENT":"fail"}}'
fi
`);
  try {
    assert.equal(runBenchmarkOracle({project,changeId:'todo',oraclePath:oracle}).verdict,'pass');
    assert.equal(readFileSync(join(rootBox,'backend/value.txt'),'utf8'),'shared seed');
    assert.equal(readFileSync(join(project,'backend/value.txt'),'utf8'),'target seed');
    assert.ok(existsSync(join(rootBox,'backend/removed.txt')));
    const evaluation=benchmarkEvaluationWorkspace(project,'todo');
    const workspace=evaluation.workspace;
    evaluation.cleanup(); assert.equal(existsSync(workspace),false);
    rmSync(repoBox,{recursive:true,force:true});
    assert.equal(runBenchmarkOracle({project,changeId:'todo',oraclePath:oracle}).reason,'oracle-workspace-unavailable');
    write(join(project,'.foundation/runtime/todo.json'),{id:'todo',status:'archived',repositories:{backend:{path:repoBox}}});
    assert.equal(benchmarkEvaluationWorkspace(project,'todo').workspace,realpathSync(project));
  } finally {rmSync(project,{recursive:true,force:true});}
});

// A ten-repository paid run graded correct work 8/12: the root sandbox skips
// nested repositories, so ones the change never selected were missing.
test('composite oracle takes unselected catalog repositories from the target', () => {
  const project=projectFixture();
  const rootBox=join(project,'.foundation/sandboxes/todo');
  const repoBox=join(project,'.foundation/repository-sandboxes/todo/backend');
  write(join(rootBox,'package.json'),'{}');
  write(join(repoBox,'value.txt'),'changed');
  write(join(project,'backend/value.txt'),'seed');
  write(join(project,'auth/index.mjs'),'unselected');
  write(join(project,'auth/.git'),'gitdir: outside\n');
  write(join(project,'openspec/repositories.yaml'),{version:1,repositories:[
    {id:'backend',path:'backend'},{id:'auth',path:'auth'},{id:'escape',path:'../outside'}]});
  write(join(project,'.foundation/runtime/todo.json'),{id:'todo',status:'proven',
    repositories:{backend:{path:repoBox,targetPath:join(project,'backend'),mode:'worktree'}}});
  const evaluation=benchmarkEvaluationWorkspace(project,'todo');
  try {
    assert.equal(readFileSync(join(evaluation.workspace,'backend/value.txt'),'utf8'),'changed');
    assert.equal(readFileSync(join(evaluation.workspace,'auth/index.mjs'),'utf8'),'unselected');
    assert.equal(existsSync(join(evaluation.workspace,'auth/.git')),false);
  } finally {evaluation.cleanup(); rmSync(project,{recursive:true,force:true});}
});

test('archived delivery with an unchecked canonical task ledger is not benchmark completion', () => {
  const project=projectFixture();
  const archived='openspec/changes/archive/2026-10-12-todo';
  write(join(project,'.foundation/runtime/todo.json'),{id:'todo',status:'archived',archivedChangePath:archived});
  rmSync(join(project,'openspec/changes/todo'),{recursive:true,force:true});
  write(join(project,archived,'tasks.md'),'- [ ] T001 backend\n- [ ] T002 SDK\n- [ ] T003 web\n');
  try {
    const outcome=observedOutcome({project,changeId:'todo',envelope:{},exitCode:0,timedOut:false,
      oracle:{configured:true,measurement:'measured',verdict:'pass'}});
    assert.equal(outcome.landStatus,'archived');
    assert.equal(outcome.requiredEvidencePassed,true);
    assert.equal(outcome.pendingTasks,3);
    assert.equal(outcome.status,'incomplete');
    assert.equal(outcome.failureClass,'required-work-or-proof-incomplete');
  } finally {rmSync(project,{recursive:true,force:true});}
});

test("backend Land receives an integer remaining timeout", () => {
  assert.equal(remainingTimeoutMs(1800000, 712603.532083), 1087396);
  assert.equal(remainingTimeoutMs(100, 999.5), 1000);
});

test("a no-dispatch proven resume keeps its preflight change identity", () => {
  assert.equal(terminalChangeId({ terminalReached: { changeId: "existing" } }, null),
    "existing");
  assert.equal(terminalChangeId({}, "discovered"), "discovered");
});

test("runner uses the registered internal Land operation", () => {
  assert.deepEqual(backendLandArgs("change"), ["advance", "change", "--through", "archived"]);
});

// "Run the canonical project test" sent the agent to raw `npm test` and
// `node --test`, which consumers deliberately do not pre-allow.
test("oracle repair verifies only through pre-allowed harness commands", () => {
  const prompt = oracleRepairPrompt("change-a", ["boundary-zero", "no-collateral"]);
  assert.match(prompt, /oracle failed: boundary-zero, no-collateral\./);
  assert.match(prompt, /cloop advance change-a --through build/);
  assert.match(prompt, /cloop exec change-a --task <task> -- <verify>/);
  assert.match(prompt, /cloop advance change-a --through proven/);
  assert.match(prompt, /Never run a test runner .* directly/);
  assert.doesNotMatch(prompt, /canonical project test/);
  assert.match(prompt, /Do not Land/);
  // The harness sees no failing task for a hidden-oracle defect: the prompt
  // must say so and demand a code change, or the repair session ends with
  // "target reached" and no edit (observed three times on 2026-10-29).
  assert.match(prompt, /will report its target reached/);
  assert.match(prompt, /Do not stop there/);
  // The oracle repair re-proves an edited workspace, which needs another AI
  // review wave; a high-tier change that already spent both on Build and an
  // amendment stops at the review-exhausted user decision (observed 2026-10-30).
  // The lane is that user and grants exactly one wave under a recorded ref.
  assert.match(prompt, /authority extend-review change-a --decision-ref user-prompt:oracle-repair-review-wave/);
  assert.match(prompt, /Never record a human verdict yourself/);
  assert.match(prompt, /add a test that fails on the old code/);
  assert.match(prompt, /Finish with code changed/);
});

test("initial benchmark authority keeps projectCommand as verify and runs checks via the harness", () => {
  assert.match(BENCHMARK_VERIFY_AUTHORITY, /projectCommand as each draft task's verify value/);
  assert.match(BENCHMARK_VERIFY_AUTHORITY, /only through each Build task's returned checkCommand/);
  assert.match(BENCHMARK_VERIFY_AUTHORITY, /cloop advance/);
  assert.match(BENCHMARK_VERIFY_AUTHORITY, /never a raw test runner/);
  assert.doesNotMatch(BENCHMARK_VERIFY_AUTHORITY, /canonical project test command/);
});

test("proven resume fast-path requires a passing backend Land check", () => {
  const project = projectFixture();
  try {
    write(join(project, ".claude/harness/foundation.mjs"), `#!/usr/bin/env node
process.exit(process.argv[2] === "land-check" ? 0 : 1);
`);
    assert.equal(provenLandReady(project, "todo"), true);
    write(join(project, ".claude/harness/foundation.mjs"), `#!/usr/bin/env node
process.stderr.write("stale proof\\n"); process.exit(1);
`);
    assert.equal(provenLandReady(project, "todo"), false);
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("outcome requires checked tasks and passing proof", () => {
  const project = projectFixture();
  try {
    assert.equal(pendingTaskCount("- [ ] one\n- [x] two\n  - [ ] three\n"), 2);
    const complete = observedOutcome({
      project, changeId: "todo", envelope: {}, exitCode: 0, timedOut: false
    });
    assert.equal(complete.status, "completed");
    assert.equal(complete.requiredEvidencePassed, true);
    assert.equal(complete.pendingTasks, 0);
    write(join(project, ".foundation/runtime/todo.json"), {
      id: "todo", status: "proven"
    });
    const notLanded = observedOutcome({
      project, changeId: "todo", envelope: {}, exitCode: 0, timedOut: false
    });
    assert.equal(notLanded.status, "incomplete");
    assert.equal(notLanded.failureClass, "land-not-archived");
    assert.equal(notLanded.landStatus, "awaiting-user");
    write(join(project, ".foundation/runtime/todo.json"), { id: "todo", status: "applied" });
    const interrupted = observedOutcome({
      project, changeId: "todo", envelope: {}, exitCode: 0, timedOut: false
    });
    assert.equal(interrupted.failureClass, "land-not-archived");
    assert.equal(interrupted.landStatus, "interrupted-resumable");
    write(join(project, "openspec/changes/todo/tasks.md"), "- [ ] unfinished\n");
    const incomplete = observedOutcome({
      project, changeId: "todo", envelope: {}, exitCode: 0, timedOut: false
    });
    assert.equal(incomplete.status, "incomplete");
    assert.equal(incomplete.failureClass, "required-work-or-proof-incomplete");
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("outcome follows the runtime's dated OpenSpec archive path", () => {
  const project = projectFixture();
  try {
    const dated = "openspec/changes/archive/2026-09-03-todo";
    write(join(project, dated, "tasks.md"), "# Tasks\n\n- [x] implementation\n");
    rmSync(join(project, "openspec/changes/todo"), { recursive: true, force: true });
    write(join(project, ".foundation/runtime/todo.json"), {
      id: "todo", status: "archived", archivedChangePath: dated
    });
    const outcome = observedOutcome({
      project, changeId: "todo", envelope: {}, exitCode: 0, timedOut: false
    });
    assert.equal(outcome.pendingTasks, 0);
    assert.equal(outcome.status, "completed");
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("a configured task oracle is required in addition to workflow proof", () => {
  const project = projectFixture();
  try {
    const failed = observedOutcome({
      project, changeId: "todo", envelope: {}, exitCode: 0, timedOut: false,
      oracle: { configured: true, measurement: "measured", verdict: "fail" }
    });
    assert.equal(failed.status, "failed");
    assert.equal(failed.failureClass, "task-oracle-failed");
    const unavailable = observedOutcome({
      project, changeId: "todo", envelope: {}, exitCode: 0, timedOut: false,
      oracle: { configured: true, measurement: "unavailable", verdict: null }
    });
    assert.equal(unavailable.failureClass, "task-oracle-unavailable");
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("deterministic oracles are parsed and invalid output stays unavailable", () => {
  const project = projectFixture();
  const scripts = mkdtempSync(join(tmpdir(), "foundation-native-oracle-"));
  try {
    const passing = join(scripts, "pass.sh");
    write(passing, "printf '%s\\n' '{\"verdict\":\"pass\",\"score\":2,\"max\":2,\"results\":{\"AC1\":\"pass\",\"AC2\":\"pass\"}}'\n");
    const measured = runBenchmarkOracle({
      project, changeId: "todo", oraclePath: passing
    });
    assert.equal(measured.measurement, "measured");
    assert.equal(measured.verdict, "pass");
    assert.equal(measured.score, 2);
    assert.equal("diagnostics" in measured, false, "a passing oracle carries no diagnostics");
    // A case that fails only on CI must name its cause in the test's message.
    const failing = join(scripts, "fail.sh");
    write(failing, "printf '%s\\n' '{\"verdict\":\"fail\",\"score\":1,\"max\":2,\"results\":{\"AC1\":\"pass\",\"AC2\":\"fail\"},\"diagnostics\":{\"AC1\":\"noise\",\"AC2\":\"expected 409, got 500\"}}'\n");
    assert.deepEqual(runBenchmarkOracle({ project, changeId: "todo", oraclePath: failing }).diagnostics,
      { AC2: "expected 409, got 500" });
    const invalid = join(scripts, "invalid.sh");
    write(invalid, "printf '%s\\n' 'not-json'\n");
    assert.equal(runBenchmarkOracle({
      project, changeId: "todo", oraclePath: invalid
    }).reason, "oracle-output-invalid");
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(scripts, { recursive: true, force: true });
  }
});

test("outcome reads Build task completion from the active sandbox", () => {
  const project = projectFixture();
  try {
    write(join(project, "openspec/changes/todo/tasks.md"), "- [ ] implementation\n");
    write(join(project, ".foundation/sandboxes/todo/openspec/changes/todo/tasks.md"),
      "- [x] implementation\n");
    const outcome = observedOutcome({
      project, changeId: "todo", envelope: {}, exitCode: 0, timedOut: false
    });
    assert.equal(outcome.pendingTasks, 0,
      "the isolated Build workspace is authoritative while its sandbox is active");
    assert.equal(outcome.status, "completed");
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("collector joins metrics, operations, quality, and completion truth", () => {
  const project = projectFixture();
  try {
    const scorecard = collectNativeScorecard({
      scenario: "todolist-r2", repeat: 1, runId: "run-1", project,
      config: { prompt: "/dev create app todolist" },
      envelope: { total_cost_usd: 2, model: "sonnet" },
      stopwatch: {
        wallMs: 5000, startedAt: "2026-08-28T01:00:00Z",
        finishedAt: "2026-08-28T01:00:05Z"
      },
      metrics: {
        requests: 3, cost: 1.25,
        usageAvailability: { classification: "measured" }
      },
      provenance: { commit: "abc", dirty: false }
    });
    assert.equal(scorecard.outcome.complete, true);
    assert.equal(scorecard.operations.total, 2);
    assert.equal(scorecard.quality.crapMaximum, 1);
    assert.equal(scorecard.quality.product.functions, 1);
    assert.equal(scorecard.quality.tooling.measurement, "unavailable");
    assert.equal(scorecard.usage.costUsd, 2);
    assert.equal(validate(scorecard), true, JSON.stringify(validate.errors));
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("resume scorecards isolate operations and prefer per-run host usage", () => {
  const project = projectFixture();
  try {
  const rows = [
    { operation: "old", status: "completed",
      startedAt: "2026-08-28T00:59:00Z", durationMs: 9000 },
    { operation: "current", status: "completed",
      startedAt: "2026-08-28T01:00:02Z", durationMs: 25 }
  ];
  const stopwatch = {
    wallMs: 5000, startedAt: "2026-08-28T01:00:00Z",
    finishedAt: "2026-08-28T01:00:05Z",
    startedEpochMs: Date.parse("2026-08-28T01:00:00Z")
  };
  assert.deepEqual(operationRowsInWindow(rows, stopwatch), [rows[1]]);
  const scorecard = collectNativeScorecard({
    scenario: "resume", repeat: 1, runId: "resume-1",
    project, changeId: "todo", stopwatch,
    envelope: { total_cost_usd: 0.5, num_turns: 4, usage: {
      input_tokens: 3, output_tokens: 9,
      cache_creation_input_tokens: 11, cache_read_input_tokens: 13
    } },
    metrics: { requests: 99, inputTokens: 999, outputTokens: 999,
      cacheCreationTokens: 999, cacheReadTokens: 999,
      activeTimeMs: 9999, unattributedWaitMs: 9999 },
    operationRows: rows, provenance: { commit: "abc", dirty: false }
  });
  assert.equal(scorecard.operations.total, 1);
  assert.deepEqual(scorecard.operations.byCommand, { current: 1 });
  assert.equal(scorecard.timing.harnessActiveMs, 25);
  assert.equal(scorecard.timing.unattributedWaitMs, null);
  assert.equal(scorecard.usage.modelRequests, 4);
  assert.equal(scorecard.usage.outputTokens, 9);
  assert.equal(scorecard.usage.cacheReadTokens, 13);
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("completed greenfield Node projects produce measured CRAP quality", async () => {
  const { project, sandbox } = crapSandbox();
  try {
    write(join(sandbox, "package.json"), {
      type: "module", scripts: { test: "node --test" }
    });
    write(join(sandbox, "src/math.mjs"),
      "export function absolute(value) { return value < 0 ? -value : value; }\n");
    write(join(sandbox, "test/math.test.mjs"), [
      "import assert from 'node:assert/strict';",
      "import test from 'node:test';",
      "import { absolute } from '../src/math.mjs';",
      "test('covers both branches', () => {",
      "  assert.equal(absolute(-2), 2); assert.equal(absolute(2), 2);",
      "});", ""
    ].join("\n"));
    const report = await collectBenchmarkQuality({ project, changeId: "todo" });
    assert.equal(report.protocol, "foundation-quality-v1");
    assert.equal(report.collector, "openspec-native-node-quality-v1");
    assert.equal(report.summary.unmapped, 0);
    assert.ok(report.summary.functions >= 1);
    assert.ok(report.functions.every((fn) => fn.coveragePercent !== null));
    assert.ok(report.functions.every((fn) => fn.crap !== null));
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("bare CommonJS sandboxes produce measured CRAP without package.json", async () => {
  const { project, sandbox } = crapSandbox();
  try {
    write(join(sandbox, "window.js"), [
      "function lastN(items, n) { return n <= 0 ? [] : items.slice(-n); }",
      "module.exports = { lastN };", ""
    ].join("\n"));
    write(join(sandbox, "window.test.js"), [
      "const test = require('node:test');",
      "const assert = require('node:assert/strict');",
      "const { lastN } = require('./window');",
      "test('zero and positive windows', () => {",
      "  assert.deepEqual(lastN([1, 2], 0), []);",
      "  assert.deepEqual(lastN([1, 2], 1), [2]);",
      "});", ""
    ].join("\n"));
    const report = await collectBenchmarkQuality({ project, changeId: "todo" });
    assert.equal(report.protocol, "foundation-quality-v1");
    assert.ok(report.summary.functions >= 1);
    assert.ok(report.functions.every((fn) => fn.coveragePercent !== null));
    assert.ok(report.functions.every((fn) => fn.crap !== null));
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("dependency-free Python sandboxes produce measured CRAP quality", async () => {
  const { project, sandbox } = crapSandbox();
  try {
    write(join(sandbox, "calculator.py"), [
      "def absolute(value):",
      "    if value < 0:",
      "        return -value",
      "    return value", ""
    ].join("\n"));
    write(join(sandbox, "tools/check_evidence.py"), [
      "def evidence_ok(value):", "    return bool(value)", ""
    ].join("\n"));
    write(join(sandbox, "tests/test_calculator.py"), [
      "import unittest", "from calculator import absolute",
      "from tools.check_evidence import evidence_ok", "",
      "class CalculatorTests(unittest.TestCase):",
      "    def test_both_branches(self):",
      "        self.assertEqual(absolute(-2), 2)",
      "        self.assertEqual(absolute(2), 2)",
      "        self.assertTrue(evidence_ok('receipt'))", ""
    ].join("\n"));
    const report = await collectBenchmarkQuality({ project, changeId: "todo" });
    assert.equal(report.protocol, "foundation-quality-v1");
    assert.equal(report.collector, "openspec-native-python-stdlib-quality-v1");
    assert.equal(report.summary.unmapped, 0);
    assert.ok(report.summary.functions >= 1);
    assert.ok(report.functions.every((fn) => fn.coveragePercent === 100));
    assert.ok(report.functions.every((fn) => fn.crap !== null));
    assert.deepEqual(new Set(report.functions.map((fn) => fn.surface)),
      new Set(["product", "tooling"]));
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("Python API oracle requires the boundary fix and a regression test", () => {
  const project = mkdtempSync(join(tmpdir(), "foundation-python-oracle-"));
  const task = fileURLToPath(new URL("../tasks/15-python-api-validation", import.meta.url));
  try {
    cpSync(join(task, "seed"), project, { recursive: true });
    const before = runBenchmarkOracle({
      project, oraclePath: join(task, "oracle/run.sh")
    });
    assert.equal(before.verdict, "fail");
    assert.equal(before.results.AC1_regression_first, "fail");

    const apiPath = join(project, "user_api.py");
    write(apiPath, readFileSync(apiPath, "utf8").replace(
      "not isinstance(seat_count, int)", "type(seat_count) is not int"));
    const testPath = join(project, "tests/test_user_api.py");
    write(testPath, `${readFileSync(testPath, "utf8")}\nclass BoundaryRegression(unittest.TestCase):\n` +
      "    def test_boolean_seat_count_is_rejected(self):\n" +
      "        self.assertIn('seat_count', validate_workspace({'seat_count': True}))\n");
    const after = runBenchmarkOracle({
      project, oraclePath: join(task, "oracle/run.sh")
    });
    assert.equal(after.verdict, "pass");
    assert.equal(after.score, 5);
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("collect-only CLI emits a schema-valid scorecard without a paid host run", () => {
  const project = projectFixture();
  const { outputDir, output } = outputScratch("foundation-native-scorecard-");
  try {
    const result = runRunner([
      "--collect-only",
      "--scenario", "todolist-r2",
      "--project", project,
      "--change-id", "todo",
      "--run-id", "fixture-run",
      "--wall-ms", "4000",
      "--started-at", "2026-08-28T01:00:00Z",
      "--finished-at", "2026-08-28T01:00:04Z",
      "--output", output
    ]);
    assert.equal(result.status, 0, result.stderr);
    const scorecard = JSON.parse(readFileSync(output, "utf8").trim());
    assert.equal(scorecard.outcome.status, "completed");
    assert.equal(scorecard.usage.costUsd, 1.25);
    assert.equal(scorecard.timing.wallMs, 4000);
    assert.equal(scorecard.operations.hostToolCalls.measurement, "unavailable",
      "no host stream means unknown tool calls, not zero");
    assert.equal(validate(scorecard), true, JSON.stringify(validate.errors));
  } finally { removeAll(project, outputDir); }
});

test("collect-only CLI scores the change-loop packet and validates it", () => {
  const project = projectFixture();
  write(join(project, "openspec/changes/todo/proposal.md"), [
    "# Change: Todo", "", "## Why", "", "Users lose track of work.", "",
    "## Why", "", "Repeated section.", ""
  ].join("\n"));
  write(join(project, "openspec/changes/todo/design.md"), "# Design\n\n## Context\n\nOne store.\n");
  const { outputDir, output } = outputScratch("foundation-native-scorecard-");
  try {
    const result = runRunner([ "--collect-only", "--scenario", "todolist-r2",
      "--project", project, "--change-id", "todo", "--run-id", "packet-run",
      "--wall-ms", "4000", "--started-at", "2026-08-28T01:00:00Z",
      "--finished-at", "2026-08-28T01:00:04Z", "--output", output
    ]);
    assert.equal(result.status, 0, result.stderr);
    const scorecard = JSON.parse(readFileSync(output, "utf8").trim());
    assert.ok(scorecard.packet, "a change-loop run carries packet metrics");
    assert.ok(["measured", "partial"].includes(scorecard.packet.measurement));
    assert.equal(scorecard.packet.path, "openspec/changes/todo");
    assert.ok(scorecard.packet.words.proposal > 0);
    assert.ok(scorecard.packet.words.design > 0);
    assert.ok(scorecard.packet.words.tasks > 0);
    assert.equal(scorecard.packet.duplicateSections.count, 1);
    assert.equal(validate(scorecard), true, JSON.stringify(validate.errors));
  } finally { removeAll(project, outputDir); }
});

test("a run without a packet reports it unavailable; a baseline has none", () => {
  const project = projectFixture();
  try {
    const common = {
      scenario: "todolist-r2", repeat: 1, runId: "run-1", project,
      stopwatch: { wallMs: 1, startedAt: "2026-08-28T01:00:00Z", finishedAt: "2026-08-28T01:00:01Z" },
      metrics: {}, provenance: { commit: "abc", dirty: false },
      packet: { measurement: "unavailable", reason: "packet-unavailable", path: null }
    };
    const loop = collectNativeScorecard(common);
    assert.equal(loop.packet.measurement, "unavailable");
    assert.equal(loop.packet.words.proposal, null, "unknown is never a zero");
    assert.equal(validate(loop), true, JSON.stringify(validate.errors));
    const baseline = collectNativeScorecard({ ...common, arm: "baseline" });
    assert.equal(baseline.packet, undefined);
    assert.equal(validate(baseline), true, JSON.stringify(validate.errors));
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("collect-only CLI persists categorized host tool calls from a saved stream", () => {
  const project = projectFixture();
  const { outputDir, output } = outputScratch("foundation-native-tool-calls-");
  const stream = join(outputDir, "host.stream.jsonl");
  const call = (id, name, input) => ({ type: "assistant", message: { id: `m-${id}`,
    content: [{ type: "tool_use", id, name, input }] } });
  write(stream, `${[
    call("t1", "Bash", { command: "node .claude/harness/foundation.mjs advance todo" }),
    call("t2", "Read", { file_path: ".claude/skills/build/SKILL.md" }),
    call("t3", "Read", { file_path: ".foundation/runtime/todo.json" }),
    call("t4", "Write", { file_path: "openspec/changes/todo/draft.json" }),
    call("t5", "Edit", { file_path: "src/cart.js" }),
    call("t6", "Bash", { command: "node --test" }),
    call("t7", "TodoWrite", { todos: [] }),
    { type: "result", total_cost_usd: 1.25, num_turns: 7 }
  ].map(JSON.stringify).join("\n")}\n`);
  try {
    const result = runRunner([ "--collect-only", "--scenario", "tiny-feature",
      "--project", project, "--change-id", "todo", "--run-id", "tool-calls",
      "--envelope", stream, "--wall-ms", "4000", "--output", output
    ]);
    assert.equal(result.status, 0, result.stderr);
    const scorecard = JSON.parse(readFileSync(output, "utf8").trim());
    assert.deepEqual(scorecard.operations.hostToolCalls, {
      measurement: "measured", total: 7,
      byTool: { Bash: 2, Read: 2, Write: 1, Edit: 1, TodoWrite: 1 },
      byCategory: {
        harnessCli: 1, harnessDocReads: 1, stateReads: 1, harnessArtifactWrites: 1,
        productWrites: 1, testRuns: 1, other: 1
      }
    });
    assert.equal(validate(scorecard), true, JSON.stringify(validate.errors));
  } finally { removeAll(project, outputDir); }
});

test("collect-only CLI refuses completed status when its oracle fails", () => {
  const project = projectFixture();
  const { outputDir, output } = outputScratch("foundation-native-oracle-cli-");
  const oracle = join(outputDir, "oracle.sh");
  write(oracle, "printf '%s\\n' '{\"verdict\":\"fail\",\"score\":1,\"max\":2,\"results\":{\"AC1\":\"pass\",\"AC2\":\"fail\"}}'\n");
  try {
    const result = runRunner([
      "--collect-only",
      "--scenario", "brownfield",
      "--project", project,
      "--change-id", "todo",
      "--run-id", "oracle-fail",
      "--wall-ms", "4000",
      "--oracle", oracle,
      "--output", output
    ]);
    assert.equal(result.status, 1, "a task-correctness failure fails the benchmark command");
    const scorecard = JSON.parse(readFileSync(output, "utf8").trim());
    assert.equal(scorecard.outcome.failureClass, "task-oracle-failed");
    assert.equal(scorecard.outcome.requiredEvidencePassed, true);
    assert.equal(scorecard.oracle.verdict, "fail");
    assert.equal(validate(scorecard), true, JSON.stringify(validate.errors));
  } finally { removeAll(project, outputDir); }
});

test("live CLI path launches the configured host and measures whole-run walltime", () => {
  const project = projectFixture();
  const { outputDir, output } = outputScratch("foundation-native-live-stub-");
  const host = join(outputDir, "claude-stub");
  stubHost(host, `#!/bin/sh
printf '%s' '{"type":"result","subtype":"success","is_error":false,"total_cost_usd":2.75,"duration_ms":5,"model":"stub-model"}'
`);
  try {
    const result = runRunner([
      "--scenario", "todolist-r2",
      "--project", project,
      "--prompt", "/dev create app todolist",
      "--change-id", "todo",
      "--run-id", "live-stub",
      "--claude-bin", host,
      "--timeout-ms", "5000",
      "--output", output
    ]);
    assert.equal(result.status, 0, `${result.stderr}\n${result.stdout.slice(0,3500)}`);
    const scorecard = JSON.parse(readFileSync(output, "utf8").trim());
    assert.equal(scorecard.outcome.complete, true);
    assert.equal(scorecard.usage.costUsd, 2.75);
    assert.equal(scorecard.provenance.actualModel, "stub-model");
    assert.ok(scorecard.timing.wallMs >= 0);
    assert.equal(scorecard.timing.wallSource, "runner-monotonic-stopwatch");
    assert.equal(validate(scorecard), true, JSON.stringify(validate.errors));
  } finally { removeAll(project, outputDir); }
});
