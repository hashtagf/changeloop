// Split from semantic-draft.test.mjs (file-size ceiling); the fixture is shared.
import assert from "node:assert/strict";
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync
} from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";
import {
  derivedCapabilityPurpose, normalizeSemanticDraft, renderRequirementMarkdown, renderSpecHeading
} from "../runtime/workflow/draft/semantic-draft.mjs";
import { mergeSemanticDraft } from "../runtime/workflow/draft/semantic-draft-merge.mjs";
import { expandMinimalSemanticDraft } from "../runtime/workflow/draft/semantic-draft-minimal.mjs";
import { MINIMAL_DRAFT_WRITING, semanticDraftTemplate } from "../runtime/workflow/draft/semantic-draft-templates.mjs";
import { SEMANTIC_DRAFT_VERSIONS, isSemanticVersion } from "../runtime/workflow/validation/draft-version.mjs";
import {
  createChangeLifecycle, renderDraftTask, semanticDraftKeepsDesign, synchronizeProposalClassification
} from "../runtime/workflow/change/change-lifecycle.mjs";
import { renderDraftDesign, renderDraftProposal } from "./fixtures/section-numbers.mjs";
import { declaredDraftRisk, deriveDraftRisk, riskLabel, withDerivedRisk } from "../runtime/workflow/validation/draft-risk.mjs";
import { compileSemanticAmendment, writeSemanticAmendment } from "../runtime/workflow/draft/semantic-amendment.mjs";
import { designBlueprintIssues } from "../runtime/workflow/validation/design-blueprints.mjs";
import { WORK_TYPES } from "../runtime/contracts/work-types.mjs";
import { riskLevel } from "../runtime/contracts/scratch-router.mjs";
import { devDocumentIssues, devDocumentShapeIssues } from "../runtime/workflow/validation/dev-document.mjs";
import { changeLifecycleDeps } from "./fixtures/runtime-deps.mjs";
import { slugify, APPROVER_SCRATCH, semanticDraft, semanticDraftV4, minimalDraft, explicitCovers, invoiceSpec, authSpec, specContext, kanbanRequirements, kanbanDraft } from "./fixtures/semantic-draft-fixture.mjs";

test("a new capability is named by the intent's short noun phrase", () => {
  const capability = (intent, paths = ["src/a.js"]) => expandMinimalSemanticDraft(minimalDraft({
    intent, requirements: [minimalDraft().requirements[0]],
    tasks: [{ outcome: "Do it", verify: "npm test", paths }]
  })).requirements[0].capability;
  assert.equal(capability("Users can manage tasks on a browser kanban board"), "kanban-board");
  assert.equal(capability("Users can manage tasks on a browser-based kanban board stored in localStorage"),
    "kanban-board");
  assert.equal(capability("Create kanban board"), "kanban-board");
  assert.equal(capability("Add a dark mode toggle to the settings page"), "dark-mode-toggle");
  assert.equal(capability("Provide a todo list app with localStorage persistence"), "todo-list-app");
  assert.equal(capability("Users can export reports as CSV"), "reports");
  // Nothing sensible remains: the previous intent slug, then a path segment.
  assert.equal(capability("Users can manage"), "users-can-manage");
  assert.equal(capability("ทำบอร์ด", ["src/board/view.js"]), "board");
  for (const intent of ["Users can manage tasks on a browser kanban board", "Create kanban board"])
    assert.ok(capability(intent).split("-").length <= 3);
});

test("a minimal draft's top-level capability names the living spec", () => {
  const named = expandMinimalSemanticDraft(kanbanDraft({ capability: "task-board" }),
    specContext({ auth: authSpec, invoices: invoiceSpec }));
  assert.equal(named.capability, undefined, "the top-level name is not a v4 field");
  assert.deepEqual(named.requirements.map((row) => row.capability),
    ["task-board", "task-board", "task-board"]);
  assert.equal(named._capabilityChoices, undefined);
  const { issues } = normalizeSemanticDraft(named, slugify, { defaultRapidEvidence: true });
  assert.deepEqual(issues, []);
});

test("derived requirement keys are short whole words and headings are readable titles", () => {
  const expanded = expandMinimalSemanticDraft(kanbanDraft());
  assert.deepEqual(expanded.requirements.map((row) => [row.key, row.requirement]), [
    ["show-three-fixed-columns", "Show three fixed columns"],
    ["move-card-to-other-column", "Let the user move a card to any other column"],
    ["persist-cards-in-browser-localstorage", "Persist its cards in browser localStorage"]
  ]);
  for (const { key } of expanded.requirements) {
    assert.ok(key.length <= 40 && key.split("-").length <= 5, key);
    assert.doesNotMatch(key, /-(?:and|the|to|in|of|a|an|or)$/, key);
  }
  assert.deepEqual(expandMinimalSemanticDraft(kanbanDraft()), expanded, "deterministic");
  // Same clause twice: keys and headings stay unique.
  const twice = expandMinimalSemanticDraft(kanbanDraft({
    requirements: [kanbanRequirements[0], kanbanRequirements[0]]
  }));
  assert.deepEqual(twice.requirements.map((row) => [row.key, row.requirement]), [
    ["show-three-fixed-columns", "Show three fixed columns"],
    ["show-three-fixed-columns-2", "Show three fixed columns (2)"]
  ]);
  // Explicit keys and titles are kept verbatim.
  const explicit = expandMinimalSemanticDraft(kanbanDraft({
    requirements: [{ ...kanbanRequirements[0], key: "columns", requirement: "Fixed columns" }]
  }));
  assert.deepEqual([explicit.requirements[0].key, explicit.requirements[0].requirement],
    ["columns", "Fixed columns"]);
  const { draft, issues } = normalizeSemanticDraft(expanded, slugify, { defaultRapidEvidence: true });
  assert.deepEqual(issues, []);
  assert.match(renderRequirementMarkdown(draft.specs[2]),
    /^### Requirement: Persist its cards in browser localStorage\n/);
});

test("a revise keeps the requirement keys and capability its change already uses", () => {
  const legacyKeys = ["show-three-fixed-columns-to-do-in-progress-done",
    "let-the-user-move-a-card-to-any-other-column"];
  const revised = expandMinimalSemanticDraft(kanbanDraft(), {
    priorRequirementKeys: legacyKeys, priorCapabilities: ["users-can-manage-tasks-on-a-browser"]
  });
  assert.deepEqual(revised.requirements.map((row) => [row.key, row.requirement, row.capability]), [
    [legacyKeys[0], undefined, "users-can-manage-tasks-on-a-browser"],
    [legacyKeys[1], undefined, "users-can-manage-tasks-on-a-browser"],
    ["persist-cards-in-browser-localstorage", "Persist its cards in browser localStorage",
      "users-can-manage-tasks-on-a-browser"]
  ]);
});

test("a new capability's delta states a Purpose; an existing one never does", () => {
  const { draft } = normalizeSemanticDraft(expandMinimalSemanticDraft(kanbanDraft()), slugify,
    { defaultRapidEvidence: true });
  assert.equal(draft.specs[0].purpose,
    "Users can manage tasks on a browser kanban board. Requirements: Show three fixed columns; " +
    "Let the user move a card to any other column; Persist its cards in browser localStorage.");
  assert.equal(renderSpecHeading(draft.specs[0], { newCapability: true }),
    `# kanban-board\n\n## Purpose\n\n${draft.specs[0].purpose}`);
  assert.equal(renderSpecHeading(draft.specs[0]), "# kanban-board");
  // A long intent is the whole Purpose; an overview replaces the derivation.
  assert.equal(derivedCapabilityPurpose("Users can drag cards between the three columns of a board", ["X"]),
    "Users can drag cards between the three columns of a board.");
  const overview = normalizeSemanticDraft(expandMinimalSemanticDraft(kanbanDraft({
    capabilityOverviews: { "kanban-board": "Lets one person track work as cards in three columns." }
  })), slugify, { defaultRapidEvidence: true }).draft;
  assert.equal(renderSpecHeading(overview.specs[0], { newCapability: true }),
    "# kanban-board\n\n## Purpose\n\nLets one person track work as cards in three columns.");
});

test("an amendment adding a new capability states its Purpose and a revise keeps headings", (t) => {
  const root = mkdtempSync(join(tmpdir(), "amend-purpose-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const change = join(root, "openspec", "changes", "board");
  mkdirSync(join(change, "specs", "kanban-board"), { recursive: true });
  mkdirSync(join(root, "openspec", "specs", "auth"), { recursive: true });
  writeFileSync(join(root, "openspec", "specs", "auth", "spec.md"), authSpec);
  writeFileSync(join(change, "specs", "kanban-board", "spec.md"), [
    "# kanban-board", "", "## Purpose", "", "Track cards.", "", "## ADDED Requirements", "",
    "### Requirement: Show three fixed columns", "", "The board SHALL show three columns.", "",
    "#### Scenario: Page opens", "", "- **WHEN** the page opens", "- **THEN** three columns show", ""
  ].join("\n"));
  writeFileSync(join(change, "evidence.yaml"), JSON.stringify({ version: 1 }));
  const contract = { version: 1, providers: {}, claims: [{ id: "show-three-fixed-columns",
    requirementKey: "show-three-fixed-columns", scenario: "Page opens", capabilities: ["test"] }] };
  const compiled = compileSemanticAmendment({
    amendment: {
      version: 1, reason: "Build found the board needs an archive of finished cards",
      addRequirements: [
        { key: "archive-done-cards", capability: "card-archive", scenarios: [{ name: "Archive",
          when: "a done card is archived", then: "it leaves the board" }], outcome: "archived" },
        { key: "session-expiry", capability: "auth", scenarios: [{ name: "Expiry",
          when: "a session is idle", then: "it expires" }], outcome: "expired" }
      ],
      reviseRequirements: [{ key: "show-three-fixed-columns", capability: "kanban-board",
        scenario: "Page opens", outcome: "Four columns show" }],
      addTasks: [{ key: "archive", outcome: "Archive cards", paths: ["src/**", "test/**"], verify: "npm test",
        covers: ["archive-done-cards", "session-expiry", "show-three-fixed-columns"] }],
      evidence: { "archive-done-cards": { capabilities: ["test"] },
        "session-expiry": { capabilities: ["test"] },
        "show-three-fixed-columns": { capabilities: ["test"] } }
    },
    contract, slugify, renderTask: () => "",
    tasksContent: "# Tasks\n\n- [ ] **T001** Build [key:impl] [claims:show-three-fixed-columns] — verify: `npm test`\n"
  });
  assert.deepEqual(compiled.issues, []);
  writeSemanticAmendment(change, compiled, slugify, { schema: "foundation-standard" });
  const added = readFileSync(join(change, "specs", "card-archive", "spec.md"), "utf8");
  assert.match(added, /^# card-archive\n\n## Purpose\n\nBuild found the board needs an archive of finished cards\.\n\n## ADDED Requirements\n/);
  assert.doesNotMatch(readFileSync(join(change, "specs", "auth", "spec.md"), "utf8"), /## Purpose/);
  const revised = readFileSync(join(change, "specs", "kanban-board", "spec.md"), "utf8");
  assert.match(revised, /### Requirement: Show three fixed columns\n[\s\S]*Four columns show/);
});

// Derived scenario titles (benchmark: "The user adds a card titled" was cut
// mid-phrase and repeated cases became "(case 2)").
function derivedScenarioNames(scenarios) {
  return expandMinimalSemanticDraft(minimalDraft({
    requirements: [{ description: "The system SHALL manage board cards", scenarios }],
    tasks: [{ outcome: "Build the board", verify: "npm test", paths: ["src/board.js"] }]
  })).requirements[0].scenarios.map((scenario) => scenario.name);
}

test("derived scenario names are whole-word titles without dangling words", () => {
  const names = derivedScenarioNames([
    { when: "The user adds a card titled \"Buy milk\" to the To Do column of the board",
      then: "the card appears in To Do" },
    { when: "The user moves a To Do card into the Done column of the board after review",
      then: "the card appears in Done" },
    { when: "the user opens the board", then: "three columns render" }
  ]);
  assert.deepEqual(names, [
    "User adds a card titled \"Buy milk\" to the To Do column",
    "User moves a To Do card into the Done column of the board",
    "User opens the board"
  ]);
  for (const name of names) {
    assert.ok(name.length <= 60, name);
    assert.doesNotMatch(name, /\b(?:a|an|the|to|of|titled|into|from)$/i, name);
    assert.doesNotMatch(name, /\(case \d+\)/);
  }
});

test("a derived name never cuts inside a quoted title or repeats WHEN", () => {
  const [quoted, short] = derivedScenarioNames([
    { when: "the user adds a card titled \"Prepare the quarterly planning review deck\"",
      then: "the card appears" },
    { when: "user exports", then: "a CSV file is returned" }
  ]);
  // The quote cannot close within the limit, and "titled" would dangle.
  assert.equal(quoted, "User adds a card");
  assert.equal(quoted.includes("\""), false);
  // A short trigger without an article would repeat WHEN; the outcome names it.
  assert.equal(short, "CSV file is returned");
  const { issues } = normalizeSemanticDraft(expandMinimalSemanticDraft(minimalDraft({
    requirements: [{ description: "The system SHALL export",
      scenarios: [{ when: "user exports", then: "a CSV file is returned" }] }],
    tasks: [{ outcome: "Export", verify: "npm test", paths: ["src/export.js"] }]
  })), slugify, { defaultRapidEvidence: true });
  assert.deepEqual(issues, []);
});

test("colliding derived names are told apart by their precondition or outcome", () => {
  const names = derivedScenarioNames([
    { when: "The user deletes a card", then: "the card is removed" },
    { when: "The user deletes a card", given: "the card is the last one in its column",
      then: "the column shows an empty state" },
    { when: "The user deletes a card", then: "an undo notice appears" },
    { when: "The user deletes a card", then: "an undo notice appears" }
  ]);
  assert.deepEqual(names, [
    "User deletes a card",
    "User deletes a card (card is the last one in its column)",
    "User deletes a card (undo notice appears)",
    "User deletes a card (2)"
  ]);
  assert.equal(new Set(names).size, names.length);
  // Deterministic: the same draft yields the same names.
  assert.deepEqual(derivedScenarioNames([
    { when: "The user deletes a card", then: "the card is removed" },
    { when: "The user deletes a card", given: "the card is the last one in its column",
      then: "the column shows an empty state" },
    { when: "The user deletes a card", then: "an undo notice appears" },
    { when: "The user deletes a card", then: "an undo notice appears" }
  ]), names);
});

test("minimal draft decisions record agent defaults without forcing design", () => {
  const expanded = expandMinimalSemanticDraft(minimalDraft({
    requirements: [minimalDraft().requirements[0]],
    decisions: [
      { key: "stack", choice: "Plain HTML and JavaScript", reason: "No build step is needed" },
      { key: "storage", choice: "localStorage" }
    ]
  }));
  assert.deepEqual(expanded.decisions.map((row) => [row.key, row.decidedBy]),
    [["stack", "agent"], ["storage", "agent"]]);
  const { draft, issues } = normalizeSemanticDraft(expanded, slugify, { defaultRapidEvidence: true });
  assert.deepEqual(issues, []);
  // Agent defaults keep the rapid lane; a user decision is design content.
  assert.equal(semanticDraftKeepsDesign(draft, true), false);
  assert.equal(semanticDraftKeepsDesign({
    ...draft, decisions: [{ ...draft.decisions[0], decidedBy: "user" }]
  }, true), true);
  const proposal = renderDraftProposal(draft, { intent: "Export invoices as CSV", schema: "foundation-rapid" });
  assert.match(proposal, /## Decisions\n\n- \*\*stack:\*\* Plain HTML and JavaScript — No build step is needed \(decided by agent\)\n- \*\*storage:\*\* localStorage \(decided by agent\)/);
  assert.doesNotMatch(proposal, /No alternative was open/);
  // The standard lane keeps decisions in design.md, not the proposal.
  assert.doesNotMatch(renderDraftProposal(draft, { intent: "x", schema: "foundation-standard" }),
    /## Decisions/);
  const invalid = normalizeSemanticDraft({ ...expanded,
    decisions: [{ key: "stack", choice: "Vue", decidedBy: "robot" }] }, slugify,
  { defaultRapidEvidence: true });
  assert.match(invalid.issues.join("\n"), /decisions\[0\]\.decidedBy must be user\|agent/);
});

test("a proposal without a stated why does not repeat the intent", () => {
  const { draft } = normalizeSemanticDraft(expandMinimalSemanticDraft(explicitCovers()), slugify,
    { defaultRapidEvidence: true });
  const proposal = renderDraftProposal(draft, { intent: "Export invoices as CSV", schema: "foundation-rapid" });
  assert.match(proposal, /^# Change: Export invoices as CSV\n/);
  assert.doesNotMatch(proposal, /\(Why\)/);
  assert.equal(proposal.split("Export invoices as CSV").length - 1, 1);
  const stated = renderDraftProposal({ ...draft, why: "Accountants reconcile invoices in spreadsheets" },
    { intent: "Export invoices as CSV", schema: "foundation-rapid" });
  assert.match(stated, /## Problem and goal \(Why\)\n\nAccountants reconcile invoices in spreadsheets/);
});

test("a partial draft merges by identity, deletes with null, and drops removed links", () => {
  const prior = {
    version: 4, intent: "Bound intake", why: "Keep intake fast", nonGoals: ["No queue"],
    requirements: [
      { key: "throughput", outcome: "20 per second",
        scenarios: [{ name: "Fast", when: "messages arrive", then: "20 accepted" },
          { name: "Burst", when: "a burst arrives", then: "it is queued" }] },
      { key: "ack", outcome: "Acknowledge after commit", scenarios: [] }
    ],
    tasks: [{ key: "implement", outcome: "Implement", covers: ["throughput", "ack"], verify: "npm test" }],
    evidence: { throughput: { capabilities: ["test"] }, ack: { capabilities: ["test"] } },
    discovery: { coverage: [{ dimension: "compatibility", status: "needs-investigation" }] }
  };
  const frozen = structuredClone(prior);
  const merged = mergeSemanticDraft(prior, {
    why: null,
    nonGoals: ["No queue", "No retry"],
    requirements: [
      { key: "throughput", outcome: "50 per second",
        scenarios: [{ name: "Fast", then: "50 accepted" }, { name: "Burst", $remove: true }] },
      { key: "ack", $remove: true },
      { key: "trim", outcome: "Titles are trimmed" }
    ],
    discovery: { coverage: [{ dimension: "compatibility", status: "not-applicable" }] }
  });
  assert.deepEqual(prior, frozen, "the prior draft is not mutated");
  assert.equal("why" in merged, false);
  assert.deepEqual(merged.nonGoals, ["No queue", "No retry"]);
  assert.deepEqual(merged.requirements.map((row) => row.key), ["throughput", "trim"]);
  assert.deepEqual(merged.requirements[0].scenarios,
    [{ name: "Fast", when: "messages arrive", then: "50 accepted" }]);
  assert.equal(merged.requirements[0].outcome, "50 per second");
  // The removed requirement's evidence and coverage go with it.
  assert.deepEqual(merged.evidence, { throughput: { capabilities: ["test"] } });
  assert.deepEqual(merged.tasks[0].covers, ["throughput"]);
  assert.equal(merged.tasks[0].outcome, "Implement");
  assert.deepEqual(merged.discovery.coverage, [{ dimension: "compatibility", status: "not-applicable" }]);
  // An entry without the identity is appended; an array without one is replaced.
  assert.equal(mergeSemanticDraft(prior, { requirements: [{ outcome: "New" }] }).requirements.length, 3);
  assert.deepEqual(mergeSemanticDraft({ risks: [{ risk: "a" }] }, { risks: [{ risk: "b" }] }).risks,
    [{ risk: "b" }]);
  assert.throws(() => mergeSemanticDraft(prior, []), /patch must be a JSON object/);
  assert.throws(() => mergeSemanticDraft(null, {}), /requires the change's prior draft/);
});

test("a partial draft entry merges by any identity it names, and an unmatched $remove fails", () => {
  const prior = {
    requirements: [
      { key: "throughput", name: "Throughput", outcome: "20 per second" },
      { key: "ack", name: "Acknowledge", outcome: "Acknowledge after commit" }
    ]
  };
  const byName = mergeSemanticDraft(prior, {
    requirements: [{ name: "Throughput", outcome: "50 per second" },
      { name: "Acknowledge", $remove: true }]
  });
  assert.deepEqual(byName.requirements,
    [{ key: "throughput", name: "Throughput", outcome: "50 per second" }],
    "an entry named by name merges instead of appending a duplicate");
  assert.throws(() => mergeSemanticDraft(prior, {
    requirements: [{ key: "missing", $remove: true }]
  }), /"\$remove" names key 'missing', which matches no existing entry/);
  assert.throws(() => mergeSemanticDraft(prior, {
    requirements: [{ outcome: "unnamed", $remove: true }]
  }), /"\$remove" entry names no key or name/);
  assert.deepEqual(prior.requirements.map((row) => row.key), ["throughput", "ack"]);
});

function riskDraft(overrides = {}) {
  return {
    version: 4,
    intent: "Change one bounded outcome",
    requirements: [{ key: "outcome", description: "The system SHALL return the result",
      scenarios: [{ name: "Result", when: "Input arrives", then: "The result is returned" }] }],
    tasks: [{ key: "do", outcome: "Implement", covers: ["outcome"], paths: ["src/result.js"],
      verify: "npm test" }],
    ...overrides
  };
}

const tasksAt = (...paths) => paths.map((path, index) => ({
  key: `t${index}`, outcome: "Implement", covers: ["outcome"], paths: [path], verify: "npm test"
}));

test("risk derivation reads coupling from service, package, and repository spans", () => {
  assert.deepEqual(deriveDraftRisk(riskDraft()),
    { impact: "low", coupling: "isolated", reasons: { impact: [], coupling: [] } });
  assert.deepEqual(deriveDraftRisk(riskDraft({
    tasks: tasksAt("services/orders/**", "services/billing/src/a.js") })).reasons.coupling,
  ["tasks span services/billing, services/orders"]);
  assert.equal(deriveDraftRisk(riskDraft({
    tasks: tasksAt("packages/ui/**", "packages/core/**") })).coupling, "coupled");
  // Two folders of one service are not two services.
  assert.equal(deriveDraftRisk(riskDraft({
    tasks: tasksAt("services/orders/src/**", "services/orders/test/**") })).coupling, "isolated");
  assert.equal(deriveDraftRisk(riskDraft({
    tasks: tasksAt("src/a.js", "src/b.js") })).coupling, "isolated");
  assert.deepEqual(deriveDraftRisk(riskDraft({
    repositories: [{ id: "root" }, { id: "web", mode: "write" }] })).reasons.coupling,
  ["repositories root, web"]);
  assert.deepEqual(deriveDraftRisk(riskDraft({ integrations: [{ name: "Stripe" }] }))
    .reasons.coupling, ["declares integrations"]);
});

test("risk derivation reads data and published-contract work as medium impact", () => {
  assert.equal(deriveDraftRisk(riskDraft({ tasks: tasksAt("schema.sql") })).impact, "medium");
  assert.equal(deriveDraftRisk(riskDraft({ tasks: tasksAt("migration.mjs") })).impact, "medium");
  assert.equal(deriveDraftRisk(riskDraft({ tasks: tasksAt("src/api/notes.js") })).impact, "medium");
  assert.equal(deriveDraftRisk(riskDraft({ tasks: tasksAt("src/workers/sync.js") })).impact, "medium");
  assert.match(deriveDraftRisk(riskDraft({
    intent: "Version the order event schema" })).reasons.impact.join(), /published contract/);
  assert.match(deriveDraftRisk(riskDraft({
    requirements: [{ key: "outcome", description: "The system SHALL restore rows on rollback",
      scenarios: [{ name: "Undo", when: "Rolled back", then: "Rows return" }] }]
  })).reasons.impact.join(), /data work \('rollback'\)/);
  // A model file alone is not persistence; ordinary words are not contracts.
  assert.equal(deriveDraftRisk(riskDraft({ tasks: tasksAt("src/models/note.js") })).impact, "low");
  assert.equal(deriveDraftRisk(riskDraft({ intent: "Show the event list" })).impact, "low");
  // A bare "payloads" is function input (a validator's argument), not a contract;
  // a request/response payload is.
  assert.equal(deriveDraftRisk(riskDraft({
    intent: "Reject invalid seat counts; create_workspace returns 422 for such payloads" })).impact, "low");
  assert.match(deriveDraftRisk(riskDraft({
    intent: "Change the response payload shape" })).reasons.impact.join(), /published contract/);
  // A declared work type replaces text inference; persistence paths still count.
  assert.equal(deriveDraftRisk(riskDraft({ workType: ["bugfix"],
    intent: "Fix the API rounding" })).impact, "low");
  assert.equal(deriveDraftRisk(riskDraft({ workType: ["bugfix"],
    tasks: tasksAt("db/schema.sql") })).impact, "medium");
  assert.equal(deriveDraftRisk(riskDraft({ workType: ["api"] })).impact, "medium");
});

test("derived risk only raises, records why, and is removed from the stored draft", () => {
  const spanning = riskDraft({ tasks: tasksAt("services/a/**", "services/b/**") });
  const raised = withDerivedRisk({ ...spanning, impact: "low", coupling: "isolated" });
  assert.equal(raised.coupling, "coupled");
  assert.equal(raised.impact, "low");
  assert.equal(riskLabel(raised, "coupling"),
    "coupled (derived: tasks span services/a, services/b; declared isolated)");
  assert.equal(riskLabel(raised, "impact"), "low");
  assert.deepEqual(declaredDraftRisk(raised), { ...spanning, impact: "low", coupling: "isolated" });
  assert.deepEqual(declaredDraftRisk(withDerivedRisk(spanning)), spanning);
  // Re-deriving a derived draft is stable, and a narrowed draft derives again.
  assert.deepEqual(withDerivedRisk(raised), raised);
  assert.equal(withDerivedRisk({ ...raised, tasks: tasksAt("services/a/**") }).coupling, "isolated");
  // Declared high stays high; legacy drafts and unknown values are untouched.
  const high = withDerivedRisk(riskDraft({ impact: "high", tasks: tasksAt("db/a.sql") }));
  assert.equal(high.impact, "high");
  assert.equal(high._riskDerivation, undefined);
  const legacy = { version: 1, tasks: tasksAt("services/a/**", "services/b/**") };
  assert.equal(withDerivedRisk(legacy), legacy);
  assert.equal(withDerivedRisk(riskDraft({ coupling: "loose",
    tasks: tasksAt("services/a/**", "services/b/**") })).coupling, "loose");
});

test("a derived standard draft says why in its proposal and its evidence repair", () => {
  const source = withDerivedRisk(riskDraft({
    capability: undefined, securityTriggers: ["auth"],
    requirements: [{ key: "outcome", capability: "orders", description: "The system SHALL return the result",
      scenarios: [{ name: "Result", when: "Input arrives", then: "The result is returned" }] }],
    tasks: tasksAt("services/orders/**", "services/billing/**")
  }));
  const { draft, issues } = normalizeSemanticDraft(source, slugify, { defaultRapidEvidence: true });
  assert.match(issues.join("\n"), /requires evidence\['outcome'\]\.capabilities .*the harness derived coupling coupled \(derived: tasks span services\/billing, services\/orders\)/);
  assert.equal(draft.coupling, "coupled");
  const proposal = renderDraftProposal(draft, { intent: draft.intent, schema: "foundation-standard" });
  assert.match(proposal, /^- \*\*Coupling:\*\* coupled \(derived: tasks span services\/billing, services\/orders\)$/m);
  // Resolve keeps the reason while the value holds and replaces it otherwise.
  assert.equal(synchronizeProposalClassification(proposal, { impact: "low", coupling: "coupled" }),
    proposal);
  assert.match(synchronizeProposalClassification(proposal, { coupling: "isolated" }),
    /^- \*\*Coupling:\*\* isolated$/m);
});

function investigationDraft() {
  const source = semanticDraft({ integrations: [], nonGoals: ["Never delete payment history"],
    decisions: [{ key: "storage", choice: "Keep existing storage", reason: "Avoid migration" }] });
  source.investigation = { version: 2, id: "payment-research", outcome: "ready-for-change",
    summary: "Keep retries safe", changeIntent: source.intent, statePath: ".foundation/investigations/payment-research.json",
    stateDigest: "bound-at-runtime", sourceDigest: "bound-at-runtime",
    intake: { purpose: "change", intent: { goal: "Safe retries", outcome: "One payment", scope: ["Payment retries"] },
      conversation: [{ key: "request", speaker: "user", statement: "Keep history and avoid duplicate charges", source: "session:message:1" }],
      requirements: [
        { key: "retry", revision: 1, kind: "behavior", statement: "Avoid duplicate charges", status: "stated", material: true, origin: "user", examples: ["Timeout then retry"], criteria: ["Exactly one charge"], conversationKeys: ["request"] },
        { key: "history", revision: 1, kind: "non-goal", statement: "Never delete payment history", status: "stated", material: true, origin: "user", conversationKeys: ["request"] },
        { key: "storage", revision: 1, kind: "constraint", statement: "Keep existing storage", status: "stated", material: true, origin: "user", conversationKeys: ["request"] }
      ], questions: [{ key: "result", question: "How many charges?", status: "answered", answer: "Exactly one", conversationKeys: ["request"] }],
      experiments: [{ key: "local", question: "Does retry duplicate?", status: "complete", criteria: ["one charge"],
        findings: ["No duplicates"], limitations: ["Local fixture only"], requirementRefs: [{ key: "retry", revision: 1 }] }],
      historyGaps: ["An earlier session is unavailable"] }
  };
  source.investigationCoverage = [
    { sourceKey: "retry", sourceRevision: 1, targets: [{ kind: "requirement", key: "payment-retry" }, { kind: "scenario", key: "payment-retry", scenario: "timeout" }] },
    { sourceKey: "history", sourceRevision: 1, targets: [{ kind: "non-goal", key: "Never delete payment history" }] },
    { sourceKey: "storage", sourceRevision: 1, targets: [{ kind: "design", key: "storage" }] }
  ];
  return source;
}

test("investigation coverage accepts real many-to-many targets and reports uncovered user requirements", () => {
  const source = investigationDraft();
  assert.deepEqual(normalizeSemanticDraft(source, slugify).issues, []);
  source.investigationCoverage.pop();
  assert.match(normalizeSemanticDraft(source, slugify).issues.join("\n"), /storage@1.*uncovered/);
  source.investigationCoverage[0].targets[1].scenario = "missing-scenario";
  assert.match(normalizeSemanticDraft(source, slugify).issues.join("\n"), /invalid scenario target/);
});

test("coverage rejects superseded intent, duplicate source rows and nonexistent targets", () => {
  const source = investigationDraft();
  source.investigationCoverage.push(source.investigationCoverage[0]);
  source.investigation.intake.requirements[0].status = "superseded";
  source.investigationCoverage[1].targets[0].key = "Drop all history";
  const issues = normalizeSemanticDraft(source, slugify).issues.join("\n");
  assert.match(issues, /repeats source/);
  assert.match(issues, /not current user intent/);
  assert.match(issues, /invalid non-goal target/);
});

test("compiled proposal retains examples, criteria, decisions, experiment limitations and conversation gaps", () => {
  const source = investigationDraft(), { draft, issues } = normalizeSemanticDraft(source, slugify);
  assert.deepEqual(issues, []);
  const packet = renderDraftProposal(draft, { id: "payment", intent: source.intent, schema: "foundation-standard" });
  for (const detail of ["Timeout then retry", "Exactly one charge", "Keep existing storage",
    "Local fixture only", "An earlier session is unavailable", "session:message:1", "retry@1", "scenario: payment-retry / timeout"])
    assert.ok(packet.includes(detail), detail);
  assert.match(packet, /agent must compare meaning/);
  const thai = renderDraftProposal({ ...draft, language: "th" }, { intent: source.intent, schema: "foundation-standard" });
  assert.match(thai, /ความครบของ requirement/);
  assert.match(thai, /ช่องว่างของประวัติ/);
});

test("legacy handoffs and changes without investigation require no retroactive coverage", () => {
  const source = investigationDraft();
  source.investigation.version = 1;
  delete source.investigationCoverage;
  assert.deepEqual(normalizeSemanticDraft(source, slugify).issues, []);
  delete source.investigation;
  assert.deepEqual(normalizeSemanticDraft(source, slugify).issues, []);
});

test("semantic amendments cannot orphan a retained investigation requirement", () => {
  const source = investigationDraft();
  const { draft } = normalizeSemanticDraft(source, slugify);
  const tasksContent = draft.tasks.map((task, i) => renderDraftTask(task, i)).join("\n");
  const result = compileSemanticAmendment({
    amendment: { version: 1, reason: "Remove retry", removeRequirements: [{ key: "payment-retry", migration: "Retain records" }] },
    contract: { version: 2, claims: draft.claims, providers: {} }, tasksContent, slugify,
    renderTask: renderDraftTask, semanticDraftVersion: 4, investigationSource: source
  });
  assert.match(result.issues.join("\n"), /invalid requirement target|invalid scenario target/);
});

const TWO_CONSTRAINTS = ["Keep the existing payment table", "Respond within 200 ms"];

test("draft constraints render under design §14, or after the out-of-scope list in a rapid proposal", () => {
  const state = { intent: "Keep payment retries safe", schema: "foundation-standard" };
  const plain = normalizeSemanticDraft(semanticDraftV4({ nonGoals: ["No refunds"] }), slugify);
  const constrained = normalizeSemanticDraft(semanticDraftV4({
    nonGoals: ["No refunds"], constraints: TWO_CONSTRAINTS
  }), slugify);
  assert.deepEqual(constrained.issues, []);
  assert.deepEqual(constrained.draft.constraints, TWO_CONSTRAINTS);
  const section = "### Constraints\n\n- Keep the existing payment table\n- Respond within 200 ms";
  // Standard: one home in design.md; the proposal is unchanged by them.
  assert.equal(renderDraftProposal(constrained.draft, state), renderDraftProposal(plain.draft, state));
  assert.ok(renderDraftDesign(constrained.draft).includes(`## Dependencies and constraints\n\n${section}`));
  // Rapid has no design.md: they close Scope, after the out-of-scope list.
  const rapid = renderDraftProposal(constrained.draft, { ...state, schema: "foundation-rapid" });
  assert.ok(rapid.includes(`\n\n${section}`), rapid);
  assert.ok(rapid.indexOf("### Out of scope") < rapid.indexOf("### Constraints"));
  // Without constraints there is no section and every other line is unchanged.
  assert.equal(Object.hasOwn(plain.draft, "constraints"), false);
  const unconstrained = renderDraftProposal(plain.draft, { ...state, schema: "foundation-rapid" });
  assert.doesNotMatch(unconstrained, /### Constraints/);
  assert.equal(rapid.replace(`\n\n${section}`, ""), unconstrained);
});

test("constraints must be an array of non-empty strings", () => {
  for (const constraints of ["Keep the existing payment table", ["Keep it", ""], ["ok", 3]]) {
    const issues = normalizeSemanticDraft(semanticDraftV4({ constraints }), slugify).issues;
    assert.ok(issues.includes("semantic draft constraints must be an array of non-empty strings"),
      JSON.stringify(constraints));
  }
});

test("investigation coverage maps a requirement to a constraint by its exact text", () => {
  const source = investigationDraft();
  source.constraints = ["Keep existing storage"];
  source.investigationCoverage[2].targets = [{ kind: "constraint", key: "Keep existing storage" }];
  assert.deepEqual(normalizeSemanticDraft(source, slugify).issues, []);
  source.investigationCoverage[2].targets = [{ kind: "constraint", key: "Keep the storage" }];
  assert.match(normalizeSemanticDraft(source, slugify).issues.join("\n"),
    /storage@1' has missing or invalid constraint target 'Keep the storage'/);
  source.investigationCoverage.pop();
  assert.match(normalizeSemanticDraft(source, slugify).issues.join("\n"),
    /storage@1' is uncovered; map to requirement, scenario, non-goal, constraint or design/);
});

test("an amendment keeps the change's constraints for investigation coverage", () => {
  const source = investigationDraft();
  source.constraints = ["Keep existing storage"];
  source.investigationCoverage[2].targets = [{ kind: "constraint", key: "Keep existing storage" }];
  const { draft } = normalizeSemanticDraft(source, slugify);
  const tasksContent = draft.tasks.map((task, i) => renderDraftTask(task, i)).join("\n");
  const compile = (amendment) => compileSemanticAmendment({
    amendment: { version: 1, reason: "Name the audit sink", ...amendment },
    contract: { version: 2, claims: draft.claims, providers: {} }, tasksContent, slugify,
    renderTask: renderDraftTask, semanticDraftVersion: 4, investigationSource: source
  });
  assert.doesNotMatch(compile({}).issues.join("\n"), /constraint target/);
  assert.match(compile({ constraints: ["Move to new storage"] }).issues.join("\n"),
    /invalid constraint target 'Keep existing storage'/);
});

test("a benchmark provider needs at least three runs and a non-negative regression limit", () => {
  const issuesFor = (provider) => normalizeSemanticDraft(semanticDraftV4({
    execution: { version: 1, services: {}, providers: {
      performance: { adapter: "benchmark", command: ["npm", "run", "bench"], ...provider }
    } }
  }), slugify).issues.filter((issue) => issue.includes("execution.providers"));
  assert.deepEqual(issuesFor({}), [], "omitted values take the defaults");
  assert.deepEqual(issuesFor({ runs: 3, maxRegressionPercent: 0 }), []);
  assert.match(issuesFor({ runs: 1 }).join("\n"),
    /execution\.providers\.performance\.runs must be at least 3/);
  assert.match(issuesFor({ runs: 4.5 }).join("\n"), /runs must be at least 3/);
  assert.match(issuesFor({ maxRegressionPercent: -1 }).join("\n"),
    /maxRegressionPercent must be a number of at least 0/);
  assert.match(issuesFor({ maxRegressionPercent: "10" }).join("\n"), /maxRegressionPercent/);
  // Only the benchmark adapter carries these fields.
  assert.deepEqual(normalizeSemanticDraft(semanticDraftV4({
    execution: { version: 1, services: {}, providers: {
      performance: { adapter: "command", command: ["npm", "run", "bench"], runs: 1 }
    } }
  }), slugify).issues.filter((issue) => issue.includes("execution.providers")), []);
});

function startFixture(t) {
  const root = mkdtempSync(join(tmpdir(), "semantic-fixes-start-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const changes = join(root, "openspec", "changes");
  const runtime = join(root, ".foundation", "runtime");
  const writeJson = (path, value) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
  };
  for (const schema of ["foundation-rapid", "foundation-standard"]) {
    const templates = join(root, "openspec", "schemas", schema, "templates");
    mkdirSync(templates, { recursive: true });
    writeFileSync(join(templates, "proposal.md"), "# <title>\n");
    writeFileSync(join(templates, "tasks.md"), "- [ ] **T001** replace-with-task\n");
    writeJson(join(templates, "evidence.yaml"), { version: 2, claims: [{
      id: "replace-with-stable-claim-id", scenario: "replace-with", impact: "low",
      capabilities: ["test"] }] });
    writeJson(join(templates, "execution.yaml"), { version: 1, providers: {}, services: {} });
    writeJson(join(templates, "repositories.yaml"), {
      version: 1, repositories: [{ id: "root", mode: "write", dependsOn: [] }] });
    writeJson(join(templates, "handoffs.yaml"), { version: 1, operations: [] });
    writeFileSync(join(templates, "design.md"), "# Design for <title>\n");
    writeFileSync(join(templates, "spec.md"), "## ADDED Requirements\n");
  }
  mkdirSync(join(changes, "archive", "2026-09-01-fix-rounding"), { recursive: true });
  const draftPath = join(root, "draft.json");
  const lifecycle = createChangeLifecycle(changeLifecycleDeps({
    root, policy: () => ({ workflow: { grounding: "optional" }, land: {} }), securityTerms: [],
    fail: (message) => { throw new Error(message); }, pathInside: () => true,
    readJson: (path) => JSON.parse(readFileSync(path, "utf8")), writeJson, slugify,
    changePath: (id) => join(changes, id),
    loadRuntime: (id) => JSON.parse(readFileSync(join(runtime, `${id}.json`), "utf8")),
    saveRuntime: (state) => writeJson(join(runtime, `${state.id}.json`), state),
    setOperationChangeId: () => {}, initialBudget: () => ({}), gitHead: () => "head",
    preexistingDirty: () => ({}), now: () => "2026-09-02T00:00:00.000Z",
    bindClaudeSession: () => {}, validate: () => {}, createSandbox: () => {},
    showPacket: () => {}, measureStage: (_stage, operation) => operation(),
    trapFailures: (operation) => operation(),
    rollbackStart: (id) => {
      rmSync(join(changes, id), { recursive: true, force: true });
      rmSync(join(runtime, `${id}.json`), { force: true });
      return [];
    }
  }));
  const start = (overrides = {}) => {
    writeJson(draftPath, {
      version: 4, id: "fix-change", intent: "Return the bounded result",
      impact: "low", coupling: "isolated",
      requirements: [{
        key: "bounded-result", capability: "fix-change", operation: "added",
        scenarios: [{ name: "Bounded input", when: "A bounded input arrives",
          then: "The bounded result is returned" }],
        outcome: "The bounded result is returned"
      }],
      tasks: [{ key: "implement-bounded-result", outcome: "Implement the bounded result",
        covers: ["bounded-result"], paths: ["src/**", "test/**"], verify: "npm test" }],
      evidence: { "bounded-result": { capabilities: ["test"] } },
      ...overrides
    });
    const prior = console.log;
    console.log = () => {};
    try { return lifecycle.startAtomic(draftPath); }
    finally { console.log = prior; }
  };
  const state = () => JSON.parse(readFileSync(join(runtime, "fix-change.json"), "utf8"));
  const proposal = () => readFileSync(join(changes, "fix-change", "proposal.md"), "utf8");
  return { root, changes, start, state, proposal };
}

test("a draft that fixes an archived change records it in state and proposal", (t) => {
  const value = startFixture(t);
  // A declared fix owes the analogous-boundary coverage row.
  value.start({ fixes: ["fix-rounding"], constraints: TWO_CONSTRAINTS, discovery: {
    coverage: [{ dimension: "input-boundary", status: "covered", covers: ["bounded-result"] }],
    decisions: []
  } });
  assert.deepEqual(value.state().fixes, ["fix-rounding"]);
  assert.match(value.proposal(), /^- \*\*Fixes:\*\* fix-rounding$/m);
  assert.match(value.proposal(), /## Constraints\n\n- Keep the existing payment table\n- Respond within 200 ms/);
});

test("fixes naming an unarchived change is an agent draft edit at inspect", (t) => {
  const value = startFixture(t);
  const action = value.start({ fixes: ["zzz"] });
  assert.equal(action.action, "EDIT");
  assert.equal(action.owner, "agent");
  assert.equal(action.boundary, "draft-validation");
  assert.ok(action.intake.issues.includes("semantic draft fixes zzz is not an archived change"));
  assert.equal(existsSync(join(value.changes, "fix-change")), false);
  // An active (unarchived) change of that name is not archived either.
  mkdirSync(join(value.changes, "zzz"), { recursive: true });
  assert.ok(value.start({ fixes: ["zzz"] }).intake.issues
    .includes("semantic draft fixes zzz is not an archived change"));
  assert.match(value.start({ fixes: "fix-rounding" }).intake.issues.join("\n"),
    /fixes must be an array of archived change ids/);
});

test("a benchmark provider below three runs is an agent draft edit at inspect", (t) => {
  const value = startFixture(t);
  const action = value.start({ execution: { version: 1, services: {}, providers: {
    test: { adapter: "benchmark", command: ["npm", "run", "bench"], runs: 1 } } } });
  assert.equal(action.action, "EDIT");
  assert.equal(action.boundary, "draft-validation");
  assert.match(action.intake.issues.join("\n"), /runs must be at least 3/);
});

test("a draft without fixes leaves state and proposal without them", (t) => {
  const value = startFixture(t);
  value.start();
  assert.equal(Object.hasOwn(value.state(), "fixes"), false);
  assert.doesNotMatch(value.proposal(), /Fixes:/);
  assert.doesNotMatch(value.proposal(), /## Constraints/);
});

// v5 is v4 semantics plus folder prose; 4 and 5 are the accepted versions
// (v1-v3 were retired in 3.7) and every version check goes through one helper.
test("draft version helpers accept only 4 and 5", () => {
  assert.deepEqual(SEMANTIC_DRAFT_VERSIONS, [4, 5]);
  assert.deepEqual([2, 3, 4, 5, 6, undefined].map(isSemanticVersion),
    [false, false, true, true, false, false]);
});

test("a v5 folder draft normalizes like v4 and records version 5", () => {
  const v4 = normalizeSemanticDraft(semanticDraftV4(), slugify);
  // The shape loadDraftFolder returns: change.json fields plus split prose.
  const v5 = normalizeSemanticDraft(semanticDraftV4({
    version: 5,
    prose: { proposal: { why: "Retries double-charge today." }, design: {} }
  }), slugify);
  assert.deepEqual(v5.issues, v4.issues);
  assert.ok(!v5.issues.some((issue) => /version/.test(issue)));
  assert.equal(v5.draft._semanticVersion, 5);
  assert.deepEqual(v5.draft.discovery, v4.draft.discovery);
  assert.ok(v5.draft.discovery, "v5 keeps v4 discovery normalization");
  assert.deepEqual(v5.draft.claims, v4.draft.claims);
  assert.equal(v5.draft.prose.proposal.why, "Retries double-charge today.");
});

test("v3 and v4 fixtures still normalize without version issues", () => {
  for (const source of [semanticDraft(), semanticDraftV4()]) {
    const result = normalizeSemanticDraft(source, slugify);
    assert.ok(!result.issues.some((issue) => /version/.test(issue)), result.issues.join("\n"));
    assert.equal(result.draft._semanticVersion, source.version);
  }
});

test("an unknown draft version names the accepted versions", () => {
  const result = normalizeSemanticDraft(semanticDraftV4({ version: 6 }), slugify);
  assert.ok(result.issues.includes("semantic draft version must be 4 or 5"),
    result.issues.join("\n"));
});

test("a minimal draft without a version still defaults to v4", () => {
  const expanded = expandMinimalSemanticDraft(minimalDraft());
  assert.equal((expanded.draft || expanded).version, 4);
});

test("no literal semantic-version check remains outside the helper", () => {
  const runtime = new URL("../runtime/", import.meta.url);
  const files = [
    "workflow/draft/semantic-draft.mjs", "workflow/change/change-lifecycle.mjs",
    ...readdirSync(new URL("workflow/validation/", runtime))
      .filter((name) => name.endsWith(".mjs") && name !== "draft-version.mjs")
      .map((name) => `workflow/validation/${name}`)
  ];
  const literal = /\[3, ?4\]|(?:_semanticVersion|semanticDraftVersion|\b(?:source|draft|input)\??\.version)\s*[!=]==\s*[345]\b/;
  const offenders = files.flatMap((file) =>
    readFileSync(new URL(file, runtime), "utf8").split("\n")
      .map((line, index) => literal.test(line) ? `${file}:${index + 1}: ${line.trim()}` : null)
      .filter(Boolean));
  assert.deepEqual(offenders, []);
});

// High and Critical drafts owe a way to undo them; every answer stays possible.
test("a High or Critical draft being started or revised must say how to undo it", () => {
  const { scratch: _drop, ...base } = semanticDraft({ scratch: APPROVER_SCRATCH });
  const issuesFor = (extra) => normalizeSemanticDraft({ ...base, scratch: APPROVER_SCRATCH, ...extra }, slugify,
    { requireUndo: true }).issues.filter((issue) => issue.includes("undo"));
  const high = issuesFor({ impact: "high" });
  assert.equal(high.length, 1);
  assert.match(high[0], /scratch\.undo is required for risk level High \(impact:high\): say how to undo it, or 'none: <reason>'/);
  // The level names its cause, so a heavy signal the agent declared is visible.
  assert.match(issuesFor({ impact: "low", riskSignals: ["access-control"] })[0],
    /risk level High \(impact:low, risk:access-control\)/);
  // A medium draft with a heavy signal is High; with impact high and money it is Critical.
  assert.match(issuesFor({ impact: "medium", riskSignals: ["financial"] })[0], /risk level High/);
  assert.match(issuesFor({ impact: "high", riskSignals: ["financial"] })[0], /risk level Critical/);
  assert.deepEqual(issuesFor({ impact: "medium" }), []);
  assert.deepEqual(issuesFor({ impact: "low" }), []);
});

test("every way of answering undo satisfies the rule, including a plain none with a reason", () => {
  const issuesFor = (extra, scratch = APPROVER_SCRATCH) => normalizeSemanticDraft(
    { ...semanticDraft({ impact: "high", scratch }), ...extra }, slugify, { requireUndo: true })
    .issues.filter((issue) => issue.includes("undo") || issue.includes("rollback"));
  assert.deepEqual(issuesFor({}, { ...APPROVER_SCRATCH, undo: "Turn the flag off" }), []);
  assert.deepEqual(issuesFor({}, { ...APPROVER_SCRATCH, undo: "none: the emails were already sent" }), []);
  assert.deepEqual(issuesFor({ rollout: { strategy: "flag at 10%", rollback: "turn the flag off", rollbackProof: "toggle test" } }), []);
  assert.deepEqual(issuesFor({ dataFix: { scope: "s", snapshot: "s", dryRun: "d", rerunSafe: "y", rollback: "restore" } }), []);
  assert.deepEqual(issuesFor({ pipelinePlan: { changes: "c", permissions: "p", blastRadius: "b", rollback: "revert" } }), []);
  assert.deepEqual(issuesFor({ dependencyChange: [{ package: "p", from: "1", to: "2", rollbackPin: "1", provenance: "x", sbom: "y" }] }), []);
});

test("an undo of bare none or unknown is a repair that asks for the reason, at any impact", () => {
  for (const impact of ["low", "medium", "high"]) {
    const issues = normalizeSemanticDraft(semanticDraft({ impact, scratch: { ...APPROVER_SCRATCH, undo: "none" } }),
      slugify, { requireUndo: true }).issues.filter((issue) => issue.includes("undo"));
    assert.equal(issues.length, 1, impact);
    assert.match(issues[0], /scratch\.undo says none or unknown without a reason/);
  }
});

test("the undo rule is off for callers that do not ask for it, such as an amendment", () => {
  const issues = normalizeSemanticDraft(semanticDraft({ impact: "high", scratch: APPROVER_SCRATCH }), slugify)
    .issues.filter((issue) => issue.includes("undo"));
  assert.deepEqual(issues, []);
});

// Paid runs sent 4 of 10 first drafts back because the harness raised impact
// or risk from the draft and then required approval lines the template called
// optional. The template's rule must name exactly what the derivation uses.
test("the template's scratch rule names every work type and signal that makes the lines required", () => {
  const rule = MINIMAL_DRAFT_WRITING.scratch;
  const listed = (rule.match(/workType includes ([^,]+(?:, [^,]+)*?), when/) || [])[1] || "";
  const named = new Set(listed.replace(/\bor\b/g, "").split(/[,\s]+/).filter(Boolean));
  for (const type of WORK_TYPES) {
    const draft = { version: 4, workType: [type], intent: "x",
      requirements: [{ key: "r", description: "The system SHALL x" }],
      tasks: [{ key: "t", outcome: "x", paths: ["src/x.js"], verify: "npm test" }] };
    assert.equal(deriveDraftRisk(draft).impact === "medium", named.has(type),
      `work type ${type}: derivation and template rule agree`);
  }
  for (const signal of ["access-control", "persisted-data-change", "external-integration", "performance-slo",
    "user-interface", "high-operational-risk", "external-side-effect", "financial", "input-domain"]) {
    const high = riskLevel({ riskSignals: [signal], impact: "low" }).level === "High";
    assert.equal(rule.includes(signal), high, `signal ${signal}: undo rule and risk level agree`);
  }
});

test("a raised impact names its evidence on each required approval line", () => {
  const draft = withDerivedRisk(semanticDraft({ workType: ["api"], impact: "low" }));
  const { scratch: _drop, ...bare } = draft;
  const issues = normalizeSemanticDraft(bare, slugify, { requireScratch: true }).issues
    .filter((issue) => /scratch\.\w+ is required for impact/.test(issue));
  assert.equal(issues.length, 4);
  for (const issue of issues) assert.match(issue, /impact medium \(derived: declared work type api\)/);
});

// A revised requirement without evidence cost a paid run one amend round; the
// repair now carries the exact block to add.
test("an amendment without evidence gets a copyable block keyed by its requirements", () => {
  const { issues } = compileSemanticAmendment({
    amendment: { version: 1, reason: "Build found a coercion case",
      reviseRequirements: [{ key: "request-timeout", capability: "config", operation: "added",
        description: "The system SHALL coerce numeric strings",
        scenarios: [{ name: "String value", when: "the file sets \"3000\"", then: "3000 is used" }] }] },
    contract: { version: 1, claims: [], providers: {} },
    tasksContent: "# Tasks\n", slugify, renderTask: renderDraftTask
  });
  assert.ok(issues.some((issue) => issue.includes(
    '"evidence": {"request-timeout":{"capabilities":["test"]}} at the amendment top level')), issues.join("\n"));
});

test("an API draft that crosses no boundary passes with boundaries 'none: <reason>'", () => {
  const { workTypeExamples: examples, workType: _type, userFlow: _flow, ...base } = semanticDraftTemplate();
  const draft = { ...base, workType: ["api"], ...structuredClone(examples.api),
    boundaries: "none: one process; the API calls no other service, queue, or store" };
  assert.deepEqual(devDocumentIssues(draft), []);
  assert.deepEqual(designBlueprintIssues(draft), []);
  assert.deepEqual(devDocumentShapeIssues(draft), []);
  assert.match(examples.use, /'none: <reason>'.*boundaries/);
});

// Paid runs repaired drafts for ';'-joined cases (3 of 10 lanes) and for a
// modified requirement named by a new key; the template states both rules.
test("the template states one case per scenario line and how to name a modified requirement", () => {
  assert.match(MINIMAL_DRAFT_WRITING.scenarios, /never join cases with ';'/);
  assert.match(MINIMAL_DRAFT_WRITING.modify, /operation 'modified' and requirement to its exact '### Requirement:' name/);
});
