// What went wrong here before: blocker and major findings of failed AI
// reviews in archived changes, matched to the files an EDIT or REPAIR hands
// the agent (the same file first, then the same folder), newest first, at
// most three, each with the files that changed before the next review (what
// repaired it). Only archived changes count (their repair landed), and a
// finding whose file no longer exists is not shown. Read-only and
// best-effort: unreadable history gives an empty list.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, isAbsolute, join, relative, sep } from "node:path";

export const MAX_PRIOR_FAILURES = 3;
const SEVERE = new Set(["blocker", "major"]);
const SUMMARY_CHARS = 240;
const MAX_REPAIRED_FILES = 5;

function directory(path) {
  try { return existsSync(path) ? readdirSync(path, { withFileTypes: true }) : []; }
  catch (error) { if (error?.code === "EACCES" || error?.code === "ENOTDIR") return []; throw error; }
}

function json(path) {
  try { return JSON.parse(readFileSync(path, "utf8")); }
  catch (error) { if (error instanceof SyntaxError || error?.code === "ENOENT") return null; throw error; }
}

// Severe findings of failed reviews in archived changes: [{ change, path, line, code, severity, summary, at }].
export function archivedReviewFindings({ runtimeDir, evidenceDir }) {
  return directory(runtimeDir)
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => json(join(runtimeDir, entry.name)))
    .filter((state) => state?.status === "archived" && state.id)
    .flatMap((state) => {
      const attempts = reviewAttempts(evidenceDir, state.id);
      return attempts.flatMap((attempt, index) => (attempt.resultStatus ?? attempt.status) === "fail"
        ? severeFindings(state, attempt, repairedIn(attempts, index)) : []);
    });
}

/** A change's finished review attempts, oldest first. */
export function reviewAttempts(evidenceDir, id) {
  const attempts = join(evidenceDir, id, "review-attempts");
  return directory(attempts).filter((file) => file.isFile() && file.name.endsWith(".json"))
    .map((file) => json(join(attempts, file.name)))
    .filter((attempt) => attempt && attempt.status !== "dispatched")
    .sort((left, right) => (left.attempt || 0) - (right.attempt || 0) ||
      String(left.completedAt || left.timestamp || "").localeCompare(String(right.completedAt || right.timestamp || "")));
}

// The files that changed between a failed review and the next one: a delta
// review's scope is exactly that. Unknown (no delta followed) is empty.
export function repairedIn(attempts, index) {
  const next = attempts.slice(index + 1).find((attempt) => ["pass", "fail"].includes(attempt.resultStatus ?? attempt.status));
  if (next?.scope?.mode !== "delta" || !Array.isArray(next.scope.paths)) return [];
  return next.scope.paths.map((path) => String(path).replace(/^root\//, ""))
    .filter((path) => !path.startsWith("openspec/") && !path.startsWith(".foundation/"));
}

function severeFindings(state, attempt, repaired) {
  const at = attempt.completedAt || attempt.timestamp || state.archivedAt || null;
  return (attempt.findings || [])
    .filter((finding) => SEVERE.has(finding?.severity) && typeof finding.path === "string")
    .map((finding) => ({
      change: state.id, path: finding.path.replace(/^root\//, ""), line: finding.line ?? null,
      code: finding.code || null, severity: finding.severity,
      summary: String(finding.message || "").slice(0, SUMMARY_CHARS), at,
      ...(repaired.length ? { repairedIn: repaired.slice(0, MAX_REPAIRED_FILES) } : {})
    }));
}

const slash = (path) => path.split(sep).join("/");
const under = (base, file) => {
  const path = slash(relative(base, file));
  return path && !path.startsWith("..") && !isAbsolute(path) ? path : null;
};

/**
 * Files as review findings name them: relative to the workspace, or
 * `<repository>/<path>` for a file of another selected repository.
 * @param {{ workspace?: string | null, repositories?: Record<string, string>, files?: string[] }} input
 */
export function fileIdentities({ workspace = null, repositories = {}, files = [] }) {
  const children = Object.entries(repositories).filter(([id, path]) => id !== "root" && path && path !== workspace);
  return files.flatMap((file) => {
    for (const [id, base] of children) {
      const path = under(base, file);
      if (path) return [`${id}/${path}`];
    }
    const path = workspace ? under(workspace, file) : null;
    return path ? [path] : [];
  });
}

// Whether the file an identity names still exists in its own repository.
function identityExists(identity, workspace, repositories) {
  const [id, ...rest] = identity.split("/");
  return existsSync(join(workspace, identity)) ||
    Boolean(id !== "root" && repositories[id] && rest.length && existsSync(join(repositories[id], ...rest)));
}

// The envelope's injected context builder with prior failures and the
// self-check added beside whatever `related` returns (relatedFiles).
export function withPriorFailures(related, stores) {
  return (input) => ({ ...related(input), ...priorFailures(stores, input), ...selfCheck(stores) });
}

// One check per review finding code an agent can verify on its own work.
const SELF_CHECKS = Object.freeze({
  "test-cannot-fail": "Each new or changed test fails when its code is reverted: name the assertion that would break. " +
    "It runs the real caller, not only a helper with hand-built input; asserts everything its name claims; " +
    "runs the code instead of matching its source text; and is not skipped in CI.",
  "silent-pass": "No path reports success without doing the work (missing input, unavailable tool, empty result): each fails or says so.",
  "missing-failure-path": "Every failure, boundary, and invalid-input scenario has a test that asserts the refusal, not only the happy path.",
  "data-integrity": "Recorded or written state comes only from what this change measured; nothing stale or from another source is persisted.",
  "scope-drift": "Only the task's declared paths changed, and docs, commands, and specs describe the new behavior."
});
const DEFAULT_SELF_CHECK = Object.freeze(["test-cannot-fail", "silent-pass", "missing-failure-path"]);
export const MAX_SELF_CHECKS = 3;

/**
 * The project's most frequent checkable review finding codes in archived
 * changes, as a short self-check before Prove; the defaults without history.
 * @param {{ runtimeDir: string, evidenceDir: string }} stores
 */
export function selfCheck(stores) {
  let rows;
  try { rows = archivedReviewFindings(stores); }
  catch (error) { rows = []; void error; } // unreadable history: the defaults still help
  const seen = new Map();
  for (const row of rows) if (SELF_CHECKS[row.code]) seen.set(row.code, (seen.get(row.code) || 0) + 1);
  const codes = [...seen.entries()].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .map(([code]) => code).slice(0, MAX_SELF_CHECKS);
  return { selfCheck: (codes.length ? codes : DEFAULT_SELF_CHECK)
    .map((code) => ({ code, check: SELF_CHECKS[code], seen: seen.get(code) || 0 })) };
}

/**
 * @param {{ runtimeDir: string, evidenceDir: string }} stores
 * @param {{ workspace?: string | null, repositories?: Record<string, string>, files?: string[] }} input
 */
export function priorFailures(stores, { workspace = null, repositories = {}, files = [] } = {}) {
  if (!workspace) return { priorFailures: [] };
  const targets = fileIdentities({ workspace, repositories, files });
  if (!targets.length) return { priorFailures: [] };
  const folders = new Set(targets.map((path) => dirname(path)));
  let rows;
  try { rows = archivedReviewFindings(stores); }
  catch (error) { return { priorFailures: [], priorFailuresStatus: `unavailable: ${error.message}` }; }
  const matched = rows.map((row) => ({ ...row, sameFile: targets.includes(row.path) }))
    .filter((row) => (row.sameFile || folders.has(dirname(row.path))) && identityExists(row.path, workspace, repositories))
    .sort((left, right) => Number(right.sameFile) - Number(left.sameFile) ||
      String(right.at || "").localeCompare(String(left.at || "")));
  const seen = new Set();
  const unique = matched.filter((row) => {
    const key = `${row.change}\0${row.path}\0${row.line}\0${row.code}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { priorFailures: unique.slice(0, MAX_PRIOR_FAILURES).map(({ sameFile: _same, ...row }) => row) };
}
