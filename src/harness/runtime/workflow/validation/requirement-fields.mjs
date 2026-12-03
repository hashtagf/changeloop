// Optional typed requirement fields drawn from the PRD and UX/UI templates:
// businessRules, stateModel, permissions, microcopy, flows, kpi, visualDesign,
// responsive. A project
// without a PRD.md or uxui.md states them in the draft; a draft that omits
// them compiles exactly as before (every render is empty for an absent field).
// Each row points at the requirement keys whose scenarios prove it (`covers`).
// The catalog in requirement-completeness.mjs decides when a field is owed;
// this module only checks shape and renders.
import { isObject } from "../../core/values.mjs";
import {
  objectList, present, requireFields, stringList, table, text
} from "./field-helpers.mjs";

const th = (language) => language === "th";
const label = (language, en, thai) => th(language) ? thai : en;

function uniqueKeys(rows, issues) {
  const seen = new Set();
  for (const [row, path] of rows) {
    const key = text(row.key);
    if (!key) continue;
    if (seen.has(key)) issues.push(`${path}.key '${key}' is duplicated`);
    seen.add(key);
  }
}

function coversIssue(row, path, issues) {
  if (row.covers === undefined) return;
  stringList(row.covers, `${path}.covers`, issues, { nonEmpty: true });
}

const rowsOf = (value) => Array.isArray(value) ? value.filter(isObject) : [];
const names = (value) => (Array.isArray(value) ? value : value === undefined ? [] : [value]).map(text).filter(Boolean);

// --- businessRules: [{ key, rule, covers }] -------------------------------
export function validateBusinessRules(value, path = "businessRules") {
  const issues = [];
  const rows = objectList(value, path, issues);
  for (const [row, at] of rows) { requireFields(row, at, ["key", "rule"], issues); coversIssue(row, at, issues); }
  uniqueKeys(rows, issues);
  return issues;
}
export function renderBusinessRules(value, { language } = /** @type {{ language?: string }} */ ({})) {
  const rows = rowsOf(value);
  if (!rows.length) return "";
  return table([label(language, "Rule", "กฎ"), label(language, "Statement", "ข้อความของกฎ"),
    label(language, "Covered by", "พิสูจน์โดย")],
  rows.map((row) => [row.key, row.rule, names(row.covers).join(", ")]));
}

// --- stateModel: { entity, states, transitions, forbidden, covers } -------
export function validateStateModel(value, path = "stateModel") {
  if (value === undefined || value === null) return [];
  if (!isObject(value)) return [`${path} must be an object`];
  const issues = [];
  requireFields(value, path, ["entity"], issues);
  stringList(value.states, `${path}.states`, issues, { nonEmpty: true });
  const states = new Set(names(value.states));
  for (const [list, field] of [[value.transitions, "transitions"], [value.forbidden, "forbidden"]]) {
    for (const [row, at] of objectList(list, `${path}.${field}`, issues)) {
      requireFields(row, at, ["from", "to"], issues);
      for (const end of ["from", "to"])
        if (present(row[end]) && states.size && !states.has(text(row[end])))
          issues.push(`${at}.${end} '${text(row[end])}' is not listed in ${path}.states`);
    }
  }
  coversIssue(value, path, issues);
  return issues;
}
export function renderStateModel(value, { language } = /** @type {{ language?: string }} */ ({})) {
  if (!isObject(value) || !present(value)) return "";
  const parts = [`**${label(language, "Entity", "เอนทิตี")}:** ${text(value.entity)}`,
    `**${label(language, "States", "สถานะ")}:** ${names(value.states).join(", ")}`];
  const transitions = rowsOf(value.transitions);
  if (transitions.length)
    parts.push(table([label(language, "From", "จาก"), label(language, "To", "ไป"), label(language, "When", "เมื่อ")],
      transitions.map((row) => [row.from, row.to, row.when])));
  const forbidden = rowsOf(value.forbidden);
  if (forbidden.length)
    parts.push(`**${label(language, "Forbidden transitions", "การเปลี่ยนสถานะที่ห้าม")}:**\n\n` +
      table([label(language, "From", "จาก"), label(language, "To", "ไป"), label(language, "Why", "เหตุผล")],
        forbidden.map((row) => [row.from, row.to, row.why])));
  if (names(value.covers).length)
    parts.push(`**${label(language, "Covered by", "พิสูจน์โดย")}:** ${names(value.covers).join(", ")}`);
  return parts.join("\n\n");
}

// --- permissions: [{ action, allow, deny, covers }] -----------------------
export function validatePermissions(value, path = "permissions") {
  const issues = [];
  for (const [row, at] of objectList(value, path, issues)) {
    requireFields(row, at, ["action"], issues);
    if (!present(row.allow) && !present(row.deny)) issues.push(`${at} needs allow or deny roles`);
    for (const field of ["allow", "deny"]) stringList(row[field], `${at}.${field}`, issues);
    coversIssue(row, at, issues);
  }
  return issues;
}
export function renderPermissions(value, { language } = /** @type {{ language?: string }} */ ({})) {
  const rows = rowsOf(value);
  if (!rows.length) return "";
  return table([label(language, "Action", "การกระทำ"), label(language, "Allowed", "อนุญาต"),
    label(language, "Denied", "ไม่อนุญาต"), label(language, "Covered by", "พิสูจน์โดย")],
  rows.map((row) => [row.action, names(row.allow).join(", "), names(row.deny).join(", "), names(row.covers).join(", ")]));
}

// --- microcopy: [{ key, kind, where, text, covers }] ----------------------
export const MICROCOPY_KINDS = Object.freeze(["error", "empty", "confirm", "success", "label", "hint"]);
export function validateMicrocopy(value, path = "microcopy") {
  const issues = [];
  const rows = objectList(value, path, issues);
  for (const [row, at] of rows) {
    requireFields(row, at, ["key", "kind", "text"], issues);
    if (present(row.kind) && !MICROCOPY_KINDS.includes(text(row.kind).toLowerCase()))
      issues.push(`${at}.kind must be one of: ${MICROCOPY_KINDS.join("|")}`);
    coversIssue(row, at, issues);
  }
  uniqueKeys(rows, issues);
  return issues;
}
export function renderMicrocopy(value, { language } = /** @type {{ language?: string }} */ ({})) {
  const rows = rowsOf(value);
  if (!rows.length) return "";
  return table([label(language, "ID", "รหัส"), label(language, "Kind", "ชนิด"), label(language, "Where", "ที่ไหน"),
    label(language, "Text", "ข้อความ"), label(language, "Covered by", "พิสูจน์โดย")],
  rows.map((row) => [row.key, row.kind, row.where, row.text, names(row.covers).join(", ")]));
}

// --- flows: [{ key, name, entry, steps, errorPath, covers }] --------------
export function validateFlows(value, path = "flows") {
  const issues = [];
  const rows = objectList(value, path, issues);
  for (const [row, at] of rows) {
    requireFields(row, at, ["key", "name"], issues);
    stringList(row.steps, `${at}.steps`, issues, { nonEmpty: true });
    stringList(row.errorPath, `${at}.errorPath`, issues);
    coversIssue(row, at, issues);
  }
  uniqueKeys(rows, issues);
  return issues;
}
export function renderFlows(value, { language } = /** @type {{ language?: string }} */ ({})) {
  const rows = rowsOf(value);
  return rows.map((row) => {
    const lines = [`### ${text(row.name) || text(row.key)}`];
    if (present(row.entry)) lines.push(`**${label(language, "Reached from", "เข้าถึงจาก")}:** ${text(row.entry)}`);
    lines.push(names(row.steps).map((step, index) => `${index + 1}. ${step}`).join("\n"));
    if (names(row.errorPath).length)
      lines.push(`**${label(language, "Error path", "เส้นทางเมื่อผิดพลาด")}:**\n${names(row.errorPath).map((step) => `- ${step}`).join("\n")}`);
    if (names(row.covers).length)
      lines.push(`**${label(language, "Covered by", "พิสูจน์โดย")}:** ${names(row.covers).join(", ")}`);
    return lines.filter(Boolean).join("\n\n");
  }).join("\n\n");
}

// --- kpi: [{ key, metric, target, measure, guardrail, covers }] -----------
export function validateKpi(value, path = "kpi") {
  const issues = [];
  const rows = objectList(value, path, issues);
  for (const [row, at] of rows) { requireFields(row, at, ["key", "metric", "target", "measure"], issues); coversIssue(row, at, issues); }
  uniqueKeys(rows, issues);
  return issues;
}
export function renderKpi(value, { language } = /** @type {{ language?: string }} */ ({})) {
  const rows = rowsOf(value);
  if (!rows.length) return "";
  return table([label(language, "KPI", "KPI"), label(language, "Metric", "ตัวชี้วัด"), label(language, "Target", "เป้า"),
    label(language, "How measured", "วิธีวัด"), label(language, "Guardrail", "Guardrail"),
    label(language, "Covered by", "พิสูจน์โดย")],
  rows.map((row) => [row.key, row.metric, row.target, row.measure, row.guardrail, names(row.covers).join(", ")]));
}

// --- visualDesign: { reference, theme, style, references, colors: [{ token, value, use }], typography, spacing } --
// How the screen looks (UX §9 Design Rules): the design system or prototype it
// follows, or the colours, type, and spacing it uses; `style` is the mood the
// user asked for and `references` the images or links they gave.
const VISUAL_KEYS = ["reference", "theme", "colors", "typography", "spacing", "style", "references"];
export function validateVisualDesign(value, path = "visualDesign") {
  if (value === undefined || value === null) return [];
  if (!isObject(value)) return [`${path} must be an object`];
  const issues = [];
  if (!VISUAL_KEYS.some((key) => present(value[key])))
    issues.push(`${path} needs reference (a design system or prototype file) or colors, typography, and spacing`);
  for (const key of ["reference", "theme", "typography", "spacing", "style"])
    if (value[key] !== undefined && typeof value[key] !== "string") issues.push(`${path}.${key} must be text`);
  if (value.references !== undefined) stringList(value.references, `${path}.references`, issues);
  if (value.colors !== undefined)
    for (const [row, at] of objectList(value.colors, `${path}.colors`, issues)) requireFields(row, at, ["token", "value"], issues);
  return issues;
}
export function renderVisualDesign(value, { language } = /** @type {{ language?: string }} */ ({})) {
  if (!isObject(value) || !VISUAL_KEYS.some((key) => present(value[key]))) return "";
  const lines = [`### ${label(language, "Visual design", "หน้าตา")}`];
  const facts = [["reference", "Follows", "ใช้ตาม"], ["style", "Style", "สไตล์"], ["theme", "Theme", "ธีม"],
    ["typography", "Typography", "ตัวอักษร"], ["spacing", "Spacing", "ระยะห่าง"]].filter(([key]) => present(value[key]))
    .map(([key, en, thai]) => `- **${label(language, en, thai)}:** ${key === "reference" ? `\`${text(value[key])}\`` : text(value[key])}`);
  if (names(value.references).length)
    facts.push(`- **${label(language, "Style references", "ตัวอย่างสไตล์ที่ให้มา")}:** ${names(value.references).join(", ")}`);
  if (facts.length) lines.push(facts.join("\n"));
  const colors = rowsOf(value.colors);
  if (colors.length) lines.push(table([label(language, "Colour", "สี"), label(language, "Value", "ค่า"), label(language, "Used for", "ใช้กับ")],
    colors.map((row) => [row.token, row.value, row.use])));
  return lines.join("\n\n");
}

// --- responsive: [{ viewport, width, layout }] ----------------------------
// The screen sizes the change supports and the layout at each (UX §7).
export function validateResponsive(value, path = "responsive") {
  const issues = [];
  for (const [row, at] of objectList(value, path, issues)) requireFields(row, at, ["viewport", "layout"], issues);
  return issues;
}
export function renderResponsive(value, { language } = /** @type {{ language?: string }} */ ({})) {
  const rows = rowsOf(value);
  if (!rows.length) return "";
  return `### ${label(language, "Screen sizes", "ขนาดหน้าจอ")}\n\n` +
    table([label(language, "Screen", "หน้าจอ"), label(language, "Width", "ความกว้าง"), label(language, "Layout", "การจัดวาง")],
      rows.map((row) => [row.viewport, row.width, row.layout]));
}

// --- pains: [{ pain, who, evidence }] (PRD §3) ----------------------------
// Who has which problem today, and what shows it: `[Data]` observed or
// `[Assumption]` guessed.
export function validatePains(value, path = "pains") {
  const issues = [];
  for (const [row, at] of objectList(value, path, issues)) requireFields(row, at, ["pain", "who"], issues);
  return issues;
}
export function renderPains(value, { language } = /** @type {{ language?: string }} */ ({})) {
  const rows = rowsOf(value);
  if (!rows.length) return "";
  return table([label(language, "Pain", "ปัญหา"), label(language, "Who", "ใครเจอ"), label(language, "Evidence", "หลักฐาน")],
    rows.map((row) => [row.pain, row.who, row.evidence]));
}

// --- solution: "text" or ["deliverable", ...] (PRD §4) --------------------
export function validateSolution(value, path = "solution") {
  if (value === undefined || value === null) return [];
  if (typeof value === "string") return value.trim() ? [] : [`${path} must not be empty`];
  const issues = [];
  stringList(value, path, issues, { nonEmpty: true });
  return issues;
}
export function renderSolution(value) {
  if (typeof value === "string") return value.trim();
  return names(value).map((item) => `- ${item}`).join("\n");
}

// Details the existing tables do not show: nfr target, dataModel personal, failureMatrix userSees.
// Open questions (with owner and affects) stay in the proposal only: design.md
// never lists them, so drafts that already name an owner render unchanged. Renders
// only the rows that carry a new subfield, so an unused draft adds nothing.
export function renderRequirementDetails(draft, { language } = /** @type {{ language?: string }} */ ({})) {
  const parts = [];
  const nfr = rowsOf(draft?.nfr).filter((row) => present(row.target));
  if (nfr.length)
    parts.push(`**${label(language, "Quality targets", "เป้าคุณภาพ")}:**\n\n` +
      table([label(language, "ID", "รหัส"), label(language, "Target", "เป้า"), label(language, "How measured", "วิธีวัด")],
        nfr.map((row) => [row.key, row.target, row.measure])));
  const model = draft?.dataModel;
  const entities = Array.isArray(model) ? model : Array.isArray(model?.entities) ? model.entities : [];
  // Retention already renders in the data model table; only the flag is new.
  const data = rowsOf(entities).filter((row) => row.personal !== undefined);
  if (data.length)
    parts.push(`**${label(language, "Personal data", "ข้อมูลส่วนบุคคล")}:**\n\n` +
      table([label(language, "Entity", "เอนทิตี"), label(language, "Personal", "ข้อมูลส่วนบุคคล")],
        data.map((row) => [row.entity ?? row.name, row.personal === true ? "yes" : row.personal === false ? "no" : row.personal])));
  return parts.join("\n\n");
}

export const REQUIREMENT_FIELDS = Object.freeze({
  businessRules: Object.freeze({ validate: validateBusinessRules, render: renderBusinessRules }),
  stateModel: Object.freeze({ validate: validateStateModel, render: renderStateModel }),
  permissions: Object.freeze({ validate: validatePermissions, render: renderPermissions }),
  microcopy: Object.freeze({ validate: validateMicrocopy, render: renderMicrocopy }),
  flows: Object.freeze({ validate: validateFlows, render: renderFlows }),
  kpi: Object.freeze({ validate: validateKpi, render: renderKpi }),
  visualDesign: Object.freeze({ validate: validateVisualDesign, render: renderVisualDesign }),
  pains: Object.freeze({ validate: validatePains, render: renderPains }),
  solution: Object.freeze({ validate: validateSolution, render: renderSolution }),
  responsive: Object.freeze({ validate: validateResponsive, render: renderResponsive })
});
