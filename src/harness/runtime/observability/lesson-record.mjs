// `cloop lessons add`: one verified row in the project's openspec/lessons.md.
// The row must come from a change this project recorded, name files that
// exist, and say what enforces it, so the memory agents read later holds facts
// and not guesses. Rows are only added, newest first; nothing is rewritten.
// `cloop lessons retire` moves one wrong or outdated row, with the reason, to
// openspec/lessons-archive.md, which no agent is shown. Nothing is deleted, and
// the harness never retires a row by itself.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { LESSON_CODE, enforcementKind } from "../contracts/lesson-enforcement.mjs";
import { lineSecret } from "../core/secret-lines.mjs";
import { LESSONS_COMFORTABLE, lessonId, recordedLessons } from "./lesson-memory.mjs";

const TEXT_MIN = 15;
const TEXT_MAX = 280;
const MAX_PATHS = 5;
const HEADER = "| Date | Lesson | Incident | Enforced by |\n|---|---|---|---|\n";

const oneLine = (value) => String(value ?? "").replace(/\s+/g, " ").trim();
const placeholder = (value) => /<[^<>]*(?:\.\.\.|sentence|one |test file|lane)[^<>]*>/i.test(value);

function textIssue(flag, value) {
  if (placeholder(value)) return `--${flag} still holds a <placeholder>; write the real sentence`;
  if (value.length < TEXT_MIN || value.length > TEXT_MAX) return `--${flag} must be one sentence of ${TEXT_MIN} to ${TEXT_MAX} characters`;
  // The reader splits a row on these markers.
  if (/\b(?:Worked|Files):/.test(value)) return `--${flag} must not contain "Worked:" or "Files:"`;
  return lineSecret(value) ? `--${flag} looks like it holds a secret; describe it without the value` : null;
}

/**
 * The lesson a command's flags describe, with every problem found.
 * @param {Record<string, any>} flags
 * @param {{ changeExists: (id: string) => boolean, pathExists: (path: string) => boolean }} project
 */
export function lessonFromFlags(flags, { changeExists, pathExists }) {
  const value = { change: oneLine(flags.change), code: oneLine(flags.code), lesson: oneLine(flags.lesson),
    worked: oneLine(flags.worked), enforcedBy: oneLine(flags["enforced-by"]),
    paths: [...new Set(String(flags.paths || "").split(",").map((path) => path.trim().replace(/^\.\//, "")).filter(Boolean))] };
  const issues = [];
  if (!/^[a-z0-9][a-z0-9-]*$/.test(value.change) || !changeExists(value.change))
    issues.push(`--change must name a change this project recorded (got '${value.change}')`);
  if (!LESSON_CODE.test(value.code) || value.code.length > 64 || value.code === "other")
    issues.push("--code must be a finding code such as missing-failure-path (kebab-case, not 'other')");
  issues.push(...[textIssue("lesson", value.lesson), textIssue("worked", value.worked)].filter(Boolean));
  if (value.paths.length > MAX_PATHS) issues.push(`--paths takes at most ${MAX_PATHS} files or globs`);
  const missing = value.paths.filter((path) => path.split("/").includes("..") || path.includes("`") ||
    (!/[*?]/.test(path) && !pathExists(path)));
  if (missing.length) issues.push(`--paths names no project file: ${missing.join(", ")}`);
  if (placeholder(value.enforcedBy) || !["check", "judgment"].includes(enforcementKind(value.enforcedBy, pathExists)) ||
      value.enforcedBy.length > TEXT_MAX || lineSecret(value.enforcedBy))
    issues.push("--enforced-by must name an existing test, rule file, or quality:<lane>, or say 'judgment: <why no check can catch it>'");
  return { value, issues };
}

const cell = (value) => value.replaceAll("|", "\\|");

export function lessonRow(value, date) {
  const enforcedBy = /^judgment\s*:|`/i.test(value.enforcedBy) ? value.enforcedBy : `\`${value.enforcedBy}\``;
  const stop = (text) => /[.!?…]$/.test(text) ? text : `${text}.`;
  const files = value.paths.length ? ` Files: ${value.paths.map((path) => `\`${path}\``).join(", ")}` : "";
  return `| ${date} | \`${value.code}\`: ${cell(stop(value.lesson))} Worked: ${cell(stop(value.worked))}${files} | ${value.change} | ${cell(enforcedBy)} |`;
}

/** The document with the row placed first under its table header; a document without the table gains one. */
export function withLessonRow(markdown, row) {
  const lines = String(markdown || "# Lessons\n").split("\n");
  const divider = lines.findIndex((line, index) => /^\|(?:\s*:?-+:?\s*\|){4,}\s*$/.test(line) && /\|\s*Lesson\s*\|/i.test(lines[index - 1] || ""));
  if (divider < 0) return `${lines.join("\n").trimEnd()}\n\n${HEADER}${row}\n`;
  lines.splice(divider + 1, 0, row);
  return lines.join("\n");
}

export function createLessonRecorder({ lessonsPath, changeExists, pathExists, fail, log = console.log,
  today = () => new Date().toISOString().slice(0, 10) }) {
  return function addLesson(flags = {}) {
    const { value, issues } = lessonFromFlags(flags, { changeExists, pathExists });
    if (issues.length) return fail(`lessons add: ${issues.join("; ")}`);
    const markdown = existsSync(lessonsPath) ? readFileSync(lessonsPath, "utf8") : "";
    // Running it again for the same change and code records nothing twice.
    const known = recordedLessons(markdown).find((row) => row.code === value.code &&
      row.source.split(/[\s,`]+/).includes(value.change));
    if (!known) {
      mkdirSync(dirname(lessonsPath), { recursive: true });
      writeFileSync(lessonsPath, withLessonRow(markdown, lessonRow(value, today())));
    }
    const count = recordedLessons(markdown).length + (known ? 0 : 1);
    const result = { status: known ? "already-recorded" : "recorded", file: "openspec/lessons.md", change: value.change, code: value.code,
      shownWhen: `a repair touches ${value.paths.length ? value.paths.join(", ") : "matching work"} or fails with '${value.code}'`,
      ...(count > LESSONS_COMFORTABLE ? { crowded: `${count} lessons recorded; cloop lessons --pretty names the ones to retire` } : {}) };
    log(JSON.stringify(result, null, 2));
    return result;
  };
}

const ARCHIVE_HEADER = "# Retired lessons\n\nLessons moved out of [lessons.md](lessons.md) by `cloop lessons retire`. No agent is shown them.\n" +
  "To use one again, move its last four cells back.\n\n" +
  "| Id | Retired | Reason | Date | Lesson | Incident | Enforced by |\n|---|---|---|---|---|---|---|\n";

export function createLessonRetirer({ lessonsPath, archivePath, fail, log = console.log,
  today = () => new Date().toISOString().slice(0, 10) }) {
  const read = (path) => existsSync(path) ? readFileSync(path, "utf8") : "";
  return function retireLesson(id, flags = {}) {
    const reason = oneLine(flags.reason);
    if (!/^[0-9a-f]{8}$/.test(String(id || ""))) return fail("lessons retire requires one lesson id (8 characters, from cloop lessons --pretty)");
    if (reason.length < 5 || reason.length > TEXT_MAX || /^<.*>$/.test(reason))
      return fail(`lessons retire requires --reason: why the lesson is wrong or no longer needed (5 to ${TEXT_MAX} characters)`);
    const lines = read(lessonsPath).split("\n");
    const archive = read(archivePath);
    const row = lines.find((line) => lessonId(line) === id && recordedLessons(line).length);
    const archived = archive.split("\n").some((line) => line.startsWith(`| ${id} |`));
    if (!row && !archived) return fail(`no lesson '${id}' in openspec/lessons.md; cloop lessons --pretty lists the ids`);
    if (row) {
      // The archive first: an interrupted run leaves the row in both files, never in neither.
      if (!archived) writeFileSync(archivePath, `${(archive || ARCHIVE_HEADER).trimEnd()}\n| ${id} | ${today()} | ${cell(reason)} ${row.trim()}\n`);
      writeFileSync(lessonsPath, lines.filter((line) => lessonId(line) !== id).join("\n"));
    }
    const result = { status: row ? "retired" : "already-retired", id, archive: "openspec/lessons-archive.md" };
    log(JSON.stringify(result, null, 2));
    return result;
  };
}
