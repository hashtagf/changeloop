// Model tiers as evidence: which tier a change actually ran on, how each tier
// did, and the next tier when a repair stops making progress. Pure functions;
// the harness never calls a model, the host chooses one.

export const MODEL_TIERS = Object.freeze(["fast", "standard", "deep"]);
const NEXT_TIER = Object.freeze({ fast: "standard", standard: "deep", deep: null });
// The tier recommended per phase (observability records it with every phase).
const PHASE_TIER = Object.freeze({ change: "deep", build: "standard", prove: "fast", land: "fast" });

/**
 * The configured tier whose family names the model, or "unknown".
 * @param {string | null | undefined} modelId
 * @param {Record<string, any> | null | undefined} models `foundation.json` `models`
 */
export function tierOfModel(modelId, models) {
  const id = String(modelId || "").toLowerCase();
  if (!id || !models) return "unknown";
  const tier = MODEL_TIERS.find((name) => {
    const family = String(models[name]?.family || "").toLowerCase();
    return family && id.includes(family);
  });
  return tier || "unknown";
}

// The tier of a change: the most frequent actual model in its phase rows.
export function changeTier(phaseRows, models) {
  const counts = new Map();
  for (const row of phaseRows || []) {
    if (!row?.actualModel) continue;
    counts.set(row.actualModel, (counts.get(row.actualModel) || 0) + 1);
  }
  const model = [...counts.entries()].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))[0]?.[0];
  return { tier: tierOfModel(model, models), model: model || null };
}

const mean = (values) => {
  const known = values.filter((value) => Number.isFinite(value));
  return known.length ? Number((known.reduce((sum, value) => sum + value, 0) / known.length).toFixed(2)) : null;
};

// Outcomes per tier over archived change rows carrying `tier`.
export function tierOutcomes(changes) {
  return [...MODEL_TIERS, "unknown"].map((tier) => {
    const rows = changes.filter((row) => (row.tier || "unknown") === tier);
    const known = rows.filter((row) => typeof row.firstProofPass === "boolean");
    return {
      tier, changes: rows.length,
      firstProofPassRate: known.length ? Number((known.filter((row) => row.firstProofPass).length / known.length).toFixed(4)) : null,
      meanReviewRepairRounds: mean(rows.map((row) => row.reviewRepairRounds)),
      meanTimeToArchivedMs: mean(rows.map((row) => row.timeToArchivedMs))
    };
  }).filter((row) => row.changes > 0);
}

/**
 * The next tier for a repair that stopped making progress in a phase, or
 * undefined when the repair still progresses or the tier is already deep.
 * @param {{ noProgress?: unknown } | null | undefined} result
 * @param {string} phase
 */
export function modelEscalation(result, phase) {
  if (!result?.noProgress) return undefined;
  const from = PHASE_TIER[phase] || "standard";
  const to = NEXT_TIER[from];
  // `from` is the phase's recommended tier, not one the harness observed: the
  // session may already run a stronger model, and switching down would drop
  // its cache. The reason is conditional so it never reads as a downgrade.
  return to ? { from, to,
    reason: `the same findings returned for unchanged inputs; if this session runs below the ${to} tier, a ${to}-tier model may find a different repair` }
    : undefined;
}
