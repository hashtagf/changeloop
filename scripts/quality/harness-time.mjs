#!/usr/bin/env node
// Where Change Loop time goes, measured from real logs, so a speed change is
// compared before and after on the same data instead of guessed.
// Repository-only; never shipped.
//
//   node scripts/quality/harness-time.mjs sessions [--dir <pi-session-dir>] [--since <ISO date>]
//   node scripts/quality/harness-time.mjs operations [--logs <.foundation/logs>] [--since <ISO date>]
//
// `sessions` splits Pi session time into model, tool, user wait, and idle gaps
// and groups shell time by command kind. `operations` sums harness operations
// and stages, and counts repeated work: Prove rounds after the first, rounds
// that did not pass, and advance repeated on the same input.
// Prints JSON. A value the logs cannot give is null, never zero.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const IDLE_BEFORE_MODEL_MS = 5 * 60 * 1000;
const IDLE_BEFORE_TOOL_MS = 30 * 60 * 1000;
// A quality-run under 30 seconds is the pre-Prove preflight running one
// findings lane, not a Prove round; counting those made one round look like 20.
const PROVE_ROUND_MS = 30 * 1000;

const COMMAND_KINDS = [
  ["poll loop", /while .*sleep|seq 1 .*sleep|^sleep \d+/],
  ["gh run watch", /gh run watch/],
  ["advance proven", /cloop advance .*--through proven/],
  ["advance archived", /cloop advance .*--through archived/],
  ["advance build", /cloop advance .*--through build/],
  ["change start", /cloop change start/],
  ["run-all affected", /run-all\.sh.*--affected/],
  ["run-all full", /run-all\.sh.*--full/],
  ["run-all", /run-all\.sh/],
  ["single test", /node --test|src\/tests\/.*\.(?:sh|mjs)/],
  ["git", /^git /],
  ["search", /^(?:rg|grep|ls|find|cat|wc|head|tail|jq)\b/]
];

/** The kind of a shell command, after any leading `cd …&&`, env, or rtk prefix. */
export function commandKind(command) {
  const text = String(command).trim();
  if (/^cd \S+\s*$/.test(text)) return "cd alone";
  const bare = text.replace(/^cd \S+\s*(?:&&|;)\s*/, "")
    .replace(/^env (?:-u \S+ )+/, "").replace(/^rtk (?:proxy |test )?/, "");
  return COMMAND_KINDS.find(([, pattern]) => pattern.test(bare))?.[0] || "other";
}

const add = (table, key, ms) => {
  table[key] ??= { count: 0, ms: 0 };
  table[key].count += 1;
  table[key].ms += ms;
};

function messageEvents(lines) {
  return lines.flatMap((line) => {
    try {
      const event = JSON.parse(line);
      return event.type === "message" ? [{ at: Date.parse(event.timestamp), message: event.message }] : [];
    } catch { return []; }
  });
}

function recordToolResult(totals, calls, message, gap) {
  const toolMs = gap > IDLE_BEFORE_TOOL_MS ? 0 : gap;
  totals.idle += gap - toolMs;
  totals.tool += toolMs;
  add(totals.byTool, message.toolName, toolMs);
  const command = calls.get(message.toolCallId)?.arguments?.command;
  if (message.toolName === "bash" && command) add(totals.byCommand, commandKind(command), toolMs);
}

function recordAssistant(totals, calls, message, gap) {
  if (gap > IDLE_BEFORE_MODEL_MS) totals.idle += gap;
  else totals.model += gap;
  for (const part of message.content || []) if (part.type === "toolCall") calls.set(part.id, part);
}

/** Splits one session's message events into model, tool, user-wait, and idle time. */
export function sessionTimes(events, totals = emptySessionTotals()) {
  const calls = new Map();
  let previous = null;
  for (const { at, message } of events) {
    const gap = previous ? at - previous.at : 0;
    if (message.role === "assistant") recordAssistant(totals, calls, message, gap);
    else if (message.role === "toolResult") recordToolResult(totals, calls, message, gap);
    else if (message.role === "user" && previous?.message.role === "assistant") totals.userWait += gap;
    else if (message.role === "user") totals.idle += gap;
    previous = { at, message };
  }
  return totals;
}

export function emptySessionTotals() {
  return { model: 0, tool: 0, userWait: 0, idle: 0, byTool: {}, byCommand: {} };
}

function readLines(path) {
  return readFileSync(path, "utf8").split("\n").filter(Boolean);
}

function sessions(dir, since) {
  const totals = emptySessionTotals();
  const files = readdirSync(dir).filter((name) => name.endsWith(".jsonl"));
  for (const name of files)
    sessionTimes(messageEvents(readLines(join(dir, name))).filter(({ at }) => !since || at >= since), totals);
  return { sessions: files.length, ...totals };
}

function operationRecords(logs, since) {
  const byChange = {};
  for (const change of readdirSync(logs)) {
    const path = join(logs, change, "operations.jsonl");
    if (!existsSync(path)) continue;
    byChange[change] = readLines(path).flatMap((line) => {
      try { return [JSON.parse(line)]; } catch { return []; }
    }).filter((record) => !since || Date.parse(record.startedAt) >= since);
  }
  return byChange;
}

/** Repeated work in one change: Prove rounds, late stops, and advance on unchanged input. */
export function repeatedWork(records) {
  const rounds = records.filter((record) => record.operation === "quality-run" && record.durationMs >= PROVE_ROUND_MS);
  const proveMs = rounds.reduce((sum, record) => sum + (record.durationMs || 0), 0);
  const lateStops = rounds.filter((record) => record.status !== "completed");
  const advances = records.filter((record) => record.phase === "meta" && record.operation === "advance");
  let streak = 1;
  let repeatedAdvances = 0;
  for (let index = 1; index < advances.length; index += 1) {
    const same = advances[index].inputFingerprint && advances[index].inputFingerprint === advances[index - 1].inputFingerprint;
    streak = same ? streak + 1 : 1;
    if (streak >= 3) repeatedAdvances += 1;
  }
  return { proveRounds: rounds.length, proveMs, afterFirstRoundMs: rounds.length ? proveMs - (rounds[0].durationMs || 0) : 0,
    lateStops: lateStops.length, lateStopMs: lateStops.reduce((sum, record) => sum + record.durationMs, 0), repeatedAdvances };
}

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : null;
};

/** Prove quality rounds grouped by why they ran and how the round before ended. */
export function roundCauses(rows) {
  const causes = {};
  for (const row of rows) add(causes, `${row.cause}${row.previousStatus ? ` after ${row.previousStatus}` : ""}`, row.durationMs || 0);
  return causes;
}

// Null when no change recorded its rounds (before 3.7.19), never an empty zero.
function recordedRoundCauses(logs, since) {
  const files = readdirSync(logs).map((change) => join(logs, change, "quality-rounds.jsonl")).filter((path) => existsSync(path));
  return files.length ? roundCauses(files.flatMap(readLines).map((line) => JSON.parse(line))
    .filter((row) => !since || Date.parse(row.at) >= since)) : null;
}

function operations(logs, since) {
  const byOperation = {};
  const byStage = {};
  const perChange = [];
  for (const [change, records] of Object.entries(operationRecords(logs, since))) {
    for (const record of records) {
      add(byOperation, `${record.phase}/${record.operation}`, record.durationMs || 0);
      for (const span of record.stageSpans || []) add(byStage, span.stage, span.durationMs || 0);
    }
    const repeats = repeatedWork(records);
    if (repeats.proveRounds) perChange.push({ change, ...repeats });
  }
  const sum = (key) => perChange.reduce((total, row) => total + row[key], 0);
  return { byOperation, byStage, prove: { changes: perChange.length,
    medianRounds: median(perChange.map((row) => row.proveRounds)), proveMs: sum("proveMs"),
    afterFirstRoundMs: sum("afterFirstRoundMs"), lateStops: sum("lateStops"), lateStopMs: sum("lateStopMs"),
    repeatedAdvances: sum("repeatedAdvances"), roundCauses: recordedRoundCauses(logs, since) } };
}

function option(argv, name, fallback) {
  const index = argv.indexOf(name);
  return index >= 0 && argv[index + 1] ? argv[index + 1] : fallback;
}

function main(argv) {
  const since = option(argv, "--since", null) ? Date.parse(option(argv, "--since", null)) : null;
  const project = resolve(fileURLToPath(new URL("../..", import.meta.url)));
  if (argv[0] === "sessions") {
    const fallback = join(homedir(), ".pi", "agent", "sessions", `-${project.replaceAll("/", "-")}--`);
    return sessions(option(argv, "--dir", fallback), since);
  }
  if (argv[0] === "operations") return operations(option(argv, "--logs", join(project, ".foundation", "logs")), since);
  throw new Error("usage: harness-time.mjs sessions|operations [--dir|--logs <path>] [--since <date>]");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.stdout.write(`${JSON.stringify(main(process.argv.slice(2)), null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 2;
  }
}
