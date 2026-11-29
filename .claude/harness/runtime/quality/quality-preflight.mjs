// Before Prove runs every provider, the change's findings lanes (lint, types,
// file sizes, nesting, copies, stopgap comments, module boundaries) run on
// their own: they take seconds, while the full quality gate takes minutes.
// A pass is remembered for the change's content, so a resumed Prove never
// repeats it. A test lane that declares an `affected` command runs it inside
// Prove (quality-runtime), and the whole suite runs once before Land
// (createLandFullGate) instead of in every Prove round.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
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
    .filter((lane) => lane.status === "fail")
    .map((lane) => {
      const details = lane.evaluation?.regressions?.length
        ? lane.evaluation.regressions.slice(0, 5)
          .map((row) => `${row.path || "?"}${row.rule ? ` ${row.rule}` : ""}${row.value !== undefined ? ` (${row.value})` : ""}`)
        : lane.capability === "test" ? failedSuites(lane) : [];
      return `${lane.repository}/${lane.capability}: ${lane.reason || "failed"}` +
        (details.length ? ` — ${details.join("; ")}` : "");
    }));
}

// An affected run that selected no test proved nothing: the selector saw no
// changed file it maps (`0 suites`, `no tests ran`, `no changed files`).
const NOTHING_RAN = /\b0 suites\b|\bno tests? (?:ran|to run|selected)\b|no changed files/i;
export function affectedRanNothing(summary) {
  return (summary?.lanes || []).some((lane) => lane.status === "pass" &&
    NOTHING_RAN.test(`${lane.stdout || ""}\n${lane.stderr || ""}`));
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
    const capabilities = config ? findingsCapabilities(config) : [];
    if (!capabilities.length) return { status: "skipped" };
    return rememberedRun(id, { contentHash, markerPath, kind: "findings" }, () => {
      // Report-only: an enforce-mode policy must not turn the summary into a bare stop.
      const summaries = capabilities.map((capability) => run({ change: id, capability, reportOnly: true }));
      return { summaries, extra: { capabilities } };
    });
  };
}

// The whole test suite, once per content, before Land applies a change whose
// Prove ran only the affected tests (a test lane that declares `affected`).
// A failure is a repair before any target changes; CI still runs it on push.
/** @param {{ root: string, loadRuntime: (id: string) => any, contentHash: (id: string) => string,
 *   run: (options: any) => any, markerPath: (id: string) => string }} deps */
function createLandFullGate({ root, loadRuntime, contentHash, run, markerPath }) {
  return function landFullGate(id) {
    const config = readJson(join(qualitySourceRoot({ root, change: id, loadRuntime }), QUALITY_CONFIG_FILE));
    if (!declaresAffectedTests(config)) return { status: "skipped" };
    return rememberedRun(id, { contentHash, markerPath, kind: "full-test-gate", unrun: fullSuiteUnrun }, () =>
      ({ summaries: [run({ change: id, capability: "test", full: true, reportOnly: true })] }));
  };
}

// A suite that never ran passed nothing: every test lane must have passed,
// and there must be one (unavailable, skipped, or an empty summary is a stop).
function fullSuiteUnrun(summaries) {
  const lanes = summaries.flatMap((summary) => summary?.lanes || []).filter((lane) => lane.capability === "test");
  if (!lanes.length) return ["test: the full test lane produced no result"];
  return lanes.filter((lane) => lane.status !== "pass" && lane.status !== "fail")
    .map((lane) => `${lane.repository}/test: full suite did not run (${lane.status}${lane.reason ? `: ${lane.reason}` : ""})`);
}

// Both gates advance runs, each with its own per-change marker under logs.
/** @param {{ root: string, loadRuntime: (id: string) => any, contentHash: (id: string) => string,
 *   run: (options: any) => any, logs: string }} deps */
export function createQualityGates({ root, loadRuntime, contentHash, run, logs }) {
  return {
    qualityPreflight: createQualityPreflight({ root, loadRuntime, contentHash, run,
      markerPath: (id) => join(logs, id, "quality-preflight.json") }),
    landFullGate: createLandFullGate({ root, loadRuntime, contentHash, run,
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
  const { summaries, extra = {} } = execute();
  const failures = [...preflightFailures(summaries), ...unrun(summaries)];
  const status = failures.length ? "fail" : "pass";
  mkdirSync(dirname(markerPath(id)), { recursive: true });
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
      "fix these failing tests, then resume advance --through archived");
  return land();
}
