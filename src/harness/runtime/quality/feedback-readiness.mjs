// Facts for the feedback loop: every mistake should make the system stronger.
// Each lesson in openspec/lessons.md names what enforces it (a file that
// exists, or a recorded judgment), and the share of archived changes that
// needed review repairs falls from the earlier half of the history to the later.
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { enforcementKind } from "../contracts/lesson-enforcement.mjs";

// Every lesson row of the table, including those whose Enforced by cell is
// empty (the lessons command keeps only enforced rows; this counts all).
// Rows follow GitHub table rules: outer pipes are optional, and a row with
// fewer cells than the header leaves the missing cells empty, so a lesson
// with no Enforced by cell still counts (as unenforced).
const tableCells = (line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());

export function lessonRows(markdown) {
  const lines = String(markdown || "").split("\n");
  const header = lines.findIndex((line) => line.includes("|") && /enforced by/i.test(line));
  if (header < 0) return [];
  const width = tableCells(lines[header]).length;
  const rows = [];
  for (const line of lines.slice(header + 1)) {
    if (!line.includes("|")) { if (rows.length || line.trim()) break; continue; }
    const cells = tableCells(line);
    if (cells.every((cell) => /^:?-*:?$/.test(cell))) continue;
    while (cells.length < width) cells.push("");
    rows.push({ text: cells.join(" "), enforcedBy: cells[width - 1] });
  }
  return rows;
}

const MAXIMUM_LESSONS_BYTES = 512 * 1024;
export const REPEAT_MINIMUM_PER_HALF = 3;

// { lessons, unenforced }; null when there is no lessons file or no lesson;
// undefined when the file exists but cannot be read (too large, unreadable).
export function lessonEnforcementFacts(root) {
  const path = join(root, "openspec", "lessons.md");
  if (!existsSync(path)) return null;
  try { if (statSync(path).size > MAXIMUM_LESSONS_BYTES) return undefined; } catch { return undefined; }
  const rows = lessonRows(readFileSync(path, "utf8"));
  if (!rows.length) return null;
  const unenforced = rows.filter((row) => !row.enforcedBy || !["check", "judgment"].includes(
    enforcementKind(row.enforcedBy, (file) => existsSync(join(root, file)))));
  return { lessons: rows.length, unenforced: unenforced.length };
}

// { earlier, later, measured } rates of changes with review repairs, oldest
// first by archive date; null when either half has too few changes.
export function repeatMistakeFacts(changes) {
  const dated = (Array.isArray(changes) ? changes : [])
    .filter((change) => Number.isFinite(Date.parse(change?.archivedAt)) && Number.isFinite(change?.reviewRepairRounds))
    .sort((left, right) => Date.parse(left.archivedAt) - Date.parse(right.archivedAt));
  const half = Math.floor(dated.length / 2);
  if (half < REPEAT_MINIMUM_PER_HALF) return null;
  const rate = (rows) => rows.filter((change) => change.reviewRepairRounds > 0).length / rows.length;
  return { earlier: rate(dated.slice(0, half)), later: rate(dated.slice(dated.length - half)), measured: half * 2 };
}
