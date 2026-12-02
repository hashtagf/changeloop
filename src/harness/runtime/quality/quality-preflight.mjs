// Before Prove runs every provider, the change's findings lanes (lint, types,
// file sizes, nesting, copies, stopgap comments, module boundaries) run on
// their own: they take seconds, while the full quality gate takes minutes.
// A pass is remembered for the change's content, so a resumed Prove never
// repeats it. A test lane that declares an `affected` command runs it inside
// Prove (quality-runtime), and the whole suite runs once before Land
// (createLandFullGate) instead of in every Prove round.
import { spawn } from "node:child_process";
import { closeSync, mkdirSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { retrySync } from "../core/timing.mjs";
import { FINDINGS_CAPABILITIES } from "./findings-ratchet.mjs";
import { lanesOf } from "./quality-lanes.mjs";
import { QUALITY_CONFIG_FILE, qualitySourceRoot } from "./quality-source.mjs";

const readJson = (path) => { try { return JSON.parse(readFileSync(path, "utf8")); } catch { return null; } };

/** The findings capabilities the change's quality configuration declares. */
export function findingsCapabilities(config) {
  const found = new Set();
  for (const repository of config?.repositories || [])
    for (const { capability } of lanesOf(repository))
      if (FINDINGS_CAPABILITIES.has(capability)) found.add(capability);
  return [...found].sort();
}

/** Whether a repository of the configuration declares an affected test command. */
export function declaresAffectedTests(config) {
  return (config?.repositories || []).some((repository) =>
    lanesOf(repository).some(({ capability, provider }) => capability === "test" && Array.isArray(provider.affected)));
}

/** Whether a repository of the configuration runs a lane only in the Land gate (`schedule: "land"`). */
export function declaresLandLanes(config) {
  return (config?.repositories || []).some((repository) =>
    lanesOf(repository).some(({ provider }) => provider.schedule === "land"));
}

/** Whether a repository declares a CRAP lane next to a test lane with an affected command (they share coverage). */
function sharesCoverage(config) {
  return (config?.repositories || []).some((repository) => {
    const lanes = lanesOf(repository);
    return lanes.some(({ capability }) => capability === "crap") &&
      lanes.some(({ capability, provider }) => capability === "test" && Array.isArray(provider.affected));
  });
}

/**
 * The capabilities the pre-Prove preflight runs: the findings lanes, plus CRAP
 * when it shares coverage with an affected test lane. Those runs are `touched`
 * self-checks, so Prove reuses their statuses instead of running coverage again.
 */
export function preflightPlan(config) {
  const capabilities = findingsCapabilities(config);
  if (!capabilities.length) return { capabilities, touched: false };
  const crap = sharesCoverage(config);
  return { capabilities: crap ? [...capabilities, "crap"] : capabilities, touched: crap };
}

// Dependency order of a failure list: a type or lint error comes before the
// size and shape findings it can cause, those before the tests, and tests
// before CRAP and mutation, which are measured from their coverage.
const FAILURE_ORDER = ["type-check", "lint", "module-boundaries", "file-size", "nesting-depth", "duplication",
  "workaround-comments", "test", "crap", "semantic-mutation"];
const failureRank = (/** @type {string} */ capability) => {
  const index = FAILURE_ORDER.indexOf(capability);
  return index < 0 ? FAILURE_ORDER.indexOf("test") - 0.5 : index;
};

// The failing suites a test run named. A runner's closing summary comes
// first: run-all's `failed suites:` list (its entries indented), which
// survives a long failure tail because it is printed last. Otherwise the
// suite-level lines at the start of a line (`✗ <suite>`, `FAIL <package>`,
// TAP `not ok`), never node's `✖` test-case lines; else the last line.
const SUITE_FAILURE = /^(?:✗ |FAIL\b|not ok\b)/;
function failedSuites(lane) {
  const lines = `${lane.stdout || ""}\n${lane.stderr || ""}`.split("\n").map((line) => line.trimEnd());
  const summary = lines.lastIndexOf("failed suites:");
  const listed = summary < 0 ? [] : lines.slice(summary + 1)
    .filter((line) => /^\s+✗ /.test(line)).map((line) => line.trim());
  const named = listed.length ? listed : lines.filter((line) => SUITE_FAILURE.test(line));
  const unique = [...new Set(named)].slice(0, 5);
  return unique.length ? unique : lines.filter((line) => line.trim()).slice(-1).map((line) => line.trim());
}

/** One line per failing lane, with its first regressions or failing suites. */
export function preflightFailures(summaries) {
  return summaries.flatMap((summary) => (summary?.lanes || [])
    .filter((lane) => lane.status === "fail"))
    .map((lane, index) => ({ lane, index }))
    .sort((a, b) => failureRank(a.lane.capability) - failureRank(b.lane.capability) || a.index - b.index)
    .map(({ lane }) => {
      const failedFunctions = (lane.evaluation?.changedFunctions || []).filter((fn) => fn.status === "fail");
      const details = lane.evaluation?.regressions?.length
        ? lane.evaluation.regressions.slice(0, 5)
          .map((row) => `${row.path || "?"}${row.rule ? ` ${row.rule}` : ""}${row.value !== undefined ? ` (${row.value})` : ""}`)
        : failedFunctions.length
          ? failedFunctions.slice(0, 5).map((fn) => `${fn.path}:${fn.line ?? "?"} ${fn.id} (${fn.reasons[0]})`)
          : lane.capability === "test" ? failedSuites(lane) : [];
      return `${lane.repository}/${lane.capability}: ${lane.reason || "failed"}` +
        (details.length ? ` — ${details.join("; ")}` : "");
    });
}

// Milliseconds per lane of the runs, so the time the preflight costs is measured.
function laneDurations(summaries) {
  return Object.fromEntries(summaries.flatMap((summary) => (summary?.lanes || [])
    .filter((lane) => Number.isFinite(lane.durationMs))
    .map((lane) => [`${lane.repository}/${lane.lane || lane.capability}`, Math.round(lane.durationMs)])));
}

/**
 * @param {{ root: string, loadRuntime: (id: string) => any, contentHash: (id: string) => string,
 *   run: (options: any) => any, markerPath: (id: string) => string }} deps
 * @returns {(id: string) => { status: "skipped" | "reused" | "pass" | "fail", failures?: string[] }}
 */
function createQualityPreflight({ root, loadRuntime, contentHash, run, markerPath }) {
  return function preflight(id) {
    const config = readJson(join(qualitySourceRoot({ root, change: id, loadRuntime }), QUALITY_CONFIG_FILE));
    const { capabilities, touched } = preflightPlan(config);
    if (!capabilities.length) return { status: "skipped" };
    return rememberedRun(id, { contentHash, markerPath, kind: "findings" }, () => {
      // Report-only: an enforce-mode policy must not turn the summary into a bare stop.
      const summaries = capabilities.map((capability) => run({ change: id, capability, reportOnly: true, ...(touched ? { touched } : {}) }));
      return { summaries, extra: { capabilities } };
    });
  };
}

// The whole test suite, once per content, before Land applies a change whose
// Prove ran only the affected tests (a test lane that declares `affected`).
// A failure is a repair before any target changes; CI still runs it on push.
// When the change reaches proven, `prewarm` starts the same gate as a
// detached `land-gate` process (marker `running`, its pid, the content
// hash), so it runs while the user decides; Land then reuses its pass or
// waits for it instead of starting a second run of the same content.
const FULL_GATE = "full-test-gate";
export const PREWARM_WAIT_MS = 30 * 60 * 1000;
const PREWARM_POLL_MS = 2000;

/** Whether a process still runs (EPERM: it runs under another user). */
export function processAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; } catch (error) { return error?.code === "EPERM"; }
}

// Blocks until isDone() or ms pass, polling every two seconds.
const waitUntilDone = (isDone, ms) => retrySync(() => ({ acquired: isDone() }), { deadlineMs: ms, intervalMs: PREWARM_POLL_MS });

const gateConfig = (gate, id) => readJson(join(
  qualitySourceRoot({ root: gate.root, change: id, loadRuntime: gate.loadRuntime }), QUALITY_CONFIG_FILE));
// What the gate runs: the whole test suite when Prove ran only the affected
// tests, and every lane scheduled for Land.
const gatePlan = (gate, id) => {
  const config = gateConfig(gate, id);
  return { suite: declaresAffectedTests(config), land: declaresLandLanes(config) };
};
const gateDeclared = (gate, id) => { const plan = gatePlan(gate, id); return plan.suite || plan.land; };

// Another live process runs the gate on this content (never this process itself).
const runningElsewhere = (gate, marker, hash) => marker?.kind === FULL_GATE && marker.status === "running" &&
  marker.hash === hash && marker.pid !== process.pid && gate.isAlive(marker.pid);

function fullGate(gate, id) {
  const plan = gatePlan(gate, id);
  if (!plan.suite && !plan.land) return { status: "skipped" };
  gate.waitUntil(() => !runningElsewhere(gate, readJson(gate.markerPath(id)), gate.contentHash(id)), gate.waitMs);
  // The suite's summary comes first and the Land lanes' last, as run below.
  const unrun = (/** @type {any[]} */ summaries) => [
    ...(plan.suite ? fullSuiteUnrun(plan.land ? summaries.slice(0, -1) : summaries) : []),
    ...(plan.land ? landLanesUnrun(summaries.slice(-1)) : [])];
  return rememberedRun(id, { contentHash: gate.contentHash, markerPath: gate.markerPath, kind: FULL_GATE, unrun },
    () => ({ summaries: [
      ...(plan.suite ? [gate.run({ change: id, capability: "test", full: true, reportOnly: true })] : []),
      // Land lanes keep the change's scope (changed code, its ratchets), not --full.
      ...(plan.land ? [gate.run({ change: id, landGate: true, reportOnly: true })] : [])
    ] }));
}

// Why the gate need not start now, or null when it should.
function prewarmSkip(gate, id, hash, marker) {
  if (gate.env.FOUNDATION_LAND_GATE_PREWARM === "0") return { status: "disabled" };
  if (!gate.spawnGate) return { status: "unavailable" };
  if (!gateDeclared(gate, id)) return { status: "skipped" };
  if (marker?.kind === FULL_GATE && marker.hash === hash && marker.status === "pass") return { status: "current" };
  if (runningElsewhere(gate, marker, hash)) return { status: "running", pid: marker.pid };
  return null;
}

// Starts the gate in the background once per content. Never throws: a failure
// only means Land runs the gate itself.
function prewarmGate(gate, id) {
  try {
    const hash = gate.contentHash(id);
    const marker = readJson(gate.markerPath(id));
    const skip = prewarmSkip(gate, id, hash, marker);
    if (skip) return skip;
    mkdirSync(dirname(gate.markerPath(id)), { recursive: true });
    const pid = gate.spawnGate(id, join(dirname(gate.markerPath(id)), "land-gate-prewarm.log"));
    if (!pid) return { status: "unavailable" };
    writeFileSync(gate.markerPath(id), `${JSON.stringify({ hash, kind: FULL_GATE, status: "running", pid,
      at: new Date(gate.now()).toISOString() }, null, 2)}\n`);
    return { status: "started", pid };
  } catch (error) { return { status: "unavailable", reason: error.message }; }
}

/** @param {{ root: string, loadRuntime: (id: string) => any, contentHash: (id: string) => string,
 *   run: (options: any) => any, markerPath: (id: string) => string, spawnGate?: ((id: string, log: string) => number | null) | null,
 *   isAlive?: (pid: number) => boolean, waitUntil?: (isDone: () => boolean, ms: number) => void, now?: () => number,
 *   waitMs?: number, env?: Record<string, string | undefined> }} deps */
export function createLandFullGate(deps) {
  const gate = { spawnGate: null, isAlive: processAlive, waitUntil: waitUntilDone, now: Date.now,
    waitMs: PREWARM_WAIT_MS, env: process.env, ...deps };
  return Object.assign((/** @type {string} */ id) => fullGate(gate, id),
    { prewarm: (/** @type {string} */ id) => prewarmGate(gate, id) });
}

/** Spawns `node <foundation> land-gate <id>` detached, output to log; its pid or null. */
export function detachedGateSpawner(foundation, cwd) {
  return (id, log) => {
    const out = openSync(log, "a");
    try {
      const child = spawn(process.execPath, [foundation, "land-gate", id], { cwd, detached: true,
        stdio: ["ignore", out, out], env: { ...process.env, FOUNDATION_LAND_GATE_PREWARM: "0" } });
      // A failed start is reported asynchronously; Land then runs the gate itself.
      child.on("error", (error) => writeFileSync(log, `land gate did not start: ${error.message}\n`, { flag: "a" }));
      child.unref();
      return child.pid || null;
    } finally { closeSync(out); }
  };
}

// `land gate <id>`: runs the gate (or reuses its pass) and prints the result.
export function landGateCommand(landFullGate, { output = console.log, fail = (message) => { throw new Error(message); } } = {}) {
  return (id) => {
    if (!id) return fail("land gate requires a change id");
    const result = landFullGate(id);
    output(`LAND GATE ${id}: ${result.status}${result.failures?.length ? ` — ${result.failures.join(" | ")}` : ""}`);
    if (result.status === "fail") process.exitCode = 1;
  };
}

// A suite that never ran passed nothing: every test lane must have passed,
// and there must be one (unavailable, skipped, or an empty summary is a stop).
// A Land-scheduled lane that could not run passed nothing either.
function landLanesUnrun(summaries) {
  return summaries.flatMap((summary) => summary?.lanes || [])
    .filter((lane) => lane.status === "unavailable")
    .map((lane) => `${lane.repository}/${lane.lane || lane.capability}: did not run in the Land gate (${lane.reason || "unavailable"})`);
}

function fullSuiteUnrun(summaries) {
  const lanes = summaries.flatMap((summary) => summary?.lanes || []).filter((lane) => lane.capability === "test");
  if (!lanes.length) return ["test: the full test lane produced no result"];
  return lanes.filter((lane) => lane.status !== "pass" && lane.status !== "fail")
    .map((lane) => `${lane.repository}/test: full suite did not run (${lane.status}${lane.reason ? `: ${lane.reason}` : ""})`);
}

// Both gates advance runs, each with its own per-change marker under logs.
/** @param {{ root: string, loadRuntime: (id: string) => any, contentHash: (id: string) => string,
 *   run: (options: any) => any, logs: string, spawnGate?: ((id: string, log: string) => number | null) | null }} deps */
export function createQualityGates({ root, loadRuntime, contentHash, run, logs,
  spawnGate = detachedGateSpawner(fileURLToPath(new URL("../../foundation.mjs", import.meta.url)), root) }) {
  return {
    qualityPreflight: createQualityPreflight({ root, loadRuntime, contentHash, run,
      markerPath: (id) => join(logs, id, "quality-preflight.json") }),
    landFullGate: createLandFullGate({ root, loadRuntime, contentHash, run, spawnGate,
      markerPath: (id) => join(logs, id, "land-full-gate.json") })
  };
}

// Runs a check once per content hash and remembers a pass; a failed, corrupt,
// or older marker (another kind) runs it again.
/** @returns {{ status: "reused" | "pass" | "fail", failures?: string[] }} */
function rememberedRun(id, { contentHash, markerPath, kind, unrun = (/** @type {any[]} */ _summaries) => [] }, execute) {
  const hash = contentHash(id);
  const marker = readJson(markerPath(id));
  if (marker?.hash === hash && marker.status === "pass" && marker.kind === kind) return { status: "reused" };
  const startedAt = new Date().toISOString();
  const { summaries, extra = {} } = execute();
  const failures = [...preflightFailures(summaries), ...unrun(summaries)];
  const status = failures.length ? "fail" : "pass";
  mkdirSync(dirname(markerPath(id)), { recursive: true });
  // A slow run of older content never replaces a newer content's marker.
  const latest = readJson(markerPath(id));
  if (latest?.hash && latest.hash !== hash && String(latest.at || "") > startedAt)
    return failures.length ? { status, failures } : { status };
  writeFileSync(markerPath(id), `${JSON.stringify({ hash, kind, status, ...extra, failures,
    durationsMs: laneDurations(summaries), at: new Date().toISOString() }, null, 2)}\n`);
  return failures.length ? { status, failures } : { status };
}

// The repair message advance returns when the preflight fails.
export function preflightRepairMessage(failures) {
  return `quality preflight failed before Prove: ${failures.join(" | ")}; ` +
    "fix these regressions or failing tests (or record a reviewed baseline), then resume advance --through proven";
}

// Runs the full gate, then Land; a failing gate is a repair before anything is applied.
export function landAfterFullGate(id, landFullGate, land) {
  const checked = landFullGate(id);
  if (checked.status === "fail")
    throw new Error(`full test gate failed before Land: ${checked.failures.join(" | ")}; ` +
      "fix these failing tests and Land-scheduled lanes, then resume advance --through archived");
  return land();
}
