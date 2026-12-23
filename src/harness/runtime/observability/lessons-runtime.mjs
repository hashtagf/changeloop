import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { jsonLines, recordedChangeIds } from "./outcomes-runtime.mjs";
import { LESSON_CODE, enforcementKind } from "../contracts/lesson-enforcement.mjs";
import { REVIEW_FINDING_CODE_GUIDE } from "../contracts/review-finding-codes.mjs";
import { reclassifiedBlockerCode } from "./command-telemetry.mjs";
import { lessonReport, lessonReportLines, retirableLessons } from "./lesson-memory.mjs";

// Lessons: blocker codes and review finding codes that recur across distinct
// changes become advisory proposals for a permanent check, made through the
// normal /change route. Only typed codes count; untyped blockers and findings
// without a well-formed code are reported as uncoded totals. Free-text reasons
// and messages are never exported.
export const LESSONS_SCHEMA_VERSION = 1;
// Two changes already show a pattern; the flag keeps its meaning and floor.
export const LESSONS_DEFAULT_MIN_CHANGES = 2;
export const LESSONS_MIN_CHANGES_FLOOR = 2;


// Fixed code → check mapping; anything unmapped is investigated first.
// Review finding categories map to the strongest check that can catch them.
const REVIEW_CHECKS = Object.freeze({
  "boundary-violation": "dependency-rule",
  "contract-drift": "contract-compatibility-check",
  "docs-drift": "lint-rule",
  security: "authorization-test",
  "missing-failure-path": "failure-path-test",
  "silent-pass": "silent-pass-test",
  "test-cannot-fail": "lint-rule",
  "data-integrity": "failure-path-test",
  concurrency: "idempotency-test",
  performance: "failure-path-test"
});

export function suggestedCheck(code, source = null) {
  if (source === "review" && REVIEW_CHECKS[code]) return REVIEW_CHECKS[code];
  const tokens = new Set(code.split("-"));
  if (code === "authority-required" || tokens.has("permission") || tokens.has("authz") ||
      tokens.has("authorization")) return "authorization-test";
  if (code === "contract-invalid") return "contract-compatibility-check";
  if (code === "workspace-boundary" || tokens.has("boundary") || tokens.has("import"))
    return "dependency-rule";
  if (tokens.has("idempotency")) return "idempotency-test";
  if (tokens.has("type") || tokens.has("types")) return "type-rule";
  if (tokens.has("lint")) return "lint-rule";
  return "investigate";
}

// The strongest workable enforcement for each suggested check, in the order
// architecture → type → lint whose message names the fix → test → prose last.
const ENFORCEMENT = Object.freeze({
  "dependency-rule": { layer: "architecture",
    how: "declare the boundary as a module-boundaries lane in quality/foundation-quality.json so a forbidden import fails Prove" },
  "type-rule": { layer: "type",
    how: "make the bad state unrepresentable in the type, then ratchet type-check findings with a type-check lane" },
  "lint-rule": { layer: "lint",
    how: "add a lint rule whose message names the fix and ratchet it with a lint lane so only new occurrences fail" },
  "authorization-test": { layer: "test",
    how: "add a test that a caller without the permission is refused, at the lowest boundary that enforces it" },
  "contract-compatibility-check": { layer: "test",
    how: "add a contract test that fails when the published shape changes incompatibly" },
  "failure-path-test": { layer: "test",
    how: "add a test that drives the error, empty, boundary or recovery input and asserts the refusal or recovery, at the lowest boundary that handles it" },
  "silent-pass-test": { layer: "test",
    how: "add a test where the check cannot run or reads nothing and assert the result is unmeasured or failed, never met, clean or zero" },
  "idempotency-test": { layer: "test",
    how: "add a test that repeats the operation and asserts one effect" },
  investigate: { layer: "investigate",
    how: "find the cause with /investigate, then choose the strongest enforcement: architecture, type, lint that names the fix, test; prose only for judgment calls" }
});

export function enforcementFor(check) {
  return ENFORCEMENT[check] || ENFORCEMENT.investigate;
}

const DRAFT_KIND = { architecture: "architecture-rule", lint: "lint-rule", type: "lint-rule", test: "test" };

// The draft check a recurring finding becomes, by kind: a rule or lane to add
// and the path it lives at. A starting point to complete, never an applied rule.
export function draftCheckFor(code, check, enforcement) {
  const kind = DRAFT_KIND[enforcement.layer];
  if (!kind) return null;
  const path = kind === "architecture-rule" ? "quality/foundation-quality.json"
    : kind === "lint-rule" ? `quality/lint-rules/${code}`
    : `tests/regression/${code}`;
  return { kind, check, path, outline: enforcement.how };
}

const STATUS_BY_KIND = { check: "enforced", judgment: "judgment", prose: "prose-only", open: "open" };

// Blocker codes raised by a check: the stop is that check catching the defect,
// so the lesson is already enforced. How often agents reach Prove with a
// defect is measured apart, as the first-proof pass rate.
const SELF_ENFORCED_BLOCKERS = Object.freeze({
  "quality-gate": "the consumer quality gate that raised it",
  // Refusals before any side effect that name their own fix.
  "usage-invalid": "the CLI refusal that lists the supported flags",
  "unknown-change": "the lifecycle refusal that names change start for the draft"
});

// The change a lesson's check is adopted through: a starting draft the agent
// completes with the files and command, then starts with `change start`.
// An uncategorized code is investigated first, so it has no draft.
export function adoptionDraft({ code, source, changes }, check, enforcement) {
  if (check === "investigate") return null;
  const title = `Enforce '${code}' with a ${enforcement.layer} check`;
  const label = (change) => change.length > 50 ? `${change.slice(0, 47)}...` : change;
  return {
    "change.json": {
      version: 5,
      enforces: [code],
      intent: title.length <= 70 ? title : `Enforce a recurring ${source} code with a ${enforcement.layer} check`,
      workType: [enforcement.layer === "test" ? "test" : "chore"],
      requirements: [{
        description: `The project SHALL fail its ${check} on a new occurrence of ${source} code '${code}'`,
        scenarios: [
          ...changes.slice(0, 3).map((change) => ({ name: `Fails on the occurrence from ${label(change)}`,
            when: `the occurrence recorded in change ${change} is reintroduced`,
            then: `the ${check} fails and its message names the fix` })),
          { name: "Passes without an occurrence", when: `the code has no occurrence of '${code}'`,
            then: "the check passes" }
        ]
      }]
    },
    "proposal.md": `## Why\n\n${source} code '${code}' recurred in ${changes.length} changes. A ${enforcement.layer} ` +
      "check stops it recurring, where a reminder in prose would not.\n",
    next: "Keep enforces; add tasks: the files the check lives in (paths, not prose) and the command that runs it (verify); " +
      "save the folder under .foundation/drafts/<id>/ with the Write tool and run cloop change start; " +
      `afterwards name the check in openspec/lessons.md "Enforced by" for '${code}'`
  };
}

// openspec/lessons.md rows whose "Enforced by" cell names a check. A lesson
// whose code appears in such a row is already enforced and shows where.
export function enforcedLessons(markdown) {
  const rows = [];
  for (const line of String(markdown || "").split("\n")) {
    const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
    if (cells.length < 4 || /^-+$/.test(cells[0]) || cells[0].toLowerCase() === "date") continue;
    const enforcedBy = cells.at(-1);
    if (enforcedBy) rows.push({ text: cells.join(" "), enforcedBy });
  }
  return rows;
}

function enforcedBy(code, rows) {
  const pattern = new RegExp(`(^|[^a-z0-9-])${code.replace(/[-]/g, "\\-")}([^a-z0-9-]|$)`);
  return rows.find((row) => pattern.test(row.text))?.enforcedBy || null;
}

const PENDING = new Set(["open", "prose-only"]);

// One `doctor` setup row: recurring lessons that still rely on memory or
// prose. Never an error; it names the command that lists their drafts.
export function lessonsReadiness(value) {
  const pending = value.lessons.filter((lesson) => PENDING.has(lesson.status));
  if (!pending.length) return { id: "lessons-enforcement", level: "ok", detail: value.lessons.length
    ? `${value.lessons.length} recurring lesson(s), each enforced or a recorded judgment call`
    : "no recurring lessons yet", next: null };
  const codes = pending.slice(0, 3).map((lesson) => lesson.code).join(", ") +
    (pending.length > 3 ? ` (+${pending.length - 3} more)` : "");
  return { id: "lessons-enforcement", level: "warn",
    detail: `${pending.length} recurring lesson(s) without a check: ${codes}`,
    next: "cloop lessons --pretty; adopt each check through /change from its adoption draft, or record " +
      "'judgment: <why>' in openspec/lessons.md when no check can catch it" };
}

// The --min-changes value, or null when it is not an integer of at least 2.
export function minChangesValue(raw) {
  if (raw === undefined) return LESSONS_DEFAULT_MIN_CHANGES;
  const text = String(raw).trim();
  if (!/^\d+$/.test(text)) return null;
  const value = Number(text);
  return value >= LESSONS_MIN_CHANGES_FLOOR ? value : null;
}

const validCode = (value) => typeof value === "string" && value.length <= 64 &&
  LESSON_CODE.test(value);

export function lessonsText(value) {
  const lines = [`Lessons (recurring in at least ${value.minChanges} changes): ${value.lessons.length}`];
  for (const lesson of value.lessons)
    lines.push(`- ${lesson.source} ${lesson.code}: ${lesson.changeCount} changes, ` +
      `${lesson.occurrences} occurrence(s) → ${lesson.status === "enforced" || lesson.status === "judgment"
        ? `${lesson.status === "judgment" ? "judgment call" : "enforced by"} ${lesson.enforcedBy}`
        : `${lesson.status === "prose-only" ? `only prose (${lesson.enforcedBy}); ` : ""}` +
          `${lesson.suggestedCheck} (${lesson.enforcement.layer}) via ${lesson.route}: ${lesson.enforcement.how}`}`);
  lines.push(...lessonReportLines(value.recorded, value.retirable));
  lines.push(`Uncoded: ${value.uncoded.blocker} blocker(s), ${value.uncoded.review} review finding(s)`);
  return lines.join("\n");
}

// recurringReviewFindings(root, folder) → [{ code, summary, changes }] (≤ 3):
// what reviewers keep catching under `folder` across archived changes. Read
// only; an unreadable store yields [] (nothing measured), never a guess.
export function recurringReviewFindings(root, folder, minChanges = LESSONS_DEFAULT_MIN_CHANGES) {
  const store = join(root, ".foundation");
  const evidenceDir = join(store, "evidence");
  const records = (id) => {
    const dir = join(evidenceDir, id, "review-attempts");
    if (!existsSync(dir)) return [];
    return readdirSync(dir).filter((name) => name.endsWith(".json")).sort().flatMap((name) => {
      try { const value = JSON.parse(readFileSync(join(dir, name), "utf8")); return value && typeof value === "object" ? [value] : []; }
      catch { return []; }
    });
  };
  return createLessonsRuntime({ runtimeDir: join(store, "runtime"), evidenceDir, logsDir: join(store, "logs"),
    reviewAttemptRecords: records, fail: (message) => { throw new Error(message); } })
    .recurringFindings(folder, minChanges);
}

export function createLessonsRuntime({
  runtimeDir, evidenceDir, logsDir,
  // (id) => review attempt records, read only.
  reviewAttemptRecords,
  // The project's openspec/lessons.md; its "Enforced by" column marks lessons
  // that already have a check.
  lessonsDocument = null,
  // Whether a project-relative path exists; a cell naming one is a check.
  projectFileExists = /** @type {(path: string) => boolean} */ (() => false),
  fail
}) {
  function lessonsValue(minChanges = LESSONS_DEFAULT_MIN_CHANGES) {
    const groups = new Map();
    const uncoded = { blocker: 0, review: 0 };
    // Review codes with the change and time they were raised, to see whether a recorded lesson stopped them.
    const raised = [];
    const observe = (source, code, id) => {
      const key = `${source}:${code}`;
      const group = groups.get(key) || { source, code, changes: new Set(), occurrences: 0 };
      group.changes.add(id);
      group.occurrences += 1;
      groups.set(key, group);
    };
    for (const id of recordedChangeIds({ runtimeDir, evidenceDir, logsDir })) {
      for (const row of jsonLines(join(logsDir, id, "operations.jsonl")) || []) {
        if (row?.status !== "blocked") continue;
        // Rows recorded as the generic policy guard regroup by their reason.
        const code = reclassifiedBlockerCode(row.blocker?.code, row.blocker?.reason);
        if (validCode(code) && code !== "untyped") observe("blocker", code, id);
        else uncoded.blocker += 1;
      }
      let attempts = [];
      try { attempts = reviewAttemptRecords(id) || []; } catch { attempts = []; }
      for (const attempt of attempts)
        for (const finding of Array.isArray(attempt?.findings) ? attempt.findings : []) {
          if (validCode(finding?.code)) {
            observe("review", finding.code, id);
            raised.push({ code: finding.code, id, day: String(attempt.completedAt || attempt.timestamp || "").slice(0, 10) });
          } else uncoded.review += 1;
        }
    }
    const document = lessonsDocument && existsSync(lessonsDocument) ? readFileSync(lessonsDocument, "utf8") : "";
    const enforcedRows = enforcedLessons(document);
    const lessons = [...groups.values()]
      .filter((group) => group.changes.size >= minChanges)
      .map((group) => {
        const check = suggestedCheck(group.code, group.source);
        const enforcement = enforcementFor(check);
        const documented = enforcedBy(group.code, enforcedRows);
        const self = !documented && group.source === "blocker" ? SELF_ENFORCED_BLOCKERS[group.code] || null : null;
        const cell = documented || self;
        const status = self ? "enforced" : STATUS_BY_KIND[enforcementKind(cell, projectFileExists)];
        const changes = [...group.changes].sort();
        return {
          code: group.code,
          source: group.source,
          changeCount: group.changes.size,
          changes,
          occurrences: group.occurrences,
          suggestedCheck: check,
          route: "/change",
          enforcement,
          // A new check must fail on a real past occurrence: these changes hold one.
          adoption: {
            intent: `Add a permanent ${check} for recurring ${group.source} code ` +
              `'${group.code}' (seen in ${group.changes.size} changes)`,
            mustFailOn: changes,
            // Review codes only; blocker lessons keep their prior shape.
            ...(group.source === "review"
              ? { draftCheck: PENDING.has(status) ? draftCheckFor(group.code, check, enforcement) : null } : {}),
            draft: PENDING.has(status) ? adoptionDraft({ code: group.code, source: group.source, changes },
              check, enforcement) : null
          },
          enforcedBy: cell,
          status
        };
      })
      .sort((left, right) => right.changeCount - left.changeCount ||
        (left.code < right.code ? -1 : left.code > right.code ? 1 : 0) ||
        (left.source < right.source ? -1 : 1));
    const recorded = lessonReport(document, projectFileExists, raised);
    return { version: LESSONS_SCHEMA_VERSION, minChanges, lessons, uncoded, recorded,
      retirable: retirableLessons(document, projectFileExists, recorded) };
  }

  // The (up to three) review finding codes that recurred in at least
  // `minChanges` changes under `folder`, for the reviewer checklist.
  function recurringFindings(folder, minChanges = LESSONS_DEFAULT_MIN_CHANGES) {
    const prefix = String(folder || "").replace(/^\.?\//, "").replace(/\/+$/, "");
    const groups = new Map();
    for (const id of recordedChangeIds({ runtimeDir, evidenceDir, logsDir })) {
      let attempts = [];
      try { attempts = reviewAttemptRecords(id) || []; } catch { attempts = []; }
      for (const finding of attempts.flatMap((attempt) => Array.isArray(attempt?.findings) ? attempt.findings : [])) {
        if (!validCode(finding?.code) || finding.code === "other") continue;
        const path = String(finding.path || "").replace(/^\.?\//, "");
        if (prefix && path !== prefix && !path.startsWith(`${prefix}/`)) continue;
        const group = groups.get(finding.code) || new Set();
        group.add(id);
        groups.set(finding.code, group);
      }
    }
    return [...groups].filter(([, changes]) => changes.size >= minChanges)
      .map(([code, changes]) => ({ code, summary: REVIEW_FINDING_CODE_GUIDE[code] || code, changes: changes.size }))
      .sort((left, right) => right.changes - left.changes || (left.code < right.code ? -1 : 1)).slice(0, 3);
  }

  function showLessons(flags = {}) {
    const minChanges = minChangesValue(flags["min-changes"]);
    if (minChanges === null)
      fail(`lessons --min-changes must be an integer of at least ${LESSONS_MIN_CHANGES_FLOOR}`);
    const value = lessonsValue(minChanges);
    console.log(flags.pretty ? lessonsText(value) : JSON.stringify(value, null, 2));
    return value;
  }

  return { lessonsValue, showLessons, recurringFindings };
}
