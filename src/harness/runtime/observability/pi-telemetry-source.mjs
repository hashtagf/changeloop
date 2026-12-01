// Pi session JSONL (session format v3) as host telemetry rows.
//
// A Pi session is a tree of entries: a `session` header, then `message`
// entries whose message carries a role. Assistant messages always carry
// usage and the tool calls they requested; a `toolResult` message answers a
// call by id; `usage` entries record model-attributed usage outside the
// conversation (cache warming, summaries). This module keeps only identity,
// timing, model, usage, and each tool call's name, category, and duration:
// no prompt, response, tool argument, or tool output survives conversion.
import { existsSync } from "node:fs";
import { toolCallCategory } from "./telemetry.mjs";

// Pi tool names in the categories the Claude transcript profile already uses.
const PI_TOOL_NAMES = Object.freeze({
  read: "Read", edit: "Edit", write: "Write", bash: "Bash",
  grep: "Grep", find: "Glob", ls: "LS"
});

const entryTime = (entry) => {
  const at = Date.parse(entry?.timestamp || "");
  return Number.isFinite(at) ? at : null;
};

function piUsage(usage) {
  if (!usage || typeof usage !== "object") return null;
  return {
    input_tokens: usage.input ?? null,
    output_tokens: usage.output ?? null,
    cache_read_input_tokens: usage.cacheRead ?? null,
    cache_creation_input_tokens: usage.cacheWrite ?? null
  };
}

// Each call's duration is wall-clock time from the previous result in the same
// message (or the assistant message itself) to its own result, so calls that
// ran one after another are never counted twice and the durations of one
// message sum to the time its tools took. A call without a result is null.
function toolCalls(message, resultTimes, answeredAt) {
  const blocks = Array.isArray(message?.content) ? message.content : [];
  let previous = answeredAt;
  return blocks.filter((block) => block?.type === "toolCall").map((block) => {
    const name = String(block.name || "unknown");
    const finished = resultTimes.get(block.id);
    const measured = finished !== undefined && previous !== null && finished >= previous;
    const durationMs = measured ? finished - previous : null;
    if (measured) previous = finished;
    return {
      id: typeof block.id === "string" ? block.id : null,
      name,
      category: toolCallCategory(PI_TOOL_NAMES[name] || name, block.arguments || {}),
      durationMs
    };
  });
}

function resultTimesByCall(rows) {
  const times = new Map();
  for (const entry of rows)
    if (entry?.type === "message" && entry.message?.role === "toolResult" &&
        entry.message.toolCallId && entryTime(entry) !== null)
      times.set(entry.message.toolCallId, entryTime(entry));
  return times;
}

function assistantRow(entry, sessionId, resultTimes) {
  const message = entry.message;
  return {
    requestId: `pi:${sessionId || "unknown"}:${entry.id}`,
    sessionId, agentId: "orchestrator", timestamp: entry.timestamp,
    model: message.responseModel || message.model || null,
    usage: piUsage(message.usage),
    cost: message.usage?.cost?.total ?? null,
    toolCalls: toolCalls(message, resultTimes, entryTime(entry))
  };
}

function usageRow(entry, sessionId) {
  return {
    requestId: `pi:${sessionId || "unknown"}:${entry.id}`,
    sessionId, agentId: "orchestrator", timestamp: entry.timestamp,
    operationId: `pi-usage:${entry.kind || "unknown"}`,
    model: entry.model || null, usage: piUsage(entry.usage),
    cost: entry.usage?.cost?.total ?? null, toolCalls: []
  };
}

// A user message marks when a person answered; its text is never kept.
function userRow(entry, sessionId) {
  return {
    type: "user", timestamp: entry.timestamp, sessionId,
    uuid: `pi:${sessionId || "unknown"}:${entry.id}`,
    message: { role: "user", content: "[human message]" }
  };
}

/**
 * Converts parsed Pi session entries into telemetry rows.
 * @param {any[]} rows
 * @returns {{ sessionId: string | null, rows: any[], assistantRows: number }}
 */
export function piSessionTelemetryRows(rows) {
  const entries = Array.isArray(rows) ? rows : [];
  const header = entries.find((entry) => entry?.type === "session");
  const sessionId = typeof header?.id === "string" ? header.id : null;
  const resultTimes = resultTimesByCall(entries);
  const converted = [];
  let assistantRows = 0;
  for (const entry of entries) {
    if (!entry?.id || entryTime(entry) === null) continue;
    const role = entry.type === "message" ? entry.message?.role : null;
    if (role === "assistant" && entry.message.usage) {
      assistantRows += 1;
      converted.push(assistantRow(entry, sessionId, resultTimes));
    } else if (role === "user") converted.push(userRow(entry, sessionId));
    else if (entry.type === "usage" && entry.usage) converted.push(usageRow(entry, sessionId));
  }
  return { sessionId, rows: converted, assistantRows };
}

// Complete JSON lines of a session; a line that does not parse is skipped.
function parseSessionLines(text) {
  const rows = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try { rows.push(JSON.parse(line)); }
    catch (error) { if (!(error instanceof SyntaxError)) throw error; }
  }
  return rows;
}

// Imports one Pi session file. Its rows replace the rows an earlier import of
// the same file wrote, so a repeated import or sync never counts twice.
export function importPiSession(context, id, path, { quiet = false } = {}) {
  let text;
  try { text = context.readFile(path, "utf8"); }
  catch (error) {
    if (!quiet) context.fail(`Pi session unreadable: ${error.message}`);
    return { imported: 0, scanned: 0 };
  }
  const parsed = parseSessionLines(text);
  const { sessionId, rows, assistantRows } = piSessionTelemetryRows(parsed);
  if (!assistantRows) {
    if (!quiet) context.fail("Pi session has no assistant usage");
    return { imported: 0, scanned: parsed.length };
  }
  const state = context.loadRuntime(id);
  const imported = context.appendTelemetryRows(id, rows, "pi", {
    snapshot: context.readJson(context.snapshotPath(id), {}),
    sessionId, sourcePath: path, since: state.createdAt || null, replaceSource: true
  });
  if (!quiet) context.output.log(
    `TELEMETRY ${id}: imported ${imported}; scanned ${parsed.length}; source pi-session`);
  return { imported, scanned: parsed.length };
}

// Host telemetry sync: the Claude transcript when there is one, otherwise the
// Pi session Pi named in PI_SESSION_FILE. An unreadable Pi session imports
// nothing and never fails the caller.
export function syncHostTelemetryOperation(context, id, options = {}) {
  const piFile = options.source ? null : context.piSessionFile();
  if (!piFile || context.claudeHostContext(null)) return context.syncClaudeTranscript(id, options);
  context.piContext.loadRuntime(id);
  const result = importPiSession(context.piContext, id, piFile, { quiet: true });
  if (!options.quiet) context.piContext.output.log(
    `TELEMETRY ${id}: imported ${result.imported}; scanned ${result.scanned}; source pi-session`);
  return result;
}

// The current Pi session file, when Pi set one and it exists.
export function piSessionFile(env = process.env, pathExists = existsSync) {
  const path = String(env.PI_SESSION_FILE || "").trim();
  return path && pathExists(path) ? path : null;
}
