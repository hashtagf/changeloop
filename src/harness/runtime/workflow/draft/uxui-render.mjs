// A change's UX/UI spec (uxui.md): the uxui outline rows, each rendered once
// from its typed field or authored prose, numbered like proposal.md and
// design.md. Product-level documents (DESIGN.md, the project uxui.md, a
// design-system HTML) are named, never copied. For UI work the flow, screen,
// look, prototype, and copy rows render here and design.md leaves them out.
import { renderUserFlow } from "../validation/dev-document.mjs";
import { DESIGN_FIELDS, renderUiStatesBody } from "../validation/design-blueprints.mjs";
import { OUTLINE, numberSections, sectionHeading, uxuiDocument } from "../validation/outline-contract.mjs";
import { renderAccessibility, renderComponents } from "../validation/uxui-fields.mjs";
import {
  authoredProse, designLanguage, outlineRowsWithProse, renderPrototypeBody
} from "./draft-packet-render.mjs";

const list = (value) => Array.isArray(value) ? value : [];
const text = (value) => typeof value === "string" ? value.trim() : value == null ? "" : String(value);
const label = (language, en, th) => language === "th" ? th : en;
const join = (...parts) => parts.map((part) => text(part)).filter(Boolean).join("\n\n");
// A field module that opens with its own "### " title: the section heading names it already.
const untitled = (markdown) => text(markdown).replace(/^### [^\n]*\n+/, "");
const cell = (value) => text(Array.isArray(value) ? value.join(", ") : value).replace(/\|/g, "\\|").replace(/\n/g, " ") || "—";

// What each project document holds, so a reader knows where to look.
const DOC_ROLES = [
  { pattern: /(^|\/)DESIGN\.md$/i, en: "design system: tokens, components, states, and rules this change follows",
    th: "design system: token, component, สถานะ และกติกาที่ change นี้ใช้ตาม" },
  { pattern: /(^|\/)(?:[\w.-]+\.)?uxui\.md$/i, en: "product UX: personas, sitemap, journeys, and the screen inventory",
    th: "UX ของทั้งโปรดักต์: persona, sitemap, journey และรายการหน้าจอ" },
  { pattern: /design-system[^/]*\.html?$/i, en: "design system file: every component with its states",
    th: "ไฟล์ design system: component ทุกตัวพร้อมสถานะ" }
];

function projectDocs(paths, language) {
  return list(paths).map((path) => {
    const role = DOC_ROLES.find((row) => row.pattern.test(path));
    return `- \`${path}\`${role ? ` — ${label(language, role.en, role.th)}` : ""}`;
  }).join("\n");
}

// The screen inventory: one row per screen, then each screen's states.
function screenInventory(draft, language) {
  const screens = list(draft.uiStates).filter((row) => row && typeof row === "object");
  const sizes = list(draft.responsive).map((row) => text(row?.viewport)).filter(Boolean);
  const table = screens.length ? [
    `| ${[label(language, "Screen", "หน้าจอ"), label(language, "New or changed", "ใหม่หรือแก้"),
      label(language, "Purpose", "ใช้ทำอะไร"), label(language, "States", "สถานะ"),
      label(language, "Components", "Component"), label(language, "Sizes", "ขนาดจอ")].join(" | ")} |`,
    "|---|---|---|---|---|---|",
    ...screens.map((row) => `| ${[row.screen, row.new === true ? label(language, "new", "ใหม่") : row.new === false ? label(language, "changed", "แก้") : "",
      row.purpose, list(row.states).map((state) => typeof state === "object" ? state?.state : state),
      row.components, sizes].map(cell).join(" | ")} |`)
  ].join("\n") : "";
  const { accessibility, components, ...contract } = draft.ui && typeof draft.ui === "object" ? draft.ui : {};
  const ui = Object.keys(contract).length ? DESIGN_FIELDS.ui.render(contract, { language }) : "";
  return join(table, ui, renderUiStatesBody(draft.uiStates));
}

export function renderDraftUxui(draft) {
  if (!uxuiDocument(draft)) return "";
  const language = designLanguage(draft);
  const field = (key) => {
    const value = draft[key];
    if (value === undefined || value === null) return "";
    try { return DESIGN_FIELDS[key].render(value, { language }); }
    catch { return ""; }
  };
  const bodies = {
    projectDocs: () => projectDocs(draft._designDocs, language),
    userFlow: () => text(renderUserFlow(draft)).replace(/^## [^\n]*\n+/, ""),
    uiContract: () => screenInventory(draft, language),
    responsive: () => untitled(field("responsive")),
    designSystem: () => untitled(field("visualDesign")),
    components: () => renderComponents(draft.ui, { language }),
    prototype: () => renderPrototypeBody(draft.prototypeSelection),
    accessibility: () => renderAccessibility(draft.ui, { language })
  };
  // Prose written under a design.md heading of a row uxui.md carries moves here.
  const movedProse = Object.fromEntries(OUTLINE.uxui.map((row) => row.key)
    .filter((key) => typeof draft?.prose?.design?.[key] === "string").map((key) => [key, draft.prose.design[key]]));
  const view = Object.keys(movedProse).length
    ? { ...draft, prose: { ...draft.prose, uxui: { ...movedProse, ...(draft.prose?.uxui || {}) } } } : draft;
  const sections = [];
  for (const row of outlineRowsWithProse("uxui", view, { language })) {
    const render = bodies[row.key] || (DESIGN_FIELDS[row.key] ? () => field(row.key) : null);
    const body = [authoredProse(view, "uxui", row), render ? text(render()) : ""].filter(Boolean).join("\n\n");
    if (body) sections.push(`## ${sectionHeading(row, language)}\n\n${body}`);
  }
  if (!sections.length) return "";
  return numberSections(`# ${label(language, "UX/UI spec", "สเปก UX/UI")}\n\n${sections.join("\n\n")}\n`, "uxui");
}
