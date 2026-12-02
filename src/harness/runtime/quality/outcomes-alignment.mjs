// Two readiness criteria that tie the pyramid to measured results. Pure
// evaluators over facts the readiness command reads; pyramid-readiness.mjs wires
// them. Nothing unmeasured is scored as zero or as a pass.

export const ALIGNMENT_READINESS_FLOOR = 90;
export const ALIGNMENT_DROP_POINTS = 10;

const points = (value) => `${Math.round(value * 100)}`;

function topCauses(onboarding) {
  const after = onboarding?.providers?.causes?.after || {};
  return Object.entries(after).sort(([a, x], [b, y]) => y - x || a.localeCompare(b)).slice(0, 3)
    .map(([cause, count]) => `${cause} (${count})`);
}

/**
 * `outcomes-alignment` (review layer): a readiness at or above the floor should
 * not come with a first-proof pass that fell after onboarding.
 * @param {{ readinessPercent?: number | null, onboarding?: any }} facts
 */
export function outcomesAlignmentVerdict({ readinessPercent, onboarding } = {}) {
  if (readinessPercent === undefined || readinessPercent === null)
    return { status: "unmeasured", detail: "readiness is not measured yet" };
  if (onboarding === undefined || onboarding === null) return { status: "unmeasured", detail: "outcomes not read" };
  if (onboarding.status !== "measured") return { status: "unmeasured", detail: onboarding.reason || `onboarding comparison is ${onboarding.status}` };
  const before = onboarding.before?.firstProofPass?.rate;
  const after = onboarding.after?.firstProofPass?.rate;
  if (!Number.isFinite(before) || !Number.isFinite(after))
    return { status: "unmeasured", detail: "first-proof pass is not measured on both sides of onboarding" };
  const drop = Math.round((before - after) * 100);
  const detail = `readiness ${readinessPercent}%, first-proof pass ${points(before)}% -> ${points(after)}% after onboarding`;
  if (readinessPercent >= ALIGNMENT_READINESS_FLOOR && drop >= ALIGNMENT_DROP_POINTS) {
    const causes = topCauses(onboarding);
    return { status: "unmet", detail: `${detail}${causes.length ? `; top causes: ${causes.join(", ")}` : ""}`,
      next: `a high readiness is not helping: fix the top first-proof causes${causes.length ? ` (${causes[0]})` : ""}, ` +
        "then cloop outcomes --pretty to compare again" };
  }
  return { status: "met", detail };
}

/**
 * `quality-config-committed` (setup): outcomes date onboarding by the commit that
 * first added quality/foundation-quality.json.
 * @param {{ configured?: boolean, onboarding?: any }} facts
 */
export function qualityConfigCommittedVerdict({ configured, onboarding } = {}) {
  if (!configured) return { status: "unmeasured", detail: "no quality/foundation-quality.json yet" };
  if (onboarding === undefined || onboarding === null) return { status: "unmeasured", detail: "outcomes not read" };
  if (onboarding.status === "unavailable") return { status: "unmet",
    detail: "quality/foundation-quality.json is not committed, so outcomes cannot date onboarding",
    next: "commit quality/foundation-quality.json (with the user's authority) so cloop outcomes can compare before and after onboarding" };
  return { status: "met", detail: `onboarding dated ${onboarding.onboardedAt || "from git"}` };
}
