import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { hostToolProfile } from "../runtime/observability/metrics-runtime.mjs";
import { piSessionTelemetryRows } from "../runtime/observability/pi-telemetry-source.mjs";
import {
  createTelemetryRuntime, importTelemetryOperation
} from "../runtime/observability/telemetry-runtime.mjs";

const SECRET = "SECRET-PROMPT-TEXT-42";
const readLines = (path) => existsSync(path)
  ? readFileSync(path, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : [];
const fail = (message) => { throw new Error(message); };

function usage(input, output = 5) {
  return {
    input, output, cacheRead: 10, cacheWrite: 2, totalTokens: input + output + 12,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0.01 }
  };
}

function session() {
  return [
    { type: "session", version: 3, id: "pi-session-1", timestamp: "2026-11-30T00:00:00.000Z", cwd: "/p" },
    { type: "message", id: "u1", parentId: null, timestamp: "2026-11-30T00:00:01.000Z",
      message: { role: "user", content: `please ${SECRET}`, timestamp: 1 } },
    { type: "message", id: "a1", parentId: "u1", timestamp: "2026-11-30T00:00:02.000Z",
      message: { role: "assistant", model: "m-1", api: "x", provider: "y", stopReason: "toolUse",
        usage: usage(100), timestamp: 2,
        content: [
          { type: "text", text: SECRET },
          { type: "toolCall", id: "c1", name: "read", arguments: { path: "src/a.mjs" } },
          { type: "toolCall", id: "c2", name: "bash", arguments: { command: `node --test x.mjs # ${SECRET}` } }
        ] } },
    { type: "message", id: "r1", parentId: "a1", timestamp: "2026-11-30T00:00:02.010Z",
      message: { role: "toolResult", toolCallId: "c1", toolName: "read", isError: false,
        content: [{ type: "text", text: SECRET }], timestamp: 3 } },
    { type: "message", id: "r2", parentId: "r1", timestamp: "2026-11-30T00:00:05.000Z",
      message: { role: "toolResult", toolCallId: "c2", toolName: "bash", isError: false,
        content: [{ type: "text", text: SECRET }], timestamp: 4 } },
    { type: "message", id: "a2", parentId: "r2", timestamp: "2026-11-30T00:00:06.000Z",
      message: { role: "assistant", model: "m-1", usage: usage(200), stopReason: "stop",
        content: [{ type: "text", text: "done" }], timestamp: 5 } }
  ];
}

function writeSession(root, rows = session()) {
  const path = join(root, "session.jsonl");
  writeFileSync(path, `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`);
  return path;
}

function runtime(root) {
  return createTelemetryRuntime({
    root, logs: join(root, "logs"), now: () => "2026-11-30T01:00:00.000Z",
    readJson: () => ({}), readJsonLines: readLines, readJsonLinesTolerant: readLines,
    loadRuntime: () => ({ createdAt: "2026-11-29T00:00:00.000Z", budget: {} }),
    saveRuntime: () => {}, synchronizeBudgetUsage: () => {}, reportBudget: () => {},
    snapshotPath: () => join(root, "none.json"), fail
  });
}

function importContext(root, path, overrides = {}) {
  const telemetry = runtime(root);
  return {
    parseFlags: () => ({ flags: { format: "pi" }, rest: [path] }), fail,
    resolvePath: (_cwd, source) => source, cwd: () => root, pathExists: existsSync,
    readFile: readFileSync, readJson: () => ({}),
    loadRuntime: () => ({ createdAt: "2026-11-29T00:00:00.000Z" }),
    snapshotPath: () => join(root, "none.json"),
    appendTelemetryRows: telemetry.appendTelemetryRows, runtimeSessionId: () => null,
    output: { log: () => {}, error: () => {} }, ...overrides
  };
}

function withTemp(t) {
  const root = mkdtempSync(join(tmpdir(), "pi-telemetry-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

test("conversion keeps usage, model, and timed tool calls without any text", () => {
  const { sessionId, rows, assistantRows } = piSessionTelemetryRows(session());
  assert.equal(sessionId, "pi-session-1");
  assert.equal(assistantRows, 2);
  const first = rows.find((row) => row.requestId === "pi:pi-session-1:a1");
  assert.equal(first.usage.input_tokens, 100);
  assert.deepEqual(first.toolCalls.map((call) => [call.name, call.category, call.durationMs]),
    [["read", "other", 10], ["bash", "testRuns", 2990]]);
  assert.equal(JSON.stringify(rows).includes(SECRET), false);
});

test("telemetry import --format pi records events once and keeps no prompt text", (t) => {
  const root = withTemp(t);
  const path = writeSession(root);
  importTelemetryOperation(importContext(root, path), "change", []);
  importTelemetryOperation(importContext(root, path), "change", []);
  const events = readLines(join(root, "logs", "change", "events.jsonl"));
  assert.deepEqual(events.map((event) => event.inputTokens), [100, 200]);
  assert.equal(events[0].source, "pi-session");
  assert.equal(events[0].sessionId, "pi-session-1");
  assert.equal(events[0].cacheReadTokens, 10);
  assert.equal(events[0].cost, 0.01);
  assert.deepEqual(events[0].toolCalls.map((call) => call.name), ["read", "bash"]);
  const transitions = readLines(join(root, "logs", "change", "user-transitions.jsonl"));
  assert.equal(transitions.length, 1);
  for (const file of ["events.jsonl", "user-transitions.jsonl"])
    assert.equal(readFileSync(join(root, "logs", "change", file), "utf8").includes(SECRET), false);
});

test("a Pi session without assistant usage is refused", (t) => {
  const root = withTemp(t);
  const path = writeSession(root, session().slice(0, 2));
  assert.throws(() => importTelemetryOperation(importContext(root, path), "change", []),
    /Pi session has no assistant usage/);
});

test("telemetry sync imports PI_SESSION_FILE when no Claude transcript is bound", (t) => {
  const root = withTemp(t);
  const saved = { pi: process.env.PI_SESSION_FILE, claude: process.env.FOUNDATION_CLAUDE_TRANSCRIPT_PATH };
  t.after(() => {
    for (const [key, value] of [["PI_SESSION_FILE", saved.pi], ["FOUNDATION_CLAUDE_TRANSCRIPT_PATH", saved.claude]])
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
  });
  delete process.env.FOUNDATION_CLAUDE_TRANSCRIPT_PATH;
  process.env.PI_SESSION_FILE = writeSession(root);
  const telemetry = runtime(root);
  assert.equal(telemetry.syncClaudeTelemetry("change", { quiet: true }).imported, 2);
  assert.equal(telemetry.syncClaudeTelemetry("change", { quiet: true }).imported, 2);
  assert.equal(readLines(join(root, "logs", "change", "events.jsonl")).length, 2);
  process.env.PI_SESSION_FILE = join(root, "missing.jsonl");
  assert.equal(telemetry.syncClaudeTelemetry("change", { quiet: true }).imported, 0);
});

test("hostToolProfile sums measured tool time per category; none measured stays null", () => {
  const { rows } = piSessionTelemetryRows(session());
  const events = rows.filter((row) => row.toolCalls).map((row) => ({ ...row, source: "pi-session" }));
  const profile = hostToolProfile(events);
  assert.equal(profile.source, "pi-session");
  assert.equal(profile.measurement, "measured");
  assert.equal(profile.durationMsByCategory.testRuns, 2990);
  assert.equal(profile.durationMsByCategory.other, 10);
  const claude = hostToolProfile([{ source: "claude-transcript", toolCalls: [{ id: "x", name: "Read", category: "other" }] }]);
  assert.equal(Object.values(claude.durationMsByCategory).every((value) => value === null), true);
  assert.equal(hostToolProfile([]).durationMsByCategory, null);
  assert.equal(hostToolProfile([...events, { source: "claude-transcript", toolCalls: [] }]).source,
    "claude-transcript+pi-session");
});

test("Pi entries older than the change are not imported", (t) => {
  const root = withTemp(t);
  const path = writeSession(root);
  importTelemetryOperation(importContext(root, path, {
    loadRuntime: () => ({ createdAt: "2026-11-30T00:00:03.000Z" })
  }), "change", []);
  const events = readLines(join(root, "logs", "change", "events.jsonl"));
  assert.deepEqual(events.map((event) => event.inputTokens), [200]);
});
