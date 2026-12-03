import assert from "node:assert/strict";
import test from "node:test";
import {
  OUTLINE,
  VOLATILE_FIELDS,
  derivedSectionKeys,
  hasNumberedSections,
  headingNames,
  numberSections,
  outlineRow,
  outlineSections,
  sectionHeading,
  stripSectionNumber,
  uxuiDocument
} from "../runtime/workflow/validation/outline-contract.mjs";

const fullDraft = {
  intent: "Let customers request refunds", summary: "Refund requests", why: "Support load",
  userStories: [{ as: "customer", want: "refund", so: "money back" }],
  successCriteria: [{ criterion: "refund in 1 day" }], successMeasure: "time to refund",
  surfaces: ["api"], nonGoals: ["partial refunds"], constraints: ["no new db"],
  impact: "medium", coupling: "low", riskSignals: ["financial"], securityTriggers: ["auth"], consumers: ["web"],
  openQuestions: ["limit?"], decisionLog: [{ question: "q" }], communication: [{ audience: "support" }],
  releaseNote: "Refunds", demo: ["open refunds"],
  capabilityOverviews: [{ capability: "refunds" }, { capability: "billing" }],
  requirements: [
    { key: "a", capability: "refunds", outcome: "x", scenarios: [{ kind: "failure" }] },
    { key: "b", capability: "billing", operation: "modified", outcome: "y" },
    { key: "c", capability: "billing", operation: "removed" }
  ],
  tasks: [{ key: "t" }], investigation: { id: "inv" }, discovery: { rows: [1] }, amendments: [{ revision: 2 }],
  provenance: { source: "draft" }, compliance: { approver: "lead" },
  overview: "Approach", currentState: "Manual", domainLanguage: [{ term: "refund" }], assumptions: ["a"],
  workType: ["api", "ml"], diagram: "flowchart LR\nA-->B", boundaries: [{ boundary: "api" }], tenancy: { model: "pool" },
  userFlow: "flowchart LR\nA-->B", diagrams: [{ source: "sequenceDiagram" }], domain: { types: [1] },
  componentMap: [{ component: "c" }], apiContracts: [{ method: "POST" }], eventContracts: [{ channel: "c" }],
  dataModel: [{ entity: "refund" }], ui: { states: [1] }, configContract: [{ key: "k" }], integrations: [{ system: "psp" }],
  libraryContract: { x: 1 }, migrationPlan: { x: 1 }, performanceAnalysis: { x: 1 }, dependencyChange: { x: 1 },
  deprecationPlan: { x: 1 }, infraPlan: { x: 1 }, privacyAssessment: { x: 1 }, experimentDesign: { x: 1 },
  releasePlan: { x: 1 }, modelCard: { x: 1 }, bugfix: { rootCause: "r" }, refactor: { invariants: ["i"] },
  decisions: [{ id: "DEC-1", status: "accepted", durable: true }], nfr: [{ id: "NFR-1" }], threatModel: { assets: [1] },
  failureMatrix: [{ failure: "f" }], observability: [{ failure: "f" }], trackingPlan: [{ event: "e" }],
  compatibility: "none", rollout: { strategy: "flag" }, capacity: { load: 1 }, recovery: { rpo: "1h" },
  testStrategy: { levels: ["unit"] }, dependencies: [{ name: "psp" }], risks: ["r"], fileMap: [{ path: "a" }],
  testMap: [{ claim: "c" }], prototypeSelection: { id: "p" }
};

const keys = (document, draft, context) => outlineSections(document, draft, context).map((row) => row.key);

test("outline documents are exposed", () => {
  assert.deepEqual(Object.keys(OUTLINE), ["proposal", "design", "uxui", "spec", "tasks"]);
});

test("proposal sections follow the PRD order (§1–§6, §13, §18), then the rest, then the appendices", () => {
  assert.deepEqual(keys("proposal", { ...fullDraft, kpi: [{ key: "K" }], pains: [{ pain: "p" }], solution: "s" },
    { workTypes: ["api"], archived: true }), [
    "header", "summary", "successCriteria", "kpi", "why", "pains", "solution", "definitionOfDone", "userStories",
    "acceptance", "scope", "decisionsToRatify", "impact", "decisionLog", "communication", "demo", "technical",
    "capabilities", "investigation", "discovery", "derived", "provenance", "amendments", "reviewRecord", "complianceRecord"
  ]);
  const rows = outlineSections("proposal", fullDraft, { archived: true });
  const lastBody = rows.findLastIndex((row) => !row.appendix);
  rows.forEach((row, index) => assert.equal(Boolean(row.appendix), index > lastBody, row.key));
  // Headings carry no fixed number: the renderer numbers what renders.
  for (const rows of Object.values(OUTLINE)) for (const row of rows)
    assert.equal(stripSectionNumber(row.heading.en), row.heading.en, row.key);
  // A parent is an earlier row of the same document.
  for (const rows of Object.values(OUTLINE)) for (const [index, row] of rows.entries())
    if (row.parent) assert.ok(rows.slice(0, index).some((candidate) => candidate.key === row.parent), row.key);
});

test("design sections follow the PRD order (§7–§12, §14–§17), then how the system is built, then the appendices", () => {
  assert.deepEqual(keys("design", { ...fullDraft, specs: [{ name: "refunds" }], businessRules: [{ key: "BR-1", covers: ["a"] }] },
    { workTypes: ["api", "library", "migration", "performance",
      "dependency", "deprecation", "infra", "privacy", "experiment", "client-release", "ml"] }), [
    // The draft has UI work: its flow, UI contract, and prototype are uxui.md's.
    "overview", "currentState", "domainLanguage", "businessRules", "functional", "nfr", "decisions",
    "dependencies", "dataModel", "featureMapping", "failureMatrix",
    "assumptions", "workType", "architecture", "tenancy", "runtime", "domainModel", "apiContracts", "eventContracts",
    "configContract", "integrations", "libraryContract", "migrationPlan", "performanceAnalysis",
    "dependencyChange", "deprecationPlan", "infraPlan", "privacyAssessment", "experimentDesign", "releasePlan",
    "modelCard", "bugfix", "refactor", "threatModel", "observability",
    "rollout", "capacity", "recovery", "testStrategy", "risks", "fileMap", "testMap"
  ]);
  // Without UI work they stay in design.md.
  const api = { workType: ["api"], userFlow: "flowchart LR\nA-->B", microcopy: [{ key: "MC-1" }] };
  assert.ok(!uxuiDocument(api));
  assert.deepEqual(keys("design", api).filter((key) => ["userFlow", "microcopy"].includes(key)), ["userFlow", "microcopy"]);
});

test("uxui.md follows the ux-design template: project documents, objective to copy", () => {
  assert.deepEqual(keys("uxui", { ...fullDraft, _designDocs: ["DESIGN.md"], designObjective: "x", personas: [{ name: "a" }],
    informationArchitecture: "m", userJourney: [{ stage: "s" }], flows: [{ key: "f" }], responsive: [{ viewport: "p" }],
    visualDesign: { style: "calm" }, inputValidation: [], motion: [], microcopy: [{ key: "MC" }],
    ui: { surface: "s", components: [{ name: "b" }], accessibility: { standard: "WCAG" } } }), [
    "projectDocs", "designObjective", "personas", "informationArchitecture", "userJourney", "userFlow", "flows",
    "uiContract", "responsive", "designSystem", "components", "prototype", "accessibility", "inputValidation", "motion",
    "microcopy"]);
  // UI work: declared, a UX field, or a feature touching UI files; an explicit empty list counts.
  assert.ok(uxuiDocument({ workType: ["ui"] }));
  assert.ok(uxuiDocument({ motion: [] }));
  assert.ok(uxuiDocument({ workType: ["feature"], tasks: [{ paths: ["src/pages/orders.tsx"] }] }));
  assert.ok(!uxuiDocument({ workType: ["feature"], tasks: [{ paths: ["src/orders.js"] }] }));
});

test("a heading earlier releases used still names its section", () => {
  assert.deepEqual(headingNames(outlineRow("proposal", "why")), ["Problem and goal (Why)", "ปัญหาและเป้าหมาย (Why)", "Why", "เหตุผล"]);
  assert.ok(headingNames(outlineRow("design", "failureMatrix")).includes("Failure matrix"));
  assert.ok(headingNames(outlineRow("design", "decisions")).includes("Decisions"));
  assert.deepEqual(headingNames(outlineRow("design", "tenancy")), ["Tenancy", "การแยก tenant"]);
});

test("spec follows Purpose then ADDED, MODIFIED, REMOVED, and tasks is one ledger", () => {
  assert.deepEqual(keys("spec", fullDraft), ["purpose", "added", "modified", "removed", "rationale"]);
  assert.deepEqual(keys("tasks", fullDraft), ["ledger"]);
  assert.deepEqual(keys("spec", { requirements: [{ key: "a", outcome: "x" }] }), ["purpose", "added"]);
});

test("rows whose condition is false are absent", () => {
  const { tenancy, investigation, constraints, ...rest } = fullDraft;
  assert.ok(!keys("design", rest, { workTypes: ["api"] }).includes("tenancy"));
  assert.ok(!keys("proposal", rest).includes("investigation"));
  const minimal = keys("proposal", { intent: "x" });
  for (const key of ["userStories", "capabilities", "decisionsToRatify", "decisionLog", "communication", "demo",
    "investigation", "discovery", "amendments"]) assert.ok(!minimal.includes(key), key);
  assert.ok(keys("proposal", { decisions: [{ status: "proposed" }] }).includes("decisionsToRatify"));
});

test("work-type detail sections appear only for their work type", () => {
  assert.ok(!keys("design", fullDraft, { workTypes: ["api"] }).includes("modelCard"));
  assert.ok(keys("design", fullDraft, { workTypes: ["ml"] }).includes("modelCard"));
  assert.ok(keys("design", fullDraft).includes("modelCard"), "falls back to draft.workType");
  assert.ok(!keys("design", { workType: "ml" }, {}).includes("modelCard"), "type without the field adds no empty heading");
  assert.ok(!keys("design", { infraPlan: { x: 1 } }, { workTypes: ["feature"] }).includes("infraPlan"));
});

test("no volatile data renders before Land", () => {
  for (const [document, rows] of Object.entries(OUTLINE))
    for (const row of rows.filter((candidate) => candidate.fields.some((field) => VOLATILE_FIELDS.includes(field))))
      assert.ok(row.appendix && row.archiveOnly, `${document}.${row.key} carries volatile data before Land`);
  assert.deepEqual([...VOLATILE_FIELDS].sort(), ["approvers", "evidenceFreshness", "reviewRecord", "status"]);
  const before = outlineSections("proposal", fullDraft, { workTypes: ["api"] });
  assert.ok(before.every((row) => !row.archiveOnly));
  assert.ok(!before.some((row) => row.fields.some((field) => VOLATILE_FIELDS.includes(field))));
  assert.deepEqual(outlineRow("proposal", "header").fields, ["id", "lane", "reviewTier", "riskLevel", "owner", "created"]);
  const archived = keys("proposal", fullDraft, { archived: true });
  assert.ok(archived.includes("reviewRecord") && archived.includes("complianceRecord"));
  assert.ok(!keys("proposal", { ...fullDraft, compliance: undefined }, { archived: true }).includes("complianceRecord"));
});

test("headings localize to Thai and default to English", () => {
  for (const rows of Object.values(OUTLINE)) for (const row of rows) {
    assert.ok(row.heading.en && row.heading.th, `${row.document}.${row.key}`);
  }
  const why = outlineRow("proposal", "why");
  assert.equal(sectionHeading(why, "th"), "ปัญหาและเป้าหมาย (Why)");
  assert.equal(sectionHeading(why, "en"), "Problem and goal (Why)");
  assert.equal(sectionHeading(why, "fr"), "Problem and goal (Why)");
  assert.equal(sectionHeading(why), "Problem and goal (Why)");
});

test("each fact has one home: keys unique and a field feeds at most one author row", () => {
  const homes = new Map();
  for (const [document, rows] of Object.entries(OUTLINE)) {
    assert.equal(new Set(rows.map((row) => row.key)).size, rows.length, `${document} keys unique`);
    for (const row of rows) {
      assert.equal(row.document, document);
      assert.ok(["author", "derived", "machine"].includes(row.owner));
      if (row.owner !== "author") continue;
      for (const field of row.fields) {
        // A UI field has a design.md row for work without uxui.md and a uxui.md
        // row for UI work; the conditions exclude each other (design-render test).
        const earlier = homes.get(field);
        assert.ok(!earlier || (earlier.startsWith("design.") && document === "uxui"),
          `${field} feeds ${earlier} and ${document}.${row.key}`);
        homes.set(field, `${document}.${row.key}`);
      }
    }
  }
});

test("lookup helpers", () => {
  assert.equal(outlineRow("design", "nope"), null);
  assert.equal(outlineRow("design", "tenancy").heading.en, "Tenancy");
  assert.deepEqual(derivedSectionKeys("design"), ["functional", "requirementDetails", "featureMapping", "workType", "fileMap", "testMap"]);
  assert.ok(derivedSectionKeys("proposal").includes("acceptance"));
  assert.ok(!derivedSectionKeys("proposal").includes("summary"));
  assert.throws(() => outlineSections("readme", {}), /unknown outline document/);
});

test("rendered sections are numbered 1, 2, 3 in each file, sub-sections x.1, appendices never", () => {
  const proposal = [
    "# Change: x", "", "## Goal", "", "g", "", "## Success targets (KPI)", "", "k", "",
    "## 9. Problem and goal (Why)", "", "```md", "## Not a section", "```", "",
    "## Definition of done", "", "d", "", "## Scope and out of scope", "", "s", "",
    "## Appendix: Provenance", "", "p", "", "## Impact and risk", "", "late", ""].join("\n");
  const numbered = numberSections(proposal, "proposal");
  assert.deepEqual(numbered.split("\n").filter((line) => line.startsWith("## ") && !line.includes("Not a section")), [
    "## 1. Goal", "## 1.1 Success targets (KPI)", "## 2. Problem and goal (Why)",
    // Its parent (Solution) does not render, so Definition of done is a top-level section.
    "## 3. Definition of done", "## 4. Scope and out of scope",
    "## Appendix: Provenance", "## Impact and risk"]);
  assert.match(numbered, /```md\n## Not a section\n```/);
  assert.equal(numberSections(numbered, "proposal"), numbered, "idempotent");
  assert.ok(hasNumberedSections(numbered));
  assert.ok(!hasNumberedSections(proposal.replace("## 9. ", "## ")));
  const design = numberSections("# Design\n\n## Overview\n\no\n\n## Flow diagram\n\nf\n\n## State model\n\ns\n\n" +
    "## User flows\n\nu\n\n## Decisions (ADR)\n\nd\n\n## File map\n\nm\n", "design");
  assert.deepEqual(design.split("\n").filter((line) => line.startsWith("## ")),
    ["## 1. Overview", "## 2. Flow diagram", "## 2.1 State model", "## 2.2 User flows", "## 3. Decisions (ADR)", "## File map"]);
  for (const [heading, name] of [["15.1 Data requirements", "Data requirements"], ["2. Why", "Why"], ["2FA setup", "2FA setup"]])
    assert.equal(stripSectionNumber(heading), name);
});

test("a '## ' line inside authored content that names no section is not numbered", () => {
  const design = numberSections("# Design\n\n## Current state\n\n## Affected folders\n\nsrc/\n\n## Risks\n\nr\n", "design");
  assert.deepEqual(design.split("\n").filter((line) => line.startsWith("## ")),
    ["## 1. Current state", "## Affected folders", "## 2. Risks"]);
  // The rapid proposal's compact dev document is numbered with the proposal.
  const rapid = numberSections("# Change: x\n\n## Technical details\n\nt\n\n## User flow\n\nf\n\n## Failure matrix\n\nm\n", "proposal");
  assert.deepEqual(rapid.split("\n").filter((line) => line.startsWith("## ")),
    ["## 1. Technical details", "## 2. User flow", "## 3. Failure matrix"]);
});
