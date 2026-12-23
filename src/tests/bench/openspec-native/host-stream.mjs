// The host's stream-json output and the accounting of host runs: tool calls,
// usage, cost, models, friction, and how continued sessions add up. Split
// from run.mjs (file-size ceiling); run.mjs drives the host and the lifecycle.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  messageToolCalls, toolCallProfile
} from "../../../harness/runtime/observability/telemetry.mjs";
import { costMeasurement } from "./scorecard.mjs";

export function readJsonLines(path) {
  if (!path || !existsSync(path)) return [];
  return readFileSync(path, "utf8").split(/\r?\n/).filter(Boolean)
    .flatMap((line) => { try { return [JSON.parse(line)]; } catch { return []; } });
}

export function operationRowsInWindow(rows, stopwatch = {}) {
  const started = Number(stopwatch.startedEpochMs ?? Date.parse(stopwatch.startedAt));
  const finished = Number(Date.parse(stopwatch.finishedAt));
  if (!Number.isFinite(started) && !Number.isFinite(finished)) return rows;
  return rows.filter((row) => {
    const timestamp = Date.parse(row.startedAt || row.finishedAt || "");
    if (!Number.isFinite(timestamp)) return true;
    return (!Number.isFinite(started) || timestamp >= started - 1000) &&
      (!Number.isFinite(finished) || timestamp <= finished + 1000);
  });
}

// Paid runs always use one model so runs compare across versions (owner
// decision, 2026-11-25): the host's own default changes with the account and
// once turned a run into Opus. A full version, never the `sonnet` alias, which
// moves to the next model without a commit. Sonnet 5.6 since v3.7.19 (owner
// decision, 2026-12-23). An explicit `--model` still wins (last wins).
export const DEFAULT_HOST_MODEL = "claude-sonnet-5-6";

export function streamRows(stdout) {
  return String(stdout || "").split(/\r?\n/).filter(Boolean)
    .flatMap((line) => { try { return [JSON.parse(line)]; } catch { return []; } });
}

export function hostToolCalls(rows) {
  const calls = rows.flatMap((row) => row?.type === "assistant" &&
    Array.isArray(row.message?.content) ? row.message.content : [])
    .filter((item) => item?.type === "tool_use");
  const unique = [...new Map(calls.map((call, index) =>
    [call.id || `anonymous-${index}`, call])).values()];
  const browser = unique.filter((call) =>
    /(?:^|__)(?:browseros(?:-neo)?|browser|chrome)(?:__|$)/i.test(call.name || ""));
  const taskMirror = unique.filter((call) => {
    const command = call.input?.command || "";
    return /(?:task(?:s)?[-_ ]mirror|mirror[-_ ]task(?:s)?|task[-_ ]ledger)/i
      .test(`${call.name || ""} ${command}`);
  });
  const profile = toolCallProfile(rows.flatMap((row) => row?.type === "assistant"
    ? messageToolCalls(row.message) || [] : []));
  return { total: unique.length, browserCalls: browser.length,
    taskMirrorOperations: taskMirror.length,
    byTool: profile.byTool, byCategory: profile.byCategory,
    friction: hostFriction(rows), skillUsage: hostSkillUsage(unique) };
}

// Which skills the agent loaded and which skill files it read, from unique
// tool_use blocks. Paths keep only the part after `skills/`.
export function hostSkillUsage(calls) {
  const sorted = (values) => [...new Set(values)].sort();
  const skillCalls = calls.filter((call) => call.name === "Skill");
  const skillFiles = calls.filter((call) => call.name === "Read")
    .map((call) => String(call.input?.file_path || "")
      .match(/(?:^|\/)\.(?:claude|agents)\/skills\/(.+)$/)?.[1])
    .filter(Boolean);
  return {
    skillToolCalls: skillCalls.length,
    skillsLoaded: sorted(skillCalls.map((call) => call.input?.skill).filter(
      (skill) => typeof skill === "string" && skill)),
    skillFilesRead: sorted(skillFiles)
  };
}

export const ADVANCE_ACTIONS = ["EDIT", "REPAIR", "RUN_EXTERNAL", "WAIT", "ASK_USER", "DONE"];

export function toolResultText(item) {
  return typeof item?.content === "string" ? item.content
    : Array.isArray(item?.content) ? item.content.map((part) => part?.text || "").join("\n") : "";
}

// What the run cost the agent in friction, read from the host stream: hook
// refusals, host permission prompts, failed tool calls, and the harness actions
// it was handed. The harness goal is zero hook refusals in a normal run.
// A failed result that no later assistant turn of its session follows, before
// the turn's `result` row, is the bench stopping the host mid-tool (exit
// 137/143) or the turn ending, which the agent never saw.
// Host safety denials ("Contains brace…") are approval prompts too.
export function hostFriction(rows) {
  const results = rows.flatMap((row) => row?.type === "user" &&
    Array.isArray(row.message?.content) ? row.message.content : [])
    .filter((item) => item?.type === "tool_result");
  const denied = new Set(rows.filter((row) => row?.type === "system" &&
    row.subtype === "permission_denied").map((row) => row.tool_use_id).filter(Boolean));
  const seen = [];
  let pending = [];
  for (const row of rows) {
    if (row?.type === "assistant") { seen.push(...pending); pending = []; }
    else if (row?.type === "result" ||
      (row?.type === "system" && row.subtype === "init")) pending = [];
    else if (row?.type === "user" && Array.isArray(row.message?.content))
      pending.push(...row.message.content.filter((item) =>
        item?.type === "tool_result" && item.is_error === true));
  }
  const errors = seen.map((item) => ({ body: toolResultText(item),
    denied: denied.has(item.tool_use_id) }));
  const actions = Object.fromEntries(ADVANCE_ACTIONS.map((action) => [action, 0]));
  for (const body of results.map(toolResultText))
    for (const match of body.matchAll(/"action"\s*:\s*"([A-Z_]+)"/g))
      if (Object.hasOwn(actions, match[1])) actions[match[1]] += 1;
  return {
    toolErrors: errors.length,
    hookBlocks: errors.filter(({ body }) => /hook error: BLOCKED|BLOCKED by secrets guard|BLOCKED: phase guard/
      .test(body)).length,
    permissionPrompts: errors.filter(({ body, denied }) =>
      denied || /requires approval/i.test(body)).length,
    advanceActions: actions
  };
}

// The guard's own audit of what it did instead of refusing, inside the run window.
export function guardrailOutcomes(project, stopwatch = {}) {
  const rows = operationRowsInWindow(readJsonLines(join(project, ".foundation/logs/guardrail-audit.jsonl"))
    .map((row) => ({ ...row, startedAt: row.timestamp })), stopwatch);
  const outcomes = {};
  for (const row of rows) outcomes[row.outcome || "unknown"] = (outcomes[row.outcome || "unknown"] || 0) + 1;
  return outcomes;
}

// Counts distinct tool_use ids in one stream-json row for the live stop.
export function streamToolUseIds(row) {
  if (row?.type !== "assistant") return [];
  return (messageToolCalls(row.message) || []).map((call) => call.id).filter(Boolean);
}

export function streamToolResultIds(row) {
  if (row?.type !== "user" || !Array.isArray(row.message?.content)) return [];
  return row.message.content
    .filter((item) => item?.type === "tool_result" && item.tool_use_id)
    .map((item) => item.tool_use_id);
}

// Token usage the host streamed per model request: the largest value each
// request reported (a request repeats its usage per content block), summed over
// distinct request ids. It covers a host stopped before its result envelope;
// the last request's output count may still be growing, so it is a floor.
// Null when the stream carries no usage; dollars are never derived from it.
export function streamUsage(rows) {
  const byRequest = new Map();
  for (const row of rows) {
    const usage = row?.type === "assistant" ? row.message?.usage : null;
    const id = row?.message?.id || row?.request_id;
    if (!usage || !id) continue;
    const seen = byRequest.get(id) || {};
    for (const [key, field] of [["inputTokens", "input_tokens"], ["outputTokens", "output_tokens"],
      ["cacheCreationTokens", "cache_creation_input_tokens"],
      ["cacheReadTokens", "cache_read_input_tokens"]]) {
      const value = Number(usage[field]);
      if (Number.isFinite(value) && value >= 0) seen[key] = Math.max(seen[key] ?? 0, value);
    }
    byRequest.set(id, seen);
  }
  if (!byRequest.size) return null;
  const total = (key) => {
    const values = [...byRequest.values()].map((row) => row[key]).filter(Number.isFinite);
    return values.length ? values.reduce((left, right) => left + right, 0) : null;
  };
  return { inputTokens: total("inputTokens"), outputTokens: total("outputTokens"),
    cacheCreationTokens: total("cacheCreationTokens"), cacheReadTokens: total("cacheReadTokens") };
}

export function parseHostOutput(stdout) {
  const rows = streamRows(stdout);
  const observedRequestIds = new Set(rows.flatMap((row) => row?.type === "assistant"
    ? [row.message?.id || row.request_id].filter(Boolean) : []));
  const observedUsage = {
    observedModelRequests: observedRequestIds.size || null,
    streamUsage: streamUsage(rows)
  };
  const isStream = rows.some((row) =>
    ["system", "assistant", "user", "result"].includes(row?.type));
  if (!isStream) {
    try {
      const envelope = JSON.parse(stdout);
      return { envelope, hostTelemetry: { total: null, browserCalls: null,
        taskMirrorOperations: null, byTool: null, byCategory: null,
        skillUsage: null },
      observedUsage, rows: [envelope] };
    } catch {
      return { envelope: {}, hostTelemetry: { total: null, browserCalls: null,
        taskMirrorOperations: null, byTool: null, byCategory: null,
        skillUsage: null },
      observedUsage, rows: [] };
    }
  }
  const envelope = [...rows].reverse().find((row) => row?.type === "result") || {};
  return { envelope, hostTelemetry: hostToolCalls(rows), observedUsage, rows,
    models: hostModels(rows, envelope) };
}

// The model the host session was started with (its `system/init` row) and the
// model that actually answered (the most frequent assistant-row model, else the
// result envelope's `model`, else its single or costliest `modelUsage` entry).
// Null only when the stream names none.
export function hostModels(rows, envelope = {}) {
  const named = (value) => typeof value === "string" && value.trim() ? value.trim() : null;
  const init = rows.find((row) => row?.type === "system" && row.subtype === "init" &&
    named(row.model));
  const counts = new Map();
  for (const row of rows) {
    const model = row?.type === "assistant" ? named(row.message?.model) : null;
    if (model && model !== "<synthetic>") counts.set(model, (counts.get(model) || 0) + 1);
  }
  const answered = [...counts].sort((left, right) => right[1] - left[1])[0]?.[0] ?? null;
  const usage = Object.entries(envelope?.modelUsage && typeof envelope.modelUsage === "object"
    ? envelope.modelUsage : {})
    .sort((left, right) => Number(right[1]?.costUSD || 0) - Number(left[1]?.costUSD || 0));
  return {
    sessionModel: named(init?.model),
    actualModel: answered ?? named(envelope?.model) ?? named(usage[0]?.[0])
  };
}

// The model handed to the host: an explicit `--model` (last one wins, as in
// the CLI), else the pinned default every host launch carries.
export function requestedHostModel(claudeArgs = []) {
  const index = claudeArgs.lastIndexOf("--model");
  return index >= 0 && claudeArgs[index + 1] ? claudeArgs[index + 1] : DEFAULT_HOST_MODEL;
}

export function writeResult(output, scorecard) {
  mkdirSync(dirname(output), { recursive: true });
  appendFileSync(output, `${JSON.stringify(scorecard)}\n`);
}

export function mergeHostExecutions(base, next) {
  return {
    ...base,
    exitCode: next.exitCode,
    timedOut: next.timedOut,
    budgetExhausted: next.budgetExhausted,
    decisionBoundary: next.decisionBoundary,
    terminalReached: next.terminalReached,
    noModelDispatch: base.noModelDispatch === true && next.noModelDispatch === true,
    hostSessions: [...hostSessionRecords(base), ...hostSessionRecords(next)],
    stdout: `${base.stdout || ""}${base.stdout && !base.stdout.endsWith("\n") ? "\n" : ""}${next.stdout || ""}`,
    stderr: `${base.stderr || ""}${next.stderr || ""}`,
    observedModelRequests: Number(base.observedModelRequests || 0) +
      Number(next.observedModelRequests || 0),
    postTerminalModelRequests: Number(base.postTerminalModelRequests || 0) +
      Number(next.postTerminalModelRequests || 0),
    observedToolCalls: Number(base.observedToolCalls || 0) +
      Number(next.observedToolCalls || 0),
    stopwatch: {
      ...base.stopwatch,
      wallMs: Number(base.stopwatch?.wallMs || 0) + Number(next.stopwatch?.wallMs || 0),
      finalEnvelopeWaitMs: Number(base.stopwatch?.finalEnvelopeWaitMs || 0) +
        Number(next.stopwatch?.finalEnvelopeWaitMs || 0),
      finishedAt: next.stopwatch?.finishedAt || base.stopwatch?.finishedAt
    }
  };
}

export function hostSessionRecords(execution) {
  if (Array.isArray(execution.hostSessions)) return execution.hostSessions;
  const parsed = parseHostOutput(execution.stdout);
  const cost = costMeasurement(parsed.envelope, {}, {
    noModelDispatch: execution.noModelDispatch === true,
    observedModelRequests: execution.observedModelRequests ?? parsed.observedUsage.observedModelRequests,
    forcedTermination: Boolean(execution.budgetExhausted || execution.timedOut || execution.decisionBoundary)
  });
  return [{ envelope: parsed.envelope, cost,
    noModelDispatch: execution.noModelDispatch === true }];
}

export function hostSessionCost(execution) {
  const sessions = hostSessionRecords(execution);
  const known = sessions.map(({cost}) => cost.value).filter(value => Number.isFinite(value));
  const complete = sessions.every(({cost}) => cost.status === 'measured' && Number.isFinite(cost.value));
  return { value: known.length ? known.reduce((sum, value) => sum + value, 0) : null,
    status: complete ? 'measured' : known.length ? 'partial' : 'unavailable',
    source: known.length ? 'host-session-envelopes' : null };
}

// A missing/partial envelope cannot replenish a paid allowance. The CLI owns
// the per-session limit; each continuation receives only measured remaining
// allowance from the run-wide cap.
export function remainingHostCostBudget(execution, limit) {
  const cap = Number(limit);
  if (!Number.isFinite(cap) || cap <= 0) throw new Error('--max-cost-usd must be positive');
  const cost = hostSessionCost(execution);
  return cost.status === 'measured' ? Math.max(0, cap - cost.value) : null;
}

export function remainingTimeoutMs(total, used) {
  return Math.max(1000, Math.floor(Number(total) - Number(used || 0)));
}

export function terminalChangeId(execution, fallback = null) {
  return execution?.terminalReached?.changeId || fallback;
}
