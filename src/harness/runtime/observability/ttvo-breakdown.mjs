// Time to Verified Outcome: how long a change took to reach `proven` and
// `archived`, and where that wall-clock time went. Built only from what the
// harness already records (operations.jsonl spans, human-wait spans, the
// passing proof's timestamp and the change's state), so it adds nothing to
// the advance hot path.
//
// Overlapping intervals are counted once: each instant of the window goes to
// the highest-priority category active at that instant, so the categories
// always sum to the window. Time no harness command covered is
// `between-commands` (the agent reading, editing, or thinking, unless host
// telemetry says otherwise). Unmeasurable values are null, never zero.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const TTVO_CATEGORIES = Object.freeze([
  "user-wait", "prove", "land", "build", "change", "agent-checks", "harness-other",
  "between-commands"
]);
const PRIORITY = TTVO_CATEGORIES.slice(0, -1);
const PHASE_CATEGORY = Object.freeze({ change: "change", build: "build", prove: "prove", land: "land" });

const time = (value) => {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
};

function interval(category, from, to) {
  const start = time(from);
  const end = time(to);
  return start !== null && end !== null && end > start ? [{ category, from: start, to: end }] : [];
}

// One operation's intervals. Its phase spans carry their own category; the
// whole operation also counts as harness time at lower priority, so command
// time outside any span is still attributed to the harness.
export function operationIntervals(operation) {
  if (!operation || typeof operation !== "object") return [];
  if (operation.operation === "exec")
    return interval("agent-checks", operation.startedAt, operation.finishedAt);
  const spans = Array.isArray(operation.phaseSpans) ? operation.phaseSpans : [];
  const timed = spans.flatMap((span) => interval(
    PHASE_CATEGORY[span?.phase] || "harness-other", span?.startedAt, span?.finishedAt));
  const own = PHASE_CATEGORY[operation.phase] || "harness-other";
  return [...timed, ...interval(timed.length ? "harness-other" : own,
    operation.startedAt, operation.finishedAt)];
}

const rank = (category) => PRIORITY.indexOf(category);

function sweep(intervals, start, end) {
  const totals = Object.fromEntries(TTVO_CATEGORIES.map((category) => [category, 0]));
  const clipped = intervals.map((row) => ({
    ...row, from: Math.max(row.from, start), to: Math.min(row.to, end)
  })).filter((row) => row.to > row.from);
  const points = [...new Set([start, end, ...clipped.flatMap((row) => [row.from, row.to])])]
    .sort((left, right) => left - right);
  for (let index = 0; index < points.length - 1; index += 1) {
    const from = points[index];
    const to = points[index + 1];
    const active = clipped.filter((row) => row.from <= from && row.to >= to)
      .map((row) => row.category).sort((left, right) => rank(left) - rank(right));
    totals[active[0] || "between-commands"] += to - from;
  }
  return totals;
}

function slowestProviders(providers) {
  return Object.entries(providers || {})
    .map(([provider, row]) => ({ provider, durationMs: Number(row?.durationMs) }))
    .filter((row) => Number.isFinite(row.durationMs) && row.durationMs >= 0)
    .sort((left, right) => right.durationMs - left.durationMs || left.provider.localeCompare(right.provider))
    .slice(0, 3);
}

const elapsed = (from, to) => (from !== null && to !== null && to >= from ? to - from : null);

/**
 * @param {{ operations?: any[], humanWaitSpans?: any[], createdAt?: string | null,
 *   provenAt?: string | null, archivedAt?: string | null, providers?: Record<string, any> }} input
 */
export function ttvoBreakdown({
  operations = [], humanWaitSpans = [], createdAt = null, provenAt = null,
  archivedAt = null, providers = {}
} = {}) {
  const created = time(createdAt);
  const proven = time(provenAt);
  const archived = time(archivedAt);
  const base = {
    createdAt: created === null ? null : createdAt,
    provenAt: proven === null ? null : provenAt,
    archivedAt: archived === null ? null : archivedAt,
    timeToProvenMs: elapsed(created, proven),
    timeToArchivedMs: elapsed(created, archived),
    slowestProviders: slowestProviders(providers)
  };
  const intervals = [
    ...(Array.isArray(operations) ? operations : []).flatMap(operationIntervals),
    ...(Array.isArray(humanWaitSpans) ? humanWaitSpans : [])
      .flatMap((span) => interval("user-wait", span?.from, span?.to))
  ];
  if (!intervals.length)
    return { ...base, measurement: "unavailable", windowMs: null, categories: null, largest: null };
  const start = created ?? Math.min(...intervals.map((row) => row.from));
  const end = archived ?? Math.max(...intervals.map((row) => row.to));
  if (end <= start)
    return { ...base, measurement: "unavailable", windowMs: null, categories: null, largest: null };
  const categories = sweep(intervals, start, end);
  const largest = Object.entries(categories)
    .sort((left, right) => right[1] - left[1] || rank(left[0]) - rank(right[0]))[0];
  return {
    ...base,
    measurement: "operations-and-wait-spans",
    windowMs: end - start,
    categories,
    largest: largest && largest[1] > 0
      ? { category: largest[0], ms: largest[1], share: Number((largest[1] / (end - start)).toFixed(4)) }
      : null
  };
}

// The passing proof's creation time, or null when the change has none.
export function passingProofAt(receiptsDir, id) {
  if (!receiptsDir) return null;
  const path = join(receiptsDir, id, "proof.json");
  if (!existsSync(path)) return null;
  try {
    const proof = JSON.parse(readFileSync(path, "utf8"));
    return proof?.status === "pass" && time(proof.createdAt) !== null ? proof.createdAt : null;
  } catch {
    return null;
  }
}
