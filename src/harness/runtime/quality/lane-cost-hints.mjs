// Doctor hint for a lane that costs much and catches little. Cost is a share of
// the repository's static-analysis time: its lanes other than the test and
// evidence lanes (which have their own speed rules). A catch is a real failure
// whose change was then repaired (flaky-lanes.mjs). A lane with too few timed
// runs is unmeasured and never hinted.
import { laneCostFacts } from "./flaky-lanes.mjs";
import { HEAVY_LANE_MS } from "./lane-schedule.mjs";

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
      ...(provider?.schedule === "land" ? [] : ["set \"schedule\": \"land\" so it runs once in the Land gate instead of every Prove round"]),
      "run it only for L4+ changes (the advisory risk level)"];
    hints.push({ level: "info", code: "provider-costly", repository, capability, lane: key,
      share: Math.round(share * 100) / 100, catchRate: Math.round(catchRate * 1000) / 1000,
      meanMs: Math.round(facts.meanMs), runs: facts.runs, caught: facts.caught,
      message: `the ${key} lane is ${Math.round(share * 100)}% of ${repository}'s static-analysis time ` +
        `(mean ${Math.round(facts.meanMs / 1000)}s) and caught ${facts.caught} of ${facts.runs} runs; ${options.join(", or ")}` });
  }
  return [...hints, ...coverageReuseHints(repository, lanes)];
}

// A heavy lane without `paths` runs again in every Prove round: nothing says
// which files its verdict depends on, so an earlier pass cannot be reused.
/** @param {string} repository @param {Array<{ key: string, capability: string, provider?: any, record: any }>} lanes */
export function unscopedLaneHints(repository, lanes) {
  return lanes.filter(({ provider }) => !provider?.paths?.length && provider?.schedule !== "land").flatMap((lane) => {
    const meanMs = laneCostFacts(lane.record?.history)?.meanMs ?? 0;
    if (meanMs < HEAVY_LANE_MS) return [];
    return [{ level: "info", code: "provider-unscoped", repository, capability: lane.capability, lane: lane.key,
      meanMs: Math.round(meanMs),
      message: `the ${lane.key} lane (mean ${Math.round(meanMs / 1000)}s) declares no "paths", so every Prove round runs it again; ` +
        `list every file it reads (sources, tests, configuration, lockfiles) and a round that changes none of them reuses its pass` }];
  });
}

// A coverage-based lane (crap) that takes at least half as long as the test
// lane most likely runs the tests again to collect coverage. Reading the test
// lane's coverage (`after`) runs them once per round.
export const COVERAGE_RERUN_SHARE = 0.5;

/** @param {string} repository @param {Array<{ key: string, capability: string, provider?: any, record: any }>} lanes */
export function coverageReuseHints(repository, lanes) {
  const test = lanes.find((lane) => lane.key === "test");
  const testFacts = test && laneCostFacts(test.record?.history);
  if (!testFacts || testFacts.timedRuns < COST_MINIMUM_RUNS || !testFacts.meanMs) return [];
  return lanes.filter((lane) => lane.capability === "crap" && lane.provider?.after === undefined).flatMap((lane) => {
    const facts = laneCostFacts(lane.record?.history);
    if (!facts || facts.timedRuns < COST_MINIMUM_RUNS || facts.meanMs < testFacts.meanMs * COVERAGE_RERUN_SHARE) return [];
    return [{ level: "info", code: "coverage-rerun", repository, capability: lane.capability, lane: lane.key,
      meanMs: Math.round(facts.meanMs), testMeanMs: Math.round(testFacts.meanMs),
      message: `the ${lane.key} lane (mean ${Math.round(facts.meanMs / 1000)}s) takes ${Math.round(facts.meanMs / testFacts.meanMs * 100)}% ` +
        `of the test lane's time, so it likely runs the tests again for coverage; run the test lane under coverage and give ` +
        `${lane.key} "after": "test" with a "standalone" command that still collects coverage when the test lane did not run` }];
  });
}
