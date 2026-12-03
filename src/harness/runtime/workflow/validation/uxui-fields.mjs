// Optional typed fields of a change's UX/UI spec (uxui.md), drawn from the
// ux-design skill's uxui template: designObjective, personas,
// informationArchitecture, userJourney, inputValidation, and motion. Product-
// level UX facts (every persona, the whole sitemap, the design system) live in
// the project's DESIGN.md and uxui.md; these fields state what this change
// adds or relies on. Accessibility and components with their states extend the
// existing `ui` contract (ui.accessibility, ui.components[].states). A draft
// that omits them compiles exactly as before.
import { isObject } from "../../core/values.mjs";
import { objectList, present, requireFields, stringList, table, text } from "./field-helpers.mjs";

const label = (language, en, thai) => language === "th" ? thai : en;
const rowsOf = (value) => Array.isArray(value) ? value.filter(isObject) : [];
const list = (value) => (Array.isArray(value) ? value : value === undefined ? [] : [value]).map(text).filter(Boolean);
const joined = (value) => list(value).join(", ");

function coversIssue(row, path, issues) {
  if (row.covers !== undefined) stringList(row.covers, `${path}.covers`, issues, { nonEmpty: true });
}

// --- designObjective: "text" or { business, user, success } (UX §1) -------
const OBJECTIVE_KEYS = ["business", "user", "success"];
export function validateDesignObjective(value, path = "designObjective") {
  if (typeof value === "string") return value.trim() ? [] : [`${path} must not be empty`];
  if (!isObject(value)) return [`${path} must be text or an object`];
  return OBJECTIVE_KEYS.some((key) => present(value[key])) ? []
    : [`${path} needs business, user, or success`];
}
export function renderDesignObjective(value, { language } = /** @type {{ language?: string }} */ ({})) {
  if (typeof value === "string") return value.trim();
  if (!isObject(value)) return "";
  return [["business", "Business goal", "เป้าหมายทางธุรกิจ"], ["user", "User goal", "เป้าหมายของผู้ใช้"],
    ["success", "Success measure", "ตัววัดความสำเร็จ"]].filter(([key]) => present(value[key]))
    .map(([key, en, thai]) => `- **${label(language, en, thai)}:** ${text(value[key])}`).join("\n");
}

// --- personas: [{ name, goal, pain, context, device, basis }] (UX §2) -----
// `basis` says whether a persona comes from [Data] or is an [Assumption].
export function validatePersonas(value, path = "personas") {
  const issues = [];
  for (const [row, at] of objectList(value, path, issues)) requireFields(row, at, ["name", "goal"], issues);
  return issues;
}
export function renderPersonas(value, { language } = /** @type {{ language?: string }} */ ({})) {
  const rows = rowsOf(value);
  if (!rows.length) return "";
  return table([label(language, "Persona", "Persona"), label(language, "Goal", "เป้าหมาย"),
    label(language, "Pain point", "Pain point"), label(language, "Context and device", "บริบทและอุปกรณ์"),
    label(language, "Basis", "ที่มา")],
  rows.map((row) => [row.name, row.goal, row.pain, [row.context, row.device].map(text).filter(Boolean).join("; "),
    row.basis]));
}

// --- informationArchitecture: { placement, menu, sitemap } (UX §3) --------
// Where the change's screens sit: the menu path, and a sitemap (Mermaid or a
// tree) when the change adds or moves screens.
export function validateInformationArchitecture(value, path = "informationArchitecture") {
  if (typeof value === "string") return value.trim() ? [] : [`${path} must not be empty`];
  if (!isObject(value)) return [`${path} must be text or an object`];
  return ["placement", "menu", "sitemap"].some((key) => present(value[key])) ? []
    : [`${path} needs placement, menu, or sitemap`];
}
export function renderInformationArchitecture(value, { language } = /** @type {{ language?: string }} */ ({})) {
  if (typeof value === "string") return value.trim();
  if (!isObject(value)) return "";
  const facts = [["placement", "Where it sits", "ตำแหน่ง"], ["menu", "Menu path", "เส้นทางเมนู"]]
    .filter(([key]) => present(value[key]))
    .map(([key, en, thai]) => `- **${label(language, en, thai)}:** ${Array.isArray(value[key]) ? list(value[key]).join(" > ") : text(value[key])}`);
  const sitemap = text(value.sitemap);
  const diagram = !sitemap ? "" : /^(?:flowchart|graph|mindmap)\b/.test(sitemap)
    ? `\`\`\`mermaid\n${sitemap}\n\`\`\`` : `\`\`\`text\n${sitemap}\n\`\`\``;
  return [facts.join("\n"), diagram].filter(Boolean).join("\n\n");
}

// --- userJourney: [{ persona, stage, action, thought, emotion, pain, opportunity }] (UX §5)
export function validateUserJourney(value, path = "userJourney") {
  const issues = [];
  for (const [row, at] of objectList(value, path, issues)) requireFields(row, at, ["stage", "action"], issues);
  return issues;
}
export function renderUserJourney(value, { language } = /** @type {{ language?: string }} */ ({})) {
  const rows = rowsOf(value);
  if (!rows.length) return "";
  const columns = [["persona", "Persona", "Persona"], ["stage", "Stage", "ขั้น"], ["action", "Action", "สิ่งที่ทำ"],
    ["thought", "Thinks", "สิ่งที่คิด"], ["emotion", "Feels", "ความรู้สึก"], ["pain", "Pain point", "Pain point"],
    ["opportunity", "Opportunity", "โอกาส"]].filter(([key]) => rows.some((row) => present(row[key])));
  return table(columns.map(([, en, thai]) => label(language, en, thai)), rows.map((row) => columns.map(([key]) => row[key])));
}

// --- inputValidation: [{ field, rule, when, message, covers }] -------------
// What each input accepts, when it is checked (input, blur, submit), and the
// message the user sees. An empty list states that the change has no input.
const VALIDATION_WHEN = ["input", "change", "blur", "submit"];
export function validateInputValidation(value, path = "inputValidation") {
  const issues = [];
  for (const [row, at] of objectList(value, path, issues)) {
    requireFields(row, at, ["field", "rule", "when"], issues);
    if (present(row.when) && !list(row.when).every((when) => VALIDATION_WHEN.includes(when.toLowerCase())))
      issues.push(`${at}.when must be ${VALIDATION_WHEN.join("|")}`);
    coversIssue(row, at, issues);
  }
  return issues;
}
export function renderInputValidation(value, { language } = /** @type {{ language?: string }} */ ({})) {
  if (!Array.isArray(value)) return "";
  const rows = rowsOf(value);
  if (!rows.length) return label(language, "The change has no user input to validate.", "change นี้ไม่มีช่องให้ผู้ใช้กรอก");
  return table([label(language, "Field", "ช่อง"), label(language, "Rule", "กฎ"), label(language, "Checked on", "ตรวจเมื่อ"),
    label(language, "Message", "ข้อความ"), label(language, "Covered by", "พิสูจน์โดย")],
  rows.map((row) => [row.field, row.rule, joined(row.when), row.message, joined(row.covers)]));
}

// --- motion: [{ element, trigger, duration, easing, reducedMotion }] -------
// One row per animation; `reducedMotion` says what happens under
// prefers-reduced-motion. An empty list states that the change adds none.
export function validateMotion(value, path = "motion") {
  const issues = [];
  for (const [row, at] of objectList(value, path, issues)) requireFields(row, at, ["element", "trigger", "duration"], issues);
  return issues;
}
export function renderMotion(value, { language } = /** @type {{ language?: string }} */ ({})) {
  if (!Array.isArray(value)) return "";
  const rows = rowsOf(value);
  if (!rows.length) return label(language, "The change adds no animation.", "change นี้ไม่เพิ่ม animation");
  return table([label(language, "Element", "องค์ประกอบ"), label(language, "Trigger", "เกิดเมื่อ"),
    label(language, "Duration", "ระยะเวลา"), label(language, "Easing", "Easing"),
    label(language, "Reduced motion", "เมื่อลดการเคลื่อนไหว")],
  rows.map((row) => [row.element, row.trigger, row.duration, row.easing, row.reducedMotion]));
}

export const UXUI_FIELDS = Object.freeze({
  designObjective: Object.freeze({ validate: validateDesignObjective, render: renderDesignObjective }),
  personas: Object.freeze({ validate: validatePersonas, render: renderPersonas }),
  informationArchitecture: Object.freeze({ validate: validateInformationArchitecture, render: renderInformationArchitecture }),
  userJourney: Object.freeze({ validate: validateUserJourney, render: renderUserJourney }),
  inputValidation: Object.freeze({ validate: validateInputValidation, render: renderInputValidation }),
  motion: Object.freeze({ validate: validateMotion, render: renderMotion })
});

// --- ui.accessibility and ui.components as their own uxui.md sections ------

export function renderAccessibility(ui, { language } = /** @type {{ language?: string }} */ ({})) {
  const value = ui?.accessibility;
  if (!present(value)) return "";
  if (!isObject(value)) return text(value);
  const rows = rowsOf(value.rows);
  return [
    present(value.standard) ? `- **${label(language, "Standard", "มาตรฐาน")}:** ${text(value.standard)}` : "",
    rows.length ? table([label(language, "Criterion", "เกณฑ์"), label(language, "Kind", "ชนิด"),
      label(language, "How", "ทำอย่างไร"), label(language, "Check", "ตรวจด้วย")],
    rows.map((row) => [row.criterion, row.kind, row.how, row.check])) : "",
    list(value.untested).length ? `- **${label(language, "Not yet tested with", "ยังไม่ได้ทดสอบกับ")}:** ${joined(value.untested)}` : ""
  ].filter(Boolean).join("\n\n");
}

export function renderComponents(ui, { language } = /** @type {{ language?: string }} */ ({})) {
  const rows = rowsOf(ui?.components);
  if (!rows.length) return "";
  return table([label(language, "Component", "Component"), label(language, "Change", "การเปลี่ยน"),
    label(language, "States", "สถานะ"), label(language, "Variants", "รูปแบบ"), label(language, "Source", "ที่มา")],
  rows.map((row) => [row.name, row.change, joined(row.states), joined(row.variants), row.source]));
}
