// A lane that fails on a workspace it already passed on is nondeterministic:
// the code is byte-for-byte the same, so the change did not cause the
// difference. Such a lane runs once more. A passing rerun makes the lane a
// pass labeled `flaky` with both results, recorded in
// `.foundation/quality/flaky.jsonl`; a failing rerun stays a failure noting
// when the same workspace passed. A failure on a workspace the lane never
// passed on runs once and is an ordinary failure.
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const FLAKY_LOG_RELATIVE = ".foundation/quality/flaky.jsonl";

// A lane's recorded history (oldest first), or [] when it has none or it is unreadable.
export function laneHistory(statusPath) {
  try {
    const history = JSON.parse(readFileSync(statusPath, "utf8")).history;
    return Array.isArray(history) ? history : [];
  } catch (error) {
    if (error?.code === "ENOENT" || error instanceof SyntaxError) return [];
    throw error;
  }
}

// The failed first run of a flaky lane as its own history entry, so readiness
// still sees a pass and a failure on the same workspace (tests-stable).
export function flakyHistoryEntries(lane, entry) {
  return lane?.flaky ? [{ status: lane.flaky.firstStatus, workspaceDigest: entry.workspaceDigest,
    at: lane.flaky.firstAt, flaky: true,
    ...(Number.isFinite(lane.flaky.firstDurationMs) ? { durationMs: lane.flaky.firstDurationMs } : {}) }] : [];
}

// A fail the lane caught: not flaky, and the same change later passed on a
// different workspace, so the change was repaired after the lane stopped it.
const isCatch = (failed, later) => later.status === "pass" && failed.change && later.change === failed.change &&
  later.workspaceDigest !== failed.workspaceDigest;
const isRealFail = (entry) => entry?.status === "fail" && !entry.flaky;

/**
 * The lane's history after `entry`: a pass for a change marks that change's earlier
 * real failures `caught: true`; a new real failure starts `caught: false`.
 * Flaky first runs are never catches. Keeps the last `limit` entries.
 */
export function historyWithEntry(previous, flakyEntries, entry, limit) {
  const marked = previous.map((old) => isRealFail(old) && !old.caught && isCatch(old, entry) ? { ...old, caught: true } : old);
  const own = isRealFail(entry) ? { ...entry, caught: false } : entry;
  return [...marked, ...flakyEntries, own].slice(-limit);
}

/**
 * Cost facts of a lane's history: measured runs, their mean duration, and how many
 * runs caught something. Entries predating the `caught` flag are judged from their
 * sequence. Returns null when no run recorded a duration (unmeasured, never zero).
 */
export function laneCostFacts(history) {
  const runs = (Array.isArray(history) ? history : []).filter((entry) => entry && !entry.flaky);
  const timed = runs.map((entry) => Number(entry.durationMs)).filter((ms) => Number.isFinite(ms) && ms >= 0);
  if (!timed.length) return null;
  const caught = runs.filter((entry, index) => isRealFail(entry) &&
    (entry.caught === true || runs.slice(index + 1).some((later) => isCatch(entry, later)))).length;
  return { runs: runs.length, timedRuns: timed.length, meanMs: timed.reduce((sum, ms) => sum + ms, 0) / timed.length, caught };
}

// The latest recorded pass on this exact workspace, or null.
export function passOnWorkspace(history, workspaceDigest) {
  if (!workspaceDigest) return null;
  return [...history].reverse().find((entry) => entry?.status === "pass" &&
    entry.workspaceDigest === workspaceDigest) || null;
}

/**
 * The settled lane: `first` unless it failed on a workspace the lane passed on,
 * in which case `rerun()` runs once and decides.
 * @param {Record<string, any>} first
 * @param {() => Record<string, any>} rerun
 * @param {{ history: any[], workspaceDigest: string | null, root: string, repository: string,
 *   lane: string, change?: string | null, now?: () => string }} context
 */
export function settleNondeterministic(first, rerun, {
  history, workspaceDigest, root, repository, lane, change = null, now = () => new Date().toISOString()
}) {
  if (first.status !== "fail") return first;
  const passed = passOnWorkspace(history, workspaceDigest);
  if (!passed) return first;
  const firstAt = now();
  const firstDurationMs = Number.isFinite(first.durationMs) ? Math.round(first.durationMs) : undefined;
  const second = rerun();
  if (second.status !== "pass")
    return { ...second, nondeterministic: { passedAt: passed.at || null, firstStatus: first.status,
      reason: `failed twice on a workspace this lane passed on at ${passed.at || "an earlier run"}` } };
  const flaky = { firstStatus: first.status, firstReason: first.reason || null, firstAt,
    rerunStatus: second.status, passedBeforeAt: passed.at || null,
    ...(firstDurationMs === undefined ? {} : { firstDurationMs }) };
  const path = join(root, FLAKY_LOG_RELATIVE);
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, `${JSON.stringify({ repository, lane, change, workspaceDigest, ...flaky, at: now() })}\n`);
  return { ...second, flaky };
}
