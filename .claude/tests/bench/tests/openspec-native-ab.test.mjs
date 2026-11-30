import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { abCompare, abPlan, formatAb } from "../openspec-native/ab.mjs";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "../openspec-native/ab.mjs");

let sequence = 0;
function run(scenario, wallMs, { oracle = "pass", complete = true } = {}) {
  sequence += 1;
  return {
    scenario, arm: "change-loop", runId: `run-${sequence}`,
    scorecard: {
      scenario,
      outcome: complete ? { complete: true, status: "completed" } : { complete: false },
      timing: { wallMs },
      usage: { inputTokens: wallMs, outputTokens: 1, cacheCreationTokens: 0, cacheReadTokens: 0, costUsd: wallMs / 1e6 },
      oracle: { configured: true, measurement: "measured", verdict: oracle }
    }
  };
}

function arm(factor, runs = 5) {
  const rows = [];
  for (const [scenario, base] of [["notes", 100000], ["tracker", 300000], ["orders", 200000]])
    for (let index = 0; index < runs; index += 1)
      rows.push(run(scenario, Math.round(base * factor * (1 + (index - 2) * 0.03))));
  return rows;
}

test("one run per arm is always inconclusive", () => {
  const report = abCompare(arm(1, 1), arm(0.5, 1));
  assert.equal(report.verdict, "inconclusive");
  for (const metric of Object.values(report.metrics)) {
    assert.equal(metric.verdict, "inconclusive");
    assert.match(metric.reason, /3 successful runs/);
  }
});

test("a clearly slower new arm is regressed", () => {
  const report = abCompare(arm(1), arm(1.5));
  assert.equal(report.metrics.wallMs.verdict, "regressed");
  assert.equal(report.verdict, "regressed");
  assert.ok(report.metrics.wallMs.interval[0] > 1);
});

test("a clearly faster new arm is improved", () => {
  const report = abCompare(arm(1), arm(0.6));
  assert.equal(report.metrics.wallMs.verdict, "improved");
  assert.equal(report.verdict, "improved");
  assert.ok(report.metrics.wallMs.interval[1] < 1);
  assert.match(formatAb(report), /A\/B: IMPROVED/);
});

test("the same results give the same interval", () => {
  assert.deepEqual(abCompare(arm(1), arm(0.95)).metrics.wallMs, abCompare(arm(1), arm(0.95)).metrics.wallMs);
});

test("a fast run whose oracle failed is not counted and a lower oracle rate regresses", () => {
  const before = arm(1);
  const after = [...arm(1), run("notes", 10, { oracle: "fail" })];
  const report = abCompare(before, after);
  assert.equal(report.metrics.wallMs.verdict, "inconclusive");
  assert.equal(report.oracle.regressed, true);
  assert.equal(report.verdict, "regressed");
});

test("plan prices the A/B and refuses over or without a budget", () => {
  assert.deepEqual(abPlan({ scenarios: 8, runs: 3, usdPerRun: 0.4, budgetUsd: 10 }),
    { totalRuns: 48, estimatedUsd: 19.2, budgetUsd: 10, withinBudget: false });
  const over = spawnSync(process.execPath, [SCRIPT, "plan", "--scenarios", "8", "--runs", "3",
    "--usd-per-run", "0.4", "--budget-usd", "10"], { encoding: "utf8" });
  assert.equal(over.status, 2);
  assert.match(over.stdout, /48 runs, about US\$19\.2/);
  const missing = spawnSync(process.execPath, [SCRIPT, "plan", "--scenarios", "8", "--runs", "3",
    "--usd-per-run", "0.4"], { encoding: "utf8" });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /--budget-usd is required/);
  const within = spawnSync(process.execPath, [SCRIPT, "plan", "--scenarios", "8", "--runs", "3",
    "--usd-per-run", "0.4", "--budget-usd", "20"], { encoding: "utf8" });
  assert.equal(within.status, 0);
});
