#!/usr/bin/env node
// Blinded prose ablation scorer. It never runs a model: it scores runs a host
// already executed, against a prune rule registered before any run.
//   node ablation.mjs register <plan.json>   prints the rule digest to record
//   node ablation.mjs evaluate <plan.json>   prints the scorecard and verdict
// A changed rule, too few valid replicates, or a gain inside run-to-run noise
// yields "inconclusive", never "keep"; leaked or unrun replicates are excluded. Missing scores stay missing, not zero.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const canonical = (value) => Array.isArray(value) ? `[${value.map(canonical).join(",")}]`
  : value && typeof value === "object"
    ? `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`
    : JSON.stringify(value);

export function ruleDigest(rule) {
  return createHash("sha256").update(canonical(rule ?? null)).digest("hex");
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function summarize(runs) {
  const valid = runs.filter((run) => run.status === "done" && Number.isFinite(run.score));
  const scores = valid.map((run) => run.score);
  const probed = valid.filter((run) => Number.isFinite(run.probesTotal) && run.probesTotal > 0);
  return {
    valid: valid.length,
    excluded: runs.length - valid.length,
    median: median(scores),
    spread: scores.length ? Math.max(...scores) - Math.min(...scores) : null,
    probePassRate: probed.length
      ? probed.reduce((sum, run) => sum + run.probesPassed, 0) / probed.reduce((sum, run) => sum + run.probesTotal, 0)
      : null
  };
}

/**
 * @param {{ rule: { keep: string, against: string, minMedianGain: number, minReplicates?: number,
 *   noProbeRegression?: boolean }, registeredDigest: string,
 *   conditions: Record<string, { label?: string, bytes?: number }>,
 *   runs: Array<{ condition: string, replicate?: number, status: string, score?: number,
 *   probesPassed?: number, probesTotal?: number, note?: string }> }} plan
 */
export function evaluateAblation(plan) {
  const rule = plan?.rule || {};
  const reasons = [];
  if (!plan?.registeredDigest || plan.registeredDigest !== ruleDigest(plan.rule))
    reasons.push("The prune rule differs from the registered digest; register it before any run.");
  const runs = Array.isArray(plan?.runs) ? plan.runs : [];
  const scorecard = Object.fromEntries(Object.entries(plan?.conditions || {}).map(([id, condition]) =>
    [id, { label: condition?.label || id, bytes: Number.isFinite(condition?.bytes) ? condition.bytes : null,
      ...summarize(runs.filter((run) => run.condition === id)) }]));
  const excluded = runs.filter((run) => run.status !== "done" || !Number.isFinite(run.score))
    .map((run) => ({ condition: run.condition, replicate: run.replicate ?? null,
      status: run.status || "unknown", note: run.note || null }));
  const keep = scorecard[rule.keep];
  const against = scorecard[rule.against];
  const minimum = Number.isInteger(rule.minReplicates) && rule.minReplicates > 0 ? rule.minReplicates : 3;
  if (!keep || !against) reasons.push("The rule names a condition the plan does not define.");
  else for (const [id, row] of [[rule.keep, keep], [rule.against, against]])
    if (row.valid < minimum) reasons.push(`Condition ${id} has ${row.valid} valid replicates; the rule needs ${minimum}.`);
  if (!Number.isFinite(rule.minMedianGain)) reasons.push("The rule has no numeric minMedianGain.");
  if (reasons.length) return { verdict: "inconclusive", reasons, scorecard, excluded };

  const gain = keep.median - against.median;
  const probeRegression = rule.noProbeRegression !== false && keep.probePassRate !== null &&
    against.probePassRate !== null && keep.probePassRate < against.probePassRate;
  const noisy = Math.max(keep.spread, against.spread) > Math.abs(gain);
  const earned = gain >= rule.minMedianGain && !probeRegression;
  return {
    verdict: earned ? (noisy ? "inconclusive" : "keep") : "prune",
    reasons: [
      `Median gain ${gain} against a registered minimum of ${rule.minMedianGain}.`,
      ...(probeRegression ? ["The kept text lowers the probe pass rate."] : []),
      ...(noisy ? ["Run-to-run spread exceeds the effect; the gain is within noise."] : [])
    ],
    gain, noisy, scorecard, excluded
  };
}

function main([command, file]) {
  if (!["register", "evaluate"].includes(command) || !file) {
    console.error("usage: ablation.mjs register|evaluate <plan.json>");
    return 2;
  }
  const plan = JSON.parse(readFileSync(file, "utf8"));
  if (command === "register") console.log(ruleDigest(plan.rule));
  else console.log(JSON.stringify(evaluateAblation(plan), null, 2));
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
