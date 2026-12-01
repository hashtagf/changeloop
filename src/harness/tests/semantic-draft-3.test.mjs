// Split from semantic-draft.test.mjs (file-size ceiling); the fixture is shared.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";
import { normalizeSemanticDraft, renderRequirementMarkdown, renderSpecHeading } from "../runtime/workflow/draft/semantic-draft.mjs";
import { expandMinimalSemanticDraft } from "../runtime/workflow/draft/semantic-draft-minimal.mjs";
import { MINIMAL_DRAFT_WRITING, minimalSemanticDraftTemplate, semanticDraftTemplate } from "../runtime/workflow/draft/semantic-draft-templates.mjs";
import { requiredProvidersOperation } from "../runtime/workflow/change/required-providers.mjs";
import { classifyReviewRisk } from "../runtime/evidence/review-routing.mjs";
import { compileSemanticAmendment, writeSemanticAmendment } from "../runtime/workflow/draft/semantic-amendment.mjs";
import { appendRequirementToSpec } from "../runtime/workflow/draft/amendment-tasks.mjs";
import { designBlueprintIssues, designBlueprintWarnings } from "../runtime/workflow/validation/design-blueprints.mjs";
import { LIGHT_WORK, WORK_TYPES } from "../runtime/contracts/work-types.mjs";
import { devDocumentIssues, devDocumentShapeIssues, requiredDevSections } from "../runtime/workflow/validation/dev-document.mjs";
import { splitProse } from "../runtime/workflow/draft/draft-folder.mjs";
import { slugify, namedScenarios, semanticDraft, semanticDraftV4, revisionFixture, revisionSpec, minimalDraft, explicitCovers, invoiceSpec, authSpec, specContext } from "./fixtures/semantic-draft-fixture.mjs";

test("semantic amendment revises an existing requirement in place", (t) => {
  const compiled = compileSemanticAmendment({
    ...revisionFixture([
      "- [x] **T001** Build A and B [key:impl] [claims:a,b] — verify: `npm test`"
    ]),
    amendment: {
      version: 1,
      reason: "Measured load changed the throughput target",
      reviseRequirements: [{
        key: "a", capability: "change", scenario: "A runs faster",
        outcome: "A runs at 50 per second"
      }],
      addTasks: [{ key: "rework-a", outcome: "Raise A throughput", covers: ["a"],
        paths: ["src/**", "test/**"], verify: "npm test" }],
      evidence: { a: { capabilities: ["test"] } }
    }
  });
  assert.deepEqual(compiled.issues, []);
  assert.deepEqual(compiled.changedClaimIds, ["a"]);
  assert.deepEqual(compiled.addedClaimIds, []);
  assert.deepEqual(compiled.removedClaimIds, []);
  assert.deepEqual(compiled.revisedRequirementKeys, ["a"]);
  assert.deepEqual(compiled.claims.map((claim) => claim.id), ["b", "a"]);
  assert.equal(compiled.claims.find((claim) => claim.id === "a").scenario, "A runs faster");
  assert.match(compiled.tasksContent, /^- \[x\] \*\*T001\*\*.*\[claims:a,b\]/m);
  assert.match(compiled.tasksContent, /^- \[ \] \*\*T002\*\* Raise A throughput.*\[claims:a\]/m);
  assert.deepEqual(compiled.revisedSpecs[0].priorScenarios, ["A runs"]);

  const root = mkdtempSync(join(tmpdir(), "revise-amend-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "specs", "change"), { recursive: true });
  writeFileSync(join(root, "specs", "change", "spec.md"), revisionSpec);
  writeFileSync(join(root, "proposal.md"), "# Change\n");
  writeFileSync(join(root, "evidence.yaml"), JSON.stringify({ version: 1 }));
  writeSemanticAmendment(root, compiled, slugify, { schema: "foundation-standard" });
  const spec = readFileSync(join(root, "specs", "change", "spec.md"), "utf8");
  assert.match(spec, /#### Scenario: A runs faster[\s\S]*50 per second/);
  assert.doesNotMatch(spec, /20 per second/);
  assert.match(spec, /### Requirement: b[\s\S]*#### Scenario: B runs/);
  assert.match(spec, /## Operator notes\n\nPreserve this manual section\./);
  assert.equal(spec.match(/### Requirement:/g).length, 2);
});

test("revise and remove match the key's own block when scenario names are shared", (t) => {
  const contract = {
    version: 1,
    claims: [
      { id: "a-success", requirementKey: "a", scenario: "Success", capabilities: ["test"] },
      { id: "a-failure", requirementKey: "a", scenario: "Failure", capabilities: ["test"] },
      { id: "b", requirementKey: "b", scenario: "Success", capabilities: ["test"] }
    ],
    providers: {}
  };
  const spec = [
    "# change", "", "## ADDED Requirements", "",
    "### Requirement: a", "", "The system SHALL run A.", "",
    "#### Scenario: Success", "", "- **WHEN** a", "- **THEN** a ok", "",
    "#### Scenario: Failure", "", "- **WHEN** a fails", "- **THEN** a reported", "",
    "### Requirement: b", "", "The system SHALL run B.", "",
    "#### Scenario: Success", "", "- **WHEN** b", "- **THEN** b old", ""
  ].join("\n");
  const tasksContent = "# Tasks\n\n- [ ] **T001** Build [key:impl] [claims:a-success,a-failure,b] — verify: `npm test`\n";
  const write = (amendment) => {
    const compiled = compileSemanticAmendment({
      amendment: { version: 1, ...amendment }, contract, tasksContent, slugify,
      renderTask: () => ""
    });
    assert.deepEqual(compiled.issues, []);
    const root = mkdtempSync(join(tmpdir(), "shared-scenario-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    mkdirSync(join(root, "specs", "change"), { recursive: true });
    writeFileSync(join(root, "specs", "change", "spec.md"), spec);
    writeFileSync(join(root, "evidence.yaml"), JSON.stringify({ version: 1 }));
    writeSemanticAmendment(root, compiled, slugify, { schema: "foundation-standard" });
    return readFileSync(join(root, "specs", "change", "spec.md"), "utf8");
  };
  const revised = write({
    reviseRequirements: [{ key: "b", capability: "change", scenario: "Success",
      outcome: "B returns new" }],
    evidence: { b: { capabilities: ["test"] } }
  });
  assert.match(revised, /### Requirement: a[\s\S]*a ok[\s\S]*a reported/);
  assert.match(revised, /B returns new/);
  assert.doesNotMatch(revised, /b old/);
  const removed = write({ removeRequirements: [{ key: "b", migration: "Dropped" }] });
  assert.match(removed, /### Requirement: a[\s\S]*a ok[\s\S]*a reported/);
  assert.doesNotMatch(removed, /Requirement: b|b old/);
});

test("a revision cannot move a requirement to another capability or operation", (t) => {
  for (const [row, expected] of [
    [{ capability: "payments" }, /cannot revise 'a' from change\/added to payments\/added; remove it and add/],
    [{ capability: "change", operation: "modified" },
      /cannot revise 'a' from change\/added to change\/modified; remove it and add/]
  ]) {
    const compiled = compileSemanticAmendment({
      ...revisionFixture([
        "- [ ] **T001** Build A and B [key:impl] [claims:a,b] — verify: `npm test`"
      ]),
      amendment: {
        version: 1,
        reviseRequirements: [{ key: "a", scenario: "A runs", outcome: "A moved", ...row }],
        evidence: { a: { capabilities: ["test"] } }
      },
      loadCanonicalSpec: () => "## Requirements\n\n### Requirement: a\n\n#### Scenario: A runs\n"
    });
    assert.deepEqual(compiled.issues, []);
    const root = mkdtempSync(join(tmpdir(), "revise-move-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    mkdirSync(join(root, "specs", "change"), { recursive: true });
    writeFileSync(join(root, "specs", "change", "spec.md"), revisionSpec);
    writeFileSync(join(root, "evidence.yaml"), JSON.stringify({ version: 1 }));
    assert.throws(() => writeSemanticAmendment(root, compiled, slugify,
      { schema: "foundation-standard" }), expected);
    assert.equal(readFileSync(join(root, "specs", "change", "spec.md"), "utf8"), revisionSpec);
    assert.equal(existsSync(join(root, "specs", "payments")), false);
  }
});

test("an ambiguous requirement block fails the amendment instead of guessing", (t) => {
  const contract = { version: 1, providers: {}, claims: [
    { id: "a", requirementKey: "a", scenario: "Success", capabilities: ["test"] },
    { id: "b", requirementKey: "b", scenario: "Other", capabilities: ["test"] }
  ] };
  const compiled = compileSemanticAmendment({
    amendment: { version: 1, removeRequirements: [{ key: "a", migration: "Dropped" }] },
    contract, slugify, renderTask: () => "",
    tasksContent: "# Tasks\n\n- [ ] **T001** Build [key:impl] [claims:a,b] — verify: `npm test`\n"
  });
  assert.deepEqual(compiled.issues, []);
  const root = mkdtempSync(join(tmpdir(), "ambiguous-block-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "specs", "change"), { recursive: true });
  const spec = ["# change", "", "## ADDED Requirements", "",
    "### Requirement: a", "", "A.", "", "#### Scenario: Success", "",
    "### Requirement: a copy", "", "A again.", "", "#### Scenario: Success", ""].join("\n");
  writeFileSync(join(root, "specs", "change", "spec.md"), spec);
  writeFileSync(join(root, "evidence.yaml"), JSON.stringify({ version: 1 }));
  assert.throws(() => writeSemanticAmendment(root, compiled, slugify,
    { schema: "foundation-standard" }),
  /cannot identify the requirement block for 'a': 2 blocks carry its scenarios/);
  assert.equal(readFileSync(join(root, "specs", "change", "spec.md"), "utf8"), spec);
});

test("a revised requirement needs an open task", () => {
  const compiled = compileSemanticAmendment({
    ...revisionFixture([
      "- [x] **T001** Build A and B [key:impl] [claims:a,b] — verify: `npm test`"
    ]),
    amendment: {
      version: 1,
      reviseRequirements: [{ key: "a", capability: "change", scenario: "A runs",
        outcome: "A runs at 50 per second" }],
      evidence: { a: { capabilities: ["test"] } }
    }
  });
  assert.match(compiled.issues.join("\n"),
    /revises 'a' but no open task covers it; add a task with addTasks/);
  assert.equal(compiled.tasksContent, undefined);

  const open = compileSemanticAmendment({
    ...revisionFixture([
      "- [ ] **T001** Build A and B [key:impl] [claims:a,b] — verify: `npm test`"
    ]),
    amendment: {
      version: 1,
      reviseRequirements: [{ key: "a", capability: "change", scenario: "A runs",
        outcome: "A runs at 50 per second" }],
      evidence: { a: { capabilities: ["test"] } }
    }
  });
  assert.deepEqual(open.issues, []);
});

test("semantic amendment removes a requirement and its claims", (t) => {
  const compiled = compileSemanticAmendment({
    ...revisionFixture([
      "- [x] **T001** Build A and B [key:impl] [claims:a,b] — verify: `npm test`"
    ]),
    amendment: {
      version: 1,
      reason: "B moved to a follow-up",
      removeRequirements: [{ key: "b", migration: "B ships in a successor change" }]
    }
  });
  assert.deepEqual(compiled.issues, []);
  assert.deepEqual(compiled.removedClaimIds, ["b"]);
  assert.deepEqual(compiled.invalidatedClaims, []);
  assert.deepEqual(compiled.claims.map((claim) => claim.id), ["a"]);
  assert.deepEqual(compiled.providers.lint.claims, ["a"]);
  assert.match(compiled.tasksContent, /^- \[x\] \*\*T001\*\*.*\[claims:a\]/m);

  const root = mkdtempSync(join(tmpdir(), "remove-amend-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "specs", "change"), { recursive: true });
  writeFileSync(join(root, "specs", "change", "spec.md"), revisionSpec);
  writeFileSync(join(root, "proposal.md"), "# Change\n");
  writeFileSync(join(root, "evidence.yaml"), JSON.stringify({ version: 1 }));
  writeSemanticAmendment(root, compiled, slugify, { schema: "foundation-standard" });
  const spec = readFileSync(join(root, "specs", "change", "spec.md"), "utf8");
  assert.doesNotMatch(spec, /Requirement: b|B runs/);
  assert.match(spec, /### Requirement: a[\s\S]*## Operator notes/);
  assert.match(readFileSync(join(root, "proposal.md"), "utf8"),
    /## Amendment removed requirements[\s\S]*\| b \| B ships in a successor change \|/);
});

test("removing a requirement cannot orphan a task", () => {
  const args = revisionFixture([
    "- [x] **T001** Build A [key:impl-a] [claims:a] — verify: `npm test`",
    "- [ ] **T002** Build B [key:impl-b] [claims:b] — verify: `npm test`"
  ]);
  const orphaned = compileSemanticAmendment({ ...args, amendment: {
    version: 1, removeRequirements: [{ key: "b", migration: "Dropped" }]
  } });
  assert.match(orphaned.issues.join("\n"),
    /would leave task\(s\) T002 without requirement coverage; move their coverage with updateTasks/);
  const moved = compileSemanticAmendment({ ...args, amendment: {
    version: 1, removeRequirements: [{ key: "b", migration: "Dropped" }],
    updateTasks: [{ key: "impl-b", covers: ["a"] }]
  } });
  assert.deepEqual(moved.issues, []);
  assert.match(moved.tasksContent, /^- \[ \] \*\*T002\*\*.*\[claims:a\]/m);
});

test("amendment requirement keys are unambiguous", () => {
  const args = revisionFixture([
    "- [ ] **T001** Build A and B [key:impl] [claims:a,b] — verify: `npm test`"
  ]);
  const compile = (amendment) =>
    compileSemanticAmendment({ ...args, amendment: { version: 1, ...amendment } }).issues.join("\n");
  assert.match(compile({}),
    /requires a non-empty addRequirements, reviseRequirements, or removeRequirements array/);
  assert.match(compile({
    reviseRequirements: [{ key: "missing", capability: "change", scenario: "x", outcome: "y" }],
    evidence: { missing: { capabilities: ["test"] } }
  }), /'missing' does not exist; only existing requirements can be revised or removed/);
  assert.match(compile({
    reviseRequirements: [{ key: "a", capability: "change", scenario: "x", outcome: "y" }],
    removeRequirements: [{ key: "a", migration: "gone" }],
    evidence: { a: { capabilities: ["test"] } }
  }), /'a' is named more than once across add, revise, and remove/);
  assert.match(compile({ removeRequirements: [{ key: "b" }] }),
    /removeRequirements\[0\]\.migration is required/);
  assert.match(compile({
    removeRequirements: [{ key: "b", migration: "gone" }],
    updateTasks: [{ key: "impl", covers: ["b"] }]
  }), /covers removed requirement 'b'/);
});

test("a version-4 revision accepts optional discovery coverage for revised requirements", () => {
  const args = revisionFixture([
    "- [ ] **T001** Build A and B [key:impl] [claims:a,b] — verify: `npm test`"
  ]);
  const amendment = {
    version: 1,
    reviseRequirements: [{ key: "a", capability: "change", scenario: "A runs",
      outcome: "A runs at 50 per second" }],
    evidence: { a: { capabilities: ["test"] } }
  };
  assert.deepEqual(compileSemanticAmendment({ ...args, amendment, semanticDraftVersion: 4 })
    .issues, []);
  amendment.discovery = {
    coverage: [
      "current-behavior", "affected-actor", "desired-behavior", "success-path",
      "failure-path", "input-boundary", "compatibility", "non-goals", "verification"
    ].map((dimension) => ({ dimension, status: "covered", covers: ["a"] })),
    decisions: []
  };
  const compiled = compileSemanticAmendment({ ...args, amendment, semanticDraftVersion: 4 });
  assert.deepEqual(compiled.issues, []);
  assert.equal(compiled.discovery.coverage.length, 9);
});

// 3.7.0 started changes from v3 drafts. Such an in-flight change stays
// amendable after upgrade; only legacy (non-semantic) agreements are refused.
test("a change started from a v3 draft is still amendable under current rules", () => {
  const args = revisionFixture([
    "- [ ] **T001** Build A and B [key:impl] [claims:a,b] — verify: `npm test`"
  ]);
  const amendment = {
    version: 1,
    reviseRequirements: [{ key: "a", capability: "change", scenario: "A runs",
      outcome: "A runs at 50 per second" }],
    evidence: { a: { capabilities: ["test"] } }
  };
  assert.deepEqual(compileSemanticAmendment({ ...args, amendment, semanticDraftVersion: 3 })
    .issues, []);
  for (const version of [null, 2])
    assert.match(compileSemanticAmendment({ ...args, amendment, semanticDraftVersion: version })
      .issues.join("\n"), /requires semanticDraftVersion 3, 4, or 5/);
});

function readableDraft(requirement, extra = {}) {
  const value = semanticDraftV4(extra);
  value.requirements = [{ key: "payment-retry", capability: "payment-control",
    operation: "added", ...requirement }];
  value.tasks = [{ key: "implement-retry", outcome: "Implement retries",
    covers: ["payment-retry"], paths: ["src/**", "test/**"], verify: "npm test" }];
  value.evidence = { "payment-retry": { capabilities: ["test"] } };
  delete value.integrations;
  return value;
}

test("v4 specs render a titled capability, GIVEN/AND scenarios, and detail bullets", () => {
  const { draft, issues } = normalizeSemanticDraft(readableDraft({
    description: "The service SHALL record at most one payment per retry.",
    details: ["A retry reuses the original idempotency key"],
    outcome: "one payment is recorded",
    scenarios: [{ name: "Retry succeeds", given: "a payment timed out once",
      when: "the client retries", then: "one payment is recorded",
      and: ["the retry returns the original receipt"] }]
  }, { language: "en", capabilityOverviews: [{ capability: "payment-control",
    title: "Payment retries", overview: "Retries never charge twice." }] }), slugify);
  assert.deepEqual(issues, []);
  const [spec] = draft.specs;
  assert.equal(renderSpecHeading(spec), "# Payment retries\n\nRetries never charge twice.");
  assert.equal(renderRequirementMarkdown(spec), [
    "### Requirement: payment-retry", "",
    "The service SHALL record at most one payment per retry.", "",
    "- A retry reuses the original idempotency key", "",
    "#### Scenario: Retry succeeds", "",
    "- **GIVEN** a payment timed out once",
    "- **WHEN** the client retries",
    "- **THEN** one payment is recorded",
    "- **AND** the retry returns the original receipt"
  ].join("\n"));
});

test("v4 rejects scenarios and statements that are hard to read", () => {
  const issuesFor = (requirement, extra) =>
    normalizeSemanticDraft(readableDraft(requirement, extra), slugify).issues.join("\n");
  assert.match(issuesFor({ outcome: "one payment is recorded",
    scenario: "the client retries" }), /scenarios\[0\]\.name is required/);
  assert.match(issuesFor({ outcome: "x is recorded", scenarios: [{
    name: "The client retries", when: "the client retries", then: "x" }] }),
  /name repeats WHEN/);
  assert.match(issuesFor({ outcome: "x is recorded", scenarios: [{ name: "Mixed",
    when: "the client retries; or the server restarts", then: "x" }] }),
  /when joins several cases with ';'/);
  assert.match(issuesFor({ outcome: "x", description: "The service SHALL a; b; c; d.",
    scenarios: [{ name: "One", when: "w", then: "t" }] }), /statement is too long/);
  assert.match(issuesFor({ outcome: "บันทึกการชำระเงินครั้งเดียว",
    scenarios: [{ name: "หนึ่ง", when: "w", then: "t" }] }), /description is required/);
  assert.match(issuesFor({ outcome: "x", description: "Payments are recorded once.",
    scenarios: [{ name: "One", when: "w", then: "t" }] }), /SHALL or MUST/);
  assert.match(issuesFor({ outcome: "x", scenarios: [{ name: "One", when: "w", then: "t" }] },
    { language: "thai language" }), /BCP 47/);
  assert.match(issuesFor({ outcome: "x", scenarios: [{ name: "One", when: "w", then: "t" }] },
    { capabilityOverviews: [{ capability: "unknown", overview: "o" }] }),
  /matches no requirement capability/);
});

// A headless agent wrote capabilityOverviews keyed by capability and spent an
// inspect round on "must be an array"; the natural map form now normalizes.
test("capabilityOverviews accepts an object keyed by capability", () => {
  const heading = (capabilityOverviews) => {
    const { draft, issues } = normalizeSemanticDraft(readableDraft({
      outcome: "one payment is recorded",
      scenarios: [{ name: "Retry succeeds", when: "the client retries", then: "one payment" }]
    }, { capabilityOverviews }), slugify);
    assert.deepEqual(issues, []);
    assert.ok(Array.isArray(draft.capabilityOverviews));
    return renderSpecHeading(draft.specs[0]);
  };
  assert.equal(heading({ "payment-control": { title: "Payment retries",
    overview: "Retries never charge twice." } }),
  "# Payment retries\n\nRetries never charge twice.");
  assert.equal(heading({ "payment-control": "Retries never charge twice." }),
    "# payment-control\n\nRetries never charge twice.");
  const bad = normalizeSemanticDraft(readableDraft({ outcome: "x",
    scenarios: [{ name: "One", when: "w", then: "t" }] },
  { capabilityOverviews: "payment-control" }), slugify).issues.join("\n");
  assert.match(bad, /capabilityOverviews must be an array of \{ capability, title, overview \} or an object keyed by capability/);
  // Optional and capability-bound: the template leaves it out so editing a
  // requirement capability can never strand a stale overview.
  assert.equal(semanticDraftTemplate().capabilityOverviews, undefined);
});

test("v4 builds a grammatical SHALL statement", () => {
  const statement = (outcome) => {
    const value = readableDraft({ outcome,
      scenarios: [{ name: "One", when: "w", then: "t" }] });
    return normalizeSemanticDraft(value, slugify).draft.specs[0].description;
  };
  assert.equal(statement("a board renders three columns"),
    "The system SHALL ensure that a board renders three columns.");
  assert.equal(statement("The card appears in To Do."),
    "The system SHALL ensure that the card appears in To Do.");
  assert.equal(statement("record at most one payment"),
    "The system SHALL record at most one payment.");
  assert.equal(statement("The board SHALL keep three columns."),
    "The board SHALL keep three columns.");
});

test("non-Latin scenario titles get positional claim ids and usable trace labels", () => {
  const { draft, issues } = normalizeSemanticDraft(readableDraft({
    description: "ระบบ SHALL บันทึกการชำระเงินครั้งเดียว", outcome: "บันทึกครั้งเดียว",
    scenarios: [
      { name: "สำเร็จ", given: "ชำระเงินหมดเวลาหนึ่งครั้ง", when: "ลองใหม่", then: "บันทึกหนึ่งรายการ" },
      { name: "หมดเวลาอีก", when: "ลองใหม่แล้วหมดเวลา", then: "ยังลองใหม่ได้" }
    ]
  }, { language: "th" }), slugify);
  assert.deepEqual(issues, []);
  assert.deepEqual(draft.claims.map((claim) => claim.id),
    ["payment-retry-1", "payment-retry-2"]);
  assert.match(renderRequirementMarkdown(draft.specs[0]), /- \*\*GIVEN\*\* ชำระเงินหมดเวลาหนึ่งครั้ง/);
});

test("an amendment that opens a new capability file starts with its heading", () => {
  const content = appendRequirementToSpec("", {
    name: "payment-control", title: "Payment retries", overview: "Retries never charge twice.",
    operation: "added", requirement: "Retry", description: "The service SHALL retry.",
    scenarios: [{ name: "Retry", when: "w", then: "t" }]
  });
  assert.match(content, /^# Payment retries\n\nRetries never charge twice\.\n\n## ADDED Requirements/);
});

test("modifying a canonical requirement preserves its GIVEN and AND lines", () => {
  const canonical = [
    "# payment-control", "", "## Requirements", "",
    "### Requirement: payment-retry", "", "The service SHALL retry.", "",
    "#### Scenario: Retry succeeds", "",
    "- **GIVEN** a payment timed out", "- **WHEN** the client retries",
    "- **THEN** one payment is recorded", "- **AND** the receipt is reused"
  ].join("\n");
  const { draft } = normalizeSemanticDraft(readableDraft({
    operation: "modified", requirement: "payment-retry",
    description: "The service SHALL retry once.", outcome: "x",
    scenarios: [{ name: "Retry fails", when: "the retry fails", then: "an error is shown" }]
  }), slugify, { loadCanonicalSpec: () => canonical });
  const rendered = renderRequirementMarkdown(draft.specs[0]);
  assert.match(rendered, /GIVEN\*\* a payment timed out[\s\S]*AND\*\* the receipt is reused/);
  assert.match(rendered, /Scenario: Retry fails/);
});

function rapidDraftWithoutEvidence(overrides = {}) {
  const { evidence: _omitted, integrations: _none, ...draft } = semanticDraft({
    impact: "low", coupling: "isolated", acceptance: { required: false }
  });
  return { ...draft, ...overrides };
}

test("a rapid draft may omit evidence capabilities and proves with test, discovery, and review", () => {
  const result = normalizeSemanticDraft(rapidDraftWithoutEvidence(), slugify,
    { defaultRapidEvidence: true });
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.draft._defaultedEvidence, ["payment-retry", "audit-result"]);
  assert.ok(result.draft.claims.every((claim) => claim.capabilities.join() === "test"));
  const test = result.draft.execution.providers.test;
  assert.equal(test.adapter, "test-discovery");
  assert.deepEqual(test.command.slice(0, 2), ["sh", "-c"]);
  assert.match(test.command[2], /npm test -- payment-retry/);
  // Installed consumers run risk-tiered review: a low-risk rapid change needs
  // exactly one ai-full attempt and nothing more from the author.
  const state = { impact: "low", coupling: "isolated", securityTriggers: [], waivers: [] };
  const route = classifyReviewRisk({ state, claims: result.draft.claims,
    capabilities: new Set(["test"]), grounding: {} });
  assert.deepEqual([route.tier, route.route, route.maxAiAttempts], ["low", ["ai-full"], 1]);
  const required = requiredProvidersOperation({
    loadRuntime: () => state,
    evidence: () => ({ providers: result.draft.execution.providers, claims: result.draft.claims }),
    providerCapability: (provider, config) => config?.capability || provider,
    reviewPolicy: () => ({ required: true, tier: route.tier }),
    resolvedAcceptance: () => ({ required: false }),
    policyCapabilitySplit: () => ({ enforced: [] }),
    foundationPolicy: () => ({ quality: { changeGate: "warn" } })
  }, "rapid");
  assert.deepEqual(required, ["discovery", "review", "test"]);
});

test("docs or chore work defaults omitted capabilities to static-analysis by exit code", () => {
  for (const workType of [["docs"], ["chore"], ["docs", "chore"]]) {
    const result = normalizeSemanticDraft(rapidDraftWithoutEvidence({ workType }), slugify,
      { defaultRapidEvidence: true });
    assert.deepEqual(result.issues, [], workType.join());
    assert.ok(result.draft.claims.every((claim) =>
      claim.capabilities.join() === "static-analysis"), workType.join());
    const providers = result.draft.execution.providers;
    assert.deepEqual(Object.keys(providers), ["static-analysis"]);
    assert.equal(providers["static-analysis"].adapter, "command");
  }
  // Inferred from paths: a task touching only Markdown is docs work.
  const inferred = rapidDraftWithoutEvidence();
  inferred.tasks = inferred.tasks.map((task) => ({ ...task, paths: ["README.md"] }));
  assert.ok(normalizeSemanticDraft(inferred, slugify, { defaultRapidEvidence: true })
    .draft.claims.every((claim) => claim.capabilities.join() === "static-analysis"));
  // Mixed work, product work, and authored capabilities keep their evidence.
  assert.ok(normalizeSemanticDraft(rapidDraftWithoutEvidence({ workType: ["docs", "feature"] }),
    slugify, { defaultRapidEvidence: true }).draft.claims.every((claim) =>
    claim.capabilities.join() === "test"));
  assert.ok(normalizeSemanticDraft(rapidDraftWithoutEvidence({ workType: ["docs"],
    evidence: { "payment-retry": { capabilities: ["test"] },
      "audit-result": { capabilities: ["test"] } } }), slugify,
  { defaultRapidEvidence: true }).draft.claims.every((claim) =>
    claim.capabilities.join() === "test"));
});

test("evidence defaults apply in both lanes; only security triggers, opt-out, and v3 callers keep them explicit", () => {
  const missing = /requires evidence\['payment-retry'\]\.capabilities/;
  // Standard lane (impact, coupling, review, acceptance) defaults like rapid
  // and records the keys, so the proposal can say the harness chose them.
  for (const overrides of [{ impact: "medium" }, { impact: "high" }, { reviewRequired: true },
    { acceptance: { required: true, reason: "UX" } }, { coupling: "coupled" }]) {
    const result = normalizeSemanticDraft(rapidDraftWithoutEvidence(overrides), slugify,
      { defaultRapidEvidence: true });
    assert.deepEqual(result.issues, [], JSON.stringify(overrides));
    assert.deepEqual(result.draft._defaultedEvidence, ["payment-retry", "audit-result"]);
    assert.ok(result.draft.claims.every((claim) => claim.capabilities.join() === "test"));
  }
  // A declared security trigger keeps the capability choice with the author.
  const triggered = normalizeSemanticDraft(
    rapidDraftWithoutEvidence({ securityTriggers: ["auth"], evidence: {} }), slugify,
    { defaultRapidEvidence: true });
  assert.ok(triggered.issues.some((issue) => missing.test(issue)));
  assert.ok(normalizeSemanticDraft(rapidDraftWithoutEvidence({ securityTriggers: ["auth"] }),
    slugify, { defaultRapidEvidence: true }).issues
    .some((issue) => /requires an 'evidence' object/.test(issue)));
  // Agent-provided capabilities are never replaced by the default.
  const kept = normalizeSemanticDraft(rapidDraftWithoutEvidence({ impact: "medium", evidence: {
    "payment-retry": { capabilities: ["test", "compatibility"] } } }), slugify,
  { defaultRapidEvidence: true });
  assert.deepEqual(kept.issues, []);
  assert.deepEqual(kept.draft._defaultedEvidence, ["audit-result"]);
  assert.deepEqual(kept.draft.claims.find((claim) =>
    claim.requirementKey === "payment-retry").capabilities, ["test", "compatibility"]);
  // Callers that do not opt in (amendments) keep the explicit contract.
  assert.ok(normalizeSemanticDraft(rapidDraftWithoutEvidence({ evidence: {} }), slugify)
    .issues.some((issue) => missing.test(issue)));
  // An explicit empty list is an authored decision, not an omission.
  assert.ok(normalizeSemanticDraft(rapidDraftWithoutEvidence({
    evidence: { "payment-retry": { capabilities: [] }, "audit-result": { capabilities: ["test"] } }
  }), slugify, { defaultRapidEvidence: true }).issues
    .some((issue) => /requires at least one evidence capability/.test(issue)));
  // Declared capabilities are kept verbatim.
  const declared = normalizeSemanticDraft(rapidDraftWithoutEvidence({
    evidence: { "payment-retry": { capabilities: ["test", "static-analysis"] } }
  }), slugify, { defaultRapidEvidence: true });
  assert.deepEqual(declared.issues, []);
  assert.deepEqual(declared.draft._defaultedEvidence, ["audit-result"]);
  assert.deepEqual(declared.draft.claims.find((claim) =>
    claim.requirementKey === "payment-retry").capabilities, ["test", "static-analysis"]);
});

test("colliding derived claim IDs are disambiguated deterministically", () => {
  // Truncates like the runtime slugify, so long shared title prefixes collide.
  const truncating = (value) => String(value).toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").slice(0, 64).replace(/-+$/, "");
  const prefix = "producer emits v2 envelopes with the negotiated schema version header";
  const input = (version) => {
    const value = semanticDraft({ version, integrations: [] });
    value.requirements[0].scenarios = [
      { name: "New consumer", when: `${prefix} for new consumers`, then: "v2 is sent" },
      { name: "Old consumer", when: `${prefix} for old consumers`, then: "v1 is sent" },
      { key: "producer-emits-v2-envelopes-with-the-negotiated-sc", name: "Pinned",
        when: "a consumer pins", then: "the pinned version is sent" }
    ];
    return version === 4 ? { ...value, requirements: value.requirements.map(namedScenarios) } : value;
  };
  for (const version of [3, 4]) {
    const first = normalizeSemanticDraft(input(version), truncating);
    assert.deepEqual(first.issues.filter((issue) => /claim ID/.test(issue)), [], `v${version}`);
    const ids = first.draft.claims.map((claim) => claim.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.every((id) => id.length <= 64));
    // The explicit scenario key keeps its ID; both derived IDs step around it.
    assert.equal(ids[2], "payment-retry-producer-emits-v2-envelopes-with-the-negotiated-sc");
    assert.match(ids[0], /-2$/);
    assert.match(ids[1], /-3$/);
    assert.deepEqual(first.draft.tasks[0].claims, ids.slice(0, 3));
    assert.deepEqual(normalizeSemanticDraft(input(version), truncating).draft.claims
      .map((claim) => claim.id), ids, "recompiling yields the same IDs");
  }
  const reserved = normalizeSemanticDraft(semanticDraft(), slugify,
    { reservedClaimIds: ["audit-result", "payment-retry-success"] });
  // A derived ID steps around a reserved one; an author-chosen key is left to the caller.
  assert.deepEqual(reserved.draft.claims.map((claim) => claim.id),
    ["payment-retry-success", "payment-retry-timeout", "audit-result-2"]);
});

test("two author-chosen scenario keys that collide remain an error", () => {
  const value = semanticDraft();
  value.requirements[0].scenarios[1].key = "success";
  assert.match(normalizeSemanticDraft(value, slugify).issues.join("\n"),
    /derives duplicate claim ID 'payment-retry-success'/);
});

test("a draft decision without alternatives needs no reason", () => {
  const settled = normalizeSemanticDraft(semanticDraft({
    decisions: [{ key: "shape", choice: "Keep one module" }]
  }), slugify);
  assert.deepEqual(settled.issues, []);
  assert.match(settled.draft.decisions[0].why, /No alternative was open/);
  const chosen = normalizeSemanticDraft(semanticDraft({
    decisions: [{ key: "shape", choice: "Keep one module", rejected: ["Split modules"] }]
  }), slugify);
  assert.match(chosen.issues.join("\n"), /decisions\[0\]\.reason is required/);
});

test("a minimal draft infers version, keys, capability, names, and operation", () => {
  const expanded = expandMinimalSemanticDraft(explicitCovers());
  assert.equal(expanded.version, 4);
  assert.deepEqual(expanded.requirements.map((row) => [row.key, row.capability, row.operation]), [
    ["export-invoice-row-as-csv", "export-invoices", "added"],
    ["escape-commas-inside-invoice-fields", "export-invoices", "added"]
  ]);
  assert.equal(expanded.requirements[0].scenarios[0].name, "Operator exports invoices");
  assert.equal(expanded.requirements[1].scenarios[0].name, "Field contains a comma");
  assert.deepEqual(expanded.tasks.map((task) => [task.key, task.covers]), [
    ["write-the-invoice-csv-exporter", ["export-invoice-row-as-csv"]],
    ["quote-comma-fields-during-escaping", ["escape-commas-inside-invoice-fields"]]
  ]);
  const { draft, issues } = normalizeSemanticDraft(expanded, slugify, { defaultRapidEvidence: true });
  assert.deepEqual(issues, []);
  // No stated reason: the proposal omits Why instead of repeating the intent.
  assert.equal(draft.why, "");
  assert.equal(draft.impact, "low");
  assert.deepEqual(draft.claims.map((claim) => claim.capabilities), [["test"], ["test"]]);
  // Expansion is deterministic, so recompiling yields the same IDs.
  assert.deepEqual(expandMinimalSemanticDraft(explicitCovers()), expanded);
});

// Dogfooding: "What changes" read "it returns 6" and a scenario was titled
// "Sum([1" from a code-shaped trigger.
test("a minimal draft names what changes and code-shaped scenarios after the requirement", () => {
  const expanded = expandMinimalSemanticDraft({
    intent: "Add a sum helper",
    requirements: [{ description: "The library SHALL return the sum of a list of numbers",
      scenarios: [{ when: "sum([1, 2, 3]) is called", then: "it returns 6" },
        { when: "sum([]) is called", then: "it returns 0" }] }],
    tasks: [{ outcome: "Add sum", verify: "npm test", paths: ["src/sum.js"] }]
  });
  assert.deepEqual(expanded.requirements[0].scenarios.map((row) => row.name), [
    "Return the sum of a list of numbers", "Return the sum of a list of numbers (it returns 0)"
  ]);
  const { draft, issues } = normalizeSemanticDraft(expanded, slugify, { defaultRapidEvidence: true });
  assert.deepEqual(issues, []);
  assert.deepEqual(draft.changes, ["Return the sum of a list of numbers"]);
  // An authored outcome that is not just the first example is used as written.
  const outcome = structuredClone(expanded);
  outcome.requirements[0].outcome = "Lists of numbers can be summed";
  assert.deepEqual(normalizeSemanticDraft(outcome, slugify, { defaultRapidEvidence: true }).draft.changes,
    ["Lists of numbers can be summed"]);
});

test("the template shows per-work-type section shapes that compile cleanly", () => {
  const template = semanticDraftTemplate();
  const examples = template.workTypeExamples;
  assert.ok(examples.ui.uiStates.length && examples.ui.componentMap.length && examples.api.apiContracts.length);
  const copied = { ...template, ...examples.ui, ...examples.api, ...examples.config,
    tasks: [{ ...template.tasks[0], paths: ["src/**", "test/**"] }] };
  assert.deepEqual(designBlueprintWarnings(copied).filter((row) => /placeholder|missing/.test(row)), []);
  assert.deepEqual(devDocumentShapeIssues(copied), []);
  assert.match(template.userFlow.source, /A\["User acts"\]/);
});

// Each example is the whole repair for its type: copied onto the base template
// (without its own workType and userFlow) it leaves no required section
// missing and no field-shape issue, so an author never gets an EDIT round.
test("every work-type example carries exactly its required sections and validates", () => {
  const { workTypeExamples: examples, workType: _type, userFlow: _flow, ...base } = semanticDraftTemplate();
  const typed = WORK_TYPES.filter((type) => !LIGHT_WORK.has(type));
  assert.deepEqual(typed.filter((type) => !examples[type]), [], "every typed work type has an example");
  for (const variant of ["bugfix-security", "bugfix-hotfix"]) assert.ok(examples[variant], variant);
  for (const [name, block] of Object.entries(examples)) {
    if (name === "use") continue;
    const type = name.startsWith("bugfix") ? "bugfix" : name;
    const draft = { ...base, workType: [type], ...structuredClone(block) };
    assert.deepEqual(devDocumentIssues(draft), [], `${name}: required sections`);
    assert.deepEqual(designBlueprintIssues(draft), [], `${name}: field shapes`);
    assert.deepEqual(devDocumentShapeIssues(draft), [], `${name}: dev document shapes`);
    const required = requiredDevSections(draft)
      .filter((key) => !["summary", "failureMatrix"].includes(key))
      .map((key) => key.split(".")[0]);
    assert.deepEqual(Object.keys(block).sort(), [...new Set(required)].sort(),
      `${name}: exactly the required sections`);
    const compiled = normalizeSemanticDraft(structuredClone(draft), slugify).issues
      .filter((issue) => !/discovery/.test(issue));
    assert.deepEqual(compiled, [], `${name}: compiles`);
  }
});

test("the start template states reader-sized writing limits", () => {
  assert.equal(MINIMAL_DRAFT_WRITING.limits.intentMaxCharacters, 70);
  assert.equal(MINIMAL_DRAFT_WRITING.limits.whyMaxSentences, 3);
  assert.match(MINIMAL_DRAFT_WRITING.intent, /70 characters/);
  assert.match(MINIMAL_DRAFT_WRITING.why, /3 plain sentences/);
  assert.match(MINIMAL_DRAFT_WRITING.decisions, /One decision per entry/);
  assert.match(MINIMAL_DRAFT_WRITING.scope, /short phrases/);
  assert.match(MINIMAL_DRAFT_WRITING.language, /user's language/);
  assert.match(MINIMAL_DRAFT_WRITING.sections, /only the sections your work type needs/);
  assert.ok(semanticDraftTemplate().intent.length <= 70);
});

test("the start template tells the agent to write a scenario per rule without a quota or skill name", () => {
  const guidance = MINIMAL_DRAFT_WRITING.scenarios;
  assert.match(guidance, /one scenario per rule, limit, endpoint, or error/i);
  assert.match(guidance, /failure and boundary cases/);
  assert.match(guidance, /thin spec yields thin tests/);
  assert.doesNotMatch(guidance, /\d/, "no numeric minimum");
  assert.doesNotMatch(guidance, /skill|fundamentals/i, "no skill name");
});

test("the template describes the v5 draft folder with an example that splits cleanly", () => {
  const folder = semanticDraftTemplate().draftFolderV5;
  assert.match(folder.layout, /change\.json/);
  assert.match(folder.layout, /proposal\.md/);
  assert.match(folder.layout, /design\.md/);
  assert.match(folder.headings, /English or Thai/);
  assert.match(folder.headings, /Never write a heading the harness derives/);
  assert.ok(folder.proposalHeadings.some((row) => row.startsWith("Why |")));
  assert.ok(folder.designHeadings.some((row) => row.startsWith("Decisions |")));
  assert.ok(!folder.designHeadings.some((row) => /^(?:Work type|File map|Test map) \|/.test(row)));
  assert.equal(folder.example["change.json"].version, 5);
  for (const document of ["proposal", "design"]) {
    const split = splitProse(document, folder.example[`${document}.md`]);
    assert.deepEqual(split.issues, [], document);
    assert.ok(Object.keys(split.prose).length, document);
  }
});

test("minimal draft keys stay collision-safe and one task covers every requirement", () => {
  const same = { description: "The system SHALL keep invoices",
    scenarios: [{ when: "invoices are kept", then: "they persist" }] };
  const expanded = expandMinimalSemanticDraft(minimalDraft({
    requirements: [same, same],
    tasks: [{ outcome: "Keep invoices", verify: "npm test", paths: ["src/a.js"] }]
  }));
  assert.deepEqual(expanded.requirements.map((row) => row.key), ["keep-invoices", "keep-invoices-2"]);
  assert.deepEqual(expanded.tasks[0].covers, ["keep-invoices", "keep-invoices-2"]);
});

test("a minimal requirement matching the canonical spec compiles as modified", () => {
  const canonical = [
    "# export-invoices", "", "### Requirement: Invoice export", "",
    "The system SHALL export every invoice row as CSV", "",
    "#### Scenario: Export", "", "- **WHEN** an operator exports", "- **THEN** CSV is returned"
  ].join("\n");
  const expanded = expandMinimalSemanticDraft(minimalDraft(), {
    loadCanonicalSpec: (capability) => capability === "export-invoices" ? canonical : null
  });
  assert.equal(expanded.requirements[0].operation, "modified");
  assert.equal(expanded.requirements[0].requirement, "Invoice export");
  assert.equal(expanded.requirements[1].operation, "added");
});

test("several tasks and requirements require explicit covers, even when words overlap", () => {
  // Word overlap would pair these tasks and requirements; it is never guessed.
  const expanded = expandMinimalSemanticDraft(minimalDraft());
  assert.deepEqual(expanded.tasks.map((task) => task.covers), [undefined, undefined]);
  const { issues } = normalizeSemanticDraft(expanded, slugify, { defaultRapidEvidence: true });
  assert.ok(issues.some((issue) =>
    /tasks\[0\]\.covers must name at least one requirement \(several tasks and requirements/.test(issue)));
  assert.ok(issues.some((issue) => /tasks\[1\]\.covers must name/.test(issue)));
  assert.ok(issues.some((issue) => /no implementation task: .*name each in one task's 'covers'/.test(issue)));
});

test("one requirement is covered by every task of a minimal draft", () => {
  const expanded = expandMinimalSemanticDraft(minimalDraft({
    requirements: [minimalDraft().requirements[0]]
  }));
  assert.deepEqual(expanded.tasks.map((task) => task.covers),
    [["export-invoice-row-as-csv"], ["export-invoice-row-as-csv"]]);
  const { issues } = normalizeSemanticDraft(expanded, slugify, { defaultRapidEvidence: true });
  assert.deepEqual(issues, []);
});

test("a minimal draft restating a canonical requirement joins that capability as modified", () => {
  const expanded = expandMinimalSemanticDraft(explicitCovers(),
    specContext({ auth: authSpec, invoices: invoiceSpec }));
  assert.deepEqual(expanded.requirements.map((row) => [row.capability, row.operation]),
    [["invoices", "modified"], ["invoices", "added"]]);
  assert.equal(expanded.requirements[0].requirement, "Invoice export");
});

test("a minimal draft matching an existing capability by paths and words adds to it", () => {
  const expanded = expandMinimalSemanticDraft(minimalDraft({
    intent: "Lock accounts after repeated failures",
    requirements: [{ description: "The system SHALL lock an account after five failures",
      scenarios: [{ when: "a fifth login fails", then: "the account is locked" }] }],
    tasks: [{ outcome: "Lock accounts", verify: "npm test", paths: ["src/auth/lockout.js"] }]
  }), specContext({ auth: authSpec, invoices: invoiceSpec }));
  assert.deepEqual(expanded.requirements.map((row) => [row.capability, row.operation]),
    [["auth", "added"]]);
});

test("a minimal draft matching no existing capability asks for one by name", () => {
  const expanded = expandMinimalSemanticDraft(minimalDraft({
    intent: "Send weekly digest emails",
    requirements: [
      { description: "The system SHALL email a weekly digest",
        scenarios: [{ when: "a week ends", then: "a digest email is sent" }] },
      { description: "The system SHALL skip empty digests",
        scenarios: [{ when: "nothing happened", then: "no email is sent" }] }
    ],
    tasks: [{ outcome: "Send digests", verify: "npm test", paths: ["src/digest.js"] }]
  }), specContext({ auth: authSpec, invoices: invoiceSpec }));
  assert.deepEqual(expanded.requirements.map((row) => row.capability), [undefined, undefined]);
  const { issues } = normalizeSemanticDraft(expanded, slugify, { defaultRapidEvidence: true });
  const capabilityIssues = issues.filter((issue) => /capability/.test(issue));
  assert.equal(capabilityIssues.length, 1);
  assert.match(capabilityIssues[0], /'capability' is required: .*one of: auth, invoices/);
  // An explicit capability is always kept.
  const chosen = expandMinimalSemanticDraft(minimalDraft({
    requirements: [{ ...minimalDraft().requirements[0], capability: "digest" }],
    tasks: [{ outcome: "Send digests", verify: "npm test", paths: ["src/digest.js"] }]
  }), specContext({ auth: authSpec }));
  assert.equal(chosen.requirements[0].capability, "digest");
  assert.equal(chosen._capabilityChoices, undefined);
});

test("explicit versions and non-minimal shapes are never expanded", () => {
  const v3 = semanticDraft();
  assert.equal(expandMinimalSemanticDraft(v3), v3);
  const v4 = minimalDraft({ version: 4 });
  assert.equal(expandMinimalSemanticDraft(v4), v4);
  const legacy = { intent: "x", claims: [], specs: [], requirements: [{ description: "y" }],
    tasks: [{ outcome: "z" }] };
  assert.equal(expandMinimalSemanticDraft(legacy), legacy);
});

test("a minimal draft that declares risk defaults evidence unless it names security triggers", () => {
  const defaulted = normalizeSemanticDraft(expandMinimalSemanticDraft(
    minimalDraft({ impact: "high" })), slugify, { defaultRapidEvidence: true });
  assert.ok(!defaulted.issues.some((issue) => /evidence/.test(issue)), defaulted.issues.join("\n"));
  assert.deepEqual(defaulted.draft._defaultedEvidence,
    ["export-invoice-row-as-csv", "escape-commas-inside-invoice-fields"]);
  const { issues } = normalizeSemanticDraft(expandMinimalSemanticDraft(
    minimalDraft({ impact: "high", securityTriggers: ["auth"] })), slugify,
  { defaultRapidEvidence: true });
  assert.ok(issues.some((issue) => /requires evidence\['export-invoice-row-as-csv'\]/.test(issue)));
});

test("the minimal template compiles once expanded", () => {
  const { issues } = normalizeSemanticDraft(
    expandMinimalSemanticDraft(minimalSemanticDraftTemplate()), slugify,
    { defaultRapidEvidence: true });
  assert.deepEqual(issues, []);
});
