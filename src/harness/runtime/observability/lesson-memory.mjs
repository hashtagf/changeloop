// Project memory in use: the recorded lessons (`openspec/lessons.md`) that fit
// the failure an agent is repairing, and the lesson a finished change earned.
//
// Lessons are shown only on a REPAIR, never up front, at most two, and only
// when one names a file being repaired or the exact failure code. Studies of
// agent memory find that notes injected at the start do not help and can
// mislead a strong model, while a note given when the agent is stuck does.
// Read only and advisory: nothing here gates, and unreadable history is empty.
import { readFileSync } from "node:fs";
import { LESSON_CODE } from "../contracts/lesson-enforcement.mjs";
import { globRegExp } from "../core/path-glob.mjs";
import { BLOCKER_CODES } from "./command-telemetry.mjs";
import { archivedReviewFindings, fileIdentities, repairedIn, reviewAttempts } from "./repair-memory.mjs";

export const MAX_REPAIR_LESSONS = 2;
const LESSONS_USE = "What this project learned from the same file or failure: check the cause against it first, " +
  "and ignore a lesson that does not fit the code in front of you.";
const LESSON_CHARS = 280;
const WORKED_CHARS = 280;
const MAX_DRAFT_PATHS = 5;
const SEVERE = new Set(["blocker", "major"]);
const TEST_FILE = /(?:^|\/)(?:tests?|__tests__|spec|e2e)\/|[._-](?:test|spec)\.|_test\.|(?:^|\/)test_/;

// Next.js and similar name real folders `[id]` and `(group)`; only these are patterns.
const GLOB = /[*?]/;

const clip = (text, length) => {
  const value = String(text || "").replace(/\s+/g, " ").trim();
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
};

// Backticked tokens that are a path or a glob, never code or a command. In
// prose only a token with a folder counts (`1..N` and `execution.yaml` name no
// place); the row's own `Files:` list may hold a file at the root.
function pathsIn(cell, listed = false) {
  return [...String(cell).matchAll(/`([^`]+)`/g)].map((match) => match[1].trim().replace(/^\.\//, ""))
    .filter((token) => /^[\w@.()[\]*{},/-]+$/.test(token) && !token.split("/").includes("..") &&
      (listed || /[^/]\/|\/[^/]/.test(token)));
}

/**
 * Rows of the lessons table, in file order.
 * @param {string} markdown
 * @returns {Array<{ date: string, code: string | null, lesson: string, worked: string | null, paths: string[], source: string, enforcedBy: string }>}
 */
export function recordedLessons(markdown) {
  const rows = [];
  for (const line of String(markdown || "").split("\n")) {
    const cells = line.split(/(?<!\\)\|/).slice(1, -1).map((cell) => cell.trim().replaceAll("\\|", "|"));
    if (cells.length < 4 || !/^\d{4}-\d{2}-\d{2}$/.test(cells[0])) continue;
    // A row opens with its code: `code`: text, `code` (n changes): text, or code: text.
    const code = cells[1].match(/^`?([a-z0-9]+(?:-[a-z0-9]+)*)`?\s*(?:\([^)]*\)\s*)?:/)?.[1] || null;
    const files = cells[1].match(/\s*\bFiles:\s*((?:`[^`]+`(?:,\s*)?)+)\s*$/);
    const body = files ? cells[1].slice(0, files.index) : cells[1];
    const [lesson, worked = null] = body.split(/\s*\bWorked:\s*/, 2);
    rows.push({ date: cells[0], code, lesson: lesson.replace(/^`[a-z0-9-]+`\s*(?:\([^)]*\)\s*)?:\s*/, ""), worked, paths: [...new Set([...pathsIn(body), ...pathsIn(files?.[1] || "", true), ...pathsIn(cells.at(-1))])],
      source: cells[2], enforcedBy: cells.at(-1) });
  }
  return rows;
}

const covers = (scope, file) => scope === file || (GLOB.test(scope) ? globRegExp(scope).test(file)
  : file.startsWith(`${scope.replace(/\/$/, "")}/`));

export function readLessons(path) {
  try { return recordedLessons(readFileSync(path, "utf8")); }
  catch (error) { if (error?.code === "ENOENT") return []; throw error; }
}

// What failed: the codes and files of the findings under repair, and the
// quality lanes the stop names (`root/crap: ...`).
function failureOf(stores, repair) {
  const ids = new Set(repair.findingIds || []);
  const findings = ids.size ? reviewAttempts(stores.evidenceDir, repair.change)
    .flatMap((attempt) => attempt.findings || []).filter((finding) => ids.has(finding?.id)) : [];
  const lanes = [...String(repair.reason || "").matchAll(/(?:^|[\s|])[\w.-]+\/([a-z]+(?:-[a-z]+)*): /g)].map((match) => match[1]);
  return { codes: new Set([...findings.map((finding) => finding.code), ...lanes].filter((code) => code && code !== "other")),
    files: findings.map((finding) => String(finding.path || "").replace(/^root\//, "")).filter(Boolean) };
}

// How well a row fits the repair: its file counts more than its code; 0 is no fit.
function fit(row, targets, codes) {
  const file = targets.find((target) => row.paths.some((scope) => covers(scope, target)));
  const code = codes.has(row.code) ? row.code : null;
  return { row, score: (file ? 2 : 0) + (code ? 1 : 0), matched: [file, code].filter(Boolean).join(", ") };
}

/**
 * The recorded lessons that fit this repair: `{ date, lesson, worked, matched }`.
 * @param {{ evidenceDir: string, lessonsPath: string }} stores
 * @param {{ workspace?: string | null, repositories?: Record<string, string>, files?: string[],
 *   repair?: { change: string, reason?: string, findingIds?: string[] } | null }} input
 */
export function repairLessons(stores, { workspace = null, repositories = {}, files = [], repair = null } = {}) {
  if (!repair) return {};
  try {
    const rows = readLessons(stores.lessonsPath);
    if (!rows.length) return {};
    const failure = failureOf(stores, repair);
    const targets = [...new Set([...fileIdentities({ workspace, repositories, files }), ...failure.files])];
    const lessons = rows.map((row) => fit(row, targets, failure.codes)).filter(({ score }) => score)
      .sort((left, right) => right.score - left.score || right.row.date.localeCompare(left.row.date))
      .slice(0, MAX_REPAIR_LESSONS)
      .map(({ row, matched }) => ({ date: row.date, lesson: clip(row.lesson, LESSON_CHARS),
        ...(row.worked ? { worked: clip(row.worked, WORKED_CHARS) } : {}), matched }));
    return lessons.length ? { lessons, lessonsUse: LESSONS_USE } : {};
  } catch (error) { return { lessonsStatus: `unavailable: ${error.message}` }; }
}

/** The envelope's injected context builder with the fitting lessons added on a REPAIR. */
export function withRepairLessons(related, stores) {
  return (input) => ({ ...related(input), ...repairLessons(stores, input) });
}

// Severe coded findings of one change's failed reviews, grouped by code.
function severeByCode(attempts) {
  const groups = new Map();
  attempts.forEach((attempt, index) => {
    if ((attempt.resultStatus ?? attempt.status) !== "fail") return;
    for (const finding of attempt.findings || []) {
      if (!SEVERE.has(finding?.severity) || !LESSON_CODE.test(String(finding.code || "")) || finding.code === "other") continue;
      const group = groups.get(finding.code) || { code: finding.code, rounds: new Set(), findings: [], repaired: [] };
      group.rounds.add(index);
      group.findings.push(finding);
      group.repaired.push(...repairedIn(attempts, index));
      groups.set(finding.code, group);
    }
  });
  return [...groups.values()];
}

/**
 * The one lesson a delivered change is worth recording, or null: a severe
 * review finding that took several repair rounds, or whose code an earlier
 * change also hit and no lesson covers yet. A single ordinary finding is not.
 * @param {{ runtimeDir: string, evidenceDir: string, lessonsPath: string }} stores
 * @param {string} change
 */
export function lessonDraft(stores, change) {
  const groups = severeByCode(reviewAttempts(stores.evidenceDir, change));
  if (!groups.length) return null;
  const rows = readLessons(stores.lessonsPath);
  if (rows.some((row) => row.source.split(/[\s,`]+/).includes(change))) return null;
  const earlier = archivedReviewFindings(stores).filter((row) => row.change !== change);
  const best = groups.map((group) => ({ ...group,
    others: new Set(earlier.filter((row) => row.code === group.code).map((row) => row.change)).size }))
    .filter((group) => group.rounds.size > 1 || (group.others > 0 && !rows.some((row) => row.code === group.code)))
    .sort((left, right) => right.rounds.size - left.rounds.size || right.others - left.others ||
      left.code.localeCompare(right.code))[0];
  if (!best) return null;
  const bare = (path) => String(path || "").replace(/^root\//, "");
  const paths = [...new Set(best.findings.map((finding) => bare(finding.path)).filter(Boolean))].slice(0, MAX_DRAFT_PATHS);
  const repaired = [...new Set(best.repaired)];
  const check = repaired.find((path) => TEST_FILE.test(path));
  return { code: best.code, finding: clip(best.findings.at(-1).message, LESSON_CHARS), paths,
    repairedIn: repaired.slice(0, MAX_DRAFT_PATHS),
    why: best.rounds.size > 1 ? `took ${best.rounds.size} failed reviews in this change`
      : `also failed review in ${best.others} earlier change(s)`,
    handling: "optional and never blocks delivery: if a later change could repeat this, replace every <...> and run usage " +
      "once, in the user's language; otherwise skip it. It edits only openspec/lessons.md.",
    usage: `cloop lessons add --change ${change} --code ${best.code} --lesson "<what went wrong and why, one sentence>" ` +
      `--worked "<what fixed it, one sentence>"${paths.length ? ` --paths "${paths.join(",")}"` : ""} ` +
      `--enforced-by "${check || "<test file, quality:<lane>, or judgment: why no check can catch it>"}"` };
}

/**
 * Each recorded lesson with whether a repair can be shown it, and the changes
 * that raised its code after it was written: a lesson that did not stop them.
 * @param {string} markdown @param {(path: string) => boolean} exists
 * @param {Array<{ code: string, id: string, day: string }>} raised review findings by change and day
 */
export function lessonReport(markdown, exists, raised) {
  return recordedLessons(markdown).map((row) => ({ date: row.date, code: row.code, lesson: clip(row.lesson, 120),
    ...lessonReach(row, exists), recurredIn: row.code === null || row.code === "other" ? null
      : [...new Set(raised.filter((seen) => seen.code === row.code && seen.day > row.date).map((seen) => seen.id))].sort() }));
}

/** The report's text lines; none without a recorded lesson. */
export function lessonReportLines(recorded) {
  if (!recorded?.length) return [];
  const reach = (kind) => recorded.filter((row) => row.reach === kind).length;
  return [`Recorded in openspec/lessons.md: ${recorded.length}; shown on a repair by file ${reach("file")}, by code ${reach("code")}, ` +
    `read only at intake ${reach("intake-only")}`,
  ...recorded.filter((row) => row.recurredIn?.length).map((row) =>
    `- ${row.code} (${row.date}) was raised again in ${row.recurredIn.length} change(s) since: a note did not stop it, add a check`),
  ...recorded.filter((row) => row.missing.length).map((row) =>
    `- ${row.date} names files that are gone: ${row.missing.slice(0, 3).join(", ")}`)];
}

/** Whether a recorded lesson can reach a repair, and what it names that is gone. */
export function lessonReach(row, exists) {
  // Lifecycle stops (contract-invalid, policy-guard) already name their fix, so a repair never looks them up.
  const missing = row.paths.filter((path) => !GLOB.test(path) && !exists(path));
  const byFile = row.paths.length > missing.length;
  return { reach: byFile ? "file" : row.code && row.code !== "other" && !BLOCKER_CODES.has(row.code) ? "code" : "intake-only", missing };
}
