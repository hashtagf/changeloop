// Shared helpers for openspec-native-workloads.test.mjs and openspec-native-workloads-2.test.mjs (file-size split).
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runBenchmarkOracle } from "../../openspec-native/run.mjs";

export const TASKS = fileURLToPath(new URL("../../tasks", import.meta.url));

export const MATRIX = JSON.parse(readFileSync(
  fileURLToPath(new URL("../../config/openspec-native-matrix.json", import.meta.url)), "utf8"));

// Every declared critical case must be reported and passing after the repair.
// A silent oracle yields only the shell-side cases, which once let a broken
// check.mjs pass with a perfect score.
export function criticalCases(name) {
  const scenario = MATRIX.scenarios.find((row) =>
    String(row.fixture || "").endsWith(`/tasks/${name}/seed`));
  return scenario?.critical_case_ids || [];
}

export function write(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, value);
}

export function verifyWorkload(name, repair, afterPass = null) {
  const task = join(TASKS, name);
  const project = mkdtempSync(join(tmpdir(), `foundation-${name}-`));
  try {
    cpSync(join(task, "seed"), project, { recursive: true });
    const before = runBenchmarkOracle({ project, oraclePath: join(task, "oracle/run.sh") });
    assert.equal(before.verdict, "fail", "the frozen seed must expose the scenario defect");
    repair(project);
    const after = runBenchmarkOracle({ project, oraclePath: join(task, "oracle/run.sh") });
    assert.equal(after.verdict, "pass", JSON.stringify(after));
    assert.equal(after.score, after.max);
    // Oracles may suffix an id (`AC1_regression_first`); match exact or prefix.
    for (const id of criticalCases(name)) {
      const keys = Object.keys(after.results || {}).filter((key) =>
        key === id || key.startsWith(`${id}_`));
      assert.ok(keys.length && keys.every((key) => after.results[key] === "pass"),
        `${name}: critical case ${id} missing or failing`);
    }
    afterPass?.(project, (dir) => runBenchmarkOracle({ project: dir, oraclePath: join(task, "oracle/run.sh") }));
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
}
