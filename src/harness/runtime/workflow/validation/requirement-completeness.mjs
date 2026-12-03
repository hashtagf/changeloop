// Requirement completeness: the PRD template (18 sections) and the UX/UI
// template (screens, sizes, and design rules included) read as a checklist of what a change's requirements owe, so a
// project without PRD.md or uxui.md still drafts complete OpenSpec. Each item
// applies from typed draft data only (declared workType, riskSignals, impact,
// task paths, and an optional risk level); it never reads prose. It is
// advisory: nothing here refuses a draft or blocks Build. An item that needs
// a level the caller cannot supply is `undetermined`, never counted as
// satisfied and never as missing.
//
// Source of each id: PRD §n / UX §n in src/skills/prd/references/prd-template.md
// and src/skills/ux-design/references/uxui-template.md.
import { classifyChangeRisk } from "../../core/risk-level.mjs";

const rows = (value) => Array.isArray(value) ? value.filter((row) => row && typeof row === "object" && !Array.isArray(row)) : [];
const str = (value) => typeof value === "string" ? value.trim() : value == null ? "" : JSON.stringify(value);
const filled = (value) => Array.isArray(value) ? value.some(filled)
  : value && typeof value === "object" ? Object.values(value).some(filled)
    : typeof value === "boolean" || typeof value === "number" ? true : str(value) !== "";
const lower = (list) => (Array.isArray(list) ? list : []).map((item) => str(item).toLowerCase()).filter(Boolean);

// The advisory L1–L5 level (max of the REVIEW.md path level and the draft's
// impact/riskSignals) decides which level-gated items a draft owes.
// Pass `table` (REVIEW.md text) for the path level; without it the draft decides.

const UI_PATH = /\.(?:tsx|jsx|vue|svelte|html|css|scss|sass|less)$|(?:^|\/)(?:components|pages|screens|views|templates)\//i;

export function taskPaths(draft) {
  return rows(draft?.tasks).flatMap((task) => Array.isArray(task.paths) ? task.paths.map(str) : []).filter(Boolean);
}

// `projectDocs`: the product UX documents the project has (DESIGN.md,
// uxui.md, a design-system HTML); a change relies on them instead of
// restating personas, the sitemap, journeys, or the design system.
function facts(draft, level, projectDocs = []) {
  const types = lower(draft?.workType);
  const docs = Array.isArray(projectDocs) ? projectDocs.map(str) : [];
  const signals = lower(draft?.riskSignals);
  const paths = taskPaths(draft);
  const rank = typeof level === "string" && /^L[1-5]$/.test(level) ? Number(level[1]) : null;
  return {
    types, signals, rank,
    impact: str(draft?.impact).toLowerCase(),
    feature: types.includes("feature"),
    productUx: docs.some((path) => /(?:^|\/)(?:[\w.-]+\.)?uxui\.md$/i.test(path)) || filled(draft?.productHandoff?.uxui),
    designSystem: docs.some((path) => /(?:^|\/)DESIGN\.md$|design-system[^/]*\.html?$/i.test(path)),
    ui: types.includes("ui") || signals.includes("user-interface") || paths.some((path) => UI_PATH.test(path)),
    type: (...names) => names.some((name) => types.includes(name)),
    signal: (...names) => names.some((name) => signals.includes(name))
  };
}

const requirementKeys = (draft) => rows(draft?.requirements).map((row) => str(row.key)).filter(Boolean);
const scenarioKinds = (draft) => new Set(rows(draft?.requirements)
  .flatMap((row) => rows(row.scenarios)).map((row) => str(row.kind).toLowerCase()));
const covers = (row) => Array.isArray(row?.covers) && row.covers.some(filled);
const all = (list, test) => list.length > 0 && list.every(test);

function dataEntities(draft) {
  const model = draft?.dataModel;
  return rows(Array.isArray(model) ? model : model?.entities);
}

// Item: { id, source, ask, field, required(facts) -> true|false|"level", satisfied(draft, facts) -> boolean,
//         example(key) -> JSON to copy }
// `required` returns "level" when only a risk level could decide it and none is known.
// Feature work owes every item at every level; other work owes the
// level-gated ones from L3, or by a signal that makes them relevant.
const level3 = (f, ...others) => others.some(Boolean) || f.feature ? true : f.rank === null ? "level" : f.rank >= 3;
const prose = (draft, document, key) => typeof draft?.prose?.[document]?.[key] === "string" && draft.prose[document][key].trim() !== "";

export const REQUIREMENT_ITEMS = Object.freeze([
  {
    id: "goal-kpi", source: "PRD §1 / UX §1", field: "kpi",
    ask: "a measurable goal: a KPI with a comparable target and how it is measured",
    required: (f) => level3(f, f.type("experiment")),
    satisfied: (draft) => all(rows(draft.kpi), (row) => filled(row.target) && filled(row.measure) && covers(row)),
    example: (key) => ({ kpi: [{ key: "KPI-01", metric: "Checkout completion", target: ">= 2.5%",
      measure: "Analytics event checkout_done / sessions, weekly", guardrail: "Refund rate does not rise", covers: [key] }] })
  },
  {
    id: "pain-points", source: "PRD §3", field: "pains",
    ask: "who has which problem today and what shows it ([Data] observed or [Assumption])",
    required: (f) => f.feature,
    satisfied: (draft) => prose(draft, "proposal", "pains") || all(rows(draft.pains), (row) => filled(row.pain) && filled(row.who)),
    example: () => ({ pains: [{ pain: "Orders are retyped by hand", who: "Store staff", evidence: "[Data] 40 tickets a week" }] })
  },
  {
    id: "solution", source: "PRD §4", field: "solution",
    ask: "the solution and what it delivers",
    required: (f) => f.feature,
    satisfied: (draft) => prose(draft, "proposal", "solution") || filled(draft.solution),
    example: () => ({ solution: ["An import screen that reads the supplier file", "A summary of the imported orders"] })
  },
  {
    id: "stories", source: "PRD §5", field: "userStories",
    ask: "who the user is and the priority of each story",
    required: (f) => f.type("feature", "ui"),
    satisfied: (draft) => all(rows(draft.userStories), (row) => filled(row.priority) && filled(row.asA ?? row.as)),
    example: (key) => ({ userStories: [{ priority: "P1", asA: "a named persona", iWant: "the outcome",
      soThat: "the benefit", covers: [key] }] })
  },
  {
    id: "acceptance-failure", source: "PRD §6",
    ask: "failure scenarios (and boundary scenarios for input) next to the success scenario",
    required: (f) => f.impact === "high" || f.feature || f.signal("input-domain", "financial") ? true
      : f.rank === null ? false : f.rank >= 3,
    satisfied: (draft, f) => {
      const kinds = scenarioKinds(draft);
      return kinds.has("failure") && (!f.signal("input-domain") || kinds.has("boundary"));
    },
    example: (key) => ({ requirements: [{ key, scenarios: [
      { name: "Rejected input", kind: "failure", when: "The input is invalid", then: "The user sees the rejection reason",
        recovery: "The user corrects the input and retries" },
      { name: "Limit value", kind: "boundary", when: "The input is exactly at the maximum", then: "It is accepted" }] }] })
  },
  {
    id: "glossary", source: "PRD §7", field: "domainLanguage",
    ask: "the terms of the domain and the words not to mix with them",
    required: (f) => level3(f),
    satisfied: (draft) => all(rows(draft.domainLanguage), (row) => filled(row.term) && filled(row.avoid)),
    example: () => ({ domainLanguage: [{ term: "Order", meaning: "A confirmed purchase", avoid: "Cart, Basket" }] })
  },
  {
    id: "business-rules", source: "PRD §8", field: "businessRules",
    ask: "each business rule as a keyed row that a scenario proves",
    required: (f) => level3(f, f.signal("financial", "input-domain")),
    satisfied: (draft) => all(rows(draft.businessRules), (row) => filled(row.key) && filled(row.rule) && covers(row)),
    example: (key) => ({ businessRules: [{ key: "BR-01", rule: "A refund never exceeds the amount paid", covers: [key] }] })
  },
  {
    id: "state-model", source: "PRD §9", field: "stateModel",
    ask: "the states of the stored entity, its allowed transitions, and the forbidden ones",
    required: (f) => f.signal("persisted-data-change"),
    satisfied: (draft) => {
      const model = draft.stateModel;
      return Boolean(model) && filled(model.states) && filled(model.transitions) && covers(model);
    },
    example: (key) => ({ stateModel: { entity: "Order", states: ["pending", "paid", "refunded"],
      transitions: [{ from: "pending", to: "paid", when: "Payment confirmed" }, { from: "paid", to: "refunded", when: "Refund approved" }],
      forbidden: [{ from: "refunded", to: "paid", why: "A refund is final" }], covers: [key] } })
  },
  {
    id: "nfr-measured", source: "PRD §11", field: "nfr",
    ask: "quality requirements with a target number and how it is measured",
    required: (f) => level3(f, f.signal("performance-slo"), f.type("performance")),
    satisfied: (draft) => all(rows(draft.nfr), (row) => filled(row.target) && filled(row.measure)),
    example: () => ({ nfr: [{ key: "search-latency", characteristic: "time behaviour", stimulus: "100 requests per second",
      response: "Results returned", measure: "p95 latency from the load test", target: "p95 < 200ms" }] })
  },
  {
    id: "data-privacy", source: "PRD §15", field: "dataModel",
    ask: "for each stored entity whether it holds personal data, and its retention",
    required: (f) => f.signal("persisted-data-change") || f.type("data", "privacy"),
    satisfied: (draft) => {
      return all(dataEntities(draft), (row) => row.personal === false || (filled(row.personal) && filled(row.retention))) ||
        filled(draft.privacyAssessment);
    },
    example: () => ({ dataModel: [{ entity: "Customer", fields: ["id", "email"], migration: "Add table customers",
      personal: true, retention: "Account life + 30 days" }] })
  },
  {
    id: "permission-matrix", source: "PRD §15 / UX §4", field: "permissions",
    ask: "who may do each action (allow and deny roles), proven by a scenario",
    required: (f) => f.signal("access-control"),
    satisfied: (draft) => all(rows(draft.permissions), (row) =>
      filled(row.action) && (filled(row.allow) || filled(row.deny)) && covers(row)),
    example: (key) => ({ permissions: [{ action: "Approve refund", allow: ["manager"], deny: ["agent", "guest"], covers: [key] }] })
  },
  {
    id: "error-messages", source: "PRD §17", field: "failureMatrix",
    ask: "what the user sees for each failure",
    required: (f) => f.ui || f.type("api"),
    satisfied: (draft) => rows(draft.failureMatrix).some((row) => filled(row.userSees)) ||
      rows(draft.microcopy).some((row) => str(row.kind).toLowerCase() === "error"),
    example: () => ({ failureMatrix: [{ failure: "Payment declined", userSees: "Payment failed. Try another card.",
      recovery: "Retry with another method" }] })
  },
  {
    id: "open-questions", source: "PRD §18 / UX §12", field: "openQuestions",
    ask: "each open question with who answers and what it affects (or openQuestions: [] when none)",
    required: (f) => f.impact === "high" ? true : level3(f),
    satisfied: (draft) => Array.isArray(draft.openQuestions) &&
      draft.openQuestions.every((row) => row && typeof row === "object" && filled(row.owner) && filled(row.affects)),
    example: (key) => ({ openQuestions: [{ question: "Is partial refund in scope?", owner: "product owner", affects: [key] }] })
  },
  {
    id: "ui-states", source: "UX §7", field: "uiStates",
    ask: "empty, loading, error, and success states for each screen (and no-permission when access is restricted)",
    required: (f) => f.ui,
    satisfied: (draft, f) => all(rows(draft.uiStates), (row) => {
      const states = new Set(rows(row.states).map((state) => str(state.state).toLowerCase()));
      const need = ["empty", "loading", "error", "success", ...(f.signal("access-control") ? ["no-permission"] : [])];
      return need.every((name) => states.has(name));
    }),
    example: () => ({ uiStates: [{ screen: "Orders", states: [{ state: "loading", shows: "Skeleton rows" },
      { state: "empty", shows: "No orders yet" }, { state: "error", shows: "Could not load orders, with Retry" },
      { state: "success", shows: "Orders list" }], accessibility: "Rows are keyboard reachable" }] })
  },
  {
    id: "microcopy", source: "UX §8", field: "microcopy",
    ask: "the exact error and empty-state messages",
    required: (f) => f.ui,
    satisfied: (draft) => {
      const kinds = new Set(rows(draft.microcopy).filter((row) => filled(row.text) && covers(row))
        .map((row) => str(row.kind).toLowerCase()));
      return kinds.has("error") && kinds.has("empty");
    },
    example: (key) => ({ microcopy: [
      { key: "MC-01", kind: "error", where: "Orders", text: "Could not load orders. Try again.", covers: [key] },
      { key: "MC-02", kind: "empty", where: "Orders", text: "No orders yet.", covers: [key] }] })
  },
  {
    id: "visual-design", source: "UX §9 / design system", field: "visualDesign",
    ask: "how the screen looks: colours, type, spacing, and theme, or the design system or prototype it follows",
    required: (f) => f.ui && f.type("feature", "ui"),
    satisfied: (draft, f) => {
      const visual = draft.visualDesign;
      const prototype = draft.prototypeSelection;
      return f.designSystem || filled(visual?.style) || filled(visual?.references) || filled(prototype?.reference) || filled(prototype?.url) ||
        rows(prototype?.screens).some((screen) => filled(screen.reference)) || (Boolean(visual) && typeof visual === "object" &&
        (filled(visual.reference) || (filled(visual.colors) && filled(visual.typography) && filled(visual.spacing))));
    },
    example: () => ({ visualDesign: { theme: "light",
      colors: [{ token: "primary", value: "#1D4ED8", use: "Primary buttons, links, focus ring" },
        { token: "error", value: "#B42318", use: "Error text and borders, with an icon" }],
      typography: "system-ui with Noto Sans Thai; 16px body, 28px title; line-height 1.6",
      spacing: "4/8/12/16/24/32px; radius 8px controls, 12px cards" } })
  },
  {
    id: "responsive", source: "UX §7", field: "responsive",
    ask: "the screen sizes it supports and the layout at each",
    required: (f) => f.ui && f.type("feature", "ui"),
    satisfied: (draft) => all(rows(draft.responsive), (row) => filled(row.viewport) && filled(row.layout)),
    example: () => ({ responsive: [
      { viewport: "phone", width: "< 600px", layout: "Single column, full-width card, 16px side margin" },
      { viewport: "desktop", width: ">= 1024px", layout: "Centered card, at most 560px wide" }] })
  },
  {
    id: "user-flow", source: "UX §6 / PRD §9", field: "flows",
    ask: "the main path with its error path",
    required: (f) => f.ui || f.type("feature"),
    satisfied: (draft) => filled(draft.userFlow) || all(rows(draft.flows), (row) => filled(row.steps) && filled(row.errorPath)),
    example: (key) => ({ flows: [{ key: "place-order", name: "Place an order", entry: "Cart page",
      steps: ["Open the cart", "Confirm the address", "Pay"], errorPath: ["Payment fails: stay on pay with the reason"], covers: [key] }] })
  },
  {
    id: "navigation", source: "UX §3", field: "flows",
    ask: "where the new screen sits in the menu and how the user reaches it",
    required: (f) => f.ui && f.type("feature"),
    satisfied: (draft) => rows(draft.flows).some((row) => filled(row.entry)) ||
      rows(draft.uiStates).some((row) => filled(row.navigation)),
    example: (key) => ({ flows: [{ key: "reach-orders", name: "Reach the orders screen", entry: "Main menu > Orders",
      steps: ["Open the main menu", "Choose Orders"], errorPath: ["No permission: the menu hides Orders"], covers: [key] }] })
  },
  // The change's UX/UI spec (uxui.md). Product-level facts are satisfied by
  // the project's uxui.md or DESIGN.md; the change states only what it adds.
  {
    id: "design-objective", source: "UX §1", field: "designObjective",
    ask: "the design objective: the business goal, the user goal, and how success is measured",
    required: (f) => f.ui && f.type("feature", "ui"),
    satisfied: (draft) => filled(draft.designObjective) || prose(draft, "uxui", "designObjective"),
    example: () => ({ designObjective: { business: "Fewer orders retyped by hand", user: "Import a supplier file in one step",
      success: "80% of imports finish without help" } })
  },
  {
    id: "personas", source: "UX §2", field: "personas",
    ask: "who the screens serve (goal, pain point, context, device; [Data] or [Assumption]), unless the project uxui.md has them",
    required: (f) => f.ui && f.type("feature", "ui"),
    satisfied: (draft, f) => f.productUx || filled(draft.personas) || prose(draft, "uxui", "personas"),
    example: () => ({ personas: [{ name: "Store staff", goal: "Import orders quickly", pain: "Retyping orders",
      context: "Back office, busy hours", device: "Desktop", basis: "[Assumption]" }] })
  },
  {
    id: "information-architecture", source: "UX §3", field: "informationArchitecture",
    ask: "where the screens sit in the sitemap and menu, unless the project uxui.md has it",
    required: (f) => f.ui && f.type("feature", "ui"),
    satisfied: (draft, f) => f.productUx || filled(draft.informationArchitecture) || prose(draft, "uxui", "informationArchitecture"),
    example: () => ({ informationArchitecture: { placement: "Orders section", menu: ["Main menu", "Orders", "Import"] } })
  },
  {
    id: "user-journey", source: "UX §5", field: "userJourney",
    ask: "the journey: stage, action, thought, emotion, pain point, and opportunity, unless the project uxui.md has it",
    required: (f) => f.ui && f.type("feature", "ui"),
    satisfied: (draft, f) => f.productUx || filled(draft.userJourney) || prose(draft, "uxui", "userJourney"),
    example: () => ({ userJourney: [{ persona: "Store staff", stage: "Import", action: "Uploads the supplier file",
      thought: "Will it read every row?", emotion: "Unsure", pain: "Errors show too late", opportunity: "Preview rows first" }] })
  },
  {
    id: "components", source: "UX §9 / design system", field: "ui",
    ask: "the components the screens use and every state each shows (default, hover, focus, active, disabled, loading, error, success)",
    required: (f) => f.ui && f.type("feature", "ui"),
    satisfied: (draft) => all(rows(draft.ui?.components), (row) => filled(row.name) && filled(row.states)),
    example: () => ({ ui: { components: [{ name: "button", change: "reused", source: "DESIGN.md",
      states: ["default", "hover", "focus", "active", "disabled", "loading"], variants: ["primary", "secondary"] }] } })
  },
  {
    id: "accessibility", source: "UX §9 / WCAG 2.2 AA", field: "ui",
    ask: "accessibility: contrast, visible focus, keyboard use, 44px targets, accessible names, meaning not by colour alone",
    required: (f) => f.ui && f.type("feature", "ui"),
    satisfied: (draft) => filled(draft.ui?.accessibility?.rows) || all(rows(draft.uiStates), (row) => filled(row.accessibility)),
    example: () => ({ ui: { accessibility: { standard: "WCAG 2.2 AA", rows: [
      { criterion: "Keyboard", kind: "standard", how: "Every control is reachable with Tab and Enter", check: "keyboard e2e" },
      { criterion: "Contrast", kind: "standard", how: "Text 4.5:1 or more", check: "axe" }] } } })
  },
  {
    id: "input-validation", source: "UX §9 / design system", field: "inputValidation",
    ask: "what each input accepts, when it is checked (input, blur, submit), and the message; [] when there is no input",
    required: (f) => f.ui && f.type("feature", "ui"),
    satisfied: (draft) => Array.isArray(draft.inputValidation),
    example: (key) => ({ inputValidation: [{ field: "Title", rule: "1 to 120 characters", when: ["blur", "submit"],
      message: "MC-01", covers: [key] }] })
  },
  {
    id: "motion", source: "UX §9 / design system", field: "motion",
    ask: "each animation (element, trigger, duration, easing) and what prefers-reduced-motion does; [] when there is none",
    required: (f) => f.ui && f.type("feature", "ui"),
    satisfied: (draft) => Array.isArray(draft.motion),
    example: () => ({ motion: [{ element: "Toast", trigger: "Item saved", duration: "200ms", easing: "ease-out",
      reducedMotion: "Appears without sliding" }] })
  }
]);

// { level, source, items: [{ id, source, ask, status }], missing, undetermined, satisfied }
// `level` may be passed directly or come from `classify({ paths, draft })`.
/** @param {any} draft
 * @param {{ level?: string|null, classify?: (input: any) => any, table?: any, projectDocs?: string[] }} [options] */
export function requirementCompleteness(draft, options = {}) {
  const { level, classify = classifyChangeRisk, table, projectDocs = [] } = options;
  const risk = level !== undefined ? { level, source: "caller", missing: [] }
    : classify({ paths: taskPaths(draft), draft, table });
  const f = facts(draft, risk?.level ?? null, projectDocs);
  const items = [];
  for (const item of REQUIREMENT_ITEMS) {
    const need = item.required(f);
    if (need === false) continue;
    const status = need === "level" ? "undetermined" : item.satisfied(draft || {}, f) ? "satisfied" : "missing";
    items.push({ id: item.id, source: item.source, ask: item.ask, field: item.field ?? null, status });
  }
  const ids = (status) => items.filter((item) => item.status === status).map((item) => item.id);
  return {
    level: risk?.level ?? null, levelSource: risk?.source ?? null,
    items, missing: ids("missing"), undetermined: ids("undetermined"), satisfied: ids("satisfied")
  };
}

function exampleFor(id, key) {
  return REQUIREMENT_ITEMS.find((item) => item.id === id).example(key);
}

// One copyable JSON object that merges the examples of the missing items.
export function requirementCompletenessExample(draft, report) {
  const key = requirementKeys(draft)[0] || "observable-outcome";
  const merged = {};
  for (const id of report.missing) {
    const piece = exampleFor(id, key);
    for (const [field, value] of Object.entries(piece)) {
      if (field === "requirements") continue; // scenarios are shown by their ask; never overwrite requirements
      if (Array.isArray(value) && Array.isArray(merged[field])) merged[field].push(...value);
      else if (!(field in merged)) merged[field] = value;
    }
  }
  return merged;
}

// Rows whose covers name no requirement key; checked only when the draft names its keys.
export function requirementCoverIssues(draft) {
  const keys = new Set(requirementKeys(draft));
  if (!keys.size) return [];
  const issues = [];
  for (const field of ["businessRules", "permissions", "microcopy", "flows", "kpi"])
    rows(draft?.[field]).forEach((row, index) => {
      for (const name of Array.isArray(row.covers) ? row.covers : [])
        if (!keys.has(str(name))) issues.push(`${field}[${index}].covers names unknown requirement '${str(name)}'`);
    });
  const model = draft?.stateModel;
  for (const name of Array.isArray(model?.covers) ? model.covers : [])
    if (!keys.has(str(name))) issues.push(`stateModel.covers names unknown requirement '${str(name)}'`);
  return issues;
}

// The `change start` line: empty when nothing is owed.
export function requirementCompletenessNote(draft, options = {}) {
  const report = requirementCompleteness(draft, options);
  const cover = requirementCoverIssues(draft);
  if (!report.missing.length && !cover.length) return "";
  const lines = [];
  if (report.missing.length) {
    lines.push(`requirement completeness: ${report.missing.length} item(s) not stated yet (advisory, never blocks): ` +
      report.items.filter((item) => item.status === "missing").map((item) => `${item.id} [${item.source}] ${item.ask}`).join("; "));
    const example = requirementCompletenessExample(draft, report);
    if (Object.keys(example).length)
      lines.push(`copyable JSON for the change.json top level: ${JSON.stringify(example)}`);
  }
  if (cover.length) lines.push(`requirement completeness covers: ${cover.join("; ")}`);
  return lines.join("\n  ");
}

// The approval package section: counts and ids only; undetermined stays visible.
export function requirementCompletenessSection(draft, options = {}) {
  const report = requirementCompleteness(draft, options);
  return {
    level: report.level, items: report.items.map(({ id, source, status, field }) => ({ id, source, status, field })),
    missing: report.missing, undetermined: report.undetermined, coverIssues: requirementCoverIssues(draft)
  };
}
