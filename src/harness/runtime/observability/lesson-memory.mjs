// Project memory in use: the recorded lessons (`openspec/lessons.md`) that fit
// the failure an agent is repairing, and the lesson a finished change earned.
//
// Lessons are shown only on a REPAIR, never up front, at most two, and only
// when one names a file being repaired or the exact failure code. Studies of
// agent memory find that notes injected at the start do not help and can
// mislead a strong model, while a note given when the agent is stuck does.
// A lesson already shown in an earlier repair of this change, which then failed
// again, is hidden: it did not help, or it is wrong, and the agent must be free
// to look elsewhere.
// Read only and advisory: nothing here gates, and unreadable history is empty.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { LESSON_CODE, enforcementKind } from "../contracts/lesson-enforcement.mjs";
import { globRegExp } from "../core/path-glob.mjs";
import { BLOCKER_CODES } from "./command-telemetry.mjs";
import { archivedReviewFindings, fileIdentities, repairedIn, reviewAttempts } from "./repair-memory.mjs";

export const MAX_REPAIR_LESSONS = 2;
// Past this many rows the report also offers old, enforced lessons for retirement.
export const LESSONS_COMFORTABLE = 50;
const SETTLED_DAYS = 90;
const LESSONS_USE = "What this project learned from the same file or failure: check the cause against it first, " +
  "and ignore a lesson that does not fit the code in front of you.";
// The same failure came back after a repair: the repairs share a belief that is
// wrong. Asked once the repeat is recorded, never on a first failure.
const PREMISE_CHECK = "An earlier repair of this change did not fix this. Before editing again, name the one belief the " +
  "earlier repairs share that would explain every failure, then run an experiment that would prove it wrong and compare " +
  "the result with what you predicted. Repair only from a belief that survives.";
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

/** A row's short id: the same text is the same lesson. */
export const lessonId = (line) => createHash("sha256").update(String(line).trim()).digest("hex").slice(0, 8);

/**
 * Rows of the lessons table, in file order.
 * @param {string} markdown
 * @returns {Array<{ id: string, date: string, code: string | null, lesson: string, worked: string | null, paths: string[], source: string, enforcedBy: string }>}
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
    rows.push({ id: lessonId(line), date: cells[0], code, lesson: lesson.replace(/^`[a-z0-9-]+`\s*(?:\([^)]*\)\s*)?:\s*/, ""), worked, paths: [...new Set([...pathsIn(body), ...pathsIn(files?.[1] || "", true), ...pathsIn(cells.at(-1))])],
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

const isFailed = (attempt) => (attempt.resultStatus ?? attempt.status) === "fail";
const findingFile = (finding) => String(finding?.path || "").replace(/^root\//, "");

// The quality lanes that failed in the two latest rounds: repairing them once did not help.
function stuckLanes(stores, change) {
  const path = join(stores.logsDir || "", change, "quality-rounds.jsonl");
  if (!stores.logsDir || !existsSync(path)) return new Set();
  const failed = readFileSync(path, "utf8").split("\n").filter(Boolean).slice(-2)
    .map((line) => (JSON.parse(line).lanes || []).filter((lane) => lane.status === "fail").map((lane) => String(lane.lane).split("/").at(-1)));
  return new Set(failed.length === 2 ? failed[1].filter((lane) => failed[0].includes(lane)) : []);
}

// What failed: the codes and files of the findings under repair, the quality
// lanes the stop names (`root/crap: ...`), and what an earlier repair of this
// change already tried: the severe findings of its earlier failed reviews.
function failureOf(stores, repair) {
  const ids = new Set(repair.findingIds || []);
  const attempts = ids.size ? reviewAttempts(stores.evidenceDir, repair.change) : [];
  const current = attempts.findLastIndex((attempt) => (attempt.findings || []).some((finding) => ids.has(finding?.id)));
  const findings = current < 0 ? [] : attempts[current].findings.filter((finding) => ids.has(finding?.id));
  const earlier = attempts.slice(0, Math.max(current, 0)).filter(isFailed)
    .flatMap((attempt) => attempt.findings || []).filter((finding) => SEVERE.has(finding?.severity));
  const lanes = [...String(repair.reason || "").matchAll(/(?:^|[\s|])[\w.-]+\/([a-z]+(?:-[a-z]+)*): /g)].map((match) => match[1]);
  const stuck = stuckLanes(stores, repair.change);
  return { codes: new Set([...findings.map((finding) => finding.code), ...lanes].filter((code) => code && code !== "other")),
    files: findings.map(findingFile).filter(Boolean),
    tried: { codes: new Set([...earlier.map((finding) => finding.code), ...lanes.filter((lane) => stuck.has(lane))]),
      files: earlier.map(findingFile).filter(Boolean) } };
}

// The files, finding codes, and quality lanes that failed before and fail again now.
function repeatedFailure({ codes, files, tried }) {
  const repeated = [...new Set([...files.filter((file) => tried.files.includes(file)),
    ...[...codes].filter((code) => tried.codes.has(code))])];
  return repeated.length ? { premiseCheck: { repeated, check: PREMISE_CHECK } } : {};
}

// How well a row fits the repair: its file counts more than its code; 0 is no fit.
function fit(row, targets, codes) {
  const file = targets.find((target) => row.paths.some((scope) => covers(scope, target)));
  const code = codes.has(row.code) ? row.code : null;
  return { row, score: (file ? 2 : 0) + (code ? 1 : 0), matched: [file, code].filter(Boolean).join(", ") };
}

/**
 * The recorded lessons that fit this repair: `{ date, lesson, worked, matched }`,
 * and `premiseCheck` when the failure repeats one an earlier repair left.
 * @param {{ evidenceDir: string, lessonsPath: string }} stores
 * @param {{ workspace?: string | null, repositories?: Record<string, string>, files?: string[],
 *   repair?: { change: string, reason?: string, findingIds?: string[] } | null }} input
 */
export function repairLessons(stores, { workspace = null, repositories = {}, files = [], repair = null } = {}) {
  if (!repair) return {};
  let premise = {};
  try {
    const failure = failureOf(stores, repair);
    premise = repeatedFailure(failure);
    const rows = readLessons(stores.lessonsPath);
    if (!rows.length) return premise;
    const targets = [...new Set([...fileIdentities({ workspace, repositories, files }), ...failure.files])];
    const fitting = rows.map((row) => fit(row, targets, failure.codes)).filter(({ score }) => score);
    const fresh = fitting.filter(({ row }) => !fit(row, failure.tried.files, failure.tried.codes).score);
    const hidden = fitting.length - fresh.length;
    const lessons = fresh
      .sort((left, right) => right.score - left.score || right.row.date.localeCompare(left.row.date))
      .slice(0, MAX_REPAIR_LESSONS)
      .map(({ row, matched }) => ({ id: row.id, date: row.date, lesson: clip(row.lesson, LESSON_CHARS),
        ...(row.worked ? { worked: clip(row.worked, WORKED_CHARS) } : {}), matched }));
    return { ...premise, ...(lessons.length ? { lessons, lessonsUse: LESSONS_USE } : {}),
      ...(hidden ? { lessonsHidden: `${hidden} lesson(s) that fit are hidden: an earlier repair of this change had them and still ` +
        "failed. Work from the code and the finding. If one is wrong, find its id with cloop lessons --pretty and run " +
        "cloop lessons retire <id> --reason <why>." } : {}) };
  } catch (error) { return { ...premise, lessonsStatus: `unavailable: ${error.message}` }; }
}

/** The envelope's injected context builder with the fitting lessons added on a REPAIR. */
export function withRepairLessons(related, stores) {
  return (input) => ({ ...related(input), ...repairLessons(stores, input) });
}

// Severe coded findings of one change's failed reviews, grouped by code.
function severeByCode(attempts) {
  const groups = new Map();
  attempts.forEach((attempt, index) => {
    if (!isFailed(attempt)) return;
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
  return recordedLessons(markdown).map((row) => ({ id: row.id, date: row.date, code: row.code, lesson: clip(row.lesson, 120),
    ...lessonReach(row, exists), recurredIn: row.code === null || row.code === "other" ? null
      : [...new Set(raised.filter((seen) => seen.code === row.code && seen.day > row.date).map((seen) => seen.id))].sort() }));
}

const sameText = (row) => `${row.code || ""}\0${row.lesson.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()}`;

/**
 * Recorded lessons worth retiring, each with why: every file it names is gone,
 * a newer row says the same, or (once there are many) a check has enforced it
 * for months without the mistake coming back. A suggestion; nothing moves here.
 * @param {string} markdown @param {(path: string) => boolean} exists
 * @param {Array<{ id: string, recurredIn: string[] | null }>} report @param {number} now
 */
export function retirableLessons(markdown, exists, report, now = Date.now()) {
  const rows = recordedLessons(markdown);
  const recurred = new Map(report.map((row) => [row.id, row.recurredIn?.length || 0]));
  return rows.flatMap((row, index) => {
    const files = row.paths.filter((path) => !GLOB.test(path));
    const newer = rows.some((other, at) => at !== index && sameText(other) === sameText(row) &&
      (other.date > row.date || (other.date === row.date && at < index)));
    const settled = rows.length > LESSONS_COMFORTABLE && enforcementKind(row.enforcedBy, exists) === "check" &&
      !recurred.get(row.id) && now - Date.parse(row.date) > SETTLED_DAYS * 86_400_000;
    const why = files.length && files.length === row.paths.length && !files.some(exists) ? "every file it names is gone"
      : newer ? "a newer lesson says the same" : settled ? `a check has enforced it for over ${SETTLED_DAYS} days` : null;
    return why ? [{ id: row.id, date: row.date, code: row.code, why }] : [];
  });
}

/** The report's text lines; none without a recorded lesson. */
export function lessonReportLines(recorded, retirable = []) {
  if (!recorded?.length) return [];
  const reach = (kind) => recorded.filter((row) => row.reach === kind).length;
  return [`Recorded in openspec/lessons.md: ${recorded.length}; shown on a repair by file ${reach("file")}, by code ${reach("code")}, ` +
    `read only at intake ${reach("intake-only")}`,
  ...recorded.filter((row) => row.recurredIn?.length).map((row) =>
    `- [${row.id}] ${row.code} (${row.date}) was raised again in ${row.recurredIn.length} change(s) since: a note did not stop it, add a check`),
  ...recorded.filter((row) => row.missing.length).map((row) =>
    `- [${row.id}] ${row.date} names files that are gone: ${row.missing.slice(0, 3).join(", ")}`),
  ...recorded.length > LESSONS_COMFORTABLE ? [`- ${recorded.length} lessons is more than a project uses well; keep about ${LESSONS_COMFORTABLE}`] : [],
  ...retirable.map((row) => `- [${row.id}] can be retired: ${row.why} → cloop lessons retire ${row.id} --reason "${row.why}"`)];
}

/** Whether a recorded lesson can reach a repair, and what it names that is gone. */
export function lessonReach(row, exists) {
  // Lifecycle stops (contract-invalid, policy-guard) already name their fix, so a repair never looks them up.
  const missing = row.paths.filter((path) => !GLOB.test(path) && !exists(path));
  const byFile = row.paths.length > missing.length;
  return { reach: byFile ? "file" : row.code && row.code !== "other" && !BLOCKER_CODES.has(row.code) ? "code" : "intake-only", missing };
}
