// `cloop lessons add`: one verified row in the project's openspec/lessons.md.
// The row must come from a change this project recorded, name files that
// exist, and say what enforces it, so the memory agents read later holds facts
// and not guesses. Rows are only added, newest first; nothing is rewritten.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { LESSON_CODE, enforcementKind } from "../contracts/lesson-enforcement.mjs";
import { lineSecret } from "../core/secret-lines.mjs";
import { recordedLessons } from "./lesson-memory.mjs";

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
    const result = { status: known ? "already-recorded" : "recorded", file: "openspec/lessons.md", change: value.change, code: value.code,
      shownWhen: `a repair touches ${value.paths.length ? value.paths.join(", ") : "matching work"} or fails with '${value.code}'` };
    log(JSON.stringify(result, null, 2));
    return result;
  };
}
