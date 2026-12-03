import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";
import {
  PROTOTYPE_BINDING, VISUAL_WIRING_EXAMPLE, materializePrototype, prototypeMode, prototypeSelectionIssues,
  prototypeUrlNote, prototypeWiringIssues, readPrototypeBinding
} from "../runtime/workflow/prototype/prototype-binding.mjs";
import { designLinksByRequirement, relinkArchivedDesign } from "../runtime/workflow/prototype/design-links.mjs";
import { renderRequirementMarkdown } from "../runtime/workflow/draft/semantic-draft.mjs";
import { packetIdentity } from "../runtime/core/user-decisions.mjs";
// A UI change shows its bound prototype in its UX/UI spec (uxui.md).
import { renderDraftUxui as renderDraftDesign } from "../runtime/workflow/draft/uxui-render.mjs";

function project(t) {
  const root = mkdtempSync(join(tmpdir(), "foundation-prototype-binding-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const basePath = join(root, "openspec", "changes", "demo");
  mkdirSync(basePath, { recursive: true });
  writeFileSync(join(basePath, "proposal.md"), "## Why\n\nDemo.\n");
  const prototypes = join(root, ".foundation", "prototypes", "inv-1");
  mkdirSync(prototypes, { recursive: true });
  writeFileSync(join(prototypes, "board.html"), "<main><button>Add</button></main>\n");
  return { root, basePath };
}

const claims = [
  { id: "board-renders", requirementKey: "board" },
  { id: "board-empty", requirementKey: "board" },
  { id: "export-csv", requirementKey: "export" }
];
const tasks = [
  { id: "T001", claims: ["board-renders", "board-empty"] },
  { id: "T002", claims: ["export-csv"] }
];

test("an investigation prototype is copied into the packet and bound to its requirements", (t) => {
  const { root, basePath } = project(t);
  const binding = materializePrototype({
    root, basePath, claims, tasks,
    selection: { reference: ".foundation/prototypes/inv-1/board.html", selected: "A", covers: ["board"] }
  });
  assert.equal(binding.file, "prototype/board.html");
  assert.equal(readFileSync(join(basePath, "prototype", "board.html"), "utf8"),
    "<main><button>Add</button></main>\n");
  assert.equal(binding.mode, "strict", "strict is the default mode");
  assert.deepEqual(binding.requirements, ["board"]);
  assert.deepEqual(binding.claims, ["board-empty", "board-renders"]);
  assert.deepEqual(binding.tasks, ["T001"]);
  const read = readPrototypeBinding(basePath);
  assert.equal(read.intact, true);
  assert.equal(read.source, ".foundation/prototypes/inv-1/board.html");
});

test("a reference missing or outside the project is refused and writes nothing", (t) => {
  const { root, basePath } = project(t);
  const outside = mkdtempSync(join(tmpdir(), "foundation-prototype-outside-"));
  t.after(() => rmSync(outside, { recursive: true, force: true }));
  writeFileSync(join(outside, "x.html"), "<p>x</p>");
  for (const reference of ["missing.html", join(outside, "x.html"), "../x.html"])
    assert.throws(() => materializePrototype({
      root, basePath, claims, tasks, selection: { reference, selected: "A" }
    }), /inside the project/, reference);
  assert.equal(existsSync(join(basePath, PROTOTYPE_BINDING)), false);
});

test("covers naming an unknown requirement or an invalid mode is a draft issue", () => {
  assert.deepEqual(prototypeSelectionIssues(undefined, ["board"]), []);
  assert.deepEqual(prototypeSelectionIssues({ covers: ["board"] }, ["board"]), []);
  assert.match(prototypeSelectionIssues({ covers: ["board", "ghost"] }, ["board"]).join("\n"),
    /unknown requirement keys: ghost/);
  assert.match(prototypeSelectionIssues({ covers: "board" }, ["board"]).join("\n"),
    /covers must be an array/);
  assert.match(prototypeSelectionIssues({ mode: "loose" }, []).join("\n"), /mode must be strict\|advisory/);
  assert.deepEqual(prototypeSelectionIssues({ mode: "advisory" }, []), []);
  assert.deepEqual(prototypeSelectionIssues({ excludes: ["BETA banner: legal forbids it"] }, []), []);
  assert.match(prototypeSelectionIssues({ excludes: "BETA banner" }, []).join("\n"),
    /excludes must be an array/);
  assert.match(prototypeSelectionIssues({ covers: ["ghost"], excludes: [""] }, []).join("\n"),
    /unknown requirement keys: ghost[\s\S]*excludes must be an array/);
});

test("the binding records the bound scenarios and the elements the agreement excludes", (t) => {
  const { root, basePath } = project(t);
  const binding = materializePrototype({
    root, basePath, tasks,
    claims: claims.map((claim) => ({ ...claim, scenario: `${claim.id} works` })),
    selection: { reference: ".foundation/prototypes/inv-1/board.html", selected: "A", covers: ["board"],
      excludes: ["BETA banner: legal forbids it", " "] }
  });
  assert.deepEqual(binding.agreement, [
    { claim: "board-empty", requirement: "board", scenario: "board-empty works" },
    { claim: "board-renders", requirement: "board", scenario: "board-renders works" }
  ]);
  assert.deepEqual(binding.excludes, ["BETA banner: legal forbids it"]);
  assert.deepEqual(readPrototypeBinding(basePath).excludes, ["BETA banner: legal forbids it"]);
  const plain = materializePrototype({
    root, basePath, claims, tasks,
    selection: { reference: ".foundation/prototypes/inv-1/board.html", selected: "A", covers: ["board"] }
  });
  assert.equal("excludes" in plain, false, "no exclusion writes no field");
  assert.equal("agreement" in plain, false, "claims without scenarios write no agreement");
});

test("editing the packet copy after approval changes the agreement identity", (t) => {
  const { root, basePath } = project(t);
  materializePrototype({
    root, basePath, claims, tasks,
    selection: { reference: ".foundation/prototypes/inv-1/board.html", selected: "A", covers: ["board"] }
  });
  const approved = packetIdentity(basePath);
  writeFileSync(join(basePath, "prototype", "board.html"), "<main><button>Remove</button></main>\n");
  assert.notEqual(packetIdentity(basePath), approved);
  assert.equal(readPrototypeBinding(basePath).intact, false);
});

test("a revision without a prototype removes the earlier binding", (t) => {
  const { root, basePath } = project(t);
  materializePrototype({
    root, basePath, claims, tasks,
    selection: { reference: ".foundation/prototypes/inv-1/board.html", selected: "A" }
  });
  assert.equal(materializePrototype({ root, basePath, claims, tasks, selection: undefined }), null);
  assert.equal(existsSync(join(basePath, "prototype")), false);
  assert.equal(readPrototypeBinding(basePath), null);
});

test("uxui.md links the packet copy with its mode and requirements", () => {
  const design = renderDraftDesign({
    workType: ["ui"],
    prototypeSelection: {
      selected: "Board A", reference: ".foundation/prototypes/inv-1/board.html",
      reason: "clearest", covers: ["board"], mode: "advisory",
      excludes: ["BETA banner: legal forbids it"]
    },
    tasks: [{ id: "T001", outcome: "Board", paths: ["src/board.js"], verify: "npm test" }]
  });
  assert.match(design, /\[prototype\/board\.html\]\(prototype\/board\.html\)/);
  assert.match(design, /\*\*Mode:\*\* advisory/);
  assert.match(design, /\*\*Requirements:\*\* `board`/);
  assert.match(design, /\*\*Not adopted from the prototype:\*\*\n  - BETA banner: legal forbids it/);
});

test("a strict prototype without screenshot wiring is a draft issue that carries the wiring", () => {
  const selection = { reference: "p.html", selected: "A", covers: ["board"] };
  const [issue] = prototypeWiringIssues(selection, {});
  assert.match(issue, /must screenshot the bound screens/);
  assert.ok(issue.includes(JSON.stringify(VISUAL_WIRING_EXAMPLE)), "the issue carries a copyable snippet");
  assert.match(issue, /advisory/);
  assert.deepEqual(prototypeWiringIssues(selection, structuredClone(VISUAL_WIRING_EXAMPLE)), []);
  // A visual provider without screenshots, or depending on a provider that does not exist, is not wired.
  assert.equal(prototypeWiringIssues(selection, { visual: { capability: "visual", dependsOn: ["browser"] },
    browser: VISUAL_WIRING_EXAMPLE.browser }).length, 1);
  assert.equal(prototypeWiringIssues(selection, { visual: VISUAL_WIRING_EXAMPLE.visual }).length, 1);
  // A named visual instance counts by its capability.
  assert.deepEqual(prototypeWiringIssues(selection, { shots: VISUAL_WIRING_EXAMPLE.browser,
    "settings-visual": { capability: "visual", screenshots: ["out/*"], dependsOn: ["shots"] } }), []);
  // Advisory bindings and changes without a prototype owe nothing.
  assert.deepEqual(prototypeWiringIssues({ ...selection, mode: "advisory" }, {}), []);
  assert.deepEqual(prototypeWiringIssues(undefined, {}), []);
  // Draft validation reports it with the other selection issues.
  assert.match(prototypeSelectionIssues(selection, ["board"]).join("\n"), /must screenshot the bound screens/);
  assert.deepEqual(prototypeSelectionIssues(selection, ["board"], VISUAL_WIRING_EXAMPLE), []);
});

// Several screens, a design URL, and the links the durable spec keeps.
function withScreens(root) {
  const dir = join(root, "design");
  mkdirSync(join(dir, "mobile"), { recursive: true });
  writeFileSync(join(dir, "list.png"), "PNG-list");
  writeFileSync(join(dir, "empty.png"), "PNG-empty");
  writeFileSync(join(dir, "mobile", "list.png"), "PNG-mobile");
}

test("several screens are each copied, digested, and bound to the requirements they show", (t) => {
  const { root, basePath } = project(t);
  withScreens(root);
  const binding = materializePrototype({
    root, basePath, claims, tasks,
    selection: { selected: "Figma v3", covers: ["board"], url: "https://www.figma.com/file/abc",
      screens: [{ name: "List", reference: "design/list.png" },
        { name: "Export", reference: "design/empty.png", covers: ["export"] },
        { name: "List on a phone", reference: "design/mobile/list.png" }] }
  });
  assert.deepEqual(binding.files.map((row) => [row.name, row.file, row.requirements]), [
    ["List", "prototype/list.png", ["board"]], ["Export", "prototype/empty.png", ["export"]],
    ["List on a phone", "prototype/3-list.png", ["board"]]]);
  assert.equal(readFileSync(join(basePath, "prototype", "3-list.png"), "utf8"), "PNG-mobile");
  assert.equal(binding.file, "prototype/list.png", "the first file keeps the single-file fields");
  assert.equal(binding.url, "https://www.figma.com/file/abc");
  assert.deepEqual(binding.requirements, ["board", "export"]);
  assert.deepEqual(binding.claims, ["board-empty", "board-renders", "export-csv"]);
  const read = readPrototypeBinding(basePath);
  assert.equal(read.intact, true);
  assert.equal(read.paths.length, 3);
  writeFileSync(join(basePath, "prototype", "empty.png"), "PNG-edited");
  assert.equal(readPrototypeBinding(basePath).intact, false, "editing any copy breaks the binding");
});

test("one reference keeps the binding record it always had", (t) => {
  const { root, basePath } = project(t);
  const binding = materializePrototype({ root, basePath, claims, tasks,
    selection: { reference: ".foundation/prototypes/inv-1/board.html", selected: "A", covers: ["board"] } });
  assert.deepEqual(Object.keys(binding), ["version", "file", "source", "sha256", "mode", "requirements", "claims", "tasks"]);
});

test("a design URL alone is advisory, binds nothing, and says it is not pinned", (t) => {
  const { root, basePath } = project(t);
  const selection = { selected: "Figma v3", url: "https://www.figma.com/file/abc", covers: ["board"] };
  assert.equal(materializePrototype({ root, basePath, claims, tasks, selection }), null);
  assert.equal(existsSync(join(basePath, "prototype")), false);
  assert.equal(prototypeMode(selection), "advisory");
  assert.deepEqual(prototypeSelectionIssues(selection, ["board"]), [], "no screenshot wiring is owed");
  assert.match(prototypeUrlNote(selection), /https:\/\/www\.figma\.com\/file\/abc is not pinned/);
  assert.equal(prototypeUrlNote({ ...selection, reference: "p.png" }), "", "a pinned file silences the note");
  const design = renderDraftDesign({ workType: ["ui"], prototypeSelection: selection,
    tasks: [{ id: "T001", outcome: "Board", paths: ["src/board.js"], verify: "npm test" }] });
  assert.match(design, /\*\*Design source:\*\* https:\/\/www\.figma\.com\/file\/abc \(not pinned/);
  assert.match(design, /\*\*Mode:\*\* advisory/);
});

test("a URL where a file belongs, an insecure URL, or a strict URL-only selection is a draft issue", () => {
  const issues = (selection) => prototypeSelectionIssues(selection, ["board"]).join("\n");
  assert.match(issues({ reference: "https://www.figma.com/file/abc" }), /reference must be a file inside the project; put a design URL in url/);
  assert.match(issues({ url: "http://example.com/mock" }), /url must be an HTTPS URL/);
  assert.match(issues({ url: "https://example.com/mock", mode: "strict" }), /'strict' needs a design file in the project/);
  assert.match(issues({ screens: [] }), /screens must be a non-empty array/);
  assert.match(issues({ screens: [{ name: "x" }] }), /screens\[0\]\.reference is required/);
  assert.match(issues({ screens: [{ reference: "https://x.test/a.png" }] }), /screens\[0\]\.reference must be a file/);
  assert.match(issues({ screens: [{ reference: "a.png", covers: ["ghost"], url: "ftp://x" }] }),
    /screens\[0\]\.covers names unknown requirement keys: ghost[\s\S]*screens\[0\]\.url must be an HTTPS URL/);
});

test("uxui.md lists every screen with its copy, requirements, and source", () => {
  const design = renderDraftDesign({ workType: ["ui"], tasks: [{ id: "T001", outcome: "Board", paths: ["src/board.js"], verify: "npm test" }],
    prototypeSelection: { selected: "Figma v3", url: "https://www.figma.com/file/abc", mode: "advisory",
      screens: [{ name: "List", reference: "design/list.png", covers: ["board"] },
        { name: "Phone", reference: "design/mobile/list.png", url: "https://www.figma.com/file/abc?node=2" }] } });
  assert.match(design, /- \*\*Screens:\*\*\n  - List: \[prototype\/list\.png\]\(prototype\/list\.png\) \(copied from `design\/list\.png`\); `board`/);
  assert.match(design, /  - Phone: \[prototype\/2-list\.png\]\(prototype\/2-list\.png\)[^\n]*; source https:\/\/www\.figma\.com\/file\/abc\?node=2/);
  assert.match(design, /\*\*Design source:\*\* https:\/\/www\.figma\.com\/file\/abc \(the bound files above are the approved copy\)/);
});

test("each requirement a screen shows links to it from the spec, and Land points the link at the archive", () => {
  const binding = { file: "prototype/list.png", requirements: ["board"], files: [
    { name: "List", file: "prototype/list.png", requirements: ["board"] },
    { name: "Phone [m]", file: "prototype/2-list.png", requirements: ["board", "export"] }] };
  const links = designLinksByRequirement(binding, "add-board");
  assert.deepEqual(links.get("board"), ["[List](../../changes/add-board/prototype/list.png)",
    "[Phone m](../../changes/add-board/prototype/2-list.png)"]);
  assert.deepEqual(designLinksByRequirement({ file: "prototype/b.html", requirements: ["board"] }, "c").get("board"),
    ["[b.html](../../changes/c/prototype/b.html)"]);
  assert.equal(designLinksByRequirement(null, "c").size, 0);
  // Change adds the links as a detail line of the requirement.
  const requirement = renderRequirementMarkdown({ requirement: "board", description: "The system SHALL show the board.",
    details: [`Design: ${links.get("board").join(", ")}`], scenarios: [] });
  assert.match(requirement, /SHALL show the board\.\n\n- Design: \[List\]\(\.\.\/\.\.\/changes\/add-board\/prototype\/list\.png\), \[Phone m\]/);
  const archived = (id) => id === "add-board" ? "openspec/changes/archive/2026-12-03-add-board" : null;
  const relinked = relinkArchivedDesign(requirement, archived);
  assert.match(relinked, /\(\.\.\/\.\.\/changes\/archive\/2026-12-03-add-board\/prototype\/list\.png\)/);
  assert.equal(relinkArchivedDesign(relinked, archived), relinked, "relinking twice changes nothing");
  assert.equal(relinkArchivedDesign(requirement, () => null), requirement, "a change not archived keeps its link");
});
