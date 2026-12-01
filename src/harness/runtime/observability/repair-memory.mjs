// What went wrong here before: blocker and major findings of failed AI
// reviews in archived changes, matched to the files an EDIT or REPAIR hands
// the agent (the same file first, then the same folder), newest first, at
// most three. Only archived changes count (their repair landed), and a
// finding whose file no longer exists is not shown. Read-only and
// best-effort: unreadable history gives an empty list.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, isAbsolute, join, relative, sep } from "node:path";

export const MAX_PRIOR_FAILURES = 3;
const SEVERE = new Set(["blocker", "major"]);
const SUMMARY_CHARS = 240;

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
    .flatMap((state) => failedAttempts(evidenceDir, state.id)
      .flatMap((attempt) => severeFindings(state, attempt)));
}

function failedAttempts(evidenceDir, id) {
  const attempts = join(evidenceDir, id, "review-attempts");
  return directory(attempts).filter((file) => file.isFile())
    .map((file) => json(join(attempts, file.name)))
    .filter((attempt) => (attempt?.resultStatus ?? attempt?.status) === "fail");
}

function severeFindings(state, attempt) {
  const at = attempt.completedAt || attempt.timestamp || state.archivedAt || null;
  return (attempt.findings || [])
    .filter((finding) => SEVERE.has(finding?.severity) && typeof finding.path === "string")
    .map((finding) => ({
      change: state.id, path: finding.path.replace(/^root\//, ""), line: finding.line ?? null,
      code: finding.code || null, severity: finding.severity,
      summary: String(finding.message || "").slice(0, SUMMARY_CHARS), at
    }));
}

const slash = (path) => path.split(sep).join("/");

// The envelope's injected context builder with prior failures and the
// self-check added beside whatever `related` returns (relatedFiles).
export function withPriorFailures(related, stores) {
  return (input) => ({ ...related(input), ...priorFailures(stores, input), ...selfCheck(stores) });
}

// One check per review finding code an agent can verify on its own work.
const SELF_CHECKS = Object.freeze({
  "test-cannot-fail": "Each new or changed test fails when its code is reverted: name the assertion that would break.",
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
 * @param {{ workspace?: string | null, files?: string[] }} input
 */
export function priorFailures(stores, { workspace = null, files = [] } = {}) {
  if (!workspace) return { priorFailures: [] };
  const targets = files.map((file) => slash(relative(workspace, file)))
    .filter((path) => path && !path.startsWith("..") && !isAbsolute(path));
  if (!targets.length) return { priorFailures: [] };
  const folders = new Set(targets.map((path) => dirname(path)));
  let rows;
  try { rows = archivedReviewFindings(stores); }
  catch (error) { return { priorFailures: [], priorFailuresStatus: `unavailable: ${error.message}` }; }
  const matched = rows.map((row) => ({ ...row, sameFile: targets.includes(row.path) }))
    .filter((row) => (row.sameFile || folders.has(dirname(row.path))) && existsSync(join(workspace, row.path)))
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
