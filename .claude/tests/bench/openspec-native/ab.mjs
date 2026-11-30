#!/usr/bin/env node
// A/B comparison of two harness arms from repeated lab runs.
//
//   ab.mjs compare --old <results>... --new <results>... [--min-runs 3] [--json]
//   ab.mjs plan --scenarios <n> --runs <n> --usd-per-run <usd> --budget-usd <usd>
//
// `compare` judges wall time, tokens, and cost. Only runs that completed with
// a passing oracle count: a fast run that delivered the wrong thing is not
// faster. Per scenario the statistic is new median / old median; the overall
// ratio is the median across scenarios, with a 95% bootstrap interval that
// resamples runs within each arm and scenario using a fixed seed, so the same
// results always give the same verdict. A scenario with fewer than
// `--min-runs` successful runs on either side is left out; with none left the
// verdict is inconclusive. A lower oracle pass rate on the new arm makes the
// overall verdict regressed regardless of speed.
//
// `plan` prices an A/B before anyone runs it: scenarios x runs x two arms x
// the per-run cost, refused above the budget, and refused without one.
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadScorecardRows } from "./time-gate.mjs";

export const AB_PROTOCOL = "foundation-ab-v1";
export const DEFAULT_MIN_RUNS = 3;
const RESAMPLES = 2000;
const SEED = 20261130;
const BASELINE_ARM = "baseline";

function median(values) {
  const known = values.filter(Number.isFinite).sort((left, right) => left - right);
  if (!known.length) return null;
  const middle = Math.floor(known.length / 2);
  return known.length % 2 ? known[middle] : (known[middle - 1] + known[middle]) / 2;
}

// Deterministic PRNG (xorshift32): the verdict must not change between runs.
function random(seed) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13; x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5; x >>>= 0;
    return x / 4294967296;
  };
}

function tokens(card) {
  const usage = card.usage || {};
  const values = [usage.inputTokens, usage.outputTokens, usage.cacheCreationTokens, usage.cacheReadTokens];
  return values.every(Number.isFinite) ? values.reduce((total, value) => total + value, 0) : null;
}

export const AB_METRICS = Object.freeze({
  wallMs: (card) => card.timing?.wallMs,
  tokens,
  costUsd: (card) => card.usage?.costUsd
});

const completed = (card) => card.outcome?.complete === true || card.outcome?.status === "completed";
const oracleConfigured = (card) => card.oracle?.configured === true;
const oraclePassed = (card) => card.oracle?.measurement === "measured" && card.oracle?.verdict === "pass";
// A run counts when it completed and, if it has an oracle, the oracle passed.
const successful = (card) => completed(card) && (!oracleConfigured(card) || oraclePassed(card));

function oracleRate(rows) {
  const configured = rows.filter((row) => oracleConfigured(row.scorecard));
  return configured.length
    ? configured.filter((row) => oraclePassed(row.scorecard)).length / configured.length : null;
}

function byScenario(rows, read) {
  const result = {};
  for (const row of rows) {
    const value = Number(read(row.scorecard));
    if (successful(row.scorecard) && Number.isFinite(value)) (result[row.scenario] ||= []).push(value);
  }
  return result;
}

const ratioOf = (oldValues, newValues) => {
  const before = median(oldValues);
  const after = median(newValues);
  return before > 0 && after !== null ? after / before : null;
};

function sample(values, next) {
  return values.map(() => values[Math.floor(next() * values.length)]);
}

function interval(pairs, resamples = RESAMPLES) {
  const next = random(SEED);
  const ratios = [];
  for (let index = 0; index < resamples; index += 1) {
    const value = median(pairs.map(([before, after]) => ratioOf(sample(before, next), sample(after, next))));
    if (value !== null) ratios.push(value);
  }
  ratios.sort((left, right) => left - right);
  return ratios.length
    ? [ratios[Math.floor(ratios.length * 0.025)], ratios[Math.min(ratios.length - 1, Math.floor(ratios.length * 0.975))]]
    : [null, null];
}

const round = (value, digits = 4) => (value === null ? null : Number(value.toFixed(digits)));

export function abMetric(oldRows, newRows, read, minRuns = DEFAULT_MIN_RUNS) {
  const before = byScenario(oldRows, read);
  const after = byScenario(newRows, read);
  const scenarios = Object.keys(after).filter((scenario) => before[scenario]).sort();
  const eligible = scenarios.filter((scenario) =>
    before[scenario].length >= minRuns && after[scenario].length >= minRuns);
  const skipped = scenarios.filter((scenario) => !eligible.includes(scenario));
  if (!eligible.length) return {
    verdict: "inconclusive", ratio: null, interval: [null, null], scenarios: 0, skipped,
    reason: `no scenario has ${minRuns} successful runs on both arms`
  };
  const pairs = eligible.map((scenario) => [before[scenario], after[scenario]]);
  const ratio = median(pairs.map(([left, right]) => ratioOf(left, right)));
  const [low, high] = interval(pairs);
  const verdict = high !== null && high < 1 ? "improved" : low !== null && low > 1 ? "regressed" : "inconclusive";
  return {
    verdict, ratio: round(ratio), interval: [round(low), round(high)], scenarios: eligible.length, skipped,
    reason: `new/old median ratio ${round(ratio)} (95% ${round(low)}..${round(high)}) over ${eligible.length} scenario(s)`
  };
}

export function abCompare(oldRows, newRows, { minRuns = DEFAULT_MIN_RUNS } = {}) {
  const candidate = (rows) => rows.filter((row) => row.arm !== BASELINE_ARM);
  const before = candidate(oldRows);
  const after = candidate(newRows);
  const metrics = Object.fromEntries(Object.entries(AB_METRICS)
    .map(([name, read]) => [name, abMetric(before, after, read, minRuns)]));
  const oldOracle = oracleRate(before);
  const newOracle = oracleRate(after);
  const oracleRegressed = oldOracle !== null && newOracle !== null && newOracle < oldOracle;
  const verdicts = Object.values(metrics).map((metric) => metric.verdict);
  const verdict = oracleRegressed || verdicts.includes("regressed") ? "regressed"
    : verdicts.includes("improved") ? "improved" : "inconclusive";
  return {
    version: 1, protocol: AB_PROTOCOL, minRuns, verdict,
    runs: { old: before.length, new: after.length },
    oracle: { old: round(oldOracle), new: round(newOracle), regressed: oracleRegressed },
    metrics
  };
}

export function formatAb(report) {
  const lines = [
    `# A/B: ${report.verdict.toUpperCase()}`, "",
    `Runs: old ${report.runs.old}, new ${report.runs.new}; at least ${report.minRuns} successful runs per scenario per arm.`,
    `Oracle pass rate: old ${report.oracle.old ?? "n/a"}, new ${report.oracle.new ?? "n/a"}${
      report.oracle.regressed ? " (lower: regressed)" : ""}.`, "",
    "| Metric | New/old ratio | 95% interval | Scenarios | Verdict |", "|---|---|---|---|---|",
    ...Object.entries(report.metrics).map(([name, metric]) =>
      `| ${name} | ${metric.ratio ?? "n/a"} | ${metric.interval.map((value) => value ?? "n/a").join("..")} | ${
        metric.scenarios} | ${metric.verdict} |`),
    "", ...Object.entries(report.metrics).map(([name, metric]) => `- ${name}: ${metric.reason}`)
  ];
  return `${lines.join("\n")}\n`;
}

export function abPlan({ scenarios, runs, usdPerRun, budgetUsd }) {
  const totalRuns = scenarios * runs * 2;
  const estimatedUsd = round(totalRuns * usdPerRun, 2);
  return {
    totalRuns, estimatedUsd, budgetUsd,
    withinBudget: budgetUsd !== null && Number.isFinite(budgetUsd) && estimatedUsd <= budgetUsd
  };
}

function flags(argv) {
  const result = { old: [], new: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const name = argv[index].replace(/^--/, "");
    if (name === "json") result.json = true;
    else if (name === "old" || name === "new") result[name].push(argv[++index]);
    else result[name] = argv[++index];
  }
  return result;
}

function planCli(options) {
  const values = ["scenarios", "runs", "usd-per-run"].map((key) => Number(options[key]));
  if (values.some((value) => !(value > 0))) {
    process.stderr.write("usage: ab.mjs plan --scenarios <n> --runs <n> --usd-per-run <usd> --budget-usd <usd>\n");
    return 1;
  }
  if (options["budget-usd"] === undefined) {
    process.stderr.write("ab.mjs plan: --budget-usd is required; paid runs need an explicit budget\n");
    return 1;
  }
  const plan = abPlan({ scenarios: values[0], runs: values[1], usdPerRun: values[2],
    budgetUsd: Number(options["budget-usd"]) });
  process.stdout.write(options.json ? `${JSON.stringify(plan, null, 2)}\n`
    : `A/B plan: ${plan.totalRuns} runs, about US$${plan.estimatedUsd} (budget US$${plan.budgetUsd}): ${
      plan.withinBudget ? "within budget" : "over budget"}\n`);
  return plan.withinBudget ? 0 : 2;
}

function compareCli(options) {
  if (!options.old.length || !options.new.length) {
    process.stderr.write("usage: ab.mjs compare --old <results>... --new <results>... [--min-runs 3] [--json]\n");
    return 1;
  }
  const minRuns = options["min-runs"] === undefined ? DEFAULT_MIN_RUNS : Number(options["min-runs"]);
  const report = abCompare(loadScorecardRows(options.old), loadScorecardRows(options.new), { minRuns });
  process.stdout.write(options.json ? `${JSON.stringify(report, null, 2)}\n` : formatAb(report));
  return report.verdict === "regressed" ? 2 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, ...rest] = process.argv.slice(2);
  const options = flags(rest);
  if (command === "plan") process.exitCode = planCli(options);
  else if (command === "compare") process.exitCode = compareCli(options);
  else {
    process.stderr.write("usage: ab.mjs compare|plan ...\n");
    process.exitCode = 1;
  }
}
