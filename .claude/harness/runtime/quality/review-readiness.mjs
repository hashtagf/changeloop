// Facts for the human-review layer read from REVIEW.md: a "Risk levels"
// table (Level | Paths | Approval) that says which areas of the code carry
// which risk and what approval each level needs, with a named approver and a
// rollback plan for critical areas.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { globFiles } from "./verification-readiness.mjs";

export const RISK_LEVELS = Object.freeze(["low", "medium", "high", "critical"]);

const cells = (line) => line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());

// The rows of the first table under a "Risk levels" heading: [{ level, paths, approval }].
export function riskLevelRows(markdown) {
  const lines = String(markdown || "").split("\n");
  const start = lines.findIndex((line) => /^#{1,4}\s*Risk levels\b/i.test(line));
  if (start < 0) return null;
  const table = [];
  for (const line of lines.slice(start + 1)) {
    if (/^#{1,4}\s/.test(line)) break;
    if (/^\s*\|/.test(line)) table.push(line);
    else if (table.length && line.trim()) break;
  }
  if (table.length < 2) return [];
  const header = cells(table[0]).map((cell) => cell.toLowerCase());
  const column = (name) => header.findIndex((cell) => cell.startsWith(name));
  const [level, paths, approval] = [column("level"), column("path"), column("approval")];
  if (level < 0 || paths < 0) return [];
  return table.slice(2).map(cells).map((row) => ({
    level: (row[level] || "").toLowerCase().replace(/[*`]/g, "").trim(),
    paths: (row[paths] || "").replace(/`/g, "").split(/[,\s]+/).map((path) => path.trim()).filter(Boolean),
    approval: approval < 0 ? "" : (row[approval] || "").trim()
  })).filter((row) => RISK_LEVELS.includes(row.level));
}

// An @handle at a word start, not the @ inside an email address.
const NAMED_APPROVER = /(?:^|[\s(,;])@[A-Za-z0-9][\w-]*(?:\/[\w.-]+)?/;
const ROLLBACK = /\b(?:rollback|roll back|revert|undo)\b/i;
const NEGATED = /\b(?:no|without|cannot|can't|not|never|none)\b[^.;]{0,20}\b(?:rollback|roll back|revert|undo)\b|\b(?:rollback|roll back|revert|undo)\b[^.;]{0,12}\b(?:not possible|impossible|unavailable|none)\b/i;

// A rollback plan is stated, not denied ("no rollback plan", "cannot undo").
export function statesRollback(text) {
  return ROLLBACK.test(text) && !NEGATED.test(text);
}

// CODEOWNERS patterns (gitignore-style) that own at least one of the paths.
function codeOwned(root, paths) {
  const file = [".github/CODEOWNERS", "CODEOWNERS", "docs/CODEOWNERS"].find((name) => existsSync(join(root, name)));
  if (!file) return false;
  const owners = readFileSync(join(root, file), "utf8").split("\n").map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#")).map((line) => line.split(/\s+/))
    .filter((parts) => parts.length > 1 && parts[0] !== "*").map((parts) => parts[0].replace(/^\//, ""));
  return paths.some((path) => owners.some((owner) => {
    const base = owner.replace(/\/?\*\*?$/, "").replace(/\/$/, "");
    return path === owner || path.startsWith(`${base}/`) || path.replace(/\/?\*\*?$/, "") === base;
  }));
}

// { rows, unmatched, unapproved, critical } or null without REVIEW.md.
export function reviewPolicyFacts(root) {
  let markdown = null;
  try { markdown = readFileSync(join(root, "REVIEW.md"), "utf8"); } catch { return null; }
  const rows = riskLevelRows(markdown);
  if (rows === null) return { rows: null };
  const unmatched = [
    // A high or critical level with no path names no area at all.
    ...rows.filter((row) => ["high", "critical"].includes(row.level) && !row.paths.length).map((row) => `(${row.level}: no paths)`),
    ...rows.flatMap((row) => row.paths.filter((path) =>
      /[*?]/.test(path) ? !globFiles(root, path, { first: true }).length : !existsSync(join(root, path))))];
  const unapproved = rows.filter((row) => !row.approval || /^[-–—]?$|^none$|^tbd$/i.test(row.approval)).map((row) => row.level);
  const criticalRows = rows.filter((row) => row.level === "critical");
  const critical = criticalRows.length ? {
    owner: criticalRows.every((row) => NAMED_APPROVER.test(row.approval) || codeOwned(root, row.paths)),
    rollback: criticalRows.every((row) => statesRollback(row.approval))
  } : null;
  return { rows, unmatched, unapproved, critical };
}
