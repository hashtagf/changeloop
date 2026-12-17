#!/usr/bin/env node

import { spawn, spawnSync } from "node:child_process";
import {
  existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";

import { benchArm, buildScorecard, costMeasurement, digest, isBaselineArm } from "./scorecard.mjs";
import { shellCheck } from "./lab.mjs";
import { runLifecycle } from "./lifecycle.mjs";
import {
  benchmarkEvaluationWorkspace, collectBenchmarkQuality, collectPacketMetrics
} from "./quality.mjs";
import {
  readJsonLines, operationRowsInWindow, DEFAULT_HOST_MODEL, guardrailOutcomes, streamToolUseIds, streamToolResultIds, streamUsage, parseHostOutput, requestedHostModel, writeResult, mergeHostExecutions, hostSessionRecords, hostSessionCost, remainingHostCostBudget, remainingTimeoutMs, terminalChangeId
} from "./host-stream.mjs";
import {
  externalAuthorityBoundary, proofDecisionBoundary, provenLandReady
} from "./run-boundaries.mjs";
import {
  required, changeLoopAuthority, baselinePrompt, baselineOutcome, oracleRepairPrompt
} from "./run-prompts.mjs";
import { settleProjectProcesses } from "./project-processes.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../../../..");
const DEFAULT_OUTPUT = join(ROOT, "src/tests/bench/results/openspec-native-scorecards.jsonl");

function parseArgs(argv) {
  const result = { _: [], "claude-arg": [] };
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (!value.startsWith("--")) { result._.push(value); continue; }
    const key = value.slice(2);
    if (key === "collect-only" || key === "dry-run") { result[key] = true; continue; }
    if (key === "claude-arg") {
      if (index + 1 >= argv.length) throw new Error("--claude-arg requires a value");
      result[key].push(argv[++index]);
      continue;
    }
    if (index + 1 >= argv.length) throw new Error(`--${key} requires a value`);
    result[key] = argv[++index];
  }
  return result;
}

function readJson(path, fallback = null) {
  if (!path || !existsSync(path)) return fallback;
  try { return JSON.parse(readFileSync(path, "utf8")); } catch { return fallback; }
}


function git(args, cwd = ROOT) {
  const result = spawnSync("git", args, { cwd, encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : null;
}

export function assertDisposableProject(project) {
  const marker = readJson(join(project, ".foundation-benchmark.json"));
  if (marker?.disposable !== true)
    throw new Error("benchmark project must contain .foundation-benchmark.json with disposable=true");
  if (!existsSync(join(project, ".claude/harness/foundation.mjs")))
    throw new Error("benchmark project must contain an installed Change Loop harness");
}

// The no-harness arm: the same disposable guard, plus proof that nothing of
// Change Loop is present, so its numbers can never borrow harness behavior.
export const BASELINE_FORBIDDEN_PATHS = Object.freeze([
  ".claude", "openspec", ".foundation", "WORKFLOW.md", "foundation.json"
]);

export function assertBaselineProject(project) {
  const marker = readJson(join(project, ".foundation-benchmark.json"));
  if (marker?.disposable !== true)
    throw new Error("benchmark project must contain .foundation-benchmark.json with disposable=true");
  const present = BASELINE_FORBIDDEN_PATHS.filter((path) => existsSync(join(project, path)));
  if (present.length)
    throw new Error(`baseline project must not contain Change Loop files: ${present.join(", ")}`);
  return marker;
}

export function discoverChangeId(project, explicit = null, startedAtMs = null) {
  if (explicit) return explicit;
  const runtime = join(project, ".foundation/runtime");
  if (!existsSync(runtime)) return null;
  const candidates = readdirSync(runtime, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => ({
      id: entry.name.slice(0, -5),
      mtimeMs: statSync(join(runtime, entry.name)).mtimeMs
    }))
    .filter((entry) => startedAtMs === null || entry.mtimeMs >= startedAtMs - 1000)
    .sort((left, right) => right.mtimeMs - left.mtimeMs);
  return candidates.length === 1 ? candidates[0].id : null;
}

export function pendingTaskCount(content) {
  if (typeof content !== "string") return null;
  return content.split(/\r?\n/).filter((line) => /^\s*-\s*\[\s\]/.test(line)).length;
}

function activeChangePath(project, changeId) {
  const direct = join(project, "openspec/changes", changeId);
  if (existsSync(direct)) return direct;
  const state = readJson(join(project, ".foundation/runtime", `${changeId}.json`), {});
  const recordedArchive = state.archivedChangePath
    ? join(project, state.archivedChangePath) : null;
  if (recordedArchive && existsSync(recordedArchive)) return recordedArchive;
  const archived = join(project, "openspec/changes/archive", changeId);
  return existsSync(archived) ? archived : null;
}

function taskContent(project, changeId, change) {
  const sandboxTasks = join(project, ".foundation/sandboxes", changeId,
    "openspec/changes", changeId, "tasks.md");
  if (existsSync(sandboxTasks)) return readFileSync(sandboxTasks, "utf8");
  const controlTasks = change && join(change, "tasks.md");
  return controlTasks && existsSync(controlTasks)
    ? readFileSync(controlTasks, "utf8") : null;
}

export function observedOutcome({
  project, changeId, envelope, exitCode, timedOut, oracle = null,
  budgetExhausted = null, decisionBoundary = null
}) {
  if (decisionBoundary) {
    const state = changeId
      ? readJson(join(project, ".foundation/runtime", `${changeId}.json`), {}) : {};
    const change = changeId ? activeChangePath(project, changeId) : null;
    const tasks = changeId ? pendingTaskCount(taskContent(project, changeId, change)) : null;
    return {
      status: "needs-user-decision",
      failureClass: `external-authority-${decisionBoundary.provider || "unknown"}`,
      changeId, workflowStatus: decisionBoundary.workflowStatus ?? state.status ?? null,
      pendingTasks: decisionBoundary.pendingTasks ?? tasks,
      requiredEvidencePassed: false, proofStatus: null, landStatus: null,
      decisionProvider: decisionBoundary.provider,
      decisionKind: decisionBoundary.kind,
      decisionFingerprint: decisionBoundary.fingerprint,
      decisionDetectionSource: decisionBoundary.detectionSource,
      decisionFirstSeenWallMs: decisionBoundary.firstSeenWallMs ?? null,
      requestsAtDecision: decisionBoundary.requestsAtDecision ?? null,
      requestsAfterDecision: decisionBoundary.requestsAfterDecision ?? null,
      suppressedDuplicateDecisions: decisionBoundary.suppressedDuplicateCount ?? 0
    };
  }
  if (!changeId) return {
    status: budgetExhausted ? "needs-user-decision"
      : timedOut ? "timeout" : exitCode === 0 ? "incomplete" : "failed",
    failureClass: budgetExhausted ? `budget-exhausted-${budgetExhausted.kind}`
      : timedOut ? "host-timeout" : exitCode === 0 ? "change-not-discovered" : "host-exit",
    changeId: null, workflowStatus: null, pendingTasks: null,
    requiredEvidencePassed: null, proofStatus: null, landStatus: null
  };
  const state = readJson(join(project, ".foundation/runtime", `${changeId}.json`), {});
  const change = activeChangePath(project, changeId);
  const tasks = pendingTaskCount(taskContent(project, changeId, change));
  const proof = readJson(join(project, ".foundation/receipts", changeId, "proof.json"));
  const requiredEvidencePassed = proof?.status === "pass";
  const hostFailed = !budgetExhausted &&
    (timedOut || exitCode !== 0 || envelope?.is_error === true);
  const oracleRequired = oracle?.configured === true;
  const oracleUnavailable = oracleRequired && oracle?.measurement !== "measured";
  const oracleFailed = oracleRequired && oracle?.verdict !== "pass";
  const landed = state.status === "archived";
  const complete = !hostFailed && tasks === 0 && requiredEvidencePassed &&
    !oracleFailed && landed;
  return {
    status: budgetExhausted ? "needs-user-decision"
      : timedOut ? "timeout" : hostFailed || oracleFailed
      ? "failed" : complete ? "completed" : "incomplete",
    failureClass: budgetExhausted ? `budget-exhausted-${budgetExhausted.kind}`
      : timedOut ? "host-timeout"
      : exitCode !== 0 ? `host-exit-${exitCode}`
        : envelope?.is_error === true ? "host-result-error"
          : oracleUnavailable ? "task-oracle-unavailable"
            : oracleFailed ? "task-oracle-failed"
          : complete ? null
            : tasks === 0 && requiredEvidencePassed && !oracleFailed && !landed
              ? "land-not-archived"
              : "required-work-or-proof-incomplete",
    changeId,
    workflowStatus: state.status || null,
    pendingTasks: tasks,
    requiredEvidencePassed,
    proofStatus: proof?.status || null,
    landStatus: state.status === "archived" ? "archived"
      : state.status === "proven" ? "awaiting-user"
        : state.status === "applied" ? "interrupted-resumable" : null
  };
}

// A lifecycle lane is complete only when every lifecycle check passed; the
// first change reaching `archived` is necessary, not sufficient.
export function lifecycleOutcome(base, run) {
  if (base.status === "completed" && run.summary?.strict !== true)
    return { ...base, status: "failed", failureClass: "lifecycle-check-failed" };
  if (run.stop && base.status !== "completed")
    return { ...base, status: "needs-user-decision",
      failureClass: `budget-exhausted-${run.stop.kind}` };
  return base;
}

// Both changes' operation logs belong to the one lane.
export function lifecycleOperationRows(project, run) {
  return ["a", "b"].flatMap((key) => {
    const id = run.changeIds?.[key];
    return id ? [
      ...readJsonLines(join(project, ".foundation/logs", id, "operations.jsonl")),
      ...readJsonLines(join(project, ".foundation/logs", id, "inspections.jsonl"))
    ] : [];
  });
}

export function runBenchmarkOracle({ project, changeId, oraclePath, timeoutMs = 120000 }) {
  if (!oraclePath) return {
    configured: false, measurement: "unavailable", verdict: null,
    score: null, max: null, results: {}, reason: "not-configured", source: null
  };
  const source = resolve(oraclePath);
  if (!existsSync(source)) return {
    configured: true, measurement: "unavailable", verdict: null,
    score: null, max: null, results: {}, reason: "oracle-not-found", source
  };
  let evaluation;
  let execution;
  try {
    evaluation = benchmarkEvaluationWorkspace(project, changeId);
    execution = spawnSync("sh", [source, evaluation.workspace], {
      cwd: project, encoding: "utf8", timeout: timeoutMs,
      env: { ...process.env, FOUNDATION_TELEMETRY: "0" },
      maxBuffer: 10 * 1024 * 1024
    });
  } catch (error) {
    return {configured:true,measurement:'unavailable',verdict:null,score:null,max:null,
      results:{},reason:'oracle-workspace-unavailable',source};
  } finally {evaluation?.cleanup();}
  if (execution.status !== 0) return {
    configured: true, measurement: "unavailable", verdict: null,
    score: null, max: null, results: {},
    reason: execution.error?.code === "ETIMEDOUT" ? "oracle-timeout" : "oracle-exit",
    source
  };
  let value;
  try { value = JSON.parse(String(execution.stdout || "").trim()); }
  catch { value = null; }
  const resultsValid = value?.results && typeof value.results === "object" &&
    !Array.isArray(value.results) && Object.values(value.results)
      .every((result) => ["pass", "fail"].includes(result));
  if (!value || !["pass", "fail"].includes(value.verdict) ||
      !Number.isInteger(value.score) || !Number.isInteger(value.max) ||
      value.score < 0 || value.max < 1 || value.score > value.max || !resultsValid ||
      value.score !== Object.values(value.results).filter((result) => result === "pass").length ||
      value.max !== Object.keys(value.results).length ||
      value.verdict !== (value.score === value.max ? "pass" : "fail"))
    return {
      configured: true, measurement: "unavailable", verdict: null,
      score: null, max: null, results: {}, reason: "oracle-output-invalid", source
    };
  // A failing case keeps the oracle's own message (bounded), so a failure seen
  // only on CI names its cause instead of a bare "fail".
  const diagnostics = Object.fromEntries(Object.entries(value.diagnostics || {})
    .filter(([id, message]) => value.results[id] === "fail" && typeof message === "string")
    .map(([id, message]) => [id, message.slice(0, 500)]));
  return {
    configured: true, measurement: "measured", verdict: value.verdict,
    score: value.score, max: value.max, results: value.results,
    ...(Object.keys(diagnostics).length ? { diagnostics } : {}),
    reason: null, source
  };
}

function metricsFor(project, changeId) {
  if (!changeId) return null;
  const result = spawnSync(process.execPath,
    [join(project, ".claude/harness/foundation.mjs"), "metrics", changeId], {
      cwd: project, encoding: "utf8", env: { ...process.env, FOUNDATION_TELEMETRY: "0" }
    });
  if (result.status !== 0) return null;
  try { return JSON.parse(result.stdout); } catch { return null; }
}

export function collectNativeScorecard({
  scenario, repeat, runId, project, config = {}, envelope = {}, metrics = null,
  quality = null, operationRows = null, syntheticOperationRows = [], stopwatch = {}, exitCode = 0,
  timedOut = false, budgetExhausted = null, changeId = null, provenance = {},
  hostTelemetry = {}, hostUsage = {}, oracle = null, decisionBoundary = null,
  arm = "change-loop", outcome = null, packet = undefined, lifecycle = undefined
}) {
  const baseline = isBaselineArm(arm);
  const discovered = baseline ? null
    : discoverChangeId(project, changeId, stopwatch.startedEpochMs ?? null);
  const resolvedMetrics = metrics ?? metricsFor(project, discovered) ?? {};
  const operationCandidates = operationRows ?? (discovered ? [
    ...readJsonLines(join(project, ".foundation/logs", discovered, "operations.jsonl")),
    ...readJsonLines(join(project, ".foundation/logs", discovered, "inspections.jsonl"))
  ] : []);
  const operations = operationRowsInWindow([
    ...operationCandidates,
    ...(Array.isArray(syntheticOperationRows) ? syntheticOperationRows : [])
  ], stopwatch);
  const qualityReport = quality ?? readJson(
    join(project, ".foundation/test-results/quality/crap.json"));
  const reviewerEvents = discovered
    ? readJsonLines(join(project, ".foundation/logs", discovered, "events.jsonl")) : undefined;
  return buildScorecard({
    scenario, arm, repeat, runId, config, envelope, metrics: resolvedMetrics,
    quality: qualityReport, operationRows: operations, reviewerEvents,
    hostTelemetry: { ...hostTelemetry, guardrail: guardrailOutcomes(project, stopwatch) },
    hostUsage,
    stopwatch,
    // Change packet metrics (collectPacketMetrics) belong to change-loop runs
    // only; the caller collects them asynchronously.
    ...(baseline || packet === undefined ? {} : { packet }),
    ...(baseline || lifecycle === undefined ? {} : { lifecycle }),
    outcome: outcome ?? (baseline
      ? baselineOutcome({ envelope, exitCode, timedOut, budgetExhausted, oracle })
      : observedOutcome({
          project, changeId: discovered, envelope, exitCode, timedOut, oracle,
          budgetExhausted, decisionBoundary
        })),
    oracle,
    provenance: {
      commit: provenance.commit ?? git(["rev-parse", "HEAD"]),
      dirty: provenance.dirty ?? Boolean(git(["status", "--porcelain"])),
      host: provenance.host ?? "claude-code",
      requestedModel: provenance.requestedModel ?? null,
      actualModel: provenance.actualModel ?? envelope.model ?? null,
      hostSettings: provenance.hostSettings ?? null
    }
  });
}

// Land continues past `proven` inside one `advance --through archived`, so a
// runner watching for `proven` must also accept the states Land moves through.
export function watchedStatusReached(watched, status) {
  if (!watched || !status) return false;
  return status === watched ||
    (watched === "proven" && ["applied", "archived"].includes(status));
}

// Model requests made up to the moment the backend reached the terminal state,
// reported apart from the host's closing narration after it.
export function requestsUntilTerminal(total, atTerminal) {
  const upTo = Number.isInteger(atTerminal) ? Math.min(atTerminal, total) : total;
  return { observedModelRequests: upTo || null, postTerminalModelRequests: total - upTo };
}

// Every arm runs with the host's user-level Claude Code settings isolated: a
// developer's global hooks (for example a Bash-rewriting `rtk` hook), plugins,
// permissions, and MCP servers otherwise leak into the lab and change prompts
// and tool results between machines. Project and local settings still load, so
// the Change Loop arm keeps its installed hooks and the baseline has none.
// Authentication is unaffected (it is not a settings source).
export const HOST_SETTINGS_ISOLATION = Object.freeze({
  isolated: true, settingSources: "project,local", strictMcpConfig: true
});
const HOST_ISOLATION_ARGS = Object.freeze([
  "--setting-sources", HOST_SETTINGS_ISOLATION.settingSources, "--strict-mcp-config"
]);

// The exact host argv; the dry-run plan prints this same value.
export function hostArgv(prompt, claudeArgs = []) {
  return ["-p", prompt, "--output-format", "stream-json", "--verbose",
    ...HOST_ISOLATION_ARGS, "--model", DEFAULT_HOST_MODEL, ...claudeArgs];
}

// Both arms pass the same budget flag the same way.
export function budgetClaudeArgs(args) {
  return args["max-cost-usd"]
    ? [...args["claude-arg"], "--max-budget-usd", args["max-cost-usd"]]
    : args["claude-arg"];
}

function costBudgetExhausted(row, claudeArgs) { // the host stopped at its --max-budget-usd cap
  if (row?.type !== "result" || row.subtype !== "error_max_budget_usd") return null;
  const capIndex = claudeArgs.lastIndexOf("--max-budget-usd");
  return { kind: "cost-usd", used: row.total_cost_usd ?? null, target: capIndex >= 0 ? Number(claudeArgs[capIndex + 1]) : null };
}

export function runClaude({ project, prompt, claudeBin, claudeArgs, timeoutMs,
  maxModelRequests = null, maxToolCalls = null, selfReviewAuthorized = false,
  stopOnArchived = false, stopOnProven = false, detectExternalAuthority = true,
  terminalGraceMs = 120000, settleTimeoutMs = 60000, finalEnvelopeGraceMs = 0,
  killWhen = null, killPollMs = 250, changeId: explicitChangeId = null }) {
  return new Promise((resolveRun) => {
    // With two changes in one project, discovery by recency is ambiguous: a
    // session that resumes a known change names it.
    const initialChangeId = discoverChangeId(project, explicitChangeId);
    const initialStatus = initialChangeId
      ? readJson(join(project, ".foundation/runtime", `${initialChangeId}.json`), {}).status
      : null;
    const startedAt = new Date().toISOString();
    const startedEpochMs = Date.now();
    const started = performance.now();
    const child = spawn(claudeBin, hostArgv(prompt, claudeArgs), {
      cwd: project, env: process.env, detached: process.platform !== "win32",
      stdio: ["ignore", "pipe", "pipe"]
    });
    const stdout = [];
    const stderr = [];
    const requestIds = new Set();
    const toolUseIds = new Set();
    const pendingToolUseIds = new Set();
    let terminalSeenAt = null;
    let terminalWallMs = null;
    let requestsAtTerminal = null;
    let sawResult = false;
    let partialLine = "";
    let budgetExhausted = null;
    let decisionBoundary = null;
    let terminalReached = null;
    let sawNonWatchedStatus = !stopOnProven || initialStatus !== "proven";
    let forceTimer = null;
    const terminate = () => {
      try {
        if (process.platform === "win32") child.kill("SIGTERM");
        else process.kill(-child.pid, "SIGTERM");
      } catch { child.kill("SIGTERM"); }
      if (!forceTimer) forceTimer = setTimeout(() => {
        try {
          if (process.platform === "win32") child.kill("SIGKILL");
          else process.kill(-child.pid, "SIGKILL");
        } catch { child.kill("SIGKILL"); }
      }, 5000);
    };
    const watchedStatus = stopOnProven ? "proven" : stopOnArchived ? "archived" : null;
    const terminalTimer = watchedStatus ? setInterval(() => {
      const changeId = discoverChangeId(project, explicitChangeId, startedEpochMs);
      if (!changeId) return;
      const state = readJson(join(project, ".foundation/runtime", `${changeId}.json`), {});
      if (!watchedStatusReached(watchedStatus, state.status)) {
        sawNonWatchedStatus = true;
        terminalSeenAt = null;
        return;
      }
      if (!sawNonWatchedStatus && state.status === initialStatus) return;
      // A tool call still in flight may be the lifecycle command carrying the
      // change through Land. Stopping the host now would orphan that command
      // mid-Land and race the backend Land, so let it return first.
      terminalSeenAt ??= Date.now();
      if (pendingToolUseIds.size && Date.now() - terminalSeenAt < terminalGraceMs) return;
      // The host's final result envelope carries the run's cost. Give it a short
      // grace to finish its closing message, but the measured wall time is the
      // moment the backend reached the terminal state, not the narration after.
      if (terminalWallMs === null) {
        terminalWallMs = performance.now() - started;
        // Timers run before I/O in an event-loop turn, so after a stalled turn
        // the host's lines written before the terminal state may still wait in
        // the pipe. Count requests once that pending output has been read.
        setImmediate(() => { requestsAtTerminal ??= requestIds.size; });
      }
      if (finalEnvelopeGraceMs > 0 && !sawResult &&
          Date.now() - terminalSeenAt < finalEnvelopeGraceMs) return;
      terminalReached = { changeId, status: state.status, observedAt: new Date().toISOString() };
      clearInterval(terminalTimer);
      terminate();
    }, 250) : null;
    // Interruption injection: `killWhen` is a pure observation of the project
    // (for example, the first completed task). The host group is SIGKILLed with
    // no grace, as a crashed or reclaimed session would be, and the result says
    // exactly where it happened so a later session can be held to resume it.
    let interrupted = null;
    const killTimer = typeof killWhen === "function" ? setInterval(() => {
      let hit = false;
      try { hit = Boolean(killWhen({ project, startedEpochMs })); } catch { hit = false; }
      if (!hit || interrupted) return;
      interrupted = { observedAt: new Date().toISOString(),
        wallMs: performance.now() - started, requests: requestIds.size,
        toolCalls: toolUseIds.size };
      clearInterval(killTimer);
      try {
        if (process.platform === "win32") child.kill("SIGKILL");
        else process.kill(-child.pid, "SIGKILL");
      } catch { child.kill("SIGKILL"); }
    }, killPollMs) : null;
    child.stdout.on("data", (chunk) => {
      stdout.push(chunk);
      const lines = `${partialLine}${chunk}`.split(/\r?\n/);
      partialLine = lines.pop() || "";
      for (const line of lines) {
        let row;
        try { row = JSON.parse(line); } catch { continue; }
        if (row?.type === "result") sawResult = true;
        const costCap = costBudgetExhausted(row, claudeArgs);
        if (costCap) { budgetExhausted = costCap; terminate(); }
        const requestId = row?.type === "assistant"
          ? row.message?.id || row.request_id || null : null;
        if (requestId) requestIds.add(requestId);
        for (const toolUseId of streamToolUseIds(row)) {
          toolUseIds.add(toolUseId);
          pendingToolUseIds.add(toolUseId);
        }
        for (const toolUseId of streamToolResultIds(row)) pendingToolUseIds.delete(toolUseId);
        const detected = detectExternalAuthority ? externalAuthorityBoundary(row) : null;
        const benchmarkSelfReview = selfReviewAuthorized &&
          detected?.kind === "independent-review" &&
          detected?.recommended === "prepare-for-reviewer";
        if (!decisionBoundary && detected && !benchmarkSelfReview) {
          decisionBoundary = {
            ...detected,
            firstSeenWallMs: performance.now() - started,
            requestsAtDecision: requestIds.size,
            requestsAfterDecision: 0,
            suppressedDuplicateCount: 0
          };
          terminate();
        } else if (decisionBoundary && detected?.fingerprint === decisionBoundary.fingerprint) {
          decisionBoundary.suppressedDuplicateCount += 1;
        }
      }
      if (!decisionBoundary && !budgetExhausted && Number.isInteger(maxModelRequests) &&
          maxModelRequests > 0 && requestIds.size >= maxModelRequests) {
        budgetExhausted = { kind: "model-requests", used: requestIds.size,
          target: maxModelRequests };
        terminate();
      }
      if (!decisionBoundary && !budgetExhausted && Number.isInteger(maxToolCalls) &&
          maxToolCalls > 0 && toolUseIds.size >= maxToolCalls) {
        budgetExhausted = { kind: "tool-calls", used: toolUseIds.size,
          target: maxToolCalls };
        terminate();
      }
    });
    child.stderr.on("data", (chunk) => stderr.push(chunk));
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      terminate();
    }, timeoutMs);
    child.on("error", (error) => {
      clearTimeout(timer);
      if (terminalTimer) clearInterval(terminalTimer);
      if (killTimer) clearInterval(killTimer);
      if (forceTimer) clearTimeout(forceTimer);
      resolveRun({
        exitCode: terminalReached ? 0 : 127, timedOut: false, budgetExhausted,
        decisionBoundary, terminalReached, interrupted,
        stdout: "", stderr: error.message,
        observedModelRequests: requestIds.size || null,
        observedToolCalls: toolUseIds.size || null,
        stopwatch: {
          wallMs: performance.now() - started, startedAt,
          finishedAt: new Date().toISOString(), startedEpochMs
        }
      });
    });
    child.on("close", async (code) => {
      clearTimeout(timer);
      if (terminalTimer) clearInterval(terminalTimer);
      if (killTimer) clearInterval(killTimer);
      if (forceTimer) clearTimeout(forceTimer);
      const settled = await settleProjectProcesses(project, { timeoutMs: settleTimeoutMs });
      if (settled.observed) stderr.push(Buffer.from(
        `bench: waited for ${settled.observed} host-orphaned project process(es); ` +
        `force-stopped ${settled.killed}\n`));
      if (decisionBoundary)
        decisionBoundary.requestsAfterDecision = Math.max(0,
          requestIds.size - decisionBoundary.requestsAtDecision);
      resolveRun({
        exitCode: terminalReached ? 0 : code ?? 1,
        timedOut: terminalReached ? false : timedOut,
        budgetExhausted: terminalReached ? null : budgetExhausted,
        decisionBoundary: terminalReached ? null : decisionBoundary,
        terminalReached, interrupted,
        stdout: Buffer.concat(stdout).toString("utf8"),
        stderr: Buffer.concat(stderr).toString("utf8"),
        ...requestsUntilTerminal(requestIds.size, terminalReached ? requestsAtTerminal : null),
        observedToolCalls: toolUseIds.size || null,
        stopwatch: {
          wallMs: terminalReached && terminalWallMs !== null && finalEnvelopeGraceMs > 0
            ? terminalWallMs : performance.now() - started,
          finalEnvelopeWaitMs: terminalReached && terminalWallMs !== null && finalEnvelopeGraceMs > 0
            ? Math.max(0, performance.now() - started - terminalWallMs) : 0,
          startedAt, finishedAt: new Date().toISOString(), startedEpochMs
        }
      });
    });
  });
}

export function backendLandArgs(changeId) {
  return ["advance", changeId, "--through", "archived"];
}

function runtimeStatus(project, changeId) {
  return changeId
    ? readJson(join(project, ".foundation/runtime", `${changeId}.json`), {}).status || null
    : null;
}

// The pre-Land oracle, repaired until it passes or a repair is refused. A
// repair session can end without reporting `proven` while the change is
// still proven; the reported oracle is then rerun on the repaired work, never
// the verdict from before the repair (two paid runs reported 32/33 for work
// that scored 33/33).
export async function oracleRepairLoop({ evaluate, repair, reachedProven }) {
  let oracle;
  let stale = false;
  do {
    oracle = evaluate();
    stale = false;
    if (oracle.verdict === "pass" || !(await repair(oracle))) break;
    stale = true;
  } while (reachedProven());
  return stale ? evaluate() : oracle;
}

// The zero-cost plan: exactly what a live run would hand the host.
export function hostPlan({ arm, scenario, request, execution = null,
  decisionBoundary = null, oracle = null }) {
  if (!request) return {
    protocol: "foundation-openspec-native-host-plan-v1", arm, scenario,
    dispatch: false,
    reason: decisionBoundary ? "preflight-decision-boundary"
      : execution?.terminalReached ? `resume-${execution.terminalReached.status}` : "no-dispatch"
  };
  return {
    protocol: "foundation-openspec-native-host-plan-v1",
    arm, scenario, dispatch: true,
    cwd: request.project,
    claudeBin: request.claudeBin,
    argv: hostArgv(request.prompt, request.claudeArgs),
    prompt: request.prompt,
    timeoutMs: request.timeoutMs,
    maxModelRequests: request.maxModelRequests,
    maxToolCalls: request.maxToolCalls,
    stopOnArchived: request.stopOnArchived === true,
    stopOnProven: request.stopOnProven === true,
    oracle
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const scenario = required(args.scenario, "--scenario");
  const project = resolve(required(args.project, "--project"));
  const repeat = Number(args.repeat || 1);
  const runId = args["run-id"] || `${scenario}-${repeat}-${Date.now()}`;
  const output = resolve(args.output || DEFAULT_OUTPUT);
  const arm = benchArm(args.arm);
  const baseline = isBaselineArm(arm);
  if (args['max-cost-usd'] !== undefined &&
      (!Number.isFinite(Number(args['max-cost-usd'])) || Number(args['max-cost-usd']) <= 0))
    throw new Error('--max-cost-usd must be positive');
  const marker = baseline ? assertBaselineProject(project) : null;
  if (!baseline) assertDisposableProject(project);
  const projectCommand = baseline
    ? required(args["project-command"] || marker.projectCommand,
      "--project-command (or .foundation-benchmark.json projectCommand)")
    : null;
  let execution;
  let decisionBoundary = null;
  let request = null;
  let lifecycleConfig = null;
  let lifecycleRun = null;
  if (args["collect-only"]) {
    execution = {
      exitCode: Number(args["exit-code"] || 0), timedOut: args["timed-out"] === "true",
      stdout: args.envelope ? readFileSync(resolve(args.envelope), "utf8") : "{}",
      stderr: "",
      stopwatch: {
        wallMs: args["wall-ms"] === undefined ? null : Number(args["wall-ms"]),
        startedAt: args["started-at"] || null,
        finishedAt: args["finished-at"] || null,
        startedEpochMs: args["started-epoch-ms"] === undefined
          ? null : Number(args["started-epoch-ms"])
      }
    };
  } else if (baseline) {
    // No lifecycle state exists, so no preflight and no terminal watch: the
    // host's own exit ends the run.
    request = {
      project,
      prompt: baselinePrompt({ prompt: args.prompt, projectCommand,
        review: arm === "baseline-review" }),
      claudeBin: args["claude-bin"] || "claude",
      claudeArgs: budgetClaudeArgs(args),
      timeoutMs: Number(args["timeout-ms"] || 1800000),
      maxModelRequests: args["max-model-requests"]
        ? Number(args["max-model-requests"]) : null,
      maxToolCalls: args["max-tool-calls"] ? Number(args["max-tool-calls"]) : null,
      selfReviewAuthorized: false,
      stopOnArchived: false,
      stopOnProven: false,
      detectExternalAuthority: false
    };
  } else if (args.lifecycle) {
    // A scripted lifecycle lane starts like an ordinary change-loop run; the
    // driver (lifecycle.mjs) owns every later session, so this request is only
    // the first session's plan.
    if (!args.oracle) throw new Error("--lifecycle needs --oracle");
    lifecycleConfig = JSON.parse(args.lifecycle);
    request = {
      project,
      prompt: [required(args.prompt, "--prompt"), changeLoopAuthority({
        selfReviewAuthorized: args["test-self-review"] === "true",
        landAuthorized: args["test-land"] === "true", oracleConfigured: true
      })].filter(Boolean).join("\n\n"),
      claudeBin: args["claude-bin"] || "claude",
      claudeArgs: budgetClaudeArgs(args),
      timeoutMs: Number(args["timeout-ms"] || 1800000),
      maxModelRequests: args["max-model-requests"] ? Number(args["max-model-requests"]) : null,
      maxToolCalls: args["max-tool-calls"] ? Number(args["max-tool-calls"]) : null,
      selfReviewAuthorized: args["test-self-review"] === "true",
      stopOnArchived: false, stopOnProven: false
    };
  } else {
    const preflightChangeId = args["change-id"] || discoverChangeId(project);
    const preflightStartedAt = new Date().toISOString();
    const preflightStartedEpochMs = Date.now();
    const preflightStarted = performance.now();
    const preflightState = preflightChangeId
      ? readJson(join(project, ".foundation/runtime", `${preflightChangeId}.json`), {}) : {};
    const resumeArchived = Boolean(args.oracle) && args["test-land"] === "true" &&
      preflightState.status === "archived";
    const resumeProven = !resumeArchived && Boolean(args.oracle) &&
      args["test-land"] === "true" &&
      preflightState.status === "proven" && provenLandReady(project, preflightChangeId);
    const preflightBoundary = resumeProven || resumeArchived
      ? null : proofDecisionBoundary(project, preflightChangeId);
    const authorizedSelfReview = args["test-self-review"] === "true" &&
      preflightBoundary?.kind === "independent-review";
    decisionBoundary = authorizedSelfReview ? null : preflightBoundary;
    if (resumeProven || resumeArchived) {
      execution = {
        exitCode: 0, timedOut: false, budgetExhausted: null,
        observedModelRequests: 0, noModelDispatch: true, stdout: "", stderr: "",
        terminalReached: { changeId: preflightChangeId,
          status: resumeArchived ? "archived" : "proven",
          observedAt: new Date().toISOString() },
        stopwatch: {
          wallMs: performance.now() - preflightStarted,
          startedAt: preflightStartedAt, finishedAt: new Date().toISOString(),
          startedEpochMs: preflightStartedEpochMs
        }
      };
    } else if (decisionBoundary) {
      decisionBoundary = {
        ...decisionBoundary,
        firstSeenWallMs: performance.now() - preflightStarted,
        requestsAtDecision: 0,
        requestsAfterDecision: 0,
        suppressedDuplicateCount: 0
      };
      const finishedAt = new Date().toISOString();
      execution = {
        exitCode: 0, timedOut: false, budgetExhausted: null,
        observedModelRequests: 0, noModelDispatch: true, stdout: "", stderr: "",
        stopwatch: {
          wallMs: performance.now() - preflightStarted,
          startedAt: preflightStartedAt, finishedAt,
          startedEpochMs: preflightStartedEpochMs
        }
      };
    } else {
      const selfReviewAuthorized = args["test-self-review"] === "true";
      const landAuthorized = args["test-land"] === "true";
      const benchmarkAuthority = changeLoopAuthority({
        selfReviewAuthorized, landAuthorized, oracleConfigured: Boolean(args.oracle)
      });
      request = {
        project,
        prompt: [required(args.prompt, "--prompt"), benchmarkAuthority]
          .filter(Boolean).join("\n\n"),
        claudeBin: args["claude-bin"] || "claude",
        claudeArgs: budgetClaudeArgs(args),
        timeoutMs: Number(args["timeout-ms"] || 1800000),
        maxModelRequests: args["max-model-requests"]
          ? Number(args["max-model-requests"]) : null,
        maxToolCalls: args["max-tool-calls"] ? Number(args["max-tool-calls"]) : null,
        selfReviewAuthorized,
        stopOnArchived: landAuthorized && !args.oracle,
        stopOnProven: landAuthorized && Boolean(args.oracle),
        finalEnvelopeGraceMs: args["final-envelope-grace-ms"] !== undefined
          ? Number(args["final-envelope-grace-ms"]) : 15000
      };
    }
  }
  if (args["dry-run"] && !args["collect-only"]) {
    const plan = hostPlan({ arm, scenario, request,
      execution, decisionBoundary, oracle: args.oracle || null });
    if (lifecycleConfig) plan.lifecycle = {
      sessions: ["a-build (SIGKILL mid-Build)", "a-amend-resume", "b-build (stacked)",
        "oracle repairs and b-merge sessions as needed"],
      land: ["a-land (SIGKILL once a repository is applied, then resume)", "b-land"],
      phasesDir: resolve(lifecycleConfig.phases_dir),
      amendment: lifecycleConfig.amendment.file, stacked: lifecycleConfig.stacked.file,
      interruptedSessionBudgetUsd: lifecycleConfig.interrupted_session_budget_usd ?? 8
    };
    process.stdout.write(`${JSON.stringify(plan, null, 2)}\n`);
    return;
  }
  if (lifecycleConfig) {
    lifecycleRun = await runLifecycle({
      project, args, config: lifecycleConfig,
      deps: { runClaude, runBenchmarkOracle, mergeHostExecutions, remainingTimeoutMs,
        oracleRepairPrompt, changeLoopAuthority, backendLandArgs, hostSessionRecords }
    });
    execution = lifecycleRun.execution;
    if (!execution) throw new Error("lifecycle ran no host session");
    execution.exitCode = lifecycleRun.summary.strict ? 0 : 1;
  } else if (request) {
    execution = await runClaude(request);
    decisionBoundary = execution.decisionBoundary || null;
  }
  execution.hostSessions = hostSessionRecords(execution);
  const discoveredChangeId = lifecycleRun ? lifecycleRun.changeIds.a
    : baseline ? null : terminalChangeId(execution, discoverChangeId(
      project, args["change-id"] || null, execution.stopwatch.startedEpochMs ?? null));
  let oracle = lifecycleRun ? lifecycleRun.oracle : null;
  let backendLandRan = false;
  const runBackendLand = () => {
    const harness = join(project, ".claude/harness/foundation.mjs");
    const remainingMs = remainingTimeoutMs(
      Number(args["timeout-ms"] || 1800000), execution.stopwatch.wallMs);
    const landed = spawnSync(process.execPath,
      [harness, ...backendLandArgs(discoveredChangeId)], {
        cwd: project, encoding: "utf8", env: process.env, timeout: remainingMs
      });
    execution.stdout += landed.stdout || "";
    execution.stderr += landed.stderr || "";
    execution.exitCode = landed.status ?? 1;
    backendLandRan = true;
  };
  // `applied` means Land already started (the host's lifecycle command passed
  // `proven`); the sandbox is still present until archive, so the pre-Land
  // oracle still applies and the backend Land resumes it.
  if (!lifecycleRun && ["proven", "applied"].includes(execution.terminalReached?.status) && args.oracle) {
    const totalTimeoutMs = Number(args["timeout-ms"] || 1800000);
    const totalRequestCap = args["max-model-requests"]
      ? Number(args["max-model-requests"]) : null;
    const evaluate = () => runBenchmarkOracle({
      project, changeId: discoveredChangeId, oraclePath: args.oracle,
      timeoutMs: Number(args["oracle-timeout-ms"] || 120000)
    });
    oracle = await oracleRepairLoop({ evaluate, reachedProven: () =>
      ["proven", "applied"].includes(execution.terminalReached?.status), repair: async (failed) => {
      if (runtimeStatus(project, discoveredChangeId) !== "proven") return false;
      const remainingMs = totalTimeoutMs - execution.stopwatch.wallMs;
      const remainingRequests = Number.isInteger(totalRequestCap)
        ? totalRequestCap - Number(execution.observedModelRequests || 0) : null;
      const totalToolCallCap = args["max-tool-calls"]
        ? Number(args["max-tool-calls"]) : null;
      const remainingToolCalls = Number.isInteger(totalToolCallCap)
        ? totalToolCallCap - Number(execution.observedToolCalls || 0) : null;
      if (remainingMs <= 5000 || (remainingRequests !== null && remainingRequests <= 0) ||
          (remainingToolCalls !== null && remainingToolCalls <= 0))
        return false;
      const failedCases = Object.entries(failed.results || {})
        .filter(([, status]) => status !== "pass").map(([id]) => id);
      const remainingCost = args['max-cost-usd']
        ? remainingHostCostBudget(execution, args['max-cost-usd']) : undefined;
      if (remainingCost === null || remainingCost === 0) {
        execution.budgetExhausted = { kind: remainingCost === null ? 'cost-measurement' : 'cost-usd',
          used: hostSessionCost(execution).value, target: Number(args['max-cost-usd']) };
        return false;
      }
      const repairArgs = remainingCost !== undefined
        ? [...args["claude-arg"], "--max-budget-usd", String(remainingCost)]
        : args["claude-arg"];
      const repair = await runClaude({
        project,
        prompt: [
          oracleRepairPrompt(discoveredChangeId, failedCases),
          "Use packets and returned repair plans only; do not inspect managed harness or schema files."
        ].join("\n\n"),
        claudeBin: args["claude-bin"] || "claude",
        claudeArgs: repairArgs,
        timeoutMs: remainingMs,
        maxModelRequests: remainingRequests,
        maxToolCalls: remainingToolCalls,
        selfReviewAuthorized: args["test-self-review"] === "true",
        stopOnProven: true,
        finalEnvelopeGraceMs: args['final-envelope-grace-ms'] !== undefined
          ? Number(args['final-envelope-grace-ms']) : 15000
      });
      execution = mergeHostExecutions(execution, repair);
      return true;
    } });
    if (oracle.verdict === "pass") runBackendLand();
  }
  // A Land interrupted between code apply and archive resumes through the same
  // advance route (the documented crash recovery), never a user command. The
  // benchmark already authorized Land, so it carries that route once itself.
  if (!lifecycleRun && !args["collect-only"] && args["test-land"] === "true" && !backendLandRan &&
      (!oracle || oracle.verdict === "pass") &&
      runtimeStatus(project, discoveredChangeId) === "applied") runBackendLand();
  const archived = !baseline && runtimeStatus(project, discoveredChangeId) === 'archived';
  if (archived && args.oracle && !oracle) oracle=runBenchmarkOracle({
    project,changeId:discoveredChangeId,oraclePath:args.oracle,
    timeoutMs:Number(args['oracle-timeout-ms']||120000)
  });
  const parsedHost = parseHostOutput(execution.stdout);
  const envelope = parsedHost.envelope;
  let projectCheck = null;
  let baselineResult = null;
  if (baseline) {
    // The oracle grades the tree the host left, whatever stopped it; the
    // outcome still reports a timeout or budget stop as such.
    oracle = runBenchmarkOracle({
      project, changeId: null, oraclePath: args.oracle || null,
      timeoutMs: Number(args["oracle-timeout-ms"] || 120000)
    });
    projectCheck = shellCheck(projectCommand, project);
    baselineResult = baselineOutcome({
      envelope, exitCode: execution.exitCode, timedOut: execution.timedOut,
      budgetExhausted: execution.budgetExhausted, oracle, projectCheck
    });
  }
  let preliminaryOutcome = baselineResult ?? observedOutcome({
    project, changeId: discoveredChangeId, envelope,
    exitCode: execution.exitCode, timedOut: execution.timedOut,
    budgetExhausted: execution.budgetExhausted, decisionBoundary, oracle
  });
  // The first change's archive and the final oracle can pass while the
  // lifecycle itself failed (a missed interruption, a wrong Land order).
  if (lifecycleRun) preliminaryOutcome = lifecycleOutcome(preliminaryOutcome, lifecycleRun);
  oracle = oracle || (args.oracle && preliminaryOutcome.status !== "completed"
    ? {
      configured: true, measurement: "unavailable", verdict: null,
      score: null, max: null, results: {}, reason: "workflow-incomplete",
      source: resolve(args.oracle)
    }
    : runBenchmarkOracle({
      project, changeId: discoveredChangeId, oraclePath: args.oracle || null,
      timeoutMs: Number(args["oracle-timeout-ms"] || 120000)
    }));
  const quality = !args["collect-only"] && (preliminaryOutcome.status === "completed" || archived)
    ? await collectBenchmarkQuality({ project, changeId: discoveredChangeId })
    : null;
  const packet = baseline ? undefined
    : await collectPacketMetrics({ project, changeId: discoveredChangeId });
  const scorecard = collectNativeScorecard({
    scenario, arm, repeat, runId, project, packet,
    outcome: baselineResult ?? (lifecycleRun ? preliminaryOutcome : null),
    ...(lifecycleRun ? { lifecycle: lifecycleRun.summary,
      operationRows: lifecycleOperationRows(project, lifecycleRun) } : {}),
    config: {
      // Only a baseline adds fields, so a change-loop config digest is unchanged.
      ...(baseline ? { arm, projectCommand, hostPrompt: request?.prompt ?? null } : {}),
      prompt: args.prompt || null,
      timeoutMs: args["timeout-ms"] ? Number(args["timeout-ms"]) : null,
      maxCostUsd: args["max-cost-usd"] ? Number(args["max-cost-usd"]) : null,
      maxModelRequests: args["max-model-requests"]
        ? Number(args["max-model-requests"]) : null,
      maxToolCalls: args["max-tool-calls"] ? Number(args["max-tool-calls"]) : null,
      claudeArgs: args["claude-arg"],
      oracle: args.oracle || null
    },
    envelope, stopwatch: execution.stopwatch,
    exitCode: execution.exitCode, timedOut: execution.timedOut,
    budgetExhausted: execution.budgetExhausted,
    changeId: discoveredChangeId, hostTelemetry: parsedHost.hostTelemetry,
    hostUsage: {
      observedModelRequests: execution.observedModelRequests ??
        parsedHost.observedUsage.observedModelRequests,
      postTerminalModelRequests: execution.postTerminalModelRequests ?? null,
      streamUsage: parsedHost.observedUsage.streamUsage ?? null,
      capConsumedModelRequests: execution.budgetExhausted?.kind === "model-requests"
        ? execution.budgetExhausted.used : null,
      forcedTermination: Boolean((execution.budgetExhausted &&
        !['cost-measurement', 'cost-usd'].includes(execution.budgetExhausted.kind)) || execution.timedOut ||
        execution.decisionBoundary),
      noModelDispatch: execution.noModelDispatch === true,
      sessionCost: hostSessionRecords(execution).length > 1 ? hostSessionCost(execution) : null
    },
    decisionBoundary, quality, oracle,
    syntheticOperationRows: decisionBoundary ? [{
      operation: execution.noModelDispatch
        ? "stopped-before-model-dispatch" : "stopped-at-external-authority",
      startedAt: execution.stopwatch.startedAt,
      finishedAt: execution.stopwatch.finishedAt,
      durationMs: execution.stopwatch.wallMs
    }] : [],
    provenance: {
      host: args.host || null,
      requestedModel: args.model || requestedHostModel(args["claude-arg"]) ||
        parsedHost.models?.sessionModel || null,
      actualModel: parsedHost.models?.actualModel || null,
      hostSettings: request || lifecycleConfig ? HOST_SETTINGS_ISOLATION : null
    }
  });
  writeResult(output, scorecard);
  const artifactDir = join(dirname(output), "openspec-native-runs", runId);
  mkdirSync(artifactDir, { recursive: true });
  writeFileSync(join(artifactDir, "host-result.json"), `${JSON.stringify(envelope, null, 2)}\n`);
  writeFileSync(join(artifactDir, 'host-sessions.json'), `${JSON.stringify(hostSessionRecords(execution), null, 2)}\n`);
  writeFileSync(join(artifactDir, "host.stream.jsonl"), execution.stdout);
  writeFileSync(join(artifactDir, "host.stderr.log"), execution.stderr);
  writeFileSync(join(artifactDir, "scorecard.json"), `${JSON.stringify(scorecard, null, 2)}\n`);
  if (oracle.configured)
    writeFileSync(join(artifactDir, "oracle.json"), `${JSON.stringify(oracle, null, 2)}\n`);
  if (projectCheck)
    writeFileSync(join(artifactDir, "project-command.json"), `${JSON.stringify(projectCheck,
      null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(scorecard, null, 2)}\n`);
  if (!["completed", "blocked"].includes(scorecard.outcome.status)) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await main();
