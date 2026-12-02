// Advisory L1–L5 risk level. REVIEW.md's "## Risk levels" table maps paths to a
// level; the draft's impact/riskSignals map to one too; a change's level is the
// higher of the two (a draft `riskLevel` may only raise it). The level and its
// checklist are guidance for the agent and the user: nothing here blocks, adds
// an approval role, a lane, or a Land gate.
import { globRegExp } from "./path-glob.mjs";
import { riskLevel as draftRisk } from "../contracts/scratch-router.mjs";

export const LEVELS = Object.freeze([
  { id: "L1", rank: 1, name: "Minimal Risk", reviewType: "Self Review" },
  { id: "L2", rank: 2, name: "Low Risk", reviewType: "Peer Review" },
  { id: "L3", rank: 3, name: "Moderate Risk", reviewType: "Lead Review" },
  { id: "L4", rank: 4, name: "High Risk", reviewType: "Expert Review" },
  { id: "L5", rank: 5, name: "Critical Risk", reviewType: "Governance Review" }
]);

// Legacy low/medium/high/critical tables display as L1/L2/L4/L5.
const LEGACY = Object.freeze({ low: "L1", medium: "L2", high: "L4", critical: "L5" });
// The legacy name a level counts as for readiness facts that predate L1–L5.
const LEGACY_OF = Object.freeze({ L1: "low", L2: "low", L3: "medium", L4: "high", L5: "critical" });
const DRAFT_LEVEL = Object.freeze({ Critical: "L5", High: "L4", Medium: "L3", Low: "L1" });

const cells = (line) => line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
const rankOf = (id) => LEVELS.find((level) => level.id === id)?.rank || 0;
const info = (id) => LEVELS.find((level) => level.id === id) || null;

// "L4", "l4", "L4 High Risk", or a legacy word -> { id, legacy } or null.
function levelCell(value) {
  const clean = String(value || "").replace(/[*`]/g, "").trim();
  const number = clean.match(/^L([1-5])\b/i);
  if (number) return { id: `L${number[1]}`, legacy: false };
  const word = clean.toLowerCase();
  return LEGACY[word] ? { id: LEGACY[word], legacy: true, word } : null;
}

// Rows of the first table under a "Risk levels" heading, or null without the
// heading: [{ id, level, legacy, name, definition, paths, approval, controls }].
// `level` is the legacy name (low|medium|high|critical) the readiness facts use.
export function parseRiskTable(markdown) {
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
  const column = (...names) => header.findIndex((cell) => names.some((name) => cell.startsWith(name)));
  const index = {
    level: column("level"), name: column("ระดับ"), definition: column("นิยาม", "definition"),
    paths: column("path"), approval: column("approval"), controls: column("control")
  };
  if (index.level < 0 || index.paths < 0) return [];
  const at = (row, key) => (index[key] < 0 ? "" : (row[index[key]] || "").trim());
  return table.slice(2).map(cells).map((row) => {
    const parsed = levelCell(row[index.level]);
    if (!parsed) return null;
    return {
      id: parsed.id,
      level: parsed.legacy ? parsed.word : LEGACY_OF[parsed.id],
      legacy: parsed.legacy,
      name: at(row, "name"),
      definition: at(row, "definition"),
      paths: at(row, "paths").replace(/`/g, "").split(/[,\s]+/).map((path) => path.trim()).filter(Boolean),
      approval: at(row, "approval"),
      controls: at(row, "controls")
    };
  }).filter(Boolean);
}

function covers(pattern, path) {
  const clean = String(pattern).replace(/^\.\//, "");
  if (/[*?]/.test(clean)) return globRegExp(clean).test(path);
  return path === clean || path.startsWith(`${clean.replace(/\/$/, "")}/`);
}

const textOf = (value, out = []) => {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((item) => textOf(item, out));
  else if (value && typeof value === "object") Object.values(value).forEach((item) => textOf(item, out));
  return out;
};

const ROLLBACK = /\b(?:rollback|roll back|revert|undo)\b/i;
const NOT_ROLLBACK = /\b(?:no|without|cannot|can't|never)\b[^.;]{0,20}\b(?:rollback|roll back|revert|undo)\b/i;

// What each level advises, detected from the draft only. `kind` is advisory.
const CHECKS = Object.freeze([
  { id: "tests", from: "L1", label: "related automated tests",
    test: (draft, text) => (draft.tasks?.length || draft.claims?.length) && /\b(?:tests?|spec|assert)\b|ทดสอบ/i.test(text) },
  { id: "functional-test", from: "L2", label: "functional test",
    test: (draft, text) => /\b(?:functional|e2e|end-to-end|acceptance|journey)\b/i.test(text) ||
      (draft.specs || []).some((spec) => spec?.scenarios?.length) },
  { id: "integration-test", from: "L3", label: "integration test",
    test: (_draft, text) => /\b(?:integration|contract test|e2e|end-to-end)\b/i.test(text) },
  { id: "security-review", from: "L4", label: "security review",
    test: (draft, text) => Boolean(draft.securityTriggers?.length) || /\b(?:security|threat|authz|permission)\b/i.test(text) },
  { id: "regression-test", from: "L4", label: "full regression tests",
    test: (_draft, text) => /\bregression\b/i.test(text) },
  { id: "rollback-plan", from: "L4", label: "rollback plan",
    test: (draft, text) => Boolean(draft.scratch?.undo) || (ROLLBACK.test(text) && !NOT_ROLLBACK.test(text)) },
  { id: "failure-scenario", from: "L5", label: "failure scenario test",
    test: (draft, text) => Boolean(draft.failures?.length) || /\b(?:failure|fault|chaos|outage|failover)\b/i.test(text) },
  { id: "business-impact", from: "L5", label: "business impact analysis",
    test: (_draft, text) => /\b(?:business impact|revenue|customer impact|financial impact)\b|ผลกระทบทางธุรกิจ/i.test(text) },
  { id: "recovery-plan", from: "L5", label: "recovery plan",
    test: (draft, text) => /\b(?:recovery|recover|restore|backup)\b|กู้คืน/i.test(text) || Boolean(draft.scratch?.undo) },
  { id: "rollout-plan", from: "L5", label: "controlled rollout plan",
    test: (draft, text) => Boolean(draft.releasePlan) || /\b(?:rollout|canary|feature flag|staged|phased|gradual)\b/i.test(text) }
]);

// Per-level checklist: [{ id, label, status: "present"|"missing"|"unknown" }].
// Without a draft nothing is measured, so every item is "unknown", never "missing".
export function riskChecklist(level, draft) {
  const rank = rankOf(level);
  if (!rank) return [];
  const items = CHECKS.filter((check) => rankOf(check.from) <= rank);
  if (!draft || typeof draft !== "object") return items.map(({ id, label }) => ({ id, label, status: "unknown" }));
  const text = textOf({ ...draft, riskLevel: undefined }).join("\n");
  return items.map(({ id, label, test }) => ({ id, label, status: test(draft, text) ? "present" : "missing" }));
}

// "L4 High Risk — Expert Review", or "" for no level.
export function riskLevelLabel(level) {
  const row = info(declared(level) || level);
  return row ? `${row.id} ${row.name} — ${row.reviewType}` : "";
}

function declared(value) {
  const match = String(value ?? "").trim().match(/^L?([1-5])\b/i);
  return match ? `L${match[1]}` : null;
}

/**
 * The advisory level of a change: max(path level, draft level, declared level
 * raised only). `table` is REVIEW.md markdown or parsed rows. Returns
 * { level: "L1".."L5"|null, source: "path"|"draft"|null, reasons, missing,
 *   label, checklist, approval, controls }.
 */
export function classifyChangeRisk({ paths = [], draft = null, table = null } = {}) {
  const rows = typeof table === "string" ? parseRiskTable(table) : Array.isArray(table) ? table : null;
  const reasons = [];
  const files = [...new Set((Array.isArray(paths) ? paths : []).map(String))];
  let pathRank = 0;
  for (const row of rows || []) {
    const hit = files.find((path) => row.paths.some((pattern) => covers(pattern, path)));
    if (hit) {
      const rank = rankOf(row.id);
      if (rank > pathRank) { pathRank = rank; reasons.push(`path:${hit}→${row.id}`); }
    }
  }
  let draftRank = 0;
  if (draft && typeof draft === "object") {
    const { level, reasons: why } = draftRisk({ riskSignals: draft.riskSignals, impact: draft.impact });
    draftRank = rankOf(DRAFT_LEVEL[level]);
    reasons.push(`draft:${DRAFT_LEVEL[level]} (${why.join(", ")})`);
    const claim = declared(draft.riskLevel);
    if (draft.riskLevel !== undefined && draft.riskLevel !== null && draft.riskLevel !== "") {
      const base = Math.max(pathRank, draftRank);
      if (!claim) reasons.push(`NOTE: declared riskLevel '${draft.riskLevel}' is not L1–L5; ignored`);
      else if (rankOf(claim) > base) { draftRank = rankOf(claim); reasons.push(`declared:${claim} raises the level`); }
      else reasons.push(`NOTE: declared ${claim} is below ${LEVELS[base - 1].id}; using ${LEVELS[base - 1].id}`);
    }
  }
  const rank = Math.max(pathRank, draftRank);
  const level = rank ? LEVELS[rank - 1].id : null;
  const source = !rank ? null : pathRank >= draftRank ? "path" : "draft";
  const checklist = riskChecklist(level, draft);
  const row = (rows || []).find((candidate) => candidate.id === level && !candidate.legacy) ||
    (rows || []).find((candidate) => candidate.id === level);
  return {
    level, source, reasons,
    missing: checklist.filter((item) => item.status === "missing").map((item) => item.label),
    label: riskLevelLabel(level), checklist,
    approval: row?.approval || "", controls: row?.controls || ""
  };
}
