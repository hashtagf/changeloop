// Doctor hint for a lane that costs much and catches little. Cost is a share of
// the repository's static-analysis time: its lanes other than the test and
// evidence lanes (which have their own speed rules). A catch is a real failure
// whose change was then repaired (flaky-lanes.mjs). A lane with too few timed
// runs is unmeasured and never hinted.
import { laneCostFacts } from "./flaky-lanes.mjs";

export const COST_SHARE_LIMIT = 0.4;
export const CATCH_RATE_FLOOR = 0.05;
export const COST_MINIMUM_RUNS = 5;
// Lanes judged by their own speed limit, not part of static-analysis time.
const OUTSIDE_STATIC = new Set(["test", "integration", "browser", "accessibility", "data-migration", "e2e"]);

/**
 * @param {string} repository
 * @param {Array<{ key: string, capability: string, provider?: any, record: any }>} lanes
 */
export function laneCostHints(repository, lanes) {
  const rows = lanes.filter((lane) => !OUTSIDE_STATIC.has(lane.capability))
    .map((lane) => ({ ...lane, facts: laneCostFacts(lane.record?.history) })).filter((lane) => lane.facts);
  const total = rows.reduce((sum, lane) => sum + lane.facts.meanMs, 0);
  // A share needs something to compare with: one lane is always all of its own time.
  if (!total || rows.length < 2) return [];
  const hints = [];
  for (const { key, capability, provider, facts } of rows) {
    const share = facts.meanMs / total;
    const catchRate = facts.runs ? facts.caught / facts.runs : null;
    if (facts.timedRuns < COST_MINIMUM_RUNS || share <= COST_SHARE_LIMIT || catchRate === null || catchRate >= CATCH_RATE_FLOOR) continue;
    const options = [...(provider?.paths ? [] : ["declare \"paths\" narrower than the repository so unrelated changes skip it"]),
      "move it to the Land gate", "run it only for L4+ changes (the advisory risk level)"];
    hints.push({ level: "info", code: "provider-costly", repository, capability, lane: key,
      share: Math.round(share * 100) / 100, catchRate: Math.round(catchRate * 1000) / 1000,
      meanMs: Math.round(facts.meanMs), runs: facts.runs, caught: facts.caught,
      message: `the ${key} lane is ${Math.round(share * 100)}% of ${repository}'s static-analysis time ` +
        `(mean ${Math.round(facts.meanMs / 1000)}s) and caught ${facts.caught} of ${facts.runs} runs; ${options.join(", or ")}` });
  }
  return hints;
}
