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
    at: lane.flaky.firstAt, flaky: true }] : [];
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
  const second = rerun();
  if (second.status !== "pass")
    return { ...second, nondeterministic: { passedAt: passed.at || null, firstStatus: first.status,
      reason: `failed twice on a workspace this lane passed on at ${passed.at || "an earlier run"}` } };
  const flaky = { firstStatus: first.status, firstReason: first.reason || null, firstAt,
    rerunStatus: second.status, passedBeforeAt: passed.at || null };
  const path = join(root, FLAKY_LOG_RELATIVE);
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, `${JSON.stringify({ repository, lane, change, workspaceDigest, ...flaky, at: now() })}\n`);
  return { ...second, flaky };
}
