// A change with new screens: the user is asked the screen sizes and style
// once (unless the draft or the project's design system already says), the
// agent then designs the screens as HTML and binds them, and the compiled
// change carries its own UX/UI spec (uxui.md) that names the project's
// DESIGN.md instead of copying it.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { captureLog, fixture, minimalRapidV4, writeJson } from "./fixtures/change-atomic-start-fixture.mjs";
import { newScreens, projectDesignDocs, uxuiBriefQuestions } from "../runtime/workflow/draft/uxui-spec.mjs";
import { amendmentSectionIssues, replaceOutlineSection } from "../runtime/workflow/draft/amendment-sections.mjs";

const SCREEN_TASK = { key: "build-board", outcome: "Show the board", covers: ["bounded-result"],
  paths: ["src/board.html", "src/board.js", "test/**"], verify: "npm test" };
const RESPONSIVE = [{ viewport: "desktop", width: "1440px", layout: "Three columns" },
  { viewport: "mobile", width: "390px", layout: "One column" }];

function uiDraft(overrides = {}) {
  return minimalRapidV4({ workType: ["feature", "ui"], tasks: [SCREEN_TASK], ...overrides });
}

const inspect = (value) => captureLog(() => value.lifecycle.inspectDraft(value.draftPath)).result;

test("a new screen asks its sizes and style once, together, and creates nothing", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, uiDraft());
  const action = inspect(value);
  assert.equal(action.action, "ASK_USER");
  assert.equal(action.owner, "user");
  assert.equal(action.decision.kind, "ux-brief");
  assert.deepEqual(action.decision.items.map((item) => item.key), ["screen-sizes", "visual-style"]);
  assert.match(action.decision.items[0].question, /board\.html/);
  assert.equal(action.decision.items[0].recommended, "Desktop 1440, tablet 768, and mobile 390");
  assert.match(action.decision.items[1].question, /Images or links/);
  assert.match(action.decision.summary, /responsive and visualDesign/);
  assert.ok(!existsSync(value.changes) || readdirSync(value.changes).length === 0);
});

test("once the sizes are stated and DESIGN.md decides the style, the agent designs the screen as HTML", (t) => {
  const value = fixture(t);
  writeFileSync(join(value.root, "DESIGN.md"), "# DESIGN.md\n");
  writeJson(value.draftPath, uiDraft({ responsive: RESPONSIVE }));
  const action = inspect(value);
  assert.equal(action.action, "EDIT");
  assert.equal(action.owner, "agent");
  const issue = action.intake.issues.find((line) => line.startsWith("new screen(s)"));
  assert.match(issue, /board\.html need a screen design before the change starts/);
  assert.match(issue, /ux-design skill, Phase 3-4/);
  assert.match(issue, /prototypeSelection/);
});

test("a bound HTML design starts the change with a uxui.md that names DESIGN.md, and design.md leaves the UI out", (t) => {
  const value = fixture(t);
  writeFileSync(join(value.root, "DESIGN.md"), "# DESIGN.md\n");
  mkdirSync(join(value.root, "design"), { recursive: true });
  writeFileSync(join(value.root, "design", "board.html"), "<main>Board</main>\n");
  writeJson(value.draftPath, uiDraft({
    responsive: RESPONSIVE, visualDesign: { style: "Calm and dense", references: ["https://example.com/board"] },
    prototypeSelection: { selected: "Board", reference: "design/board.html", covers: ["bounded-result"], mode: "advisory" },
    uiStates: [{ screen: "Board", new: true, purpose: "See the cards", states: [{ state: "empty", shows: "No cards" },
      { state: "error", shows: "Could not load" }], accessibility: "Cards are keyboard reachable" }],
    microcopy: [{ key: "MC-01", kind: "empty", where: "Board", text: "No cards yet", covers: ["bounded-result"] }],
    inputValidation: [], motion: [{ element: "Card", trigger: "Dragged", duration: "150ms", reducedMotion: "Moves without easing" }]
  }));
  assert.equal(inspect(value).action, "DONE");
  const { output } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  assert.match(output, /^CREATED single-shot-change/m);
  const packet = join(value.changes, "single-shot-change");
  const uxui = readFileSync(join(packet, "uxui.md"), "utf8");
  assert.match(uxui, /^# UX\/UI spec$/m);
  assert.match(uxui, /^## 1\. Project UX\/UI documents\n\n- `DESIGN\.md` — design system/m);
  for (const heading of ["Screen inventory", "Responsive", "Design system", "Screen designs", "Input validation",
    "Animation and motion", "Content and microcopy"]) assert.match(uxui, new RegExp(`^## \\d+\\. ${heading}$`, "m"), heading);
  assert.match(uxui, /^\| Board \| new \| See the cards \| empty, error \|/m);
  assert.match(uxui, /The change has no user input to validate\./);
  assert.match(uxui, /\*\*Style references:\*\* https:\/\/example\.com\/board/);
  const design = readFileSync(join(packet, "design.md"), "utf8");
  assert.doesNotMatch(design, /UI contract|Microcopy|Selected prototype|No cards yet/);
});

test("new screens: uiStates marks, literal missing page files; globs, tests, components, and existing files are not", () => {
  const exists = (path) => path === "src/old.html";
  const screens = newScreens({
    uiStates: [{ screen: "Orders", new: true }, { screen: "Home" }],
    tasks: [{ paths: ["src/new.html", "src/old.html", "src/**", "test/page.html", "src/components/Card.tsx",
      "src/pages/orders.tsx", "src/lib/util.tsx"] }, { repository: "api", paths: ["web/x.html"] }]
  }, exists);
  assert.deepEqual(screens.map((row) => row.name), ["Orders", "new.html", "orders.tsx"]);
  assert.deepEqual(uxuiBriefQuestions({}, { screens: [] }), [], "no new screen, no question");
  // A bound HTML design or a stated style needs no style question; stated sizes need none either.
  const one = [{ name: "a.html" }];
  assert.deepEqual(uxuiBriefQuestions({ responsive: RESPONSIVE, visualDesign: { style: "calm" } }, { screens: one }), []);
  assert.deepEqual(uxuiBriefQuestions({}, { screens: one, designDocs: ["design-system.html"] }).map((row) => row.key),
    ["screen-sizes"]);
});

test("project UX documents are found at the usual places only", (t) => {
  const value = fixture(t);
  for (const path of ["DESIGN.md", "design/uxui.md", "docs/design-system-v1.html", "src/DESIGN.md", "docs/notes.md"]) {
    mkdirSync(join(value.root, path, ".."), { recursive: true });
    writeFileSync(join(value.root, path), "x\n");
  }
  assert.deepEqual(projectDesignDocs(value.root), ["DESIGN.md", "design/uxui.md", "docs/design-system-v1.html"]);
  assert.ok(existsSync(join(value.root, "src/DESIGN.md")), "a nested copy is not a project document");
});

test("an amendment may replace a uxui.md section in place", () => {
  assert.deepEqual(amendmentSectionIssues({ sections: [{ document: "uxui", key: "motion", value: [] }] }), []);
  const content = "# UX/UI spec\n\n## 1. Responsive\n\nphone\n\n## 2. Animation and motion\n\nold\n";
  const next = replaceOutlineSection(content, { document: "uxui", key: "motion",
    value: [{ element: "Toast", trigger: "Saved", duration: "200ms", reducedMotion: "Appears" }] }, "en");
  assert.match(next, /^## 2\. Animation and motion\n\n\| Element \|/m);
  assert.doesNotMatch(next, /\nold\n/);
});
