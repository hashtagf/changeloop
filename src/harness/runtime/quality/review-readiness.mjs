// Facts for the human-review layer read from REVIEW.md: a "Risk levels"
// table (Level | Paths | Approval) that says which areas of the code carry
// which risk and what approval each level needs, with a named approver and a
// rollback plan for critical areas.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { globFiles } from "./verification-readiness.mjs";
import { parseRiskTable } from "../core/risk-level.mjs";

export const RISK_LEVELS = Object.freeze(["low", "medium", "high", "critical"]);

// The rows of the first table under a "Risk levels" heading:
// [{ level, id, paths, approval, ... }]; `level` is the legacy name (L1/L2 read
// low, L3 medium, L4 high, L5 critical) and `id` the L1–L5 level.
export function riskLevelRows(markdown) {
  return parseRiskTable(markdown);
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

const RECOVERY = /\b(?:recovery|recover|restore)\b|กู้คืน/i;

// { rows, unmatched, unapproved, critical, incomplete?, high? } or null without REVIEW.md.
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
  const text = (row) => `${row.approval} ${row.controls || ""}`;
  const owned = (row) => NAMED_APPROVER.test(row.approval) || codeOwned(root, row.paths);
  const critical = criticalRows.length ? {
    owner: criticalRows.every(owned),
    // An L1–L5 table's L5 row may state a recovery plan instead of a rollback.
    rollback: criticalRows.every((row) => statesRollback(row.legacy ? row.approval : text(row)) ||
      (!row.legacy && RECOVERY.test(text(row)) && !NEGATED.test(text(row))))
  } : null;
  // Only an L1–L5 table adds these facts; a legacy table's facts stay as before.
  const full = rows.filter((row) => !row.legacy);
  const highRows = full.filter((row) => row.id === "L4");
  return {
    rows, unmatched, unapproved, critical,
    ...(full.length ? { incomplete: full.filter((row) => !row.definition || !row.controls).map((row) => row.id) } : {}),
    ...(highRows.length ? { high: { owner: highRows.every(owned), rollback: highRows.every((row) => statesRollback(text(row))) } } : {})
  };
}
