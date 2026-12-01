// The full test gate before Land, started early when a change reaches proven:
// Land reuses its pass, waits for a live run of the same content instead of
// starting a second one, and runs the gate itself when that run is gone.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createLandFullGate, detachedGateSpawner, landGateCommand, processAlive } from "../runtime/quality/quality-preflight.mjs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { delay } from "../runtime/core/timing.mjs";
import { createAdvanceRuntime } from "../runtime/workflow/advance/advance-runtime.mjs";
import { advanceRuntimeDeps } from "./fixtures/runtime-deps.mjs";
import { stableHash } from "./fixtures/advance-runtime-fixture.mjs";

const AFFECTED = { repositories: [{ id: "root", providers: { test: { kind: "command", command: ["npm", "test"], affected: ["npm", "run", "t"] } } }] };

function fixture(t, { config = AFFECTED, hash = "h1", env = {}, alive = () => true } = {}) {
  const root = mkdtempSync(join(tmpdir(), "land-gate-prewarm-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "quality"), { recursive: true });
  if (config) writeFileSync(join(root, "quality", "foundation-quality.json"), JSON.stringify(config));
  const marker = join(root, "logs", "c", "land-full-gate.json");
  const calls = { run: 0, spawn: [], sleeps: 0 };
  const state = { hash, clock: 0, onSleep: null };
  const gate = createLandFullGate({
    root, loadRuntime: () => ({ workspace: { path: root } }), contentHash: () => state.hash,
    run: () => { calls.run += 1; return { lanes: [{ repository: "root", capability: "test", status: "pass" }] }; },
    markerPath: () => marker,
    spawnGate: (id, log) => { calls.spawn.push({ id, log }); return 4242; },
    isAlive: (pid) => alive(pid), now: () => state.clock, waitMs: 60_000, env,
    // Polls like the runtime: every 2s until done or the ceiling.
    waitUntil: (isDone, ms) => {
      const until = state.clock + ms;
      while (!isDone() && state.clock < until) { calls.sleeps += 1; state.clock += 2000; state.onSleep?.(); }
    }
  });
  const write = (value) => { mkdirSync(join(root, "logs", "c"), { recursive: true }); writeFileSync(marker, JSON.stringify(value)); };
  const read = () => JSON.parse(readFileSync(marker, "utf8"));
  return { gate, calls, state, write, read };
}

test("reaching proven starts the gate once in the background and records it running", (t) => {
  const { gate, calls, read } = fixture(t);
  assert.deepEqual(gate.prewarm("c"), { status: "started", pid: 4242 });
  assert.equal(calls.spawn.length, 1);
  assert.match(calls.spawn[0].log, /land-gate-prewarm\.log$/);
  assert.deepEqual({ ...read(), at: undefined }, { hash: "h1", kind: "full-test-gate", status: "running", pid: 4242, at: undefined });
  assert.deepEqual(gate.prewarm("c"), { status: "running", pid: 4242 }, "a live run of the same content is not started twice");
  assert.equal(calls.spawn.length, 1);
});

test("prewarm is off by env, without an affected test lane, or when the content already passed", (t) => {
  assert.equal(fixture(t, { env: { FOUNDATION_LAND_GATE_PREWARM: "0" } }).gate.prewarm("c").status, "disabled");
  const plain = fixture(t, { config: { repositories: [{ id: "root", providers: { test: { kind: "command", command: ["npm", "test"] } } }] } });
  assert.equal(plain.gate.prewarm("c").status, "skipped");
  assert.equal(plain.calls.spawn.length, 0);
  const passed = fixture(t);
  passed.write({ hash: "h1", kind: "full-test-gate", status: "pass", at: "2026-01-01T00:00:00.000Z" });
  assert.equal(passed.gate.prewarm("c").status, "current");
  assert.equal(passed.calls.spawn.length, 0);
});

test("Land waits for the live run of the same content and reuses its pass without running again", (t) => {
  const { gate, calls, state, write } = fixture(t);
  write({ hash: "h1", kind: "full-test-gate", status: "running", pid: 4242, at: "2026-01-01T00:00:00.000Z" });
  state.onSleep = () => { if (calls.sleeps === 3) write({ hash: "h1", kind: "full-test-gate", status: "pass", at: "2026-01-01T00:01:00.000Z" }); };
  assert.deepEqual(gate("c"), { status: "reused" });
  assert.equal(calls.sleeps, 3);
  assert.equal(calls.run, 0);
});

test("a dead background run, a failed one, or another content's run makes Land run the gate itself", (t) => {
  const dead = fixture(t, { alive: () => false });
  dead.write({ hash: "h1", kind: "full-test-gate", status: "running", pid: 4242, at: "2026-01-01T00:00:00.000Z" });
  assert.equal(dead.gate("c").status, "pass");
  assert.deepEqual([dead.calls.run, dead.calls.sleeps], [1, 0]);
  const failed = fixture(t);
  failed.write({ hash: "h1", kind: "full-test-gate", status: "fail", failures: ["x"], at: "2026-01-01T00:00:00.000Z" });
  assert.equal(failed.gate("c").status, "pass");
  assert.equal(failed.calls.run, 1);
  const other = fixture(t);
  other.write({ hash: "h0", kind: "full-test-gate", status: "running", pid: 4242, at: "2026-01-01T00:00:00.000Z" });
  assert.equal(other.gate("c").status, "pass");
  assert.deepEqual([other.calls.run, other.calls.sleeps], [1, 0]);
});

test("waiting stops at the ceiling and Land runs the gate itself", (t) => {
  const { gate, calls, write } = fixture(t);
  write({ hash: "h1", kind: "full-test-gate", status: "running", pid: 4242, at: "2026-01-01T00:00:00.000Z" });
  assert.equal(gate("c").status, "pass");
  assert.equal(calls.sleeps, 30, "60s ceiling at 2s polls");
  assert.equal(calls.run, 1);
});

test("a run of older content never replaces a newer content's marker", (t) => {
  const { gate, state, write, read } = fixture(t);
  state.hash = "old";
  // The newer content's run finished while this one ran.
  write({ hash: "new", kind: "full-test-gate", status: "pass", at: "2999-01-01T00:00:00.000Z" });
  assert.equal(gate("c").status, "pass");
  assert.equal(read().hash, "new");
});

test("a process is alive only while it runs", () => {
  assert.equal(processAlive(process.pid), true);
  assert.equal(processAlive(0), false);
  assert.equal(processAlive(2 ** 22 + 12345), false);
});

test("the spawner starts node <foundation> land-gate <id> detached, with prewarm off and output in the log", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "land-gate-spawn-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const script = join(dir, "foundation.mjs");
  writeFileSync(script, "console.log(JSON.stringify({ args: process.argv.slice(2), prewarm: process.env.FOUNDATION_LAND_GATE_PREWARM }));\n");
  const log = join(dir, "gate.log");
  const pid = detachedGateSpawner(script, dir)("c", log);
  assert.ok(Number.isInteger(pid) && pid > 0);
  for (let tries = 0; tries < 100 && !(existsSync(log) && readFileSync(log, "utf8").includes("}")); tries += 1) await delay(50);
  assert.deepEqual(JSON.parse(readFileSync(log, "utf8")), { args: ["land-gate", "c"], prewarm: "0" });
});

test("a spawn that cannot start is logged, never thrown into advance", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "land-gate-spawn-fail-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const log = join(dir, "gate.log");
  const pid = detachedGateSpawner(join(dir, "foundation.mjs"), join(dir, "missing-cwd"))("c", log);
  assert.equal(pid, null);
  for (let tries = 0; tries < 100 && !(existsSync(log) && readFileSync(log, "utf8").includes("did not start")); tries += 1) await delay(20);
  assert.match(readFileSync(log, "utf8"), /land gate did not start: /);
});

test("land gate prints the result, fails the exit code on a failure, and needs a change id", (t) => {
  const lines = [];
  const prior = process.exitCode;
  t.after(() => { process.exitCode = prior; });
  const output = (line) => lines.push(line);
  landGateCommand(() => ({ status: "reused" }), { output })("c");
  landGateCommand(() => ({ status: "fail", failures: ["root/test: x"] }), { output })("c");
  assert.deepEqual(lines, ["LAND GATE c: reused", "LAND GATE c: fail — root/test: x"]);
  assert.equal(process.exitCode, 1);
  process.exitCode = prior;
  assert.throws(() => landGateCommand(() => ({ status: "pass" }))(undefined), /requires a change id/);
  assert.equal(landGateCommand(() => ({ status: "pass" }), { fail: (message) => `refused: ${message}` })(""),
    "refused: land gate requires a change id");
});

// Runs in a throwaway project: run from the checkout, every test run wrote a
// blocked land-gate operation into the repository's own .foundation/logs.
test("the real entrypoint accepts land-gate: registered, routed, and phase-mapped", (t) => {
  const foundation = fileURLToPath(new URL("../foundation.mjs", import.meta.url));
  const registry = JSON.parse(readFileSync(fileURLToPath(new URL("../commands.json", import.meta.url)), "utf8"));
  assert.ok(registry.runtimeCommands.includes("land-gate"), "runtimeCommands lists land-gate");
  const project = mkdtempSync(join(tmpdir(), "foundation-land-gate-entry-"));
  t.after(() => rmSync(project, { recursive: true, force: true }));
  mkdirSync(join(project, "openspec"), { recursive: true });
  mkdirSync(join(project, ".claude", "harness"), { recursive: true });
  writeFileSync(join(project, "openspec", "config.yaml"), "schema: spec-driven\n");
  writeFileSync(join(project, ".claude", "harness", "foundation.mjs"), "");
  const env = { ...process.env, CLAUDE_FOUNDATION_PROJECT: project };
  for (const key of ["PI_SESSION_FILE", "FOUNDATION_CHANGE_ID"]) delete env[key];
  const result = spawnSync(process.execPath, [foundation, "land-gate", "no-such-change-for-land-gate"],
    { cwd: project, encoding: "utf8", env });
  const output = `${result.stdout}${result.stderr}`;
  assert.doesNotMatch(output, /not registered|unknown command/i, output);
  assert.match(output, /unknown change 'no-such-change-for-land-gate'/, "routed to the gate, which looked the change up");
});

const building = (state, extra = {}) => advanceRuntimeDeps({
  loadRuntime: () => state, agentDispatchValue: () => ({ action: "build-complete" }),
  relevantHash: () => "workspace-a", deliveredAiAttempts: () => [], authorityStatusValue: () => ({ requests: [] }),
  readJson: () => ({}), proofAdvancePath: () => "/proof.json", stableHash, ...extra });

test("advance starts the early gate once at a reached proven target, never at build or archived", async () => {
  const calls = [];
  const onProven = (id) => { calls.push(id); return { status: "started" }; };
  const toBuild = await createAdvanceRuntime(building({ status: "building", workspace: { path: "/tmp/c" } }, { onProven }))
    .advanceThrough("change-a", "build");
  assert.equal(toBuild.reached, "build");
  assert.deepEqual(calls, [], "build target: no gate");
  const state = { status: "building" };
  const proven = await createAdvanceRuntime(building(state, { onProven,
    runProof: async () => { state.status = "proven"; return { progressed: true, completed: true }; } }))
    .advanceThrough("change-a", "proven");
  assert.equal(proven.reached, "proven");
  assert.deepEqual(calls, ["change-a"], "proven target: one start with the change id");
  const archived = await createAdvanceRuntime(advanceRuntimeDeps({ loadRuntime: () => ({ status: "archived" }), stableHash,
    deliveredAiAttempts: () => [{}], onProven })).advanceThrough("change-a", "archived");
  assert.equal(archived.reached, "archived");
  assert.deepEqual(calls, ["change-a"], "archived target: no gate");
});

test("the delivery wiring hands advance the gate's prewarm as its proven hook", () => {
  const wiring = readFileSync(fileURLToPath(new URL("../runtime/composition/delivery-wiring.mjs", import.meta.url)), "utf8");
  assert.match(wiring, /createAdvanceRuntime\(\{[\s\S]*?onProven: landFullGate\.prewarm[\s\S]*?\}\)/);
  assert.match(wiring, /runLandGate: landGateCommand\(landFullGate, \{ fail: die \}\)/);
});
