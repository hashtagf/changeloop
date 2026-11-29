// Before Prove runs every provider, the change's findings lanes (lint, types,
// file sizes, nesting, copies, stopgap comments, module boundaries) run on
// their own: they take seconds, while the full quality gate takes minutes.
// Then a test lane that declares an `affected` command runs only the tests
// the changed files reach, so a test elsewhere that the change broke is a
// repair before Prove instead of a second Prove and review. A pass is
// remembered for the change's content, so a resumed Prove never repeats it.
// Prove still runs the complete gate; nothing is skipped there.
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
 * @returns {(id: string) => { status: "skipped" | "reused" | "pass" | "fail", failures?: string[], affectedTests?: string }}
 */
export function createQualityPreflight({ root, loadRuntime, contentHash, run, markerPath }) {
  return function preflight(id) {
    const source = qualitySourceRoot({ root, change: id, loadRuntime });
    const config = readJson(join(source, QUALITY_CONFIG_FILE));
    const capabilities = config ? findingsCapabilities(config) : [];
    const affected = declaresAffectedTests(config);
    if (!capabilities.length && !affected) return { status: "skipped" };
    const hash = contentHash(id);
    // A corrupt or older marker is not a pass: the preflight runs again.
    const marker = readJson(markerPath(id));
    // A pass recorded before the affected tests were declared did not run them.
    if (marker?.hash === hash && marker.status === "pass" && Boolean(marker.affectedTests) === affected)
      return { status: "reused" };
    const { summaries, failures, status } = runPreflightLanes(id, capabilities, affected, run);
    mkdirSync(dirname(markerPath(id)), { recursive: true });
    writeFileSync(markerPath(id), `${JSON.stringify({ hash, status, capabilities, affectedTests: affected, failures,
      durationsMs: laneDurations(summaries), at: new Date().toISOString() }, null, 2)}\n`);
    if (failures.length) return { status: "fail", failures };
    // Selecting nothing is not a pass: the marker is not reusable, Prove's full gate decides.
    return status === "not-run" ? { status: "pass", affectedTests: "none-selected" } : { status: "pass" };
  };
}

// The findings lanes, then (only when they pass) the affected tests.
function runPreflightLanes(id, capabilities, affected, run) {
  // Report-only: an enforce-mode policy must not turn the summary into a bare stop.
  const summaries = capabilities.map((capability) => run({ change: id, capability, reportOnly: true }));
  // Tests run only once the findings pass: a regression there is cheaper to fix first.
  if (affected && !preflightFailures(summaries).length)
    summaries.push(run({ change: id, capability: "test", affected: true, reportOnly: true }));
  const failures = preflightFailures(summaries);
  const status = failures.length ? "fail" : affected && summaries.some(affectedRanNothing) ? "not-run" : "pass";
  return { summaries, failures, status };
}

// The repair message advance returns when the preflight fails.
export function preflightRepairMessage(failures) {
  return `quality preflight failed before Prove: ${failures.join(" | ")}; ` +
    "fix these regressions or failing tests (or record a reviewed baseline), then resume advance --through proven";
}

