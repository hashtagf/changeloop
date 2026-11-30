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

// The envelope's injected context builder with prior failures added beside
// whatever `related` returns (relatedFiles).
export function withPriorFailures(related, stores) {
  return (input) => ({ ...related(input), ...priorFailures(stores, input) });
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
