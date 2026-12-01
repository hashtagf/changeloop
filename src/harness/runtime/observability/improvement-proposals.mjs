// Where to improve the harness next, from archived changes, by fixed rules:
// each proposal names its area, the numbers behind it, a suggestion, and a
// seed for a Change draft. Nothing here edits the harness or its rules; a
// proposal becomes work only through an ordinary change. Below five changes
// with a measured Time to Verified Outcome it reports insufficient data
// instead of guessing.

export const MIN_MEASURED_CHANGES = 5;

const median = (values) => {
  const known = values.filter(Number.isFinite).sort((left, right) => left - right);
  if (!known.length) return null;
  const middle = Math.floor(known.length / 2);
  return known.length % 2 ? known[middle] : (known[middle - 1] + known[middle]) / 2;
};
const round = (value) => (value === null ? null : Number(value.toFixed(4)));

function shareRule(measured, { area, category, threshold, suggestion, intent }) {
  const shares = measured.map((row) => row.ttvoShares[category]).filter(Number.isFinite);
  const over = shares.filter((share) => share > threshold);
  if (over.length < MIN_MEASURED_CHANGES) return null;
  return { area, changes: over.length,
    evidence: { metric: `${category} share of TTVO`, changes: over.length, of: shares.length,
      median: round(median(shares)), threshold },
    suggestion, draftSeed: { intent, capability: "runtime-observability" } };
}

function rateRule(rows, { area, metric, value, threshold, above, suggestion, intent }) {
  const known = rows.map(value).filter((entry) => entry !== null && entry !== undefined);
  if (known.length < MIN_MEASURED_CHANGES) return null;
  const mean = known.reduce((sum, entry) => sum + Number(entry), 0) / known.length;
  if (above ? mean <= threshold : mean >= threshold) return null;
  return { area, changes: known.length, evidence: { metric, changes: known.length, mean: round(mean), threshold },
    suggestion, draftSeed: { intent, capability: "prove" } };
}

function routingRule(rows) {
  const byTier = new Map();
  for (const row of rows.filter((entry) => entry.tier && entry.tier !== "unknown" && typeof entry.firstProofPass === "boolean"))
    byTier.set(row.tier, [...(byTier.get(row.tier) || []), row.firstProofPass]);
  const rates = [...byTier.entries()].filter(([, values]) => values.length >= MIN_MEASURED_CHANGES)
    .map(([tier, values]) => ({ tier, rate: values.filter(Boolean).length / values.length, changes: values.length }))
    .sort((left, right) => left.rate - right.rate);
  if (rates.length < 2 || rates.at(-1).rate - rates[0].rate <= 0.2) return null;
  return { area: "routing", changes: rates.reduce((sum, row) => sum + row.changes, 0),
    evidence: { metric: "first-proof pass rate by tier", tiers: rates.map((row) => ({ ...row, rate: round(row.rate) })), threshold: 0.2 },
    suggestion: `route work away from the ${rates[0].tier} tier or escalate it earlier; its first-proof pass rate trails ${rates.at(-1).tier}`,
    draftSeed: { intent: `Model routing sends fewer tasks to the ${rates[0].tier} tier`, capability: "runtime-observability" } };
}

// Build waves where more tasks were ready than ran, from build-task-plan
// scheduler events (recorded on every advance, so each wave counts once).
export function buildParallelism(operations = []) {
  const events = (operations || []).flatMap((row) => Array.isArray(row?.schedulerEvents) ? row.schedulerEvents : [])
    .filter((event) => event?.scheduler === "build-task-plan" && Number.isFinite(Number(event.readyNodes)));
  if (!events.length) return null;
  const serialized = new Set(events.filter((event) => Number(event.readyNodes) > Number(event.executedNodes || 0))
    .map((event) => event.wave));
  return { maxReadyTasks: Math.max(...events.map((event) => Number(event.readyNodes))), serializedWaves: serialized.size };
}

function parallelismRule(changes) {
  const serialized = changes.filter((row) => row.buildParallelism?.serializedWaves > 0);
  if (serialized.length < MIN_MEASURED_CHANGES) return null;
  return { area: "parallelism", changes: serialized.length,
    evidence: { metric: "changes with Build waves where more tasks were ready than ran", changes: serialized.length,
      of: changes.filter((row) => row.buildParallelism).length,
      maxReadyTasks: Math.max(...serialized.map((row) => row.buildParallelism.maxReadyTasks)) },
    suggestion: "Independent tasks waited for each other: measure leased parallel dispatch on these changes (time saved against extra tokens) before making it the default",
    draftSeed: { intent: "Independent Build tasks run in parallel when it shortens the change", capability: "runtime-observability" } };
}

/** @param {Array<Record<string, any>>} changes outcomes rows */
export function improvementProposals(changes = []) {
  const measured = changes.filter((row) => row.ttvoShares);
  if (measured.length < MIN_MEASURED_CHANGES)
    return { status: "insufficient-data", measured: measured.length, required: MIN_MEASURED_CHANGES, proposals: [] };
  const proposals = [
    shareRule(measured, { area: "verification", category: "prove", threshold: 0.4,
      suggestion: "Prove dominates: declare lane paths so unchanged lanes are reused, split slow lanes, or narrow the affected selection",
      intent: "Prove spends less of each change's time on lanes whose inputs did not change" }),
    shareRule(measured, { area: "agent-time", category: "between-commands", threshold: 0.6,
      suggestion: "Most time is outside harness commands: import host telemetry (telemetry sync) to attribute it, and hand the agent relatedFiles and context answers to cut discovery",
      intent: "Agent time between harness commands is attributed and reduced" }),
    rateRule(changes, { area: "repair", metric: "mean review repair rounds", value: (row) => row.reviewRepairRounds,
      threshold: 1, above: true,
      suggestion: "Reviews send work back repeatedly: state failure scenarios in the agreement and surface priorFailures earlier",
      intent: "Fewer review repair rounds per change" }),
    rateRule(changes, { area: "first-proof", metric: "first-proof pass rate",
      value: (row) => (typeof row.firstProofPass === "boolean" ? Number(row.firstProofPass) : null), threshold: 0.7, above: false,
      suggestion: "First proofs fail often: read the failure digests of failed providers and strengthen the verify of each task",
      intent: "More changes pass their first proof" }),
    routingRule(changes), parallelismRule(changes)
  ].filter(Boolean).sort((left, right) => right.changes - left.changes);
  return { status: "measured", measured: measured.length, required: MIN_MEASURED_CHANGES, proposals };
}
