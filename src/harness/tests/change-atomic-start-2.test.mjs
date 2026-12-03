// Split from change-atomic-start.test.mjs (file-size ceiling); the fixture is shared.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { apiContractErrorIssues } from "../runtime/workflow/change/change-lifecycle.mjs";
import { taskRepositoryIssues } from "../runtime/workflow/draft/amendment-verify.mjs";
import { verifyCountAdvisories } from "../runtime/workflow/validation/design-blueprints.mjs";
import { riskSignalDimensions, semanticIntakeIssues } from "../runtime/workflow/validation/semantic-intake.mjs";
import { writeJson, draft, fixture, minimalRapidV4, captureLog, submoduleCatalog } from "./fixtures/change-atomic-start-fixture.mjs";
import { unnumbered } from "./fixtures/section-numbers.mjs";

// `go test` prints `ok <package>` or `(cached)`: no test result Prove can read;
// -v and -json are counted.
test("a verify whose known runner prints no countable result gets an advisory, not a block", (t) => {
  assert.deepEqual(verifyCountAdvisories([
    { semanticKey: "bare", verify: "go test ./..." },
    { semanticKey: "json", verify: "go test -json ./..." },
    { semanticKey: "verbose", verify: "go test -v ./..." },
    { semanticKey: "verbose-flag", verify: "go test -count=1 -test.v=true ./pkg" },
    { semanticKey: "unknown", verify: "make check" },
    { semanticKey: "node", verify: "node --test" }
  ]).map((row) => row.match(/^task '([^']+)'/)[1]), ["bare"]);
  const value = fixture(t);
  writeJson(value.draftPath, minimalRapidV4({ tasks: [{
    key: "implement-bounded-result", outcome: "Implement the bounded result",
    covers: ["bounded-result"], paths: ["src/**", "test/**"], verify: "go test ./..."
  }] }));
  const inspected = captureLog(() => value.lifecycle.inspectDraft(value.draftPath)).result;
  assert.equal(inspected.action, "DONE");
  assert.match(inspected.designWarnings.join("\n"),
    /task 'implement-bounded-result' verify runs 'go test' without a countable report: .*'go test -v \.\/\.\.\.'/);
  const { output } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  assert.match(output, /^AGREED single-shot-change/m);
  assert.match(output, /^ {2}verify advisory: task 'implement-bounded-result' verify runs 'go test'/m);
});

// 3.7.0 accepted v1 and v3 drafts. One left unstarted across an upgrade must
// inspect as a draft repair, not DONE followed by a refused start.
test("inspecting a retired v1 or v3 draft returns a draft repair", (t) => {
  const value = fixture(t);
  for (const version of [1, 3]) {
    writeJson(value.draftPath, { ...minimalRapidV4(), version });
    const { result } = captureLog(() => value.lifecycle.inspectDraft(value.draftPath, { quiet: true }));
    assert.equal(result.action, "EDIT");
    assert.match(JSON.stringify(result.intake),
      new RegExp(`draft version ${version} is no longer supported`));
  }
});

// Every paid scenario saved the draft with `cat > … <<'EOF'`, which the host
// refuses; the save route has to sit in the output the agent copies from.
test("the start template leads with the pre-allowed file-tool save route to a v5 folder", (t) => {
  const template = fixture(t).lifecycle.rapidStartTemplate();
  assert.deepEqual(Object.keys(template).slice(0, 2), ["save", "minimalDraft"]);
  assert.match(template.save, /Write tool/);
  assert.match(template.save, /\.foundation\/drafts\/<id>\/ \(change\.json with version 5, then proposal\.md\)/);
  assert.match(template.save, /not .*shell.*heredoc/);
  assert.match(template.save, /cloop change start \.foundation\/drafts\/<id>;/);
  // An approved request carries approval on that same call, not a second one.
  assert.match(template.save, /approved the spec, add --approve-spec --decision-ref <ref> .*same call\.$/);
  assert.doesNotMatch(template.save, /<id>\.json/);
  // The minimal folder declares its work type, so required sections apply.
  const change = template.minimalDraft["change.json"];
  assert.equal(change.version, 5);
  assert.deepEqual(change.workType, ["feature"]);
  // The two rules paid first drafts broke most (one A/B run in three repaired
  // the draft): one case per scenario, and covers once coverage is ambiguous.
  assert.match(change.requirements[0].scenarios[0].then, /one case only/);
  assert.doesNotMatch(change.requirements[0].scenarios[0].then, /;/, "a copied placeholder must not break the rule it states");
  assert.match(change.tasks[0].outcome, /several tasks and requirements, give each requirement a key and each task covers/);
  assert.match(template.minimalDraft["proposal.md"], /^## Goal\n[\s\S]*\n## Problem and goal \(Why\)\n/);
  assert.match(template.minimalDraftWorkType, /workTypeExamples/);
  // The typed-field reference describes change.json.
  assert.equal(template.version, 5);
});

// Paid runs never declared a typed risk: the template the agent copies from
// named none of them, so permission work compiled as low-risk rapid work.
test("the start template says when to declare risk signals, access tags, and fixes", (t) => {
  const template = fixture(t).lifecycle.rapidStartTemplate();
  for (const signal of ["access-control", "financial", "performance-slo"])
    assert.match(template.minimalDraftRiskSignals, new RegExp(`'${signal}'`));
  assert.match(template.minimalDraftRiskSignals, /access: "allow".*access: "deny"/);
  assert.match(template.minimalDraftRiskSignals, /adapter 'benchmark'/);
  assert.match(template.minimalDraftFixes, /openspec\/changes\/archive/);
  assert.match(template.minimalDraftFixes, /fixes: \[/);
  assert.equal(template.minimalDraft.riskSignals, undefined,
    "guidance never adds a default declaration");
});

// Paid runs declared input-domain for almost every task and then repaired the
// coverage it requires several times: the broad wording added review to small
// changes, and the template never said which coverage rows a signal needs.
test("the start template limits input-domain to outside values", (t) => {
  const { minimalDraftRiskSignals } = fixture(t).lifecycle.rapidStartTemplate();
  assert.match(minimalDraftRiskSignals,
    /'input-domain' only when values from outside the program \(an HTTP request, uploaded file, CLI argument or message payload\)/);
  assert.match(minimalDraftRiskSignals, /not for ordinary function arguments/);
  for (const signal of ["access-control", "financial", "performance-slo",
    "persisted-data-change", "external-integration"])
    assert.match(minimalDraftRiskSignals, new RegExp(`'${signal}'`));
});

// Every agent reads the start template once and carries it for the rest of
// the run, and a host truncates long tool output (Claude Code at 30,000
// characters). Raise this ceiling only with a measured reason.
// 22,000 → 22,200 (2026-12-02): the outline gained six optional authored
// sections (KPI, business rules, permission matrix, user flows, state model,
// microcopy) whose headings the template lists: +211 characters over 21,925.
const START_TEMPLATE_MAX_CHARACTERS = 22200;

test("the start template shows how to bind a prototype and wire its visual check", (t) => {
  const { minimalDraftWriting } = fixture(t).lifecycle.rapidStartTemplate();
  assert.match(minimalDraftWriting.prototype, /prototypeSelection/);
  assert.match(minimalDraftWriting.prototype, /excludes/);
  assert.match(minimalDraftWriting.prototype, /"capability":"visual","screenshots"/);
});

test("the start template stays within its size budget", (t) => {
  const printed = JSON.stringify(fixture(t).lifecycle.rapidStartTemplate());
  assert.ok(printed.length <= START_TEMPLATE_MAX_CHARACTERS,
    `start template is ${printed.length} characters; budget ${START_TEMPLATE_MAX_CHARACTERS}`);
});

test("the start template names every risk signal's required coverage rows", (t) => {
  const { minimalDraftRiskCoverage } = fixture(t).lifecycle.rapidStartTemplate();
  for (const [signal, dimensions] of Object.entries(riskSignalDimensions()))
    assert.ok(minimalDraftRiskCoverage.includes(`${signal} → ${dimensions.join(", ")}`),
      `${signal} lists ${dimensions.join(", ")}`);
  assert.match(minimalDraftRiskCoverage, /fixes → input-boundary/);
  assert.match(minimalDraftRiskCoverage, /"status": "covered", "covers": \[/);
  assert.match(minimalDraftRiskCoverage, /"not-applicable" with a "rationale"/);
});

test("a draft that follows the template coverage row passes intake", () => {
  const draft = {
    version: 5,
    intent: "Reject invalid page sizes in the list endpoint",
    riskSignals: ["input-domain"],
    requirements: [{ key: "page-size", capability: "list", operation: "added" }],
    discovery: { coverage: riskSignalDimensions()["input-domain"].map((dimension) => ({
      dimension, status: "covered", covers: ["page-size"]
    })), decisions: [] }
  };
  assert.deepEqual(semanticIntakeIssues(draft).filter((issue) => /coverage/.test(issue)), []);
  const missing = semanticIntakeIssues({ ...draft, discovery: { coverage: [], decisions: [] } });
  assert.ok(missing.some((issue) => /missing required dimension 'input-boundary'/.test(issue)),
    "the check the template describes still applies");
});

test("a saved whole template still starts without the save note becoming draft content", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, {
    save: value.lifecycle.rapidStartTemplate().save,
    ...minimalRapidV4()
  });
  assert.match(captureLog(() => value.lifecycle.startAtomic(value.draftPath)).output,
    /^AGREED single-shot-change/m);
});

test("the start template shows repository binding only when the project declares repositories", (t) => {
  const plain = fixture(t).lifecycle.rapidStartTemplate();
  assert.equal(plain.minimalDraftRepositories, undefined);
  assert.equal(plain.repositoryExample, undefined);
  const multi = fixture(t, { catalog: submoduleCatalog }).lifecycle.rapidStartTemplate();
  assert.match(multi.minimalDraftRepositories, /names it in 'repository'/);
  assert.deepEqual(multi.declaredRepositories, [
    { id: "hook-api", path: "services/hook/hook-api" },
    { id: "hook-worker", path: "services/hook/hook-worker" }]);
  assert.deepEqual(multi.repositoryExample.repositories, [{ id: "hook-api", mode: "write" }]);
  assert.equal(multi.repositoryExample.tasks[0].repository, "hook-api");
  // The minimal draft the agent copies stays root-only.
  assert.equal(multi.minimalDraft.repositories, undefined);
});

// A trusted sibling checkout (`../sdk`, allowOutsideRoot) is a declared
// repository like a submodule: writable siblings own tasks and Land their
// proven bytes; read siblings are proof inputs only.
function siblingCatalog(root) {
  return { version: 1, repositories: [
    { id: "root", type: "root", path: root, relativePath: ".", mode: "write" },
    { id: "users", type: "submodule", path: join(root, "services/users"),
      relativePath: "services/users", mode: "write" },
    { id: "sdk", type: "git", path: join(root, "../sdk"), relativePath: "../sdk", mode: "write" },
    { id: "partner", type: "external", path: join(root, "../partner"),
      relativePath: "../partner", mode: "read" }
  ] };
}

test("a writable sibling repository outside the root owns tasks", (t) => {
  const repositories = siblingCatalog("/project/gateway").repositories;
  const selection = [{ id: "root", mode: "write" }, { id: "sdk", mode: "write" }];
  assert.deepEqual(taskRepositoryIssues([
    { semanticKey: "sdk", repository: "sdk", paths: ["src/**", "test/**"], verify: "npm test" },
    { semanticKey: "gw", repository: "root", paths: ["src/**", "test/**"], verify: "npm test" }
  ], { repositories, selection }), []);
  // Root work still cannot reach the sibling through the parent directory.
  assert.match(taskRepositoryIssues([{ semanticKey: "gw", repository: "root",
    paths: ["src/**", "test/**"], verify: "cd ../sdk && npm test" }], { repositories, selection }).join("\n"),
  /verify changes into '\.\.\/sdk', outside repository 'root'/);
  // A read-only repository is a proof input: it cannot own a task that edits files.
  assert.match(taskRepositoryIssues([{ semanticKey: "p", repository: "partner",
    paths: ["src/**", "test/**"], verify: "npm test" }],
  { repositories, selection: [{ id: "partner" }] }).join("\n"),
  /task 'p' edits files in repository 'partner', which is read-only/);
  assert.match(taskRepositoryIssues([{ semanticKey: "s", repository: "sdk",
    paths: ["src/**", "test/**"], verify: "npm test" }],
  { repositories, selection: [{ id: "sdk", mode: "read" }] }).join("\n"),
  /task 's' edits files in repository 'sdk', which is read-only/);
  t.diagnostic("sibling binding checks are pure");
});

test("change start compiles tasks in root, a submodule, and a writable sibling", (t) => {
  const value = fixture(t, { catalog: siblingCatalog });
  const template = value.lifecycle.rapidStartTemplate();
  assert.deepEqual(template.declaredRepositories, [
    { id: "users", path: "services/users" }, { id: "sdk", path: "../sdk" },
    { id: "partner", path: "../partner", mode: "read" }]);
  assert.equal(template.repositoryExample.tasks[0].repository, "users");
  writeJson(value.draftPath, minimalRapidV4({
    repositories: [{ id: "root", mode: "write" }, { id: "users", mode: "write" },
      { id: "sdk", mode: "write" }],
    // Several repositories derive the standard lane, which needs these.
    why: "The gateway, users service, and SDK all return the bounded result.",
    failureMatrix: [{ failure: "A repository returns no result",
      userSees: "The gateway reports the result is unavailable", recovery: "Retry the request" }],
    tasks: [
      { key: "users-result", repository: "users", outcome: "Implement the users result",
        covers: ["bounded-result"], paths: ["src/**", "test/**"], verify: "npm test" },
      { key: "sdk-result", repository: "sdk", outcome: "Implement the sdk result",
        covers: ["bounded-result"], paths: ["src/**", "test/**"], verify: "npm test" },
      { key: "gateway-result", repository: "root", outcome: "Implement the gateway result",
        covers: ["bounded-result"], paths: ["src/**", "test/**"], verify: "npm test" }
    ]
  }));
  const { output, result } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  assert.match(output, /^AGREED single-shot-change/m, JSON.stringify(result?.intake?.issues));
  const ledger = readFileSync(join(value.changes, "single-shot-change", "tasks.md"), "utf8");
  assert.match(ledger, /\*\*T002\*\*[^\n]*\[repo:sdk\][^\n]*\[paths:src\/\*\*,test\/\*\*\]/);
  // Root contains its submodule but never its sibling.
  assert.match(ledger, /\*\*T003\*\*[^\n]*\[repo:root\][^\n]*\[depends:T001\]/);
  assert.doesNotMatch(ledger.match(/^.*\*\*T003\*\*.*$/m)[0], /T002/);
});

test("api contract errors without a status or code are an EDIT at start", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, minimalRapidV4({
    apiContracts: [{ method: "GET", path: "/results", auth: "session",
      request: "none", response: "200 list",
      errors: [{ status: 404, when: "missing" }, { when: "the store is down" },
        "rate limited", "429 too many requests", { code: "CONFLICT_STATE" }] }]
  }));
  const { result } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  assert.equal(result.action, "EDIT");
  const issues = result.intake.issues.filter((issue) => /apiContracts/.test(issue));
  assert.deepEqual(issues.map((issue) => issue.match(/errors\[\d\]/)[0]),
    ["errors[1]", "errors[2]"]);
  assert.deepEqual(apiContractErrorIssues({ apiContracts: [{ errors: "none" }] }), []);
});

test("dev document sections and draft checks arrive together on the first inspect", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, minimalRapidV4({
    impact: "medium",
    tasks: [{
      key: "implement-bounded-result", outcome: "Implement the endpoint",
      covers: ["bounded-result"], paths: ["src/api/results.js", "test/**"],
      verify: "node --test tests/api/results.test.mjs"
    }]
  }));
  const first = captureLog(() => value.lifecycle.inspectDraft(value.draftPath)).result;
  assert.equal(first.action, "EDIT");
  assert.equal(first.owner, "agent");
  const issues = first.intake.issues.join("\n");
  // The intent states the reason; only content that takes judgment is asked.
  assert.doesNotMatch(issues, /needs 'why'/);
  assert.match(issues, /dev document \(api[^)]*\) needs 'failureMatrix'/);
  assert.match(issues, /dev document \(api[^)]*\) needs 'apiContracts'/);
  assert.match(issues, /verify references 'tests\/api\/results\.test\.mjs'/);
});

test("open questions are listed with the approval packet", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, minimalRapidV4({
    openQuestions: ["How long are results retained?"]
  }));
  const { result, output } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  assert.equal(result, "single-shot-change");
  assert.match(output, /open questions \(ask with the approval\):\n {4}- How long are results retained\?/);
  assert.match(output, /next: ask these with the approval, record the answers in the draft, then cloop change revise single-shot-change .*draft\.json --approve-spec --decision-ref <user-decision> --through proven/);
  assert.equal((output.match(/\n  next: /g) || []).length, 1);
});

// Benchmark finding: every paid change compiled as foundation-rapid because an
// omitted impact/coupling defaulted to low/isolated, so a cross-service event
// change or a migration got no design.md. Risk is derived from the draft.
function derivedRiskV4(overrides = {}) {
  const { impact: _impact, coupling: _coupling, ...base } = minimalRapidV4();
  return {
    ...base,
    id: "share-order-total",
    intent: "Share the order total with billing",
    why: "Billing needs the order total to issue an invoice",
    decisions: [],
    requirements: [{
      key: "order-total", capability: "order-total", operation: "added",
      description: "The system SHALL share each order total with billing",
      outcome: "Billing records each order total",
      scenarios: [
        { name: "Order placed", when: "An order is placed", then: "Billing records its total" },
        { name: "Billing unavailable", kind: "failure", when: "Billing is down",
          then: "The order total is retried later", recovery: "Retried on the next run" }
      ]
    }],
    tasks: [
      { key: "send-total", outcome: "Send the order total", covers: ["order-total"],
        paths: ["services/orders/**", "test/**"], verify: "npm test" },
      { key: "record-total", outcome: "Record the order total", covers: ["order-total"],
        paths: ["services/billing/**", "test/**"], verify: "npm test" }
    ],
    evidence: { "order-total": { capabilities: ["test"] } },
    ...overrides
  };
}

function startedChange(value, id) {
  const change = join(value.changes, id);
  return {
    state: JSON.parse(readFileSync(join(value.runtime, `${id}.json`), "utf8")),
    proposal: readFileSync(join(change, "proposal.md"), "utf8"),
    design: existsSync(join(change, "design.md"))
  };
}

test("a draft whose tasks span two services derives coupled and compiles the standard design", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, derivedRiskV4());
  const { output } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  assert.match(output, /^AGREED share-order-total/m);
  assert.match(output, /NOTE: the harness derived coupling coupled \(derived: tasks span services\/billing, services\/orders\)/);
  const { state, proposal, design } = startedChange(value, "share-order-total");
  assert.equal(state.schema, "foundation-standard");
  assert.equal(state.coupling, "coupled");
  assert.equal(design, true, "a standard v4 change carries its dev document");
  assert.match(proposal, /^- \*\*Coupling:\*\* coupled \(derived: tasks span services\/billing, services\/orders\)$/m);
  assert.match(proposal, /^- \*\*Impact:\*\* low$/m);
});

test("an explicit low/isolated declaration never lowers the derived coupling", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, derivedRiskV4({ impact: "low", coupling: "isolated" }));
  captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  const { state, proposal, design } = startedChange(value, "share-order-total");
  assert.equal(state.schema, "foundation-standard");
  assert.equal(state.coupling, "coupled");
  assert.equal(design, true);
  assert.match(proposal, /^- \*\*Coupling:\*\* coupled \(derived: tasks span services\/billing, services\/orders; declared isolated\)$/m);
});

test("a migration with rollback derives medium impact and the standard lane", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, derivedRiskV4({
    id: "account-status-rollback",
    intent: "Preserve account status on rollback",
    why: "A rollback must not enable disabled accounts",
    requirements: [{
      key: "status-round-trip", capability: "account-status", operation: "added",
      description: "The migration SHALL keep each account status through a rollback",
      outcome: "Account status survives a rollback",
      scenarios: [
        { name: "Round trip", when: "The migration is applied and rolled back",
          then: "Disabled accounts stay disabled" },
        { name: "Rerun", kind: "failure", when: "The migration runs twice",
          then: "No row changes on the second run" }
      ]
    }],
    tasks: [{ key: "fix-rollback", outcome: "Fix the rollback", covers: ["status-round-trip"],
      paths: ["db/migrations/002_account_status.sql", "test/**"], verify: "npm test" }],
    dataModel: [{ entity: "Account", fields: ["status"], migration: "002", rollback: "002 down" }],
    evidence: { "status-round-trip": { capabilities: ["test"] } }
  }));
  const { output } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  assert.match(output, /^AGREED account-status-rollback/m);
  const { state, proposal, design } = startedChange(value, "account-status-rollback");
  assert.equal(state.schema, "foundation-standard");
  assert.equal(state.impact, "medium");
  assert.equal(design, true);
  assert.match(proposal, /^- \*\*Impact:\*\* medium \(derived: data work: tasks touch db\/migrations\/002_account_status\.sql; requirements name data work \('rollback'\)\)$/m);
  assert.match(proposal, /^- \*\*Coupling:\*\* isolated$/m);
});

test("a published API contract derives the standard lane and one actionable EDIT", (t) => {
  const value = fixture(t);
  // The minimal template shape with an API contract: one EDIT names every
  // standard repair and why the lane is standard.
  writeJson(value.draftPath, {
    intent: "List notes through the JSON API",
    requirements: [{
      description: "The API SHALL return every note as JSON",
      scenarios: [{ when: "A client requests GET /notes", then: "Every note is returned" }]
    }],
    tasks: [{ outcome: "Serve the notes list", verify: "npm test", paths: ["src/server.js", "test/**"] }]
  });
  const { result } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  assert.equal(result.action, "EDIT");
  assert.equal(result.owner, "agent");
  const issues = result.intake.issues.join("\n");
  // Evidence capabilities and the reason are derived; the failure story is not.
  assert.doesNotMatch(issues, /requires evidence|needs 'why'/);
  assert.match(issues, /dev document \(code, inferred from paths[^\n]*standard lane: the harness derived impact medium[^\n]*\) needs 'failureMatrix'/);
  // A derived medium impact owes the four approval lines like a declared one.
  assert.equal(result.intake.issues.filter((issue) => /scratch\.(get|asIs|toBe|ifFail) is required for impact medium/.test(issue)).length, 4);
  assert.equal(result.intake.issues.length, 5);
  assert.equal(existsSync(value.changes), false);

  writeJson(value.draftPath, derivedRiskV4({
    id: "list-notes", intent: "List notes through the JSON API",
    why: "Clients need every note in one request",
    requirements: [{
      key: "list-notes", capability: "notes-api", operation: "added",
      description: "The API SHALL return every note as JSON", outcome: "Every note is returned",
      scenarios: [
        { name: "List", when: "A client requests GET /notes", then: "Every note is returned" },
        { name: "Store down", kind: "failure", when: "The store is unreadable",
          then: "The API answers 503" }
      ]
    }],
    tasks: [{ key: "serve", outcome: "Serve the notes list", covers: ["list-notes"],
      paths: ["src/server.js", "test/**"], verify: "npm test" }],
    evidence: { "list-notes": { capabilities: ["test"] } }
  }));
  captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  const { state, design } = startedChange(value, "list-notes");
  assert.equal(state.schema, "foundation-standard");
  assert.equal(design, true);
});

// Change-phase round trips: a draft the harness can complete reaches AGREED in
// one call; one it cannot returns exactly one EDIT carrying every issue.
test("a standard-lane draft without why, failure matrix, or evidence agrees in one call", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, {
    intent: "List and delete notes through the JSON API",
    scratch: {
      get: "List and delete notes", asIs: "Notes cannot be deleted by id",
      toBe: "A client lists notes and deletes one by id", ifFail: "An unknown id answers 404"
    },
    requirements: [{
      description: "The API SHALL list notes and delete one by id",
      scenarios: [
        { when: "A client requests GET /notes", then: "Every note is returned" },
        { when: "A client deletes an unknown note id", then: "404 not found is returned and nothing changes" }
      ]
    }],
    tasks: [{ outcome: "Serve the notes API", verify: "npm test", paths: ["src/server.js", "test/**"] }]
  });
  const { result, output } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  assert.notEqual(result?.action, "EDIT", output);
  assert.match(output, /AGREED /);
  assert.match(output, /NOTE: derived by harness \(listed in proposal\.md\): why, failure matrix, evidence capabilities/);
  const id = readdirSync(value.changes).find((name) => name !== "archive");
  const { state, proposal } = startedChange(value, id);
  assert.equal(state.schema, "foundation-standard");
  assert.match(proposal, /^## Appendix: Derived by the harness$/m);
  assert.match(proposal, /\*\*Why:\*\* not authored separately; the intent above states it\./);
  assert.match(proposal, /\*\*Failure matrix:\*\* read from scenarios that state a rejection or error \(1\)/);
  assert.match(proposal, /\*\*Evidence capabilities:\*\* defaulted to `test`/);
  // Only the unauthored fields were derived: the failing scenario is the row.
  const design = readFileSync(join(value.changes, id, "design.md"), "utf8");
  assert.match(design, /404 not found is returned and nothing changes/);
  assert.doesNotMatch(design, /Every note is returned \|/);
});

test("authored why, failure matrix, and evidence are never replaced by derived values", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, derivedRiskV4({
    id: "authored-wins", why: "Billing needs the order total to issue an invoice",
    failureMatrix: [{ failure: "Billing is down", userSees: "Order accepted", recovery: "Retry nightly" }],
    evidence: { "order-total": { capabilities: ["test", "compatibility"] } }
  }));
  captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  const { state, proposal } = startedChange(value, "authored-wins");
  assert.equal(state.schema, "foundation-standard");
  assert.match(proposal, /Billing needs the order total to issue an invoice/);
  assert.match(readFileSync(join(value.changes, "authored-wins", "design.md"), "utf8"),
    /Retry nightly/);
  assert.doesNotMatch(proposal, /Derived by harness/);
  const contract = JSON.parse(readFileSync(
    join(value.changes, "authored-wins", "evidence.yaml"), "utf8"));
  assert.deepEqual(contract.claims.map((claim) => claim.capabilities),
    [["test", "compatibility"], ["test", "compatibility"]]);
});

test("a draft the harness cannot complete returns one EDIT with every issue", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, {
    intent: "List notes through the JSON API",
    coupling: "cross-repository",
    securityTriggers: ["auth"],
    requirements: [{
      description: "The API SHALL return every note as JSON",
      scenarios: [{ when: "A client requests GET /notes", then: "Every note is returned" }]
    }],
    tasks: [{ outcome: "Serve the notes list", paths: ["src/server.js", "test/**"],
      verify: "node --test tests/missing.test.mjs" }]
  });
  const { result } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  assert.equal(result.action, "EDIT");
  const issues = result.intake.issues.join("\n");
  // Compiler, dev-document, preflight, and verify-path issues arrive together.
  assert.match(issues, /needs 'failureMatrix'/);
  assert.match(issues, /requires evidence\['[a-z-]+'\]\.capabilities/);
  assert.match(issues, /start draft coupling must be isolated\|coupled/);
  assert.match(issues, /verify references 'tests\/missing\.test\.mjs'/);
  assert.doesNotMatch(issues, /needs 'why'/);
  assert.doesNotMatch(issues, /executable evidence wiring/);
  assert.equal(existsSync(value.changes), false);
});

test("small bugfix, feature, refactor, and docs drafts stay rapid without design.md", (t) => {
  const cases = [
    ["fix-rounding", { intent: "Round half values up",
      requirements: [{ description: "The system SHALL round 2.5 to 3",
        scenarios: [{ when: "2.5 is rounded", then: "3 is returned" }] }],
      tasks: [{ outcome: "Fix rounding", verify: "npm test", paths: ["src/round.js", "test/**"] }] }],
    ["add-greeting", { intent: "Add a greeting",
      requirements: [{ description: "The system SHALL greet a named user",
        scenarios: [{ when: "Ada opens the page", then: "Hello, Ada is shown" }] }],
      tasks: [{ outcome: "Greet the user", verify: "npm test", paths: ["src/greet.js", "test/**"] }] }],
    ["split-parser", { version: 4, intent: "Split the parser", workType: ["refactor"],
      refactor: { invariants: ["Same output"], characterization: "npm test" },
      requirements: [{ key: "same-output", capability: "parser", operation: "added",
        description: "The parser SHALL keep its output", outcome: "The output is unchanged",
        scenarios: [{ name: "Same", when: "Any input is parsed", then: "The output is unchanged" }] }],
      tasks: [{ key: "split", outcome: "Split the parser", covers: ["same-output"],
        paths: ["src/routes/parse.js", "test/**"], verify: "npm test" }] }],
    ["reword-guide", { intent: "Reword the guide",
      requirements: [{ description: "The guide SHALL describe setup in three steps",
        scenarios: [{ when: "A reader opens the guide", then: "Setup has three steps" }] }],
      tasks: [{ outcome: "Reword the guide", verify: "npm test", paths: ["docs/guide.md"] }] }]
  ];
  for (const [id, draft] of cases) {
    const value = fixture(t);
    writeJson(value.draftPath, { id, ...draft });
    const { output } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
    assert.match(output, new RegExp(`^AGREED ${id}`, "m"), output);
    assert.doesNotMatch(output, /the harness derived/);
    const { state, proposal, design } = startedChange(value, id);
    assert.equal(state.schema, "foundation-rapid", id);
    assert.equal(design, false, id);
    assert.match(proposal, /^- \*\*Impact:\*\* low$/m);
    assert.match(proposal, /^- \*\*Coupling:\*\* isolated$/m);
  }
});

// Every change's proposal states who and which lane, scope, acceptance links,
// and what done means, rendered by the harness from data it already holds.
test("a rapid proposal carries header, scope, acceptance table, definition of done, and one advisory NOTE", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, minimalRapidV4({
    requirements: [{
      key: "bounded-result", capability: "single-shot-change", operation: "added",
      scenarios: [{ name: "Bounded input", kind: "success", when: "A bounded input arrives",
        then: "The bounded result is returned" }],
      outcome: "The bounded result is returned"
    }],
    tasks: [{ key: "implement-bounded-result", outcome: "Implement the bounded result",
      covers: ["bounded-result"], paths: ["src/result.js", "test/result.test.js"], verify: "npm test" }]
  }));
  const { output } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  // Advisory only: one compact NOTE, never an EDIT or a refusal.
  assert.match(output, /^AGREED single-shot-change/m);
  const notes = output.split("\n").filter((line) => line.startsWith("NOTE: coverage"));
  assert.deepEqual(notes, [
    "NOTE: coverage (advisory, no repair needed): no failure scenario; no edge/boundary scenario; " +
    "no success measure stated (optional 'successMeasure')"]);
  const proposal = readFileSync(join(value.changes, "single-shot-change", "proposal.md"), "utf8");
  assert.match(proposal, /^- \*\*Change:\*\* `single-shot-change` · \*\*Lane:\*\* rapid \(low risk\)$/m);
  assert.match(proposal, /^- \*\*Review:\*\* not required · \*\*Owner:\*\* unassigned · \*\*Created:\*\* 2026-09-02$/m);
  assert.match(proposal, /^- \*\*In scope \(`single-shot-change`\):\*\* The bounded result is returned$/m);
  assert.match(proposal, /^- \*\*Out of scope:\*\* edits outside `src\/result\.js`, `test\/result\.test\.js`$/m);
  assert.match(proposal, /\| bounded-result \| Bounded input \| success \| T001 \| test: `test\/result\.test\.js` \| — \|/);
  assert.match(proposal, /^- Review: not required \(rapid lane, low tier: deterministic evidence only\)\.$/m);
  assert.match(proposal, /^- Changed tests fail on the original code\.$/m);
  assert.match(proposal, /^- Success: the acceptance scenarios pass\.$/m);
  // Each fact has one home: no plan table, change list, or folder tree here.
  for (const heading of ["## Plan", "## What changes", "## Folder tree", "## Non-goals"])
    assert.ok(!proposal.includes(heading), heading);
});

test("a classified, measured rapid draft raises no coverage NOTE and states its success measure", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, minimalRapidV4({
    successMeasure: "p95 under 200 ms on the 10k-row fixture",
    requirements: [{
      key: "bounded-result", capability: "single-shot-change", operation: "added",
      scenarios: [
        { name: "Bounded input", kind: "success", when: "A bounded input arrives", then: "The result is returned" },
        { name: "Invalid input", kind: "failure", when: "The input is invalid", then: "An error names the field" },
        { name: "Empty input", kind: "boundary", when: "The input is empty", then: "An empty result is returned" }],
      outcome: "The bounded result is returned"
    }]
  }));
  const { output } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  assert.match(output, /^AGREED single-shot-change/m);
  assert.doesNotMatch(output, /NOTE: coverage/);
  const proposal = readFileSync(join(value.changes, "single-shot-change", "proposal.md"), "utf8");
  assert.match(proposal, /^- Success: p95 under 200 ms on the 10k-row fixture\.$/m);
  assert.match(proposal, /\|  \| Invalid input \| failure \| T001 \|/);
  assert.match(proposal, /\|  \| Empty input \| boundary \| T001 \|/);
  // A malformed measure is a draft edit; an absent one never is.
  writeJson(value.draftPath, minimalRapidV4({ successMeasure: "line one\nline two" }));
  const { result } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  assert.equal(result.action, "EDIT");
  assert.match(result.intake.issues.join("\n"), /successMeasure must be one line/);
});

test("a medium draft without examples still starts and prints one scratch NOTE beside the coverage NOTE", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, minimalRapidV4({
    impact: "medium",
    requirements: [{
      key: "bounded-result", capability: "single-shot-change", operation: "added",
      scenarios: [
        { name: "Bounded input", kind: "success", when: "A bounded input arrives", then: "The result is returned" },
        { name: "Invalid input", kind: "failure", when: "The input is invalid", then: "An error names the field" }],
      outcome: "The bounded result is returned"
    }]
  }));
  const { output } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  assert.match(output, /^AGREED single-shot-change/m);
  const notes = output.split("\n").filter((line) => line.startsWith("NOTE: scratch"));
  assert.deepEqual(notes, ["NOTE: scratch (advisory, approval page): no concrete example (optional 'examples')"]);
});

// A change agreed before the layout moved keeps its Plan, What changes, and
// Folder tree; resolve edits only harness-owned lines and nothing reads them.
test("an older-layout proposal still resolves and is re-rendered consistently by revise", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, minimalRapidV4());
  captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  const path = join(value.changes, "single-shot-change", "proposal.md");
  const legacy = [
    "# Change: Return the bounded result", "", "## What changes", "", "- Bounded result", "",
    "## Folder tree", "", "```text", ".", "└── src/", "```", "", "## Plan", "",
    "| Task | Outcome | Files | Verify | Depends on | Requirements |", "|---|---|---|---|---|---|",
    "| T001 | Implement | src/** | `npm test` | — | bounded-result |", "", "## Impact", "",
    "- **Impact:** low", "- **Coupling:** isolated", "- **Affected surfaces:** code",
    "- **Security triggers:** none detected", ""].join("\n");
  writeFileSync(path, legacy);
  captureLog(() => value.lifecycle.resolveChange("single-shot-change", {}));
  assert.equal(readFileSync(path, "utf8"), legacy);
  // The original text is also what a pull-request narrative reads.
  writeJson(value.draftPath, minimalRapidV4({ why: "Callers need the bounded result" }));
  captureLog(() => value.lifecycle.reviseChange("single-shot-change", value.draftPath));
  const revised = unnumbered(readFileSync(path, "utf8"));
  assert.match(revised, /^## Scope and out of scope$/m);
  assert.match(revised, /^## Problem and goal \(Why\)\n\nCallers need the bounded result$/m);
  assert.doesNotMatch(revised, /## Plan|## What changes|## Folder tree/);
});

// New work types and gates are always the agent's to repair and never block a start.
const WITH_FAILURE = [{
  key: "bounded-result", capability: "single-shot-change", operation: "added",
  scenarios: [
    { name: "Bounded input", kind: "success", when: "A bounded input arrives", then: "The result is returned" },
    { name: "Invalid input", kind: "failure", when: "The input is invalid", then: "An error names the field" }],
  outcome: "The bounded result is returned"
}];

test("a data-fix draft missing its section gets an agent EDIT naming it, never a question to the user", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, minimalRapidV4({ impact: "medium", workType: ["data-fix"], requirements: WITH_FAILURE }));
  const { result } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  assert.equal(result.action, "EDIT");
  assert.equal(result.owner, "agent");
  assert.ok(result.intake.issues.some((issue) => /needs 'dataFix'/.test(issue)), result.intake.issues.join("\n"));
  assert.equal(existsSync(value.changes), false);
});

test("a data-fix draft whose fields say unknown or none with reasons starts", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, minimalRapidV4({ impact: "medium", workType: ["data-fix"], requirements: WITH_FAILURE, dataFix: {
    scope: "unknown: the count needs a dry run", snapshot: "none: table too large to copy",
    dryRun: "unknown: staging has no data", rerunSafe: "unknown: not yet analysed", rollback: "none: the old values are not kept"
  } }));
  const { result, output } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  assert.notEqual(result?.action, "EDIT", output);
  assert.match(output, /^AGREED single-shot-change/m);
});

test("a risky path the draft does not cover prints a note and still starts", (t) => {
  const value = fixture(t);
  const base = minimalRapidV4();
  writeJson(value.draftPath, minimalRapidV4({
    impact: "medium", workType: ["chore"], requirements: WITH_FAILURE,
    tasks: [{ ...base.tasks[0], paths: ["db/migrations/0042_orders.sql", "test/**"] }]
  }));
  const { result, output } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  assert.notEqual(result?.action, "EDIT", output);
  assert.match(output, /^AGREED single-shot-change/m);
  const notes = output.split("\n").filter((line) => line.startsWith("NOTE: path risk"));
  assert.equal(notes.length, 1);
  assert.match(notes[0], /db\/migrations\/0042_orders\.sql suggests persisted-data-change/);
});

// A hotfix created from now on names the incident a scenario guards against
// recurring, in a requirement proven by an executable capability.
function hotfixV4({ regressionOf = "INC-212", capabilities = ["test"], variant = "hotfix" } = {}) {
  const scenario = {
    name: "Large cart checks out", kind: "failure",
    when: "A 60-item cart checks out", then: "The order is created",
    ...(regressionOf ? { regressionOf } : {})
  };
  return minimalRapidV4({
    id: "checkout-hotfix",
    intent: "Check out carts over fifty items",
    workType: ["bugfix"],
    bugfix: {
      ...(variant ? { variant } : {}),
      reproduction: "Checkout returns 500 for carts over 50 items",
      rootCause: "The price batch exceeds the gateway limit",
      regression: "A test checks out a 60-item cart",
      ...(variant === "hotfix" ? {
        incident: { link: "INC-212", mitigation: "Flag off", minimumScope: "Batch price calls",
          followUp: "Full fix change" },
        backport: ["release/2.4"]
      } : {})
    },
    requirements: [{
      key: "large-cart-checkout", capability: "checkout", operation: "added",
      description: "Checkout SHALL create orders for carts over fifty items",
      outcome: "Large carts check out", scenarios: [scenario]
    }],
    tasks: [{
      key: "batch-price-calls", outcome: "Batch the gateway price calls",
      covers: ["large-cart-checkout"], paths: ["src/**", "test/**"], verify: "npm test"
    }],
    evidence: { "large-cart-checkout": { capabilities } }
  });
}

function hotfixIssues(value, source) {
  writeJson(value.draftPath, source);
  const { result } = captureLog(() => value.lifecycle.inspectDraft(value.draftPath, { quiet: true }));
  return JSON.stringify(result);
}

test("a new hotfix without a regression for its incident is sent back to the agent", (t) => {
  const value = fixture(t);
  const missing = hotfixIssues(value, hotfixV4({ regressionOf: null }));
  assert.match(missing, /"action":"EDIT"/);
  assert.match(missing, /hotfix requires a scenario with regressionOf: 'INC-212'/);
  const mismatched = hotfixIssues(value, hotfixV4({ regressionOf: "INC-999" }));
  assert.match(mismatched, /found regressionOf 'INC-999', which must equal 'INC-212'/);
  const reviewOnly = hotfixIssues(value, hotfixV4({ capabilities: ["review"] }));
  assert.match(reviewOnly, /needs an executable capability on requirement 'large-cart-checkout'/);
  const security = hotfixIssues(value, hotfixV4({ regressionOf: null, variant: null }));
  assert.doesNotMatch(security, /regressionOf/, "a non-hotfix bugfix owes no regression tag");
});

test("a hotfix with its incident regression starts, is marked, and shows the incident", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, hotfixV4());
  const { output } = captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  assert.match(output, /^AGREED checkout-hotfix/m);
  const state = JSON.parse(readFileSync(join(value.runtime, "checkout-hotfix.json"), "utf8"));
  assert.equal(state.regressionRequired, true);
  const spec = readFileSync(join(value.changes, "checkout-hotfix", "specs", "checkout", "spec.md"), "utf8");
  assert.match(spec, /#### Scenario: Large cart checks out\n\nRegression of: INC-212\n/);
});

test("revise enforces the hotfix regression only for changes created under the rule", (t) => {
  const value = fixture(t);
  writeJson(value.draftPath, hotfixV4());
  captureLog(() => value.lifecycle.startAtomic(value.draftPath));
  const revision = join(value.root, "revision.json");
  writeJson(revision, hotfixV4({ regressionOf: null }));
  const marked = JSON.stringify(captureLog(() =>
    value.lifecycle.inspectRevision("checkout-hotfix", revision, { quiet: true })).result);
  assert.match(marked, /hotfix requires a scenario with regressionOf: 'INC-212'/);
  const statePath = join(value.runtime, "checkout-hotfix.json");
  const state = JSON.parse(readFileSync(statePath, "utf8"));
  delete state.regressionRequired;
  writeJson(statePath, state);
  const legacy = JSON.stringify(captureLog(() =>
    value.lifecycle.inspectRevision("checkout-hotfix", revision, { quiet: true })).result);
  assert.doesNotMatch(legacy, /regressionOf/, "a pre-upgrade hotfix is never blocked by the rule");
});

test("the start template tells the agent how a hotfix names its regression", (t) => {
  const template = fixture(t).lifecycle.rapidStartTemplate();
  assert.match(template.minimalDraftHotfix, /regressionOf: "<that link>"/);
});

test("an edit to openspec/lessons.md after intake refreshes source coverage", (t) => {
  const value = fixture(t);
  const git = (...args) => spawnSync("git", ["-C", value.root, ...args], { encoding: "utf8" });
  git("init", "-q");
  const lessons = join(value.root, "openspec", "lessons.md");
  writeFileSync(lessons, "# Lessons\n\n| Date | Lesson | Incident | Enforced by |\n|---|---|---|---|\n");
  git("add", "-A");
  writeJson(value.draftPath, minimalRapidV4());
  const first = captureLog(() => value.lifecycle.inspectDraft(value.draftPath, { quiet: true })).result;
  assert.equal(first.action, "DONE");
  const intake = JSON.parse(readFileSync(join(value.root, first.intakeState.path), "utf8"));
  assert.ok(JSON.stringify(intake.sourceInventory).includes("openspec/lessons.md"),
    "the lessons file is part of the grounded sources");
  writeFileSync(lessons, `${readFileSync(lessons, "utf8")}| 2026-11-09 | Run the suite | x | y |\n`);
  const second = captureLog(() => value.lifecycle.inspectDraft(value.draftPath, { quiet: true })).result;
  assert.equal(second.action, "EDIT");
  assert.match(JSON.stringify(second), /refresh-source-coverage/);
});
