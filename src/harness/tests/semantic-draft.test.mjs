import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync
} from "node:fs";
import { dirname, isAbsolute, join, relative } from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";
import { normalizeSemanticDraft } from "../runtime/workflow/draft/semantic-draft.mjs";
import { deriveRepositoryTaskDependencies, TASK_FIELDS, unknownTaskFieldWarnings } from "../runtime/workflow/draft/semantic-draft-tasks.mjs";
import { semanticDraftTemplate } from "../runtime/workflow/draft/semantic-draft-templates.mjs";
import {
  createChangeLifecycle, draftNeedsDesign, renderDraftTask
} from "../runtime/workflow/change/change-lifecycle.mjs";
import { renderDraftProposal } from "./fixtures/section-numbers.mjs";
import { compileSemanticAmendment, writeSemanticAmendment } from "../runtime/workflow/draft/semantic-amendment.mjs";
import { amendmentRepositoryOrderIssues } from "../runtime/workflow/draft/amendment-verify.mjs";
import { appendRequirementToSpec, semanticAmendmentTemplate, taskContractOnlyAmendment, updateTaskClaimAnnotation } from "../runtime/workflow/draft/amendment-tasks.mjs";
import { groupAgentTasks } from "../runtime/workflow/authority/agent-planning.mjs";
import { changeLifecycleDeps } from "./fixtures/runtime-deps.mjs";
import { slugify, APPROVER_SCRATCH, semanticDraft, semanticDraftV4, verifyFixture } from "./fixtures/semantic-draft-fixture.mjs";

test("an unknown task field warns with the field it likely means and still compiles", () => {
  const draft = semanticDraft();
  const { dependsOn, ...second } = draft.tasks[1];
  draft.tasks = [draft.tasks[0], { ...second, depends: dependsOn }];
  const result = normalizeSemanticDraft(draft, slugify);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.warnings,
    ["tasks[1].depends is not a known task field; did you mean dependsOn?"]);
  assert.deepEqual(result.draft.tasks.map((task) => task.id), ["T001", "T002"]);
  assert.deepEqual(unknownTaskFieldWarnings({ tasks: [{ path: "x", verfiy: "y", tset: "w", requirement: "z" }] }), [
    "tasks[0].path is not a known task field; did you mean paths?",
    "tasks[0].verfiy is not a known task field; did you mean verify?",
    "tasks[0].tset is not a known task field",
    "tasks[0].requirement is not a known task field; did you mean covers?"
  ]);
});

test("known task fields raise no field warning; an unrelated field warns without a guess", () => {
  assert.deepEqual(normalizeSemanticDraft(semanticDraft(), slugify).warnings, []);
  const everyField = Object.fromEntries(TASK_FIELDS.map((field) => [field, "x"]));
  assert.deepEqual(unknownTaskFieldWarnings({ tasks: [everyField] }), []);
  assert.deepEqual(unknownTaskFieldWarnings({ tasks: [{ outcome: "o", estimateHours: 3 }] }),
    ["tasks[0].estimateHours is not a known task field"]);
});

test("medium and high drafts without the four scratch lines are refused naming each missing field", () => {
  for (const impact of ["medium", "high"]) {
    const { scratch: _drop, ...bare } = semanticDraft({ impact });
    const issues = normalizeSemanticDraft(bare, slugify, { requireScratch: true }).issues;
    for (const key of ["get", "asIs", "toBe", "ifFail"])
      assert.ok(issues.some((issue) => issue.startsWith(`semantic draft scratch.${key} is required for impact ${impact}`)),
        `${impact} ${key}`);
  }
  const partial = normalizeSemanticDraft(semanticDraft({ scratch: { get: "g", asIs: "a", toBe: "t" } }),
    slugify, { requireScratch: true }).issues.filter((issue) => issue.includes("scratch"));
  assert.equal(partial.length, 1);
  assert.match(partial[0], /scratch\.ifFail is required/);
  const complete = normalizeSemanticDraft(semanticDraft({ scratch: { get: "g", asIs: "a", toBe: "t", ifFail: "f" } }),
    slugify, { requireScratch: true }).issues.filter((issue) => issue.includes("scratch"));
  assert.deepEqual(complete, []);
});

// The tests above are the first approval-page change's; undo and who follow.
test("scratch.undo and scratch.who are optional one-line fields that are never required", () => {
  const four = { ...APPROVER_SCRATCH };
  const issuesOf = (scratch) => normalizeSemanticDraft(semanticDraft({ scratch }), slugify, { requireScratch: true })
    .issues.filter((issue) => issue.includes("scratch"));
  assert.deepEqual(issuesOf(four), [], "the four required lines alone still pass at medium");
  assert.deepEqual(issuesOf({ ...four, undo: "Turn the flag off", who: "Customers" }), []);
  for (const key of ["undo", "who"]) {
    const tooLong = issuesOf({ ...four, [key]: "x".repeat(241) });
    assert.equal(tooLong.length, 1);
    assert.match(tooLong[0], new RegExp(`scratch\\.${key} must be one line of at most 240 characters`));
    assert.match(issuesOf({ ...four, [key]: "one\ntwo" })[0], new RegExp(`scratch\\.${key} must be one line`));
    assert.match(issuesOf({ ...four, [key]: "  " })[0], new RegExp(`scratch\\.${key} must be one line`));
  }
  // Required-ness follows the four required keys only.
  const missing = issuesOf({ undo: "u", who: "w" });
  assert.deepEqual(missing.map((issue) => issue.match(/scratch\.(\w+)/)[1]).sort(), ["asIs", "get", "ifFail", "toBe"]);
});

test("a low-impact draft without scratch is still accepted", () => {
  const { scratch: _drop, ...bare } = semanticDraft({ impact: "low" });
  assert.deepEqual(normalizeSemanticDraft(bare, slugify, { requireScratch: true }).issues
    .filter((issue) => issue.includes("scratch")), []);
});

test("a caller that does not ask for the scratch rule, such as an amendment, is never blocked by it", () => {
  const { scratch: _drop, ...bare } = semanticDraft({ impact: "high" });
  assert.deepEqual(normalizeSemanticDraft(bare, slugify).issues.filter((issue) => issue.includes("scratch")), []);
});

test("semantic compiler creates stable cross-ledger links from semantic keys", () => {
  const result = normalizeSemanticDraft(semanticDraft(), slugify);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.draft.claims.map((claim) => claim.id), [
    "payment-retry-success", "payment-retry-timeout", "audit-result"
  ]);
  assert.deepEqual(result.draft.tasks.map((task) => task.id), ["T001", "T002"]);
  assert.deepEqual(result.draft.tasks[0].claims,
    ["payment-retry-success", "payment-retry-timeout"]);
  assert.deepEqual(result.draft.tasks[1].dependsOn, ["T001"]);
  assert.ok(result.draft.claims[0].capabilities.includes("integration"));
  assert.ok(result.draft.claims[0].capabilities.includes("security-static"));
  assert.ok(result.draft.claims[0].capabilities.includes("resilience"));
  assert.ok(result.draft.claims[0].capabilities.includes("compatibility"));
  assert.equal(result.draft._derivedExecution, true);
  assert.ok(result.draft.execution.providers.test);
  assert.ok(result.draft.execution.providers.integration);
});

// A superproject declares `lib` at packages/lib (a submodule). The catalog
// row shape is what repository-topology's catalog() returns.
const SUPERPROJECT_CATALOG = [
  { id: "root", type: "root", relativePath: "." },
  { id: "lib", type: "submodule", relativePath: "packages/lib", dependsOn: [] }
];

function superprojectDraft(overrides = {}) {
  return semanticDraft({
    repositories: [{ id: "root", mode: "write" }, { id: "lib", mode: "write" }],
    tasks: [
      { key: "lib-clamp", repository: "lib", outcome: "Add clamp to lib",
        covers: ["payment-retry"], paths: ["index.js"], verify: "npm test" },
      { key: "app-clamped-total", repository: "root", outcome: "Use clamp from the app",
        covers: ["audit-result"], paths: ["main.js"], verify: "npm test" }
    ],
    ...overrides
  });
}

test("a root task follows same-change tasks in a repository nested inside it", () => {
  const result = normalizeSemanticDraft(superprojectDraft(), slugify,
    { repositories: SUPERPROJECT_CATALOG });
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.draft.tasks.map((task) => [task.id, task.dependsOn]),
    [["T001", []], ["T002", ["T001"]]]);
  // The derived edge serializes Build: lib first, then the consuming root task.
  const tasks = result.draft.tasks.map((task) => ({
    ...task, repository: task.repository || "root", resources: []
  }));
  assert.deepEqual(groupAgentTasks(tasks, new Set(), 4, () => false,
    (message) => { throw new Error(message); }), [["T001"], ["T002"]]);
});

test("repository task dependencies come from containment and declared dependsOn", () => {
  const nested = deriveRepositoryTaskDependencies([
    { id: "T001", repository: "lib", dependsOn: [] },
    { id: "T002", repository: "root", dependsOn: [] },
    { id: "T003", repository: "lib", dependsOn: ["T001"] }
  ], { repositories: SUPERPROJECT_CATALOG });
  assert.deepEqual(nested.issues, []);
  assert.deepEqual(nested.tasks.map((task) => task.dependsOn), [[], ["T001", "T003"], ["T001"]]);
  assert.deepEqual(nested.derived.map((row) => [row.taskId, row.dependsOn]),
    [["T002", "T001"], ["T002", "T003"]]);
  assert.match(nested.derived[0].reason, /contains repository 'lib' at packages\/lib/);
  // Sibling repositories are ordered only by a declared repository dependency;
  // an authored task edge stays the precise order, as at runtime.
  const siblings = [
    { id: "root", relativePath: "." },
    { id: "api", relativePath: "../api", dependsOn: [] },
    { id: "web", relativePath: "../web", dependsOn: [] }
  ];
  const tasks = [
    { id: "T001", repository: "api", dependsOn: [] },
    { id: "T002", repository: "web", dependsOn: [] }
  ];
  assert.deepEqual(deriveRepositoryTaskDependencies(tasks, { repositories: siblings })
    .tasks.map((task) => task.dependsOn), [[], []]);
  const declared = deriveRepositoryTaskDependencies(tasks, { repositories: siblings,
    selection: [{ id: "api", mode: "write" }, { id: "web", mode: "write", dependsOn: ["api"] }] });
  assert.deepEqual(declared.tasks.map((task) => task.dependsOn), [[], ["T001"]]);
  assert.match(declared.derived[0].reason, /repository 'web' dependsOn 'api'/);
  const authored = deriveRepositoryTaskDependencies([
    ...tasks, { id: "T003", repository: "web", dependsOn: ["T002"] }
  ], { repositories: siblings,
    selection: [{ id: "api" }, { id: "web", dependsOn: ["api"] }] });
  assert.deepEqual(authored.tasks[2].dependsOn, ["T002"]);
  // The root never contains a sibling; only its declared dependsOn orders it.
  const rootTasks = [...tasks, { id: "T003", repository: "root", dependsOn: [] }];
  assert.deepEqual(deriveRepositoryTaskDependencies(rootTasks, { repositories: siblings })
    .tasks[2].dependsOn, []);
  assert.deepEqual(deriveRepositoryTaskDependencies(rootTasks, { repositories: siblings,
    selection: [{ id: "root", dependsOn: ["web"] }, { id: "api" }, { id: "web" }] })
    .tasks[2].dependsOn, ["T002"]);
  // Root-only and unbound drafts are unchanged.
  assert.deepEqual(deriveRepositoryTaskDependencies([{ id: "T001", dependsOn: [] }],
    { repositories: SUPERPROJECT_CATALOG }).derived, []);
});

test("a derived repository edge that would close a cycle is a compile issue", () => {
  const draft = superprojectDraft();
  draft.tasks[0].dependsOn = ["app-clamped-total"];
  const result = normalizeSemanticDraft(draft, slugify, { repositories: SUPERPROJECT_CATALOG });
  assert.match(result.issues.join("\n"),
    /task 'app-clamped-total' \(repository 'root'\) must follow 'lib-clamp' .*already depends on 'app-clamped-total'/);
  assert.ok(!result.issues.some((issue) => /dependencies contain a cycle/.test(issue)));
  assert.deepEqual(result.draft.tasks[1].dependsOn, []);
});

test("Thai integration concerns derive the same security capability", () => {
  const base = semanticDraft();
  const thai = normalizeSemanticDraft(semanticDraft({
    integrations: [{ ...base.integrations[0], concerns: ["ยืนยันตัวตนของผู้ให้บริการ"] }]
  }), slugify);
  assert.deepEqual(thai.issues, []);
  assert.ok(thai.draft.claims[0].capabilities.includes("security-static"));
  assert.ok(thai.draft.securityTriggers.includes("external-integration-authentication"));
});

test("semantic compiler accepts discovery-complete v4 and retains v3 compatibility", () => {
  const current = normalizeSemanticDraft(semanticDraftV4(), slugify);
  assert.deepEqual(current.issues, []);
  assert.equal(current.draft._semanticVersion, 4);
  assert.equal(current.draft.discovery.coverage[0].dimension, "current-behavior");
  assert.deepEqual(normalizeSemanticDraft(semanticDraft(), slugify).issues, []);
});

test("draft inspection persists source freshness and blocks stale compilation", (t) => {
  const root = mkdtempSync(join(tmpdir(), "semantic-intake-lifecycle-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "openspec", "specs"), { recursive: true });
  writeFileSync(join(root, "README.md"), "first\n");
  writeFileSync(join(root, "ignored-output.json"), "x".repeat(300_000));
  const source = semanticDraftV4({ integrations: [], securityTriggers: [], scratch: APPROVER_SCRATCH });
  // Each scenario names the test file that proves it.
  for (const task of source.tasks) task.paths = [...task.paths, "test/**"];
  source.discovery.coverage = source.discovery.coverage
    .filter((row) => ![
      "security-privacy", "permission-rejection", "integration-contract",
      "timeout-retry-idempotency", "operability", "recoverability"
    ].includes(row.dimension));
  source.discovery.coverage[0].sources = ["README.md"];
  const draftPath = join(root, "draft.json");
  const saveDraft = () => writeFileSync(draftPath, `${JSON.stringify(source, null, 2)}\n`);
  saveDraft();
  const fail = (message) => { throw new Error(message); };
  const lifecycle = createChangeLifecycle(changeLifecycleDeps({
    root, policy: () => ({ workflow: { grounding: "optional" } }), securityTerms: [], fail,
    pathInside: (parent, candidate) => {
      const rel = relative(parent, candidate);
      return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
    },
    readJson: (path) => JSON.parse(readFileSync(path, "utf8")),
    writeJson: (path, value) => {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
    },
    slugify, measureStage: (_stage, operation) => operation(),
    git: (args) => ({
      status: 0,
      stdout: args.includes("--others")
        ? "README.md\0draft.json\0" : "README.md\0"
    }),
    changePath: (id) => join(root, "openspec", "changes", id),
    loadRuntime: () => ({}), saveRuntime: () => {}, setOperationChangeId: () => {},
    initialBudget: () => ({}), gitHead: () => "head", preexistingDirty: () => [],
    now: () => "2026-09-15T00:00:00.000Z", bindClaudeSession: () => {},
    validate: () => {}, rollbackStart: () => []
  }));
  const priorLog = console.log;
  console.log = () => {};
  try {
    source.investigation = {
      version: 1, id: "missing-investigation",
      statePath: ".foundation/investigations/missing-investigation.json",
      stateDigest: "missing", sourceDigest: "missing", outcome: "ready-for-change",
      summary: "Missing", changeIntent: "Missing"
    };
    saveDraft();
    const missingInvestigation = lifecycle.inspectDraft("draft.json");
    assert.equal(missingInvestigation.action, "EDIT");
    assert.match(missingInvestigation.intake.issues.join("\n"),
      /investigation binding state is missing or unsafe/);
    delete source.investigation;
    saveDraft();
    // The harness records the source digest; no acknowledgement round-trip.
    const ready = lifecycle.inspectDraft("draft.json");
    assert.equal(ready.intelligence.repository.findings.some((finding) =>
      finding.path === "ignored-output.json"), false);
    assert.equal(ready.action, "DONE");
    assert.equal(existsSync(join(root, ready.intakeState.path)), true);
    writeFileSync(join(root, "README.md"), "second\n");
    const stale = lifecycle.inspectDraft("draft.json");
    assert.equal(stale.action, "EDIT");
    assert.equal(stale.intake.kind, "refresh-source-coverage");
    // After the agent re-reads, an unchanged draft reaches DONE: the snapshot
    // adopted the current inventory instead of staying stale forever.
    assert.equal(lifecycle.inspectDraft("draft.json").action, "DONE");
    writeFileSync(join(root, "README.md"), "second, revised\n");
    assert.equal(lifecycle.inspectDraft("draft.json").action, "EDIT");
    source.why = "Acknowledge the refreshed source";
    saveDraft();
    assert.equal(lifecycle.inspectDraft("draft.json").action, "DONE");
    const languagePlans = [];
    for (const intent of [
      "Preserve the selected source behavior",
      "รักษาพฤติกรรมจากแหล่งข้อมูลที่เลือก",
      "รักษา selected source behavior"
    ]) {
      source.intent = intent;
      saveDraft();
      const inspected = lifecycle.inspectDraft("draft.json");
      assert.equal(inspected.action, "DONE");
      languagePlans.push(inspected.intelligence.depth);
    }
    assert.deepEqual(languagePlans[0], languagePlans[1]);
    assert.deepEqual(languagePlans[1], languagePlans[2]);
    writeFileSync(join(root, "README.md"), "third\n");
    // Bare start re-inspects a stale snapshot and returns its action unchanged
    // instead of starting; nothing is materialized.
    const staleStart = lifecycle.startAtomic("draft.json");
    assert.equal(staleStart.action, "EDIT");
    assert.equal(staleStart.intake.kind, "refresh-source-coverage");
    assert.equal(existsSync(join(root, "openspec", "changes")), false);
  } finally {
    console.log = priorLog;
  }
});

test("semantic v4 renders discovery coverage into the compiled agreement", () => {
  const input = semanticDraftV4();
  input.investigation = {
    version: 1, id: "payment-investigation",
    statePath: ".foundation/investigations/payment-investigation.json",
    stateDigest: "state-digest", sourceDigest: "source-digest",
    outcome: "ready-for-change", summary: "Retry behavior should change",
    changeIntent: "Change retry behavior"
  };
  input.discovery.coverage.find((row) => row.dimension === "compatibility").rationale =
    "Preserve caller | exporter";
  const compiled = normalizeSemanticDraft(input, slugify).draft;
  const proposal = renderDraftProposal(compiled, { intent: compiled.intent });
  assert.match(proposal, /## Appendix: Discovery coverage/);
  assert.match(proposal, /\| compatibility \| covered \| payment-retry \|/);
  assert.match(proposal, /Preserve caller \\\| exporter/);
  // One investigation appendix, after Definition of done, holds the handoff and its provenance.
  assert.equal(proposal.split("## Appendix: Investigation").length - 1, 1);
  assert.ok(proposal.indexOf("## Appendix: Investigation") > proposal.indexOf("## Definition of done"));
  assert.match(proposal, /## Appendix: Investigation[\s\S]*payment-investigation[\s\S]*Change retry behavior[\s\S]*state-digest/);
  assert.doesNotMatch(proposal.slice(0, proposal.indexOf("## Appendix")), /state-digest|Change retry behavior/);
});

// Paid run 2026-12-23: two CLI changes were refused for naming their own flags.
test("an argument beside a flag is usage, not a placeholder; a blank left to fill still is", () => {
  const issues = (fields) => normalizeSemanticDraft(semanticDraft(fields), slugify).issues
    .filter((issue) => /unresolved placeholder/.test(issue));
  const task = (fields) => ({ tasks: [{ key: "one", outcome: "Add the flag", covers: ["change"], verify: "npm test", ...fields }] });
  for (const usage of ["rows2csv SHALL accept --delimiter <char>; --sep keeps working",
    "wordstat <file> --json SHALL print one JSON object", "accept `--out=<path>` after the file"]) {
    assert.deepEqual(issues({ intent: usage }), [], usage);
    assert.deepEqual(issues(task({ outcome: usage })), [], usage);
  }
  for (const blank of ["<outcome>", "<outcome> --json", "Return the <field> value", "Add --json <what it prints>",
    "Accept --delimiter <char> for <reason>", "Accept --delimiter <char> TODO"])
    assert.equal(issues({ intent: blank }).length, 1, blank);
  assert.equal(issues(task({ verify: "node --test <file>" })).length, 1, "a command keeps the strict rule");
});

test("semantic compiler aggregates unknown references, cycles, and placeholders", () => {
  const value = semanticDraft({
    requirements: [{
      key: "replace-with-key", capability: "change", scenario: "When",
      outcome: "Then"
    }],
    tasks: [{
      key: "one", outcome: "TODO", covers: ["missing"], dependsOn: ["one"],
      verify: "npm test"
    }],
    evidence: { ghost: { capabilities: ["test"] } },
    integrations: []
  });
  const result = normalizeSemanticDraft(value, slugify);
  const message = result.issues.join("\n");
  assert.match(message, /placeholder/);
  assert.match(message, /unknown requirement 'ghost'/);
  assert.match(message, /covers references unknown requirement/);
  assert.match(message, /dependencies contain a cycle/);
  assert.match(message, /requirements have no implementation task/);
});

test("integration contracts require explicit success and failure scenarios", () => {
  const value = semanticDraft();
  delete value.requirements[0].scenarios[1].kind;
  const result = normalizeSemanticDraft(value, slugify);
  assert.match(result.issues.join("\n"), /related scenario with kind 'failure'/);
});

test("semantic draft validates local integration documentation references", (t) => {
  const root = mkdtempSync(join(tmpdir(), "semantic-integration-doc-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "docs"), { recursive: true });
  writeFileSync(join(root, "docs", "provider.md"), "# Provider API\n");
  const draft = semanticDraft({ scratch: APPROVER_SCRATCH });
  draft.integrations[0].documentation.source = "docs/provider.md";
  writeFileSync(join(root, "draft.json"), `${JSON.stringify(draft, null, 2)}\n`);
  const lifecycle = createChangeLifecycle(changeLifecycleDeps({
    root, policy: () => ({ workflow: { grounding: "optional" } }), securityTerms: [],
    fail: (message) => { throw new Error(message); },
    pathInside: (parent, candidate) => {
      const rel = relative(parent, candidate);
      return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
    },
    readJson: (path) => JSON.parse(readFileSync(path, "utf8")),
    slugify, changePath: () => root, loadRuntime: () => ({})
  }));
  assert.equal(lifecycle.loadDraft("draft.json").integrations[0]
    .documentation.source, "docs/provider.md");
  draft.integrations[0].documentation.source = "docs/missing.md";
  writeFileSync(join(root, "draft.json"), `${JSON.stringify(draft, null, 2)}\n`);
  assert.throws(() => lifecycle.loadDraft("draft.json"),
    /documentation.source must reference an existing regular file/);

  draft.integrations[0].documentation.source = "docs";
  writeFileSync(join(root, "draft.json"), `${JSON.stringify(draft, null, 2)}\n`);
  assert.throws(() => lifecycle.loadDraft("draft.json"), /existing regular file/);

  const outside = mkdtempSync(join(tmpdir(), "semantic-integration-outside-"));
  t.after(() => rmSync(outside, { recursive: true, force: true }));
  writeFileSync(join(outside, "provider.md"), "# Outside\n");
  symlinkSync(join(outside, "provider.md"), join(root, "docs", "outside.md"));
  draft.integrations[0].documentation.source = "docs/outside.md";
  writeFileSync(join(root, "draft.json"), `${JSON.stringify(draft, null, 2)}\n`);
  assert.throws(() => lifecycle.loadDraft("draft.json"), /existing regular file/);

  draft.integrations[0].documentation.source = "file:///etc/passwd";
  writeFileSync(join(root, "draft.json"), `${JSON.stringify(draft, null, 2)}\n`);
  assert.throws(() => lifecycle.loadDraft("draft.json"), /must use HTTPS/);

  draft.integrations[0].documentation.source = "https://provider.example/api";
  draft.integrations[0].documentation.version = "latest";
  writeFileSync(join(root, "draft.json"), `${JSON.stringify(draft, null, 2)}\n`);
  assert.throws(() => lifecycle.loadDraft("draft.json"), /must identify a fixed version/);
});

test("modified requirements merge every canonical scenario before rendering", () => {
  const source = semanticDraft({
    requirements: [{
      key: "retry-policy", capability: "payment-control", operation: "modified",
      requirement: "Retry policy", outcome: "record one result",
      scenarios: [{ name: "New rejection", when: "the provider rejects", then: "the rejection is recorded" }]
    }],
    tasks: [{
      key: "modify-retry", outcome: "Modify retry policy", covers: ["retry-policy"],
      paths: ["src/payment/**"], verify: "npm test"
    }],
    evidence: { "retry-policy": { capabilities: ["test"] } },
    integrations: []
  });
  const canonical = [
    "# payment-control", "", "## Requirements", "",
    "### Requirement: Retry policy", "", "The system SHALL retain existing behavior.", "",
    "#### Scenario: Existing success", "", "- **WHEN** a retry succeeds", "- **THEN** one result is recorded", ""
  ].join("\n");
  const result = normalizeSemanticDraft(source, slugify, {
    loadCanonicalSpec: () => canonical
  });
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.draft.specs[0].scenarios.map((row) => row.name),
    ["Existing success", "New rejection"]);
  // An unknown name lists the requirements it could modify.
  source.requirements[0].requirement = "Retry backoff";
  const unknown = normalizeSemanticDraft(source, slugify, { loadCanonicalSpec: () => canonical });
  assert.ok(unknown.issues.some((issue) => /cannot find canonical requirement 'Retry backoff' to modify; set requirement to one of: Retry policy$/.test(issue)),
    JSON.stringify(unknown.issues));
});

test("semantic template is compact and delegates bookkeeping", () => {
  const template = semanticDraftTemplate();
  assert.equal(template.version, 4);
  assert.ok(template.requirements[0].key);
  assert.ok(template.tasks[0].covers.length);
  assert.equal(template.claims, undefined);
  assert.equal(template.specs, undefined);
  assert.equal(template.execution, undefined);
  assert.equal(template.grounding, undefined);
  assert.ok(template.discovery.coverage.length);
  assert.ok(template.discovery.coverage.some((row) => row.status === "needs-investigation"));
  // The template asks only for coverage its own content cannot imply, and
  // writes failures once, as scenarios, instead of a parallel matrix.
  const dimensions = template.discovery.coverage.map((row) => row.dimension);
  for (const derived of ["affected-actor", "desired-behavior", "success-path", "failure-path",
    "verification"]) assert.ok(!dimensions.includes(derived), derived);
  assert.equal(template.failureMatrix, undefined);
  assert.equal(template.summary, undefined);
  assert.deepEqual(template.requirements[0].scenarios.map((row) => row.kind), ["success", "failure"]);
});

test("semantic materialization omits virtual-default files and writes typed extensions", (t) => {
  const root = mkdtempSync(join(tmpdir(), "semantic-materialize-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const state = {
    intent: "Keep payment retries safe", impact: "medium", coupling: "coupled",
    schema: "foundation-standard", groundingRequired: false,
    artifactDefaultsVersion: 2, decisionMetadataRequired: true
  };
  const writeJson = (path, value) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
  };
  writeJson(join(root, "evidence.yaml"), { version: 1, claims: [] });
  const lifecycle = createChangeLifecycle(changeLifecycleDeps({
    root, policy: () => ({ workflow: { grounding: "optional" } }), securityTerms: [],
    fail: (message) => { throw new Error(message); }, pathInside: () => true,
    readJson: (path) => JSON.parse(readFileSync(path, "utf8")), writeJson,
    slugify, changePath: () => root, loadRuntime: () => state
  }));
  const mapping = "## Affected folders\n\n```text\nsrc/payment/ — retry policy\n```\n\n" +
    "| Path | Responsibility | Requirement | Task | Verification |\n" +
    "|---|---|---|---|---|\n| src/payment | Retry safely | payment-retry | implement-retry | npm test |";
  const diagram = "sequenceDiagram\nClient->>Payment: retry\nPayment-->>Client: stable result";
  const compiled = normalizeSemanticDraft(semanticDraftV4({ currentState: mapping,
    diagrams: [{ key: "retry-flow", type: "mermaid", purpose: "Retry boundary", source: diagram }]
  }), slugify).draft;
  assert.equal(draftNeedsDesign(compiled), true);
  lifecycle.materializeDraft("payment", compiled);
  assert.ok(existsSync(join(root, "design.md")));
  assert.ok(existsSync(join(root, "specs", "payment-control", "spec.md")));
  assert.equal(existsSync(join(root, "execution.yaml")), false);
  assert.equal(existsSync(join(root, "repositories.yaml")), false);
  assert.equal(existsSync(join(root, "handoffs.yaml")), false);
  const evidence = JSON.parse(readFileSync(join(root, "evidence.yaml"), "utf8"));
  assert.equal(evidence.claims[0].requirementKey, "payment-retry");
  assert.ok(evidence.providers.test);
  assert.match(readFileSync(join(root, "tasks.md"), "utf8"), /\[key:implement-retry\]/);
  assert.match(readFileSync(join(root, "design.md"), "utf8"), /payment-api/);
  const design = readFileSync(join(root, "design.md"), "utf8");
  assert.ok(design.includes(mapping));
  assert.ok(design.includes(diagram));
});

test("derived evidence commands preserve the prepared PATH and explicit execution stays unchanged", () => {
  const draft = semanticDraft();
  draft.tasks = draft.tasks.map((task) => ({ ...task, verify: "printf '%s' \"$PATH\"" }));
  const normalized = normalizeSemanticDraft(draft, slugify);
  assert.deepEqual(normalized.issues, []);
  const [executable, ...args] = normalized.draft.execution.providers.test.command;
  // A login shell can source host profiles and replace this prepared PATH.
  assert.deepEqual(args.slice(0, 1), ["-c"]);
  const preparedPath = `/prepared-node/bin:${process.env.PATH}`;
  const result = spawnSync(executable, args, { encoding: "utf8", env: {
    ...process.env, PATH: preparedPath
  } });
  assert.equal(result.status, 0);
  assert.equal(result.stdout, preparedPath);
  const explicit = { version: 1, providers: {
    test: { command: ["sh", "-lc", "custom toolchain"], adapter: "command" }
  } };
  assert.deepEqual(normalizeSemanticDraft({ ...draft, execution: explicit }, slugify)
    .draft.execution, explicit);
});

test("an authored execution without a test provider keeps the derived test provider", () => {
  const draft = semanticDraft();
  const screenshots = { version: 1, providers: {
    browser: { adapter: "command", capability: "browser", command: ["node", "shot.mjs"], inputMode: "browser-automation" },
    visual: { capability: "visual", screenshots: ["out/**"], dependsOn: ["browser"] }
  } };
  const wired = normalizeSemanticDraft({ ...draft, execution: screenshots }, slugify).draft.execution;
  assert.deepEqual(Object.keys(wired.providers).sort(), ["browser", "test", "visual"]);
  assert.equal(wired.providers.test.adapter, "test-discovery", "it still counts the tests (discovery)");
  assert.deepEqual(wired.providers.visual, screenshots.providers.visual);
  // A wired test or discovery provider is the author's: nothing is added.
  for (const test of [{ test: { adapter: "command", command: ["npm", "test"] } },
    { unit: { adapter: "test-discovery", capability: "test", command: ["npm", "test"] } }]) {
    const own = { version: 1, providers: { ...screenshots.providers, ...test } };
    assert.deepEqual(normalizeSemanticDraft({ ...draft, execution: own }, slugify).draft.execution, own);
  }
});

// Build runs a repository task's verify in that repository's sandbox; the
// provider derived from it must run there too (issues #39/#40).
test("a derived provider runs in the single repository its tasks belong to", () => {
  const derived = (repositories) => {
    const draft = semanticDraft();
    draft.tasks = draft.tasks.map((task, index) => ({
      ...task, ...(repositories[index] ? { repository: repositories[index] } : {})
    }));
    return normalizeSemanticDraft(draft, slugify).draft.execution.providers;
  };
  const tasks = semanticDraft().tasks.length;
  assert.equal(derived(Array(tasks).fill("svc")).test.repository, "svc");
  assert.equal(derived([]).test.repository, undefined);
  assert.equal(derived(Array(tasks).fill("root")).test.repository, undefined);
  if (tasks > 1)
    assert.equal(derived(["svc", ...Array(tasks - 1).fill("lib")])["test-svc"].repository, "svc");
  const mixed = semanticDraft();
  mixed.tasks = [...mixed.tasks, { ...mixed.tasks[0], key: "lib-task", repository: "lib" }]
    .map((task, index) => index === 0 ? { ...task, repository: "svc" } : task);
  mixed.tasks.at(-1).verify = "npm run test:lib";
  const providers = normalizeSemanticDraft(mixed, slugify).draft.execution.providers;
  assert.equal(providers.test, undefined, "do not run child verifies from the control root");
  assert.equal(providers["test-svc"].repository, "svc");
  assert.deepEqual(providers["test-lib"].command, ["sh", "-c", "npm run test:lib"]);
  assert.equal(providers["test-lib"].discoveryProvider, "discovery-lib");
  assert.equal(providers["discovery-lib"].repository, "lib");
});

// An amendment adding a root task to a change whose lib task already exists
// gets the same containment edge start derives; a cycle is an issue.
test("an amendment's added root task follows the submodule's tasks", () => {
  const tasksContent = [
    "# Tasks", "",
    "- [x] **T001** Add clamp [key:lib-clamp] [repo:lib] [paths:index.js] " +
      "[claims:existing-claim] — verify: `npm test`",
    ""
  ].join("\n");
  const amendment = (addTasks) => ({
    version: 1,
    reason: "The app must use clamp",
    addRequirements: [{ key: "app-total", capability: "app-total", operation: "added",
      scenarios: [{ name: "Totals clamp", when: "The app totals clamped values", then: "observed" }], outcome: "The total is clamped" }],
    addTasks,
    evidence: { "app-total": { capabilities: ["test"] } }
  });
  const compile = (addTasks) => compileSemanticAmendment({
    amendment: amendment(addTasks),
    contract: { version: 1, claims: [{ id: "existing-claim", requirementKey: "lib-clamp",
      scenario: "Clamp works", capabilities: ["test"] }], providers: {} },
    tasksContent, slugify, renderTask: renderDraftTask,
    repositories: SUPERPROJECT_CATALOG,
    repositorySelection: [{ id: "root", mode: "write" }, { id: "lib", mode: "write" }]
  });
  const rootTask = { key: "app-total", repository: "root", outcome: "Use clamp",
    covers: ["app-total"], paths: ["main.js"], verify: "npm test" };
  const compiled = compile([rootTask]);
  assert.deepEqual(compiled.issues, []);
  assert.match(compiled.tasksContent, /\*\*T002\*\*[^\n]*\[repo:root\][^\n]*\[depends:T001\]/);
  const cyclic = compile([rootTask, { key: "lib-extra", repository: "lib",
    outcome: "Extend lib", covers: ["app-total"], paths: ["extra.js"], verify: "npm test",
    dependsOn: ["app-total"] }]);
  assert.match(cyclic.issues.join("\n"),
    /amendment task 'app-total' \(repository 'root'\) must follow 'lib-extra'/);
  assert.deepEqual(amendmentRepositoryOrderIssues(amendment([rootTask, { key: "lib-extra",
    repository: "lib", dependsOn: ["app-total"] }]), tasksContent, {
    repositories: SUPERPROJECT_CATALOG }), cyclic.issues);
  assert.deepEqual(amendmentRepositoryOrderIssues(amendment([rootTask]), tasksContent, {
    repositories: SUPERPROJECT_CATALOG }), []);
});

// An amendment must not derive a second, repository-less provider for a
// capability the agreement already proves (issue #40).
test("an amendment reuses the provider that already serves a capability", () => {
  const tasksContent = [
    "# Tasks", "",
    "- [x] **T001** Existing [key:t1] [repo:svc] [paths:a.go] [claims:c1] — verify: `go test ./...`",
    ""
  ].join("\n");
  const declared = (claims = "declared") => ({ adapter: "test-discovery", capability: "test",
    repository: "svc", command: ["sh", "-c", "go test ./..."], claims });
  const compile = (providers) => compileSemanticAmendment({
    amendment: {
      version: 1, reason: "Reject a reused key",
      addRequirements: [{ key: "guard", capability: "guard", operation: "added",
        scenarios: [{ name: "Reused key", when: "A reused key is rejected", then: "observed" }], outcome: "Rejected" }],
      addTasks: [{ key: "t2", repository: "svc", outcome: "Guard", covers: ["guard"],
        paths: ["b.go"], verify: "go test ./..." }],
      evidence: { guard: { capabilities: ["test"] } }
    },
    contract: { version: 1, providers,
      claims: [{ id: "c1", requirementKey: "r1", scenario: "S", capabilities: ["test"] }] },
    tasksContent, slugify, renderTask: renderDraftTask
  });

  const reused = compile({ "test-svc": declared() });
  assert.deepEqual(reused.issues, []);
  assert.deepEqual(Object.keys(reused.providers), ["test-svc"]);
  assert.deepEqual(reused.providers["test-svc"], declared());

  const listed = compile({ "test-svc": declared(["c1"]) });
  assert.deepEqual(listed.issues, []);
  assert.deepEqual(listed.providers["test-svc"].claims, ["c1", listed.claims.at(-1).id]);

  const byRepository = compile({ "test-svc": declared(),
    "test-lib": { ...declared(), repository: "lib" } });
  assert.deepEqual(byRepository.issues, []);
  assert.deepEqual(Object.keys(byRepository.providers).sort(), ["test-lib", "test-svc"]);

  const ambiguous = compile({ "test-a": { ...declared(), repository: "a" },
    "test-b": { ...declared(), repository: "b" } });
  assert.match(ambiguous.issues.join("\n"),
    /cannot choose which provider proves capability 'test' for claim 'guard[^']*': its tasks are in repository svc, while test-a \(a\), test-b \(b\) serve it/);

  const none = compile({});
  assert.deepEqual(none.issues, []);
  assert.equal(none.providers.test.repository, "svc");
});

// Rewording a scenario adds no task, so the derived provider names no
// repository; the existing task that carries the claim still has one owner.
test("an amendment without new tasks reuses the provider of the repository owning its claims", () => {
  const tasksContent = [
    "# Tasks", "",
    "- [ ] **T001** SDK client [key:sdk] [repo:sdk] [paths:src/**] [claims:c1] — verify: `npm test`",
    "- [ ] **T002** Web page [key:web] [repo:web] [paths:src/**] [claims:c2] — verify: `npm test`",
    ""
  ].join("\n");
  const provider = (repository) => ({ adapter: "test-discovery", capability: "test", repository,
    command: ["sh", "-c", "npm test"], claims: "declared" });
  const compiled = compileSemanticAmendment({
    amendment: {
      version: 1, reason: "The SDK scenario names a stand-in server",
      addRequirements: [{ key: "sdk-errors", capability: "sdk", operation: "added",
        scenarios: [{ name: "Errors", when: "the server refuses", then: "the client surfaces it" }],
        outcome: "Errors surface" }],
      updateTasks: [{ key: "sdk", covers: ["sdk-client", "sdk-errors"] }],
      evidence: { "sdk-errors": { capabilities: ["test"] } }
    },
    contract: { version: 1, providers: { "test-sdk": provider("sdk"), "test-web": provider("web") },
      claims: [{ id: "c1", requirementKey: "sdk-client", scenario: "S", capabilities: ["test"] },
        { id: "c2", requirementKey: "web-page", scenario: "W", capabilities: ["test"] }] },
    tasksContent, slugify, renderTask: renderDraftTask
  });
  assert.deepEqual(compiled.issues, []);
  assert.deepEqual(Object.keys(compiled.providers).sort(), ["test-sdk", "test-web"]);
});

// The form `change amend --template` prints for a revision was itself refused:
// it states a description and no outcome.
test("the printed revision form compiles once its blanks are filled", () => {
  const blanks = { "<existing-requirement-key>": "ttl", "<capability>": "orders", "<what Build discovered>": "Update 1",
    "<revised behavior>": "reject a lifetime above one hour", "<scenario>": "Long lifetime",
    "<condition>": "the lifetime is two hours", "<outcome>": "the request is refused" };
  const filled = JSON.parse(JSON.stringify(semanticAmendmentTemplate().revisedRequirement)
    .replace(/<[^>]+>/g, (blank) => blanks[blank]));
  const compiled = compileSemanticAmendment({
    amendment: filled,
    contract: { version: 1, providers: {}, claims: [{ id: "c1", requirementKey: "ttl", scenario: "S", capabilities: ["test"] }] },
    tasksContent: "# Tasks\n\n- [ ] **T001** Limit [key:t1] [paths:a.js] [claims:c1] — verify: `npm test`\n",
    slugify, renderTask: renderDraftTask
  });
  assert.deepEqual(compiled.issues, []);
  assert.match(JSON.stringify(compiled.revisedSpecs[0]), /SHALL reject a lifetime above one hour/);
});

// Paid runs 2026-12-07 to 2026-12-23: one requirement update across three
// repositories was refused 33 times. The refusal advised fields no amendment
// reads, so the agent split one update into an amendment per repository.
test("one amendment may change requirements in several repositories, each proven by its own provider", () => {
  const row = (id, key, done = " ") => `- [${done}] **${id}** ${key} [key:t-${key}] [repo:${key}] [paths:src/**] [claims:c-${key}] — verify: \`npm test\``;
  const tasksContent = ["# Tasks", "", row("T001", "backend", "x"), row("T002", "sdk"), row("T003", "web"), ""].join("\n");
  const provider = (repository, capability, claims) => ({ adapter: "test-discovery", capability, repository,
    command: ["sh", "-c", "npm test"], claims });
  const repositories = ["backend", "sdk", "web"];
  const wired = (claims = () => "declared", named = (capability, id) => `${capability}-${id}`) => Object.fromEntries(
    repositories.flatMap((id) => ["test", "discovery"].map((capability) =>
      [named(capability, id), provider(id, capability, claims(id))])));
  const requirement = (key) => ({ key, capability: "orders", operation: "added", outcome: `${key} changes`,
    scenarios: [{ name: `${key} case`, when: `${key} is used`, then: "it follows the update" }] });
  const compile = (providers, changes = {}) => compileSemanticAmendment({
    amendment: { version: 1, reason: "Requirement update 1",
      addRequirements: [requirement("release")],
      reviseRequirements: repositories.map(requirement),
      addTasks: [{ key: "t-release", repository: "backend", outcome: "Release", covers: ["release", "backend"],
        paths: ["src/**"], verify: "npm test" }],
      evidence: Object.fromEntries(["release", ...repositories].map((key) => [key, { capabilities: ["test"] }])), ...changes },
    contract: { version: 1, providers, claims: repositories.map((id) => ({ id: `c-${id}`, requirementKey: id,
      scenario: id, capabilities: ["test", "discovery"] })) },
    tasksContent, slugify, renderTask: renderDraftTask
  });
  const claimsOf = (compiled, key) => compiled.claims.filter((claim) => claim.requirementKey === key).map((claim) => claim.id);

  const declared = compile(wired());
  assert.deepEqual(declared.issues, []);
  assert.deepEqual(Object.keys(declared.providers).sort(), Object.keys(wired()).sort(), "no provider is added");

  // Author-named providers that list their claims: each new claim joins its own repository only.
  const listed = compile(wired((id) => [`c-${id}`], (capability, id) => `${id}-${capability}s`));
  assert.deepEqual(listed.issues, []);
  assert.deepEqual(Object.keys(listed.providers).length, 6);
  for (const id of repositories) {
    const expected = [...claimsOf(listed, id), ...(id === "backend" ? claimsOf(listed, "release") : [])].sort();
    assert.deepEqual([...listed.providers[`${id}-tests`].claims].filter((claim) => claim !== `c-${id}`).sort(), expected, id);
  }

  // The derived names with an authored claim list: the list still gains the new claims.
  const derivedNames = compile(wired((id) => [`c-${id}`]));
  assert.deepEqual(derivedNames.issues, []);
  assert.ok(claimsOf(derivedNames, "release").every((id) => derivedNames.providers["test-backend"].claims.includes(id)));
  assert.ok(claimsOf(derivedNames, "sdk").every((id) => derivedNames.providers["discovery-sdk"].claims.includes(id)));
  assert.ok(!claimsOf(derivedNames, "sdk").some((id) => derivedNames.providers["test-web"].claims.includes(id)));

  const elsewhere = compile(wired(), { addTasks: [{ key: "t-release", repository: "docs", outcome: "Release",
    covers: ["release", "backend"], paths: ["src/**"], verify: "npm test" }] }).issues.join("\n");
  assert.match(elsewhere, /for claim 'release[^']*': its tasks are in repository docs, while test-backend \(backend\)/);
  assert.match(elsewhere, /execution\.yaml/);
  assert.doesNotMatch(elsewhere, /this amendment's execution providers/, "advice no amendment field accepts");
});

test("semantic amendment preserves completed tasks and custom spec sections", () => {
  const tasksContent = [
    "# Tasks", "",
    "- [x] **T001** Existing outcome [key:existing-task] [claims:existing-claim] — verify: `npm test`",
    ""
  ].join("\n");
  const compiled = compileSemanticAmendment({
    amendment: {
      version: 1,
      reason: "A malformed row was discovered during Build",
      addRequirements: [{
        key: "malformed-row",
        capability: "mutation-control",
        operation: "added",
        scenarios: [{ name: "Malformed row", when: "A malformed row exists", then: "observed" }],
        outcome: "It is reported without blocking unrelated work"
      }],
      updateTasks: [{
        key: "existing-task", covers: ["existing-behavior", "malformed-row"]
      }],
      evidence: { "malformed-row": { capabilities: ["test"] } }
    },
    contract: {
      version: 1,
      claims: [{
        id: "existing-claim", requirementKey: "existing-behavior",
        scenario: "Existing behavior", capabilities: ["test"]
      }],
      providers: { test: { adapter: "test-discovery", command: ["sh", "-lc", "npm test"] } }
    },
    tasksContent,
    slugify,
    renderTask: () => { throw new Error("no new task expected"); }
  });
  assert.deepEqual(compiled.issues, []);
  assert.match(compiled.tasksContent, /^- \[x\].*existing-claim,malformed-row/m);
  assert.equal(compiled.claims.at(-1).id, "malformed-row");
  const original = [
    "# mutation-control", "", "## ADDED Requirements", "",
    "### Requirement: Existing", "", "The system SHALL keep this.", "",
    "## Operator notes", "", "Preserve this manual section.", ""
  ].join("\n");
  const amended = appendRequirementToSpec(original, compiled.specs[0]);
  assert.match(amended, /Requirement: Existing[\s\S]*Requirement: malformed-row/);
  assert.ok(amended.indexOf("Requirement: malformed-row") < amended.indexOf("## Operator notes"));
  assert.match(amended, /## Operator notes[\s\S]*Preserve this manual section/);
  assert.equal(updateTaskClaimAnnotation(
    "- [ ] **T001** Work — verify: `npm test`", ["a"]),
  "- [ ] **T001** Work [claims:a] — verify: `npm test`");
});

test("v4 semantic amendment records an optional discovery delta in proposal", (t) => {
  const amendment = {
    version: 1,
    reason: "Build exposed an additional bounded failure",
    addRequirements: [{
      key: "bounded-failure", capability: "mutation-control", operation: "added",
      scenarios: [{ name: "Bounded failure", when: "A bounded failure occurs",
        then: "The failure is reported" }],
      outcome: "The failure is reported"
    }],
    addTasks: [{
      key: "handle-bounded-failure", outcome: "Handle the bounded failure",
      covers: ["bounded-failure"], paths: ["src/**", "test/**"], verify: "npm test"
    }],
    evidence: { "bounded-failure": { capabilities: ["test"] } }
  };
  const args = {
    amendment,
    semanticDraftVersion: 4,
    contract: { version: 1, claims: [], providers: {} },
    tasksContent: "# Tasks\n",
    slugify,
    renderTask: (task) => `- [ ] **${task.id}** ${task.outcome} [key:${task.key}] ` +
      `[claims:${task.claims.join(",")}] — verify: \`${task.verify}\`\n`
  };
  // An ordinary amendment needs no discovery delta; high impact still does.
  assert.deepEqual(compileSemanticAmendment(args).issues, []);
  amendment.impact = "high";
  assert.match(compileSemanticAmendment(args).issues.join("\n"),
    /missing required dimension 'current-behavior'/);
  delete amendment.impact;

  amendment.discovery = {
    coverage: [
      "current-behavior", "affected-actor", "desired-behavior", "success-path",
      "failure-path", "input-boundary", "compatibility", "non-goals", "verification"
    ].map((dimension) => ({
      dimension, status: "covered", covers: ["bounded-failure"]
    })),
    decisions: []
  };
  const compiled = compileSemanticAmendment(args);
  assert.deepEqual(compiled.issues, []);
  assert.equal(compiled.discovery.coverage.length, 9);

  const root = mkdtempSync(join(tmpdir(), "v4-amend-proposal-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, "proposal.md"), "# Change\n");
  writeFileSync(join(root, "tasks.md"), "# Tasks\n");
  writeFileSync(join(root, "evidence.yaml"), JSON.stringify({ version: 1 }));
  writeSemanticAmendment(root, compiled, slugify, { schema: "foundation-rapid" });
  const proposal = readFileSync(join(root, "proposal.md"), "utf8");
  assert.match(proposal, /## Amendment discovery coverage/);
  assert.match(proposal, /\| failure-path \| covered \| bounded-failure \|/);
});

test("rapid amendments preserve skip_specs while retaining claims and tasks", (t) => {
  const root = mkdtempSync(join(tmpdir(), "rapid-amend-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, ".openspec.yaml"), "schema: foundation-rapid\nskip_specs: true\n");
  writeFileSync(join(root, "evidence.yaml"), JSON.stringify({ version: 1 }));
  const draft = normalizeSemanticDraft(semanticDraft(), slugify).draft;
  const compiled = { tasksContent: "- [x] existing task\n", claims: draft.claims,
    providers: draft.execution.providers, specs: draft.specs };
  writeSemanticAmendment(root, compiled, slugify, { schema: "foundation-rapid" });
  assert.equal(existsSync(join(root, "specs")), false);
  assert.equal(readFileSync(join(root, ".openspec.yaml"), "utf8"),
    "schema: foundation-rapid\nskip_specs: true\n");
  assert.deepEqual(JSON.parse(readFileSync(join(root, "evidence.yaml"))).claims, draft.claims);
  assert.equal(readFileSync(join(root, "tasks.md"), "utf8"), compiled.tasksContent);
});

test("a compiled rapid packet amends its delta spec like a standard change", (t) => {
  const root = mkdtempSync(join(tmpdir(), "rapid-amend-specs-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, ".openspec.yaml"), "schema: foundation-rapid\n");
  writeFileSync(join(root, "evidence.yaml"), JSON.stringify({ version: 1 }));
  const draft = normalizeSemanticDraft(semanticDraft(), slugify).draft;
  const capability = slugify(draft.specs[0].name);
  mkdirSync(join(root, "specs", capability), { recursive: true });
  writeFileSync(join(root, "specs", capability, "spec.md"), `# ${capability}\n`);
  const compiled = { tasksContent: "- [x] existing task\n", claims: draft.claims,
    providers: draft.execution.providers, specs: draft.specs };
  writeSemanticAmendment(root, compiled, slugify, { schema: "foundation-rapid" });
  assert.match(readFileSync(join(root, "specs", capability, "spec.md"), "utf8"),
    new RegExp(`### Requirement: ${draft.specs[0].requirement}`));
  assert.equal(readFileSync(join(root, ".openspec.yaml"), "utf8"), "schema: foundation-rapid\n");
});

test("semantic amendment rejects unknown task references without writing", () => {
  const compiled = compileSemanticAmendment({
    amendment: {
      version: 1,
      addRequirements: [{
        key: "new", capability: "change", scenario: "Input", outcome: "Output"
      }],
      updateTasks: [{ key: "missing", covers: ["new"] }],
      evidence: { new: { capabilities: ["test"] } }
    },
    contract: { version: 1, claims: [] },
    tasksContent: "# Tasks\n",
    slugify,
    renderTask: () => ""
  });
  assert.match(compiled.issues.join("\n"), /unknown task 'missing'/);
});

test("semantic amendment never silently replaces a completed task contract", () => {
  const compiled = compileSemanticAmendment({
    amendment: {
      version: 1,
      addRequirements: [{
        key: "new", capability: "change", scenario: "Input", outcome: "Output"
      }],
      updateTasks: [{
        key: "existing", covers: ["old", "new"],
        outcome: "A different outcome", verify: "npm run test:new"
      }],
      evidence: { new: { capabilities: ["test"] } }
    },
    contract: {
      version: 1,
      claims: [{ id: "old", requirementKey: "old", capabilities: ["test"] }]
    },
    tasksContent: "# Tasks\n\n- [x] **T001** Existing [key:existing] " +
      "[claims:old] — verify: `npm test`\n",
    slugify,
    renderTask: () => ""
  });
  assert.match(compiled.issues.join("\n"),
    /cannot replace outcome or verify; add a new task/);
  assert.equal(compiled.tasksContent, undefined);
});

test("a verify-only amendment corrects an unfinished task without requirement input", () => {
  const amendment = { version: 1, reason: "Fix the typo in the verify command",
    updateTasks: [{ key: "impl", verify: "npm test", paths: ["src/a.js"] }] };
  assert.equal(taskContractOnlyAmendment(amendment), true);
  const compiled = compileSemanticAmendment({ ...verifyFixture([
    "- [ ] **T001** Build A [key:impl] [paths:src/**] [claims:a] — verify: `npm tset`",
    "- [x] **T002** Build B [key:lint] [claims:b] — verify: `npm run lint`"
  ], { adapter: "test-discovery", command: ["sh", "-c", "(npm tset) && (npm run lint)"] }),
  amendment });
  assert.deepEqual(compiled.issues, []);
  assert.match(compiled.tasksContent,
    /^- \[ \] \*\*T001\*\* Build A \[key:impl\] \[paths:src\/a\.js\] \[claims:a\] — verify: `npm test`$/m);
  assert.match(compiled.tasksContent, /^- \[x\] \*\*T002\*\*.*verify: `npm run lint`$/m);
  // The derived provider command follows the tasks; an explicit one does not.
  assert.deepEqual(compiled.providers.test.command, ["sh", "-c", "(npm test) && (npm run lint)"]);
  assert.deepEqual(compiled.providers.lint.command, ["sh", "-c", "npm run lint"]);
  assert.deepEqual(compiled.taskContractChanges, [{
    key: "impl", id: "T001", claims: ["a"], verify: "npm test", priorVerify: "npm tset",
    paths: ["src/a.js"]
  }]);
  assert.deepEqual(compiled.invalidatedClaims, ["a"]);
  assert.deepEqual(compiled.claims, verifyFixture([]).contract.claims);
  assert.deepEqual([compiled.addedRequirementKeys, compiled.revisedRequirementKeys,
    compiled.removedRequirementKeys], [[], [], []]);
});
