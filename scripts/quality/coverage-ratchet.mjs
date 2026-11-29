#!/usr/bin/env node
// Harness coverage ratchet: line, branch, and function coverage of the shipped
// runtime and hooks under the harness unit suites (.claude/harness/tests).
// Coverage may only rise: a drop below the baseline fails, and a rise of more
// than the slack fails until `--tighten` raises the floor, so gains are kept.
// Shell and multi-process runners are outside this measurement; the slow tier
// and mutation suites cover them.
//
//   node scripts/quality/coverage-ratchet.mjs                 measure and compare
//   node scripts/quality/coverage-ratchet.mjs --summary <f>   compare an existing c8 json-summary
//   node scripts/quality/coverage-ratchet.mjs --tighten       raise the baseline to the measurement
//   node scripts/quality/coverage-ratchet.mjs --part K/N --out <file>
//                                     measure the Kth of N slices of the test files (CI runs them in parallel)
//   node scripts/quality/coverage-ratchet.mjs --merge <dir>  merge every part under <dir>, then compare
//
// CI sets FOUNDATION_COVERAGE_SPLIT=1 on the run-all shards, whose coverage
// suite then defers to the parallel part jobs and their merge job.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const HERE = fileURLToPath(new URL(".", import.meta.url));
export const REPO_ROOT = resolve(HERE, "../..");
export const COVERAGE_BASELINE = "quality/baselines/harness-coverage-v1.json";
export const METRICS = Object.freeze(["lines", "branches", "functions"]);
// Parallel suites shift a few branch counts between runs; a drop within this
// many points is noise, a larger rise must be kept with --tighten.
export const TOLERANCE = 0.3;
const INCLUDE = [".claude/harness/runtime/**", ".claude/harness/foundation.mjs", ".claude/hooks/*.mjs"];

export function testFiles(root = REPO_ROOT) {
  return readdirSync(join(root, ".claude/harness/tests")).filter((name) => name.endsWith(".test.mjs"))
    .sort().map((name) => join(".claude/harness/tests", name));
}

// The Kth of N disjoint slices (round robin over the sorted files); together they are every file.
export function partOf(files, part) {
  const match = /^(\d+)\/(\d+)$/.exec(String(part || ""));
  const [k, n] = match ? [Number(match[1]), Number(match[2])] : [0, 0];
  if (!match || n < 1 || k < 1 || k > n) throw new Error(`--part needs K/N with 1 <= K <= N, got '${part}'`);
  return files.filter((_, index) => index % n === k - 1);
}

// Runs the given test files under c8 and writes `reporter` into `reportDir`.
function runCoverage(root, tests, reporter, reportDir) {
  const run = spawnSync(join(root, "node_modules/.bin/c8"), [
    `--reporter=${reporter}`, `--report-dir=${reportDir}`,
    ...INCLUDE.flatMap((glob) => ["--include", glob]),
    process.execPath, "--test", "--test-concurrency=8", ...tests
  ], { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, CLAUDE_FOUNDATION_PROJECT: "" } });
  if (run.status !== 0) throw new Error(`harness tests failed under coverage:\n${(run.stdout + run.stderr).slice(-3000)}`);
}

export function measure(root = REPO_ROOT) {
  const reportDir = mkdtempSync(join(tmpdir(), "harness-coverage-"));
  try {
    runCoverage(root, testFiles(root), "json-summary", reportDir);
    return summaryValue(JSON.parse(readFileSync(join(reportDir, "coverage-summary.json"), "utf8")));
  } finally { rmSync(reportDir, { recursive: true, force: true }); }
}

const PART_PROTOCOL = "harness-coverage-part-v2";
// Raw V8 coverage, cut to the measured sources. Istanbul maps from separate
// processes cannot be merged (V8 numbers branches per process), so parts keep
// V8 data and the merge lets c8 combine it exactly as it combines processes.
const MEASURED = /\/\.claude\/(?:harness\/(?:runtime\/|foundation\.mjs$)|hooks\/[^/]+\.mjs$)/;

export function measurePart(part, out, root = REPO_ROOT) {
  const tempDir = mkdtempSync(join(tmpdir(), "harness-coverage-part-"));
  try {
    const run = spawnSync(process.execPath, ["--test", "--test-concurrency=8", ...partOf(testFiles(root), part)],
      { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024,
        env: { ...process.env, CLAUDE_FOUNDATION_PROJECT: "", NODE_V8_COVERAGE: tempDir } });
    if (run.status !== 0) throw new Error(`harness tests failed under coverage:\n${(run.stdout + run.stderr).slice(-3000)}`);
    const processes = readdirSync(tempDir).filter((name) => name.endsWith(".json")).map((name) => {
      const raw = JSON.parse(readFileSync(join(tempDir, name), "utf8"));
      return { name, value: { ...raw, result: (raw.result || []).filter((script) => MEASURED.test(script.url || "")) } };
    }).filter((entry) => entry.value.result.length);
    // Gzipped: a slice's V8 data is tens of megabytes of JSON.
    writeFileSync(out, gzipSync(JSON.stringify({ protocol: PART_PROTOCOL, part, root, processes })));
  } finally { rmSync(tempDir, { recursive: true, force: true }); }
}

function partFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? partFiles(path) : /\.json(?:\.gz)?$/.test(name) ? [path] : [];
  });
}

function readPart(path) {
  const bytes = readFileSync(path);
  return JSON.parse((bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes).toString("utf8"));
}

// Every part under `dir`, checked complete. Unmeasured is never a pass: no
// part, a duplicate, a missing slice, or mixed N is an error.
export function coverageParts(dir) {
  const parts = existsSync(dir) ? partFiles(dir).map(readPart)
    .filter((value) => value?.protocol === PART_PROTOCOL) : [];
  if (!parts.length) throw new Error(`no coverage parts under ${dir}`);
  const counts = new Set(parts.map((value) => value.part.split("/")[1]));
  if (counts.size !== 1) throw new Error(`coverage parts disagree on N: ${[...counts].join(", ")}`);
  const n = Number([...counts][0]);
  const seen = parts.map((value) => value.part);
  const duplicate = seen.find((part, index) => seen.indexOf(part) !== index);
  if (duplicate) throw new Error(`coverage part ${duplicate} appears twice`);
  const missing = Array.from({ length: n }, (_, index) => `${index + 1}/${n}`).filter((part) => !seen.includes(part));
  if (missing.length) throw new Error(`coverage parts missing: ${missing.join(", ")}`);
  return parts;
}

// The merged percentages: every part's V8 data in one temp directory, reported by c8.
export function mergedCoverage(dir, root = REPO_ROOT) {
  const parts = coverageParts(dir);
  const tempDir = mkdtempSync(join(tmpdir(), "harness-coverage-merge-"));
  const reportDir = mkdtempSync(join(tmpdir(), "harness-coverage-report-"));
  try {
    parts.forEach((value, index) => value.processes.forEach(({ name, value: raw }) =>
      writeFileSync(join(tempDir, `part${index}-${name}`), JSON.stringify(raw))));
    const run = spawnSync(join(root, "node_modules/.bin/c8"), ["report", `--temp-directory=${tempDir}`,
      "--reporter=json-summary", `--report-dir=${reportDir}`, ...INCLUDE.flatMap((glob) => ["--include", glob])],
    { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    if (run.status !== 0) throw new Error(`c8 report failed:\n${(run.stdout + run.stderr).slice(-2000)}`);
    return summaryValue(JSON.parse(readFileSync(join(reportDir, "coverage-summary.json"), "utf8")));
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
    rmSync(reportDir, { recursive: true, force: true });
  }
}

export function summaryValue(summary) {
  return Object.fromEntries(METRICS.map((metric) => [metric, summary.total[metric].pct]));
}

export function compareCoverage(baseline, current) {
  const regressions = [];
  const gains = [];
  for (const metric of METRICS) {
    if (current[metric] < baseline[metric] - TOLERANCE)
      regressions.push(`${metric} ${current[metric]}% is below the ${baseline[metric]}% baseline; ` +
        "add tests for the new or changed code instead of lowering the baseline");
    else if (current[metric] > baseline[metric] + TOLERANCE)
      gains.push(`${metric} ${baseline[metric]}% -> ${current[metric]}%`);
  }
  return { regressions, gains };
}

// Writes one part (--part), or defers a CI shard to the part jobs; returns an
// exit code, or null when the run should measure and compare.
function partOrDeferred(option, out, env) {
  if (option("--part")) {
    if (!option("--out")) { out.error("coverage ratchet: --part needs --out <file>"); return 2; }
    measurePart(option("--part"), option("--out"));
    out.log(`coverage ratchet: part ${option("--part")} written to ${option("--out")}`);
    return 0;
  }
  if (env.FOUNDATION_COVERAGE_SPLIT !== "1" || option("--merge") || option("--summary")) return null;
  out.log("coverage ratchet: measured by the CI coverage part jobs and their merge (FOUNDATION_COVERAGE_SPLIT=1)");
  return 0;
}

function currentCoverage(option) {
  if (option("--merge")) return mergedCoverage(option("--merge"));
  if (option("--summary")) return summaryValue(JSON.parse(readFileSync(option("--summary"), "utf8")));
  return measure();
}

export function main(argv = process.argv.slice(2), out = console, env = process.env) {
  const path = join(REPO_ROOT, COVERAGE_BASELINE);
  const option = (name) => argv.includes(name) ? argv[argv.indexOf(name) + 1] : null;
  const early = partOrDeferred(option, out, env);
  if (early !== null) return early;
  const current = currentCoverage(option);
  if (!existsSync(path)) { out.error(`coverage baseline is missing: ${COVERAGE_BASELINE}`); return 2; }
  const baseline = JSON.parse(readFileSync(path, "utf8"));
  const { regressions, gains } = compareCoverage(baseline, current);
  if (argv.includes("--tighten") && gains.length) {
    const raised = { ...baseline };
    for (const metric of METRICS) raised[metric] = Math.max(baseline[metric], current[metric]);
    writeFileSync(path, `${JSON.stringify(raised, null, 2)}\n`);
    out.log(`coverage ratchet: raised ${gains.join(", ")}`);
    return regressions.length ? 1 : 0;
  }
  for (const line of regressions) out.error(`coverage ratchet: ${line}`);
  if (regressions.length) return 1;
  if (gains.length) {
    out.error(`coverage ratchet: coverage rose (${gains.join(", ")}); run ` +
      "`node scripts/quality/coverage-ratchet.mjs --tighten` and commit the raised baseline");
    return 1;
  }
  out.log(`coverage ratchet: ${METRICS.map((metric) => `${metric} ${current[metric]}%`).join(", ")} at or above the baseline`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  process.exitCode = main();
