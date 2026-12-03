import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { MINIMAL_DRAFT_WRITING, semanticDraftTemplate } from "../runtime/workflow/draft/semantic-draft-templates.mjs";
import { renderDraftDesign, renderDraftProposal, renderDraftUxui } from "./fixtures/section-numbers.mjs";
import { draftNeedsDesign } from "../runtime/workflow/draft/draft-packet-render.mjs";
import { designBlueprintIssues } from "../runtime/workflow/validation/design-blueprints.mjs";
import { outlineSections } from "../runtime/workflow/validation/outline-contract.mjs";
import {
  REQUIREMENT_ITEMS, requirementCompleteness, requirementCompletenessExample,
  requirementCompletenessNote, requirementCompletenessSection, requirementCoverIssues
} from "../runtime/workflow/validation/requirement-completeness.mjs";
import { REQUIREMENT_FIELDS } from "../runtime/workflow/validation/requirement-fields.mjs";
import { captureLog, fixture, minimalRapidV4, writeJson } from "./fixtures/change-atomic-start-fixture.mjs";

const base = { requirements: [{ key: "refund", description: "x", scenarios: [{ kind: "success", when: "a", then: "b" }] }],
  tasks: [{ paths: ["src/**"] }] };
const missing = (draft, options) => requirementCompleteness(draft, options).missing;
// A classifier that cannot tell the level, to test signal-only selection and
// the undetermined state apart from the level the draft would otherwise imply.
const unknownLevel = { classify: () => ({ level: null, source: null }) };

test("the catalog names the 27 PRD/UX items", () => {
  assert.deepEqual(REQUIREMENT_ITEMS.map((item) => item.id), [
    "goal-kpi", "pain-points", "solution", "stories", "acceptance-failure", "glossary", "business-rules", "state-model", "nfr-measured",
    "data-privacy", "permission-matrix", "error-messages", "open-questions", "ui-states", "microcopy",
    "visual-design", "responsive", "user-flow", "navigation", "design-objective", "personas", "information-architecture", "user-journey", "components", "accessibility",
      "input-validation", "motion"]);
});

test("a draft with no typed facts owes nothing, and prose never triggers an item", () => {
  assert.deepEqual(requirementCompleteness(base).items.filter((item) => item.status === "missing"), []);
  const prose = { ...base, intent: "Show a new screen with a permission matrix and personal data", why: "login page" };
  assert.equal(requirementCompleteness(prose).items.length, requirementCompleteness(base).items.length);
});

test("feature plus a UI path owes ui-states, microcopy, looks, sizes, user-flow, error-messages, navigation, stories", () => {
  const draft = { ...base, workType: ["ui"], tasks: [{ paths: ["src/components/Board.tsx"] }] };
  assert.deepEqual(missing(draft, { level: "L1" }), ["stories", "error-messages", "ui-states", "microcopy", "visual-design",
    "responsive", "user-flow", "design-objective", "personas", "information-architecture", "user-journey", "components", "accessibility",
      "input-validation", "motion"]);
});

test("UI work owes its UX/UI spec; the project's uxui.md and DESIGN.md meet the product-level items", () => {
  const draft = { ...base, workType: ["ui"], tasks: [{ paths: ["src/pages/Board.tsx"] }] };
  const product = missing(draft, { level: "L1", projectDocs: ["DESIGN.md", "design/uxui.md"] });
  for (const id of ["personas", "information-architecture", "user-journey", "visual-design"]) assert.ok(!product.includes(id), id);
  for (const id of ["design-objective", "components", "accessibility", "input-validation", "motion"]) assert.ok(product.includes(id), id);
  // An explicit empty list states there is no input or no animation.
  const stated = { ...draft, designObjective: { user: "See the board" }, inputValidation: [], motion: [],
    ui: { components: [{ name: "card", change: "new", states: ["default", "focus"] }],
      accessibility: { standard: "WCAG 2.2 AA", rows: [{ criterion: "Keyboard", kind: "standard", how: "Tab", check: "e2e" }] } } };
  const left = missing(stated, { level: "L1", projectDocs: ["DESIGN.md", "design/uxui.md"] });
  for (const id of ["design-objective", "components", "accessibility", "input-validation", "motion"]) assert.ok(!left.includes(id), id);
  assert.ok(missing({ ...stated, ui: { components: [{ name: "card", change: "new" }] } }, { level: "L1" }).includes("components"),
    "a component without its states is not stated");
});

test("feature work owes every PRD item at every level, including pain, solution, and the formerly L3 items", () => {
  const draft = { ...base, workType: ["feature"], tasks: [{ paths: ["src/components/Board.tsx"] }] };
  for (const level of ["L1", "L2", null])
    assert.deepEqual(missing(draft, { level }), ["goal-kpi", "pain-points", "solution", "stories", "acceptance-failure",
      "glossary", "business-rules", "nfr-measured", "error-messages", "open-questions", "ui-states", "microcopy",
      "visual-design", "responsive", "user-flow", "navigation", "design-objective", "personas", "information-architecture", "user-journey", "components", "accessibility",
      "input-validation", "motion"], String(level));
  // Authored proposal prose for §3 and §4 states them as well as the typed fields.
  const written = { ...draft, prose: { proposal: { pains: "Staff retype orders.", solution: "An import screen." } } };
  assert.ok(!missing(written, { level: "L1" }).some((id) => ["pain-points", "solution"].includes(id)));
  assert.ok(!missing({ ...draft, pains: [{ pain: "p", who: "w" }], solution: ["s"] }, { level: "L1" })
    .some((id) => ["pain-points", "solution"].includes(id)));
});

test("looks and screen sizes are owed by new or changed UI work, not by a fix that only touches a UI file", () => {
  const ui = (workType) => ({ ...base, workType, tasks: [{ paths: ["src/styles.css"] }] });
  for (const workType of [["ui"], ["feature"]])
    for (const id of ["visual-design", "responsive"]) assert.ok(missing(ui(workType)).includes(id), `${workType}: ${id}`);
  for (const workType of [["bugfix"], ["feature"]]) {
    const draft = workType[0] === "bugfix" ? ui(workType) : { ...base, workType, tasks: [{ paths: ["src/api/orders.js"] }] };
    for (const id of ["visual-design", "responsive"]) assert.ok(!missing(draft).includes(id), `${workType}: ${id}`);
  }
});

test("a design system or prototype reference, or colours with type and spacing, states the looks", () => {
  const draft = { ...base, workType: ["ui"], tasks: [{ paths: ["src/styles.css"] }] };
  const owes = (extra) => missing({ ...draft, ...extra }).includes("visual-design");
  assert.equal(owes({}), true);
  assert.equal(owes({ visualDesign: { reference: "docs/design-system.html" } }), false);
  assert.equal(owes({ prototypeSelection: { reference: ".foundation/previews/x/prototype.html" } }), false);
  assert.equal(owes({ visualDesign: { colors: [{ token: "primary", value: "#1D4ED8" }] } }), true, "colours alone are not enough");
  assert.equal(owes({ visualDesign: { colors: [{ token: "primary", value: "#1D4ED8" }], typography: "system-ui 16px",
    spacing: "8px grid" } }), false);
  const sizes = (responsive) => missing({ ...draft, responsive }).includes("responsive");
  assert.equal(sizes([{ viewport: "desktop", layout: "Desktop only; phones are out of scope" }]), false);
  assert.equal(sizes([{ viewport: "phone" }]), true);
});

test("risk signals select permission, privacy, state model; heavy ones also failure scenarios", () => {
  assert.deepEqual(missing({ ...base, riskSignals: ["access-control"] }, unknownLevel), ["permission-matrix"]);
  assert.deepEqual(missing({ ...base, riskSignals: ["persisted-data-change"] }, unknownLevel), ["state-model", "data-privacy"]);
  assert.deepEqual(missing({ ...base, impact: "high" }, unknownLevel), ["acceptance-failure", "open-questions"]);
  assert.deepEqual(missing({ ...base, riskSignals: ["financial"] }, unknownLevel), ["acceptance-failure", "business-rules"]);
  // With the real classifier an access-control signal raises the draft to L3,
  // which also owes the L3 items.
  assert.ok(missing({ ...base, riskSignals: ["access-control"] }).includes("goal-kpi"));
});

test("level L3+ owes goal, glossary, rules, NFR, open questions; unknown level is undetermined, not satisfied", () => {
  const unknown = requirementCompleteness(base, unknownLevel);
  assert.equal(unknown.level, null);
  assert.deepEqual(unknown.undetermined, ["goal-kpi", "glossary", "business-rules", "nfr-measured", "open-questions"]);
  assert.deepEqual(unknown.missing, []);
  assert.deepEqual(unknown.satisfied, []);
  assert.deepEqual(missing(base, { level: "L2" }), []);
  assert.deepEqual(missing(base, { level: "L3" }),
    ["goal-kpi", "acceptance-failure", "glossary", "business-rules", "nfr-measured", "open-questions"]);
  const viaClassifier = requirementCompleteness(base, { classify: () => ({ level: "L4" }) });
  assert.equal(viaClassifier.level, "L4");
  assert.equal(viaClassifier.missing.length, 6);
  assert.equal(requirementCompleteness({ impact: "low" }).level, "L1", "the draft alone decides a level");
});

test("stating the fields satisfies each item", () => {
  const draft = {
    ...base, workType: ["feature", "ui"], riskSignals: ["access-control", "persisted-data-change", "financial"], impact: "high",
    pains: [{ pain: "Refunds are slow", who: "agents" }], solution: "A refund button",
    userStories: [{ priority: "P1", asA: "agent" }],
    requirements: [{ key: "refund", scenarios: [{ kind: "failure" }, { kind: "success" }] }],
    kpi: [{ key: "K", metric: "m", target: ">= 2%", measure: "analytics", covers: ["refund"] }],
    domainLanguage: [{ term: "Refund", avoid: "Return" }],
    businessRules: [{ key: "BR-01", rule: "r", covers: ["refund"] }],
    stateModel: { entity: "Order", states: ["a", "b"], transitions: [{ from: "a", to: "b" }], covers: ["refund"] },
    nfr: [{ key: "n", target: "p95 < 200ms", measure: "k6" }],
    dataModel: [{ entity: "Order", personal: true, retention: "30 days" }],
    permissions: [{ action: "Approve", allow: ["manager"], covers: ["refund"] }],
    failureMatrix: [{ failure: "f", userSees: "Failed" }],
    openQuestions: [{ question: "q", owner: "po", affects: ["refund"] }],
    uiStates: [{ screen: "S", navigation: "Menu > S", states: ["empty", "loading", "error", "success", "no-permission"]
      .map((state) => ({ state })) }],
    microcopy: [{ key: "MC-1", kind: "error", text: "Failed", covers: ["refund"] },
      { key: "MC-2", kind: "empty", text: "None", covers: ["refund"] }],
    flows: [{ key: "f", name: "F", entry: "Menu", steps: ["a"], errorPath: ["b"], covers: ["refund"] }],
    visualDesign: { reference: "design-system.html" },
    designObjective: "Refunds in one step", personas: [{ name: "Agent", goal: "Refund fast" }],
    informationArchitecture: { placement: "Orders > Refund" }, userJourney: [{ stage: "Refund", action: "Clicks refund" }],
    inputValidation: [], motion: [],
    ui: { components: [{ name: "button", change: "reused", states: ["default", "disabled"] }],
      accessibility: { standard: "WCAG 2.2 AA", rows: [{ criterion: "Keyboard", kind: "standard", how: "Tab", check: "e2e" }] } },
    responsive: [{ viewport: "phone", layout: "One column" }]
  };
  assert.deepEqual(missing(draft, { level: "L3" }), []);
  assert.deepEqual(requirementCompletenessNote(draft, { level: "L3" }), "");
  // Dropping one field reopens exactly its item.
  assert.deepEqual(missing({ ...draft, permissions: undefined }, { level: "L3" }), ["permission-matrix"]);
  assert.deepEqual(missing({ ...draft, openQuestions: [] }, { level: "L3" }), []);
  assert.deepEqual(missing({ ...draft, openQuestions: ["bare string"] }, { level: "L3" }), ["open-questions"]);
  assert.deepEqual(missing({ ...draft, nfr: [{ key: "n", measure: "k6" }] }, { level: "L3" }), ["nfr-measured"]);
  assert.deepEqual(missing({ ...draft, dataModel: [{ entity: "Order", personal: true }] }, { level: "L3" }), ["data-privacy"]);
});

test("the note lists missing items and a copyable JSON example that satisfies them", () => {
  const draft = { ...base, riskSignals: ["access-control", "persisted-data-change"] };
  const note = requirementCompletenessNote(draft, unknownLevel);
  assert.match(note, /^requirement completeness: 3 item\(s\) not stated yet \(advisory, never blocks\)/);
  const json = note.match(/copyable JSON for the change.json top level: (\{.*\})$/m)[1];
  const example = JSON.parse(json);
  assert.deepEqual(Object.keys(example).sort(), ["dataModel", "permissions", "stateModel"]);
  assert.deepEqual(example.permissions[0].covers, ["refund"]);
  const report = requirementCompleteness(draft, unknownLevel);
  assert.deepEqual(requirementCompletenessExample(draft, report), example);
  assert.deepEqual(missing({ ...draft, ...example }, unknownLevel), []);
  assert.deepEqual(designBlueprintIssues({ ...draft, ...example }), []);
});

test("every missing item's example fills its own item", () => {
  const draft = { ...base, workType: ["feature", "ui"], riskSignals: ["access-control", "persisted-data-change", "financial"],
    impact: "high" };
  for (const item of REQUIREMENT_ITEMS) {
    const example = item.example("refund");
    const merged = { ...draft, ...example, requirements: example.requirements ?? draft.requirements };
    const status = requirementCompleteness(merged, { level: "L3" }).items.find((row) => row.id === item.id)?.status;
    // ui-states needs no-permission under access-control; its example is checked without that signal.
    if (item.id === "ui-states") continue;
    assert.equal(status, "satisfied", item.id);
  }
});

test("covers naming an unknown requirement is reported only when the draft names its keys", () => {
  const draft = { ...base, businessRules: [{ key: "BR-1", rule: "r", covers: ["nope"] }] };
  assert.deepEqual(requirementCoverIssues(draft), ["businessRules[0].covers names unknown requirement 'nope'"]);
  assert.deepEqual(requirementCoverIssues({ tasks: [], businessRules: draft.businessRules }), []);
  assert.match(requirementCompletenessNote(draft), /requirement completeness covers: businessRules\[0\]/);
});

test("the approval section keeps undetermined visible", () => {
  const section = requirementCompletenessSection({ ...base, riskSignals: ["access-control"] }, unknownLevel);
  assert.deepEqual(section.missing, ["permission-matrix"]);
  assert.ok(section.undetermined.includes("goal-kpi"));
  assert.equal(section.level, null);
});

test("field shape issues are blocking, precise, and absent when the field is absent", () => {
  assert.deepEqual(designBlueprintIssues({ ...base }), []);
  assert.deepEqual(REQUIREMENT_FIELDS.businessRules.validate([{ key: "BR-1" }]), ["businessRules[0].rule is required"]);
  assert.deepEqual(REQUIREMENT_FIELDS.businessRules.validate([{ key: "A", rule: "r" }, { key: "A", rule: "r" }]),
    ["businessRules[1].key 'A' is duplicated"]);
  assert.deepEqual(REQUIREMENT_FIELDS.stateModel.validate({ entity: "O", states: ["a"], transitions: [{ from: "a", to: "z" }] }),
    ["stateModel.transitions[0].to 'z' is not listed in stateModel.states"]);
  assert.deepEqual(REQUIREMENT_FIELDS.permissions.validate([{ action: "x" }]), ["permissions[0] needs allow or deny roles"]);
  assert.deepEqual(REQUIREMENT_FIELDS.microcopy.validate([{ key: "M", kind: "toast", text: "t" }]),
    ["microcopy[0].kind must be one of: error|empty|confirm|success|label|hint"]);
  assert.deepEqual(REQUIREMENT_FIELDS.kpi.validate([{ key: "K", metric: "m" }]),
    ["kpi[0].target is required", "kpi[0].measure is required"]);
  assert.deepEqual(designBlueprintIssues({ ...base, flows: "x" }), ["flows must be a list"]);
  assert.deepEqual(REQUIREMENT_FIELDS.visualDesign.validate({}),
    ["visualDesign needs reference (a design system or prototype file) or colors, typography, and spacing"]);
  assert.deepEqual(REQUIREMENT_FIELDS.visualDesign.validate("blue"), ["visualDesign must be an object"]);
  assert.deepEqual(REQUIREMENT_FIELDS.visualDesign.validate({ colors: [{ token: "primary" }], spacing: 8 }),
    ["visualDesign.spacing must be text", "visualDesign.colors[0].value is required"]);
  assert.deepEqual(REQUIREMENT_FIELDS.responsive.validate([{ viewport: "phone" }]), ["responsive[0].layout is required"]);
});

test("looks and screen sizes render in the UX/UI spec, in English and Thai", () => {
  const ui = { workType: ["ui"], visualDesign: { reference: "design-system.html", theme: "light",
    colors: [{ token: "primary", value: "#1D4ED8", use: "MK-color" }], typography: "MK-type", spacing: "MK-space" },
  responsive: [{ viewport: "phone", width: "< 600px", layout: "MK-layout" }] };
  for (const [language, headings] of [["en", ["## Responsive", "## Design system"]],
    ["th", ["## ขนาดหน้าจอ \\(Responsive\\)", "## Design system"]]]) {
    assert.doesNotMatch(renderDraftDesign({ ...ui, language }), /MK-layout|MK-color/);
    const design = renderDraftUxui({ ...ui, language });
    for (const heading of headings) assert.match(design, new RegExp(`^${heading}$`, "m"), `${language} ${heading}`);
    for (const marker of ["MK-color", "MK-type", "MK-space", "MK-layout", "#1D4ED8", "`design-system.html`"])
      assert.equal(design.split(marker).length - 1, 1, `${language} ${marker}`);
  }
  assert.equal(draftNeedsDesign({ responsive: [{ viewport: "phone", layout: "One column" }] }), true);
});

const FIELD_DRAFT = {
  language: "en", workType: ["feature"],
  businessRules: [{ key: "BR-01", rule: "MK-rules", covers: ["refund"] }],
  stateModel: { entity: "Order", states: ["paid", "refunded"], transitions: [{ from: "paid", to: "refunded", when: "MK-state" }],
    forbidden: [{ from: "refunded", to: "paid", why: "final" }], covers: ["refund"] },
  permissions: [{ action: "Approve", allow: ["manager"], deny: ["agent"], covers: ["refund"] }],
  microcopy: [{ key: "MC-01", kind: "error", where: "Refund", text: "MK-copy", covers: ["refund"] }],
  flows: [{ key: "f", name: "Refund flow", entry: "Menu", steps: ["Open"], errorPath: ["MK-flow"], covers: ["refund"] }],
  kpi: [{ key: "KPI-01", metric: "Refund time", target: "<= 1 day", measure: "MK-kpi", covers: ["refund"] }],
  nfr: [{ key: "n", characteristic: "time behaviour", stimulus: "s", response: "r", measure: "m", target: "MK-nfr" }],
  dataModel: [{ entity: "Order", fields: ["id"], migration: "m", personal: true, retention: "MK-retention" }],
  openQuestions: [{ question: "Partial refunds?", owner: "MK-owner", affects: ["refund"] }]
};

test("new fields render once each; the extensions render in one details section", () => {
  const design = renderDraftDesign(FIELD_DRAFT);
  for (const marker of ["MK-rules", "MK-state", "MK-copy", "MK-flow", "MK-nfr", "MK-retention"])
    assert.equal(design.split(marker).length - 1, 1, marker);
  // Open questions stay in the proposal; design.md never lists them.
  assert.equal(design.split("MK-owner").length - 1, 0);
  for (const heading of ["Business rules", "Permission requirements", "User flows", "State model",
    "Microcopy", "Requirement details"]) assert.match(design, new RegExp(`^## ${heading}$`, "m"), heading);
  const proposal = renderDraftProposal({ ...FIELD_DRAFT, _semanticVersion: 4 }, { intent: "x", schema: "foundation-standard" });
  assert.equal(proposal.split("MK-kpi").length - 1, 1);
  assert.match(proposal, /^## Success targets \(KPI\)$/m);
});

test("a draft without the new fields renders byte-identically and adds no outline rows", () => {
  // An open question with an owner predates the new fields: it must not add a design row.
  const plain = { language: "en", workType: ["feature"], overview: "o", openQuestions: [{ question: "q?", owner: "user" }],
    nfr: [{ key: "n", characteristic: "time behaviour", stimulus: "s", response: "r", measure: "m" }],
    dataModel: [{ entity: "Order", fields: ["id"], migration: "m" }] };
  const keys = outlineSections("design", plain, { workTypes: ["feature"] }).map((row) => row.key);
  for (const key of ["businessRules", "permissions", "flows", "stateModel", "microcopy", "requirementDetails", "uiContract"])
    assert.ok(!keys.includes(key), key);
  // A screen with states but no looks or sizes renders its UI contract as before.
  const states = { workType: ["ui"], uiStates: [{ screen: "Board", states: [{ state: "empty", shows: "Nothing yet" }] }] };
  assert.doesNotMatch(renderDraftDesign(states), /Visual design|Screen sizes/);
  assert.ok(!outlineSections("proposal", plain, {}).some((row) => row.key === "kpi"));
  assert.doesNotMatch(renderDraftDesign(plain), /Requirement details|Business rules|State model/);
  assert.equal(draftNeedsDesign({ requirements: [] }), false);
  assert.equal(draftNeedsDesign({ businessRules: [{ key: "a", rule: "b" }] }), true);
  assert.equal(draftNeedsDesign({ kpi: [{ key: "a" }] }), false);
});

test("change start prints the requirement-completeness NOTE and still starts", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, minimalRapidV4({ workType: ["feature"], tasks: [{ key: "implement-bounded-result", outcome: "Implement the bounded result", covers: ["bounded-result"], paths: ["src/ui/Board.tsx", "test/**"], verify: "npm test" }] }));
  const { output } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  assert.match(output, /^NOTE: requirement completeness: .*stories \[PRD §5\]/m);
  assert.match(output, /copyable JSON for the change.json top level: \{.*"microcopy":/);
  assert.match(output, /^AGREED single-shot-change/m);
});

test("change start prints no requirement-completeness NOTE for a draft that owes nothing", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, minimalRapidV4());
  const { output } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  assert.doesNotMatch(output, /requirement completeness/);
});


// The start template stays within its budget: the requirement fields are not
// listed there; `change start` prints the copyable example for exactly the
// items a draft owes, generated from the same catalog.
test("every catalog example is a valid typed field", () => {
  for (const item of REQUIREMENT_ITEMS) {
    const example = item.example("refund");
    const typed = Object.fromEntries(Object.entries(example).filter(([key]) => key in REQUIREMENT_FIELDS));
    assert.deepEqual(designBlueprintIssues(typed), [], item.id);
  }
  assert.equal("requirementFieldExamples" in semanticDraftTemplate(), false);
  assert.equal("completeness" in MINIMAL_DRAFT_WRITING, false);
});

// prototype-url-multi-spec-link: bound screens or a design URL also state the
// looks; a started change links each requirement to the screens that show it.
test("bound screens or a design URL state the looks, and the delta links each requirement to its screens", (t) => {
  const ui = { ...base, workType: ["ui"], tasks: [{ paths: ["src/styles.css"] }] };
  const owes = (prototypeSelection) => missing({ ...ui, prototypeSelection }).includes("visual-design");
  assert.equal(owes({ screens: [{ name: "List", reference: "design/list.png" }] }), false);
  assert.equal(owes({ url: "https://www.figma.com/file/abc" }), false);
  assert.equal(owes({ screens: [] }), true);
  const value = fixture(t);
  mkdirSync(join(value.root, "design"), { recursive: true });
  writeFileSync(join(value.root, "design", "list.png"), "PNG");
  writeJson(value.draftPath, minimalRapidV4({ workType: ["ui"], tasks: [{ key: "implement-bounded-result",
    outcome: "Implement the bounded result", covers: ["bounded-result"], paths: ["src/ui/Board.tsx", "test/**"], verify: "npm test" }],
  prototypeSelection: { selected: "Figma v3", mode: "advisory", url: "https://www.figma.com/file/abc",
    screens: [{ name: "List", reference: "design/list.png", covers: ["bounded-result"] }] } }));
  captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  const delta = readFileSync(join(value.changes, "single-shot-change", "specs", "single-shot-change", "spec.md"), "utf8");
  assert.match(delta, /^- Design: \[List\]\(\.\.\/\.\.\/changes\/single-shot-change\/prototype\/list\.png\)$/m);
  assert.equal(readFileSync(join(value.changes, "single-shot-change", "prototype", "list.png"), "utf8"), "PNG");
});
