import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import test from "node:test";
import {
  REPO_ROOT, TOLERANCE, compareCoverage, coverageParts, main, mergedCoverage, partOf, summaryValue
} from "../coverage-ratchet.mjs";

const baseline = { lines: 90, branches: 80, functions: 85 };

test("coverage within the tolerance passes; a drop beyond it fails and names the fix", () => {
  assert.deepEqual(compareCoverage(baseline, { lines: 90 - TOLERANCE, branches: 80, functions: 85.1 }),
    { regressions: [], gains: [] });
  const { regressions } = compareCoverage(baseline, { lines: 89, branches: 80, functions: 85 });
  assert.equal(regressions.length, 1);
  assert.match(regressions[0], /lines 89% is below the 90% baseline; add tests/);
});

test("a rise beyond the tolerance is reported so the baseline is raised and kept", () => {
  assert.deepEqual(compareCoverage(baseline, { lines: 91, branches: 80, functions: 85 }).gains, ["lines 90% -> 91%"]);
});

test("a c8 json-summary reduces to the three ratcheted percentages", () => {
  const total = { lines: { pct: 1 }, branches: { pct: 2 }, functions: { pct: 3 }, statements: { pct: 4 } };
  assert.deepEqual(summaryValue({ total }), { lines: 1, branches: 2, functions: 3 });
});

test("the parts of the test files are disjoint and together are every file", () => {
  const files = Array.from({ length: 10 }, (_, index) => `t${index}.test.mjs`);
  const parts = [1, 2, 3, 4].map((k) => partOf(files, `${k}/4`));
  assert.deepEqual(parts.flat().sort(), [...files].sort());
  assert.equal(new Set(parts.flat()).size, files.length);
  for (const bad of ["0/4", "5/4", "x/4", "4", ""]) assert.throws(() => partOf(files, bad), /--part needs K\/N/);
});

// A part file as --part writes it: raw V8 coverage of the measured sources.
function partsDir(t, parts) {
  const dir = mkdtempSync(join(tmpdir(), "coverage-parts-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const part of parts) {
    mkdirSync(join(dir, part.replace("/", "-")), { recursive: true });
    writeFileSync(join(dir, part.replace("/", "-"), "part.json"),
      JSON.stringify({ protocol: "harness-coverage-part-v2", part, root: dir, processes: [] }));
  }
  return dir;
}

test("every slice must be present exactly once before a merge", (t) => {
  assert.equal(coverageParts(partsDir(t, ["1/2", "2/2"])).length, 2);
  assert.throws(() => coverageParts(partsDir(t, ["1/4", "2/4"])), /coverage parts missing: 3\/4, 4\/4/);
  const dup = partsDir(t, ["1/2", "2/2"]);
  mkdirSync(join(dup, "again"));
  writeFileSync(join(dup, "again", "part.json"), readFileSync(join(dup, "1-2", "part.json")));
  assert.throws(() => coverageParts(dup), /coverage part 1\/2 appears twice/);
  assert.throws(() => coverageParts(partsDir(t, ["1/2", "1/3"])), /disagree on N/);
  assert.throws(() => coverageParts(partsDir(t, [])), /no coverage parts/);
  // A part of the earlier istanbul shape is not counted (branches could not merge).
  const old = partsDir(t, ["1/1"]);
  writeFileSync(join(old, "1-1", "part.json"), JSON.stringify({ protocol: "harness-coverage-part-v1", part: "1/1", coverage: {} }));
  assert.throws(() => coverageParts(old), /no coverage parts/);
});

// Two processes each run one branch of the same function. A merge of V8 data
// counts both branches covered; per-process istanbul maps could not.
test("merged V8 parts count a branch covered when any part ran it", (t) => {
  const root = mkdtempSync(join(tmpdir(), "coverage-merge-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const source = join(root, ".claude/harness/runtime/pick.mjs");
  mkdirSync(join(root, ".claude/harness/runtime"), { recursive: true });
  writeFileSync(source, "export function pick(flag) {\n  if (flag) return 1;\n  return 2;\n}\n");
  mkdirSync(join(root, "node_modules/.bin"), { recursive: true });
  symlinkSync(join(REPO_ROOT, "node_modules/.bin/c8"), join(root, "node_modules/.bin/c8"));
  const parts = join(root, "parts");
  for (const [k, flag] of [[1, "true"], [2, "false"]]) {
    const temp = mkdtempSync(join(tmpdir(), "coverage-v8-"));
    spawnSync(process.execPath, ["--input-type=module", "-e",
      `const { pick } = await import(${JSON.stringify(pathToFileURL(source).href)}); pick(${flag});`],
    { cwd: root, env: { ...process.env, NODE_V8_COVERAGE: temp } });
    const processes = readdirSync(temp).map((name) => {
      const raw = JSON.parse(readFileSync(join(temp, name), "utf8"));
      return { name, value: { ...raw, result: raw.result.filter((script) => script.url.endsWith("/pick.mjs")) } };
    });
    rmSync(temp, { recursive: true, force: true });
    mkdirSync(join(parts, `p${k}`), { recursive: true });
    // Part 1 is gzipped as --part writes it; a plain JSON part is read too.
    const value = JSON.stringify({ protocol: "harness-coverage-part-v2", part: `${k}/2`, root, processes });
    writeFileSync(join(parts, `p${k}`, k === 1 ? "part.json.gz" : "part.json"), k === 1 ? gzipSync(value) : value);
  }
  assert.deepEqual(mergedCoverage(parts, root), { lines: 100, branches: 100, functions: 100 });
});

test("CI defers the shard suite to coverage parts and a merge job that needs all of them", () => {
  const logs = [];
  assert.equal(main([], { log: (line) => logs.push(line), error: (line) => logs.push(line) }, { FOUNDATION_COVERAGE_SPLIT: "1" }), 0);
  assert.match(logs[0], /measured by the CI coverage part jobs/);
  const workflow = readFileSync(join(REPO_ROOT, ".github/workflows/workflow-tests.yml"), "utf8");
  assert.match(workflow, /FOUNDATION_COVERAGE_SPLIT: "1"/);
  assert.match(workflow, /part: \[1, 2, 3, 4\]/);
  assert.match(workflow, /coverage-ratchet\.mjs --part \$\{\{ matrix\.part \}\}\/4 --out/);
  assert.match(workflow, /needs: coverage-part[\s\S]*coverage-ratchet\.mjs --merge/);
});

// CI run 46289028451: a coverage part lacked node_modules/.bin on PATH, so a
// test's stub openspec in front of PATH was not the one the harness ran.
test("every CI job that runs harness tests sets up PATH and jq the same way", () => {
  const workflow = readFileSync(join(REPO_ROOT, ".github/workflows/workflow-tests.yml"), "utf8");
  for (const job of ["deterministic", "coverage-part"]) {
    const start = workflow.indexOf(`\n  ${job}:\n`);
    assert.ok(start >= 0, `job ${job} exists`);
    const next = workflow.slice(start + 1).search(/\n  [a-z-]+:\n/);
    const body = next < 0 ? workflow.slice(start) : workflow.slice(start, start + 1 + next);
    assert.match(body, /echo "\$PWD\/node_modules\/\.bin" >> "\$GITHUB_PATH"/, `${job} puts node_modules/.bin on PATH`);
    assert.match(body, /Ensure jq/, `${job} installs jq`);
  }
});

// CI run 46289028451: run-all unset FOUNDATION_COVERAGE_SPLIT before its
// suites, so a shard still measured coverage for 258s. Run the suite the way
// a shard does, through run-all's own --suite entry and its env filter.
test("run-all hands the coverage suite to the CI jobs when FOUNDATION_COVERAGE_SPLIT is set", (t) => {
  const runAll = join(REPO_ROOT, ".claude/tests/run-all.sh");
  const table = readFileSync(runAll, "utf8").split("\n");
  const start = table.indexOf("suites() {") + 2;
  const index = table.slice(start).findIndex((line) => line.startsWith("harness coverage ratchet|")) + 1;
  assert.ok(index > 0, "the coverage suite is in run-all's table");
  const work = mkdtempSync(join(tmpdir(), "coverage-split-suite-"));
  t.after(() => rmSync(work, { recursive: true, force: true }));
  const run = spawnSync("sh", [runAll, "--suite", String(index), work], { encoding: "utf8",
    env: { ...process.env, FOUNDATION_COVERAGE_SPLIT: "1" } });
  const output = readFileSync(join(work, `${index}.out`), "utf8");
  assert.equal(run.status, 0, output);
  assert.match(output, /measured by the CI coverage part jobs/, "the shard did not measure coverage itself");
});
