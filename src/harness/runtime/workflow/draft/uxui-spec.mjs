// The project facts a change's UX/UI spec depends on, read at change start:
// which product UX documents exist (DESIGN.md, uxui.md, a design-system HTML),
// and which screens the change creates. A new screen is one a uiStates row
// marks `new: true`, or a literal page file a task names that the project does
// not have yet. For new screens the harness asks the user, once and only when
// not yet stated, which screen sizes to support and which style to follow;
// then the agent designs them as HTML with the design system and binds that
// design before the change starts.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { prototypeScreens } from "../prototype/prototype-binding.mjs";

const rows = (value) => Array.isArray(value) ? value.filter((row) => row && typeof row === "object") : [];
const text = (value) => typeof value === "string" ? value.trim() : "";
const filled = (value) => Array.isArray(value) ? value.some(filled) : value && typeof value === "object"
  ? Object.values(value).some(filled) : typeof value === "string" ? value.trim() !== "" : value != null;

const DOC_DIRS = ["", "docs", "design", "docs/design", "docs/ux"];
const DOC_FILE = /^(?:DESIGN\.md|uxui\.md|[\w.-]+\.uxui\.md|design-system[\w.-]*\.html?)$/i;

// Product-level UX documents at the usual places (not a repository walk).
export function projectDesignDocs(root) {
  const found = [];
  for (const dir of DOC_DIRS) {
    const path = join(root, dir);
    if (!existsSync(path)) continue;
    let entries = [];
    try { entries = readdirSync(path, { withFileTypes: true }); }
    catch { continue; }
    for (const entry of entries)
      if (entry.isFile() && DOC_FILE.test(entry.name)) found.push(dir ? `${dir}/${entry.name}` : entry.name);
  }
  return found.sort();
}

const hasDesignSystem = (docs) => docs.some((path) => /(^|\/)DESIGN\.md$|design-system[^/]*\.html?$/i.test(path));
const PAGE_FILE = /\.(?:html?|astro)$/i;
const ROUTED_FILE = /(?:^|\/)(?:pages|screens|views|routes|app)\/[^*?[{]*\.(?:tsx|jsx|vue|svelte)$/i;
const NOT_A_SCREEN = /(?:^|\/)(?:tests?|__tests__|spec|e2e|fixtures?|components)\/|\.(?:test|spec|stories)\.|(?:^|\/)(?:_layout|layout|_app|_document)\./i;

// The screens a change creates. `exists(path)` reports whether the project
// already has a root-relative file.
export function newScreens(draft, exists) {
  const names = new Map();
  for (const row of rows(draft?.uiStates))
    if (row.new === true && text(row.screen)) names.set(text(row.screen), { name: text(row.screen), source: "uiStates" });
  for (const task of rows(draft?.tasks)) {
    if (text(task.repository) && text(task.repository) !== "root") continue;
    for (const path of Array.isArray(task.paths) ? task.paths.map(text) : []) {
      if (!path || /[*?[{]/.test(path) || NOT_A_SCREEN.test(path)) continue;
      if (!PAGE_FILE.test(path) && !ROUTED_FILE.test(path)) continue;
      if (exists(path)) continue;
      const name = path.split("/").pop();
      if (![...names.values()].some((row) => row.path === path)) names.set(path, { name, source: "path", path });
    }
  }
  return [...names.values()];
}

const visualStated = (draft) => {
  const visual = draft?.visualDesign;
  return Boolean(visual && typeof visual === "object" && (filled(visual.reference) || filled(visual.style) ||
    filled(visual.references) || (filled(visual.colors) && filled(visual.typography) && filled(visual.spacing))));
};
const boundHtml = (draft) => prototypeScreens(draft?.prototypeSelection)
  .some((screen) => /\.html?$/i.test(text(screen.reference)));

// The user questions new screens owe, asked together in the intake round
// (empty once the draft states the answer or the project already decides it).
export function uxuiBriefQuestions(draft, { screens = [], designDocs = [] } = {}) {
  if (!screens.length) return [];
  const named = screens.map((screen) => screen.name).join(", ");
  const questions = [];
  if (!rows(draft?.responsive).some((row) => filled(row.viewport)))
    questions.push({
      key: "screen-sizes",
      question: `Which screen sizes should the new screen(s) ${named} be designed for? Record one responsive row per size.`,
      alternatives: ["Desktop 1440, tablet 768, and mobile 390", "Desktop 1440 and mobile 390", "Mobile 390 only",
        "Desktop 1440 only"],
      recommended: "Desktop 1440, tablet 768, and mobile 390"
    });
  if (!visualStated(draft) && !boundHtml(draft) && !hasDesignSystem(designDocs))
    questions.push({
      key: "visual-style",
      question: `Which style should the new screen(s) ${named} follow: mood and tone, brand colours, fonts, light or dark? ` +
        "Images or links of designs you like are welcome. Record it in visualDesign (style, references, and the " +
        "colours, typography, and spacing it implies).",
      alternatives: [], recommended: ""
    });
  return questions;
}

// The intake step for UI work: { questions, issues } (both empty without a
// root, which revisions and amendments that skip compiled checks pass).
export function uxuiIntake(draft, root) {
  if (!root) return { questions: [], issues: [] };
  const screens = newScreens(draft, (path) => existsSync(join(root, path)));
  const questions = uxuiBriefQuestions(draft, { screens, designDocs: screens.length ? projectDesignDocs(root) : [] });
  return { questions, issues: newScreenDesignIssues(draft, { screens, questions }) };
}

// New screens are designed before the change starts: an HTML screen built
// with the project's design system and bound in prototypeSelection. While the
// sizes or style are still being asked, the design waits for the answers.
export function newScreenDesignIssues(draft, { screens = [], questions = [] } = {}) {
  if (!screens.length || questions.length || boundHtml(draft)) return [];
  return [`new screen(s) ${screens.map((screen) => screen.name).join(", ")} need a screen design before the change ` +
    "starts: build it as HTML with the project's design system (ux-design skill, Phase 3-4: its tokens, the agreed " +
    "sizes and style, every state, realistic data) and bind the file in prototypeSelection (reference, or screens " +
    "with one file per screen)"];
}
