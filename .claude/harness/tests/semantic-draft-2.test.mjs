// Split from semantic-draft.test.mjs (file-size ceiling); the fixture is shared.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync
} from "node:fs";
import { dirname, isAbsolute, join, relative } from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";
import { createChangeLifecycle, renderDraftTask } from "../runtime/workflow/change/change-lifecycle.mjs";
import { compileSemanticAmendment } from "../runtime/workflow/draft/semantic-amendment.mjs";
import { amendTaskVerifyOperation, taskVerifyAmendment, verifyCannotFail } from "../runtime/workflow/draft/amendment-verify.mjs";
import { semanticAmendmentTemplate, taskContractOnlyAmendment } from "../runtime/workflow/draft/amendment-tasks.mjs";
import { taskCheck } from "../runtime/workflow/authority/session-lease.mjs";
import { changeLifecycleDeps } from "./fixtures/runtime-deps.mjs";
import { slugify, verifyFixture } from "./fixtures/semantic-draft-fixture.mjs";

// A task added for a requirement the agreement already has needs no
// requirement change (issue #43, decided by the user).
test("an amendment adds a task for an existing requirement without requirement input", () => {
  const args = { ...verifyFixture([
    "- [x] **T001** Build A [key:impl] [claims:a] — verify: `npm test`"
  ]), renderTask: renderDraftTask };
  const amendment = { version: 1, reason: "Add a dedicated check script",
    addTasks: [{ key: "check-script", outcome: "Check A with its script", covers: ["a"],
      paths: ["scripts/check-a.sh"], verify: "sh scripts/check-a.sh" }] };
  assert.equal(taskContractOnlyAmendment(amendment), true);
  const compiled = compileSemanticAmendment({ ...args, amendment });
  assert.deepEqual(compiled.issues, []);
  assert.match(compiled.tasksContent, /^- \[x\] \*\*T001\*\*/m, "completed work keeps its status");
  assert.match(compiled.tasksContent, /^- \[ \] \*\*T002\*\*.*\[claims:a\].*sh scripts\/check-a\.sh/m);
  assert.deepEqual(compiled.invalidatedClaims, ["a"]);
  assert.deepEqual([compiled.addedRequirementKeys, compiled.revisedRequirementKeys,
    compiled.removedRequirementKeys], [[], [], []]);
  assert.deepEqual(compiled.claims, args.contract.claims);

  const unknown = compileSemanticAmendment({ ...args, amendment: { ...amendment,
    addTasks: [{ ...amendment.addTasks[0], covers: ["missing"] }] } });
  assert.match(unknown.issues.join("\n"), /task 'check-script' covers unknown requirement 'missing'/);
  const uncovered = compileSemanticAmendment({ ...args, amendment: { ...amendment,
    addTasks: [{ ...amendment.addTasks[0], covers: [] }] } });
  assert.match(uncovered.issues.join("\n"), /task 'check-script' must cover at least one requirement/);
});

test("a completed-task refusal names the state that completed it", () => {
  const amendment = { version: 1, updateTasks: [{ key: "impl", verify: "npm test" }] };
  const ticked = compileSemanticAmendment({ ...verifyFixture([
    "- [x] **T001** Build A [key:impl] [claims:a] — verify: `npm tset`"
  ]), amendment });
  assert.match(ticked.issues.join("\n"),
    /task 'impl' \(T001\) counts as completed because it is ticked in the agreement's tasks\.md/);
  const receipted = compileSemanticAmendment({ ...verifyFixture([
    "- [ ] **T001** Build A [key:impl] [claims:a] — verify: `npm tset`"
  ]), amendment, provenClaimIds: ["a"] });
  assert.match(receipted.issues.join("\n"),
    /task 'impl' \(T001\) counts as completed because its claims already have a passing command receipt/);
});

test("a verify-only amendment cannot rewrite completed or proven work", () => {
  const amendment = { version: 1, updateTasks: [{ key: "impl", verify: "npm test" }] };
  const checked = compileSemanticAmendment({ ...verifyFixture([
    "- [x] **T001** Build A [key:impl] [claims:a] — verify: `npm tset`"
  ]), amendment });
  assert.match(checked.issues.join("\n"),
    /updateTasks\[0\] cannot replace verify; add a new task so completed work keeps its meaning/);
  assert.equal(checked.tasksContent, undefined);
  const open = verifyFixture(["- [ ] **T001** Build A [key:impl] [claims:a] — verify: `npm tset`"]);
  assert.match(compileSemanticAmendment({ ...open, amendment, provenClaimIds: ["a"] })
    .issues.join("\n"), /cannot replace verify/);
  assert.deepEqual(compileSemanticAmendment({ ...open, amendment, provenClaimIds: ["b"] })
    .issues, []);
  // Resending the current command changes nothing and is refused as a no-op.
  assert.match(compileSemanticAmendment({ ...open, amendment: { version: 1,
    updateTasks: [{ key: "impl", verify: "npm tset" }] } }).issues.join("\n"),
  /changes no verify command or paths/);
  assert.match(compileSemanticAmendment({ ...open, amendment: { version: 1,
    updateTasks: [{ key: "impl", verify: "npm `x`" }] } }).issues.join("\n"),
  /verify must be a non-empty one-line command without backticks/);
  // Outcome and covers are not verify-only; they still need a requirement change.
  for (const row of [{ key: "impl", verify: "npm test", outcome: "Other" },
    { key: "impl", verify: "npm test", covers: ["a"] }]) {
    assert.equal(taskContractOnlyAmendment({ version: 1, updateTasks: [row] }), false);
    assert.match(compileSemanticAmendment({ ...open, amendment: { version: 1, updateTasks: [row] } })
      .issues.join("\n"), /requires a non-empty addRequirements/);
  }
});

// The agent corrects a wrong verify command directly: `change amend <change>
// --task <key|id> --verify <command>`. Only the task's check changes; claims,
// capabilities, and the approval stay, and the harness accepts the task only
// when the new command passes in the workspace.
test("a direct verify correction names a task by id and never weakens evidence", () => {
  const fixture = verifyFixture([
    "- [ ] **T001** Build A [key:impl] [claims:a] — verify: `npm tset`",
    "- [x] **T002** Build B [key:lint] [claims:b] — verify: `npm run lint`"
  ]);
  const amendment = taskVerifyAmendment({ task: "t001", verify: " node --test a.test.js " });
  assert.deepEqual(amendment, { version: 1,
    reason: "Correct the verify command of task 't001'",
    updateTasks: [{ key: "t001", verify: "node --test a.test.js" }] });
  assert.equal(taskContractOnlyAmendment(amendment), true);
  const compiled = compileSemanticAmendment({ ...fixture, amendment });
  assert.deepEqual(compiled.issues, []);
  assert.deepEqual(compiled.taskContractChanges, [{ key: "impl", id: "T001", claims: ["a"],
    verify: "node --test a.test.js", priorVerify: "npm tset" }]);
  // tasks.md stays the sole ledger, and the harness re-verification reads the
  // corrected command from it before ticking the task.
  assert.deepEqual(taskCheck(compiled.tasksContent, "T001"),
    { taskId: "T001", command: "node --test a.test.js", repository: "root" });
  assert.deepEqual(compiled.claims, fixture.contract.claims);
  assert.deepEqual(Object.fromEntries(Object.entries(compiled.providers).map(([name, row]) =>
    [name, [row.adapter, row.capability, row.claims]])),
  Object.fromEntries(Object.entries(fixture.contract.providers).map(([name, row]) =>
    [name, [row.adapter, row.capability, row.claims]])));
  for (const noop of ["true", ":", "exit 0", "echo ok", "npm test || true", "(npm test || :)",
    "npm test; true", "npm test; echo done", "npm test | true", "npm test || true # ignore",
    "(npm test; :)", "npm test & exit 0"]) {
    assert.equal(verifyCannotFail(noop), true, noop);
    assert.match(compileSemanticAmendment({ ...fixture,
      amendment: taskVerifyAmendment({ task: "impl", verify: noop }) }).issues.join("\n"),
    /cannot be a command that always passes/, noop);
  }
  for (const check of ["npm test", "node --test", "true-check", "pytest -k echo",
    "npm test && echo ok", "npm test && true", "npm test # true", "grep -q '#x' f; npm test"])
    assert.equal(verifyCannotFail(check), false, check);
  assert.match(compileSemanticAmendment({ ...fixture,
    amendment: taskVerifyAmendment({ task: "T002", verify: "npm test" }) }).issues.join("\n"),
  /cannot replace verify/);
});

test("a direct verify correction runs through change amend and leaves no staged file", (t) => {
  const root = mkdtempSync(join(tmpdir(), "verify-direct-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const calls = [];
  let exitCleanup = null;
  const result = amendTaskVerifyOperation({
    root, pid: 7, now: () => 42, onExit: (cleanup) => { exitCleanup = cleanup; },
    amendChange: (id, path, options) => {
      calls.push({ id, path, options, amendment: JSON.parse(readFileSync(path, "utf8")) });
      return "amended";
    }
  }, "demo", { task: "impl", verify: "npm test", reason: "Typo in the test script" });
  assert.equal(result, "amended");
  assert.deepEqual(calls, [{
    id: "demo", path: join(root, ".foundation", "amendments", "demo-verify-42-7.json"),
    options: { consumeAmendment: true },
    amendment: { version: 1, reason: "Typo in the test script",
      updateTasks: [{ key: "impl", verify: "npm test" }] }
  }]);
  assert.equal(existsSync(calls[0].path), false);
  assert.equal(typeof exitCleanup, "function");
  assert.throws(() => amendTaskVerifyOperation({
    root, onExit: () => {}, amendChange: () => { throw new Error("refused"); }
  }, "demo", { task: "impl", verify: "npm test" }), /refused/);
  assert.deepEqual(readdirSync(join(root, ".foundation", "amendments")), []);
});

test("the amendment template leads with the verify-only form", () => {
  const template = semanticAmendmentTemplate();
  assert.deepEqual(Object.keys(template),
    ["save", "verifyOnly", "reopenCompleted", "removeUnfinished", "requirementChange", "revisedRequirement"]);
  // A paid run revised a requirement without evidence; the form carries it.
  assert.deepEqual(Object.keys(template.revisedRequirement.evidence),
    template.revisedRequirement.reviseRequirements.map((row) => row.key));
  // The host refuses a shell-written amendment; the file tool is pre-allowed.
  assert.match(template.save, /Write tool to \.foundation\/drafts\/<change>-amendment\.json/);
  assert.match(template.save, /not save it through the shell \(heredoc/);
  assert.match(template.save,
    /cloop change amend <change> \.foundation\/drafts\/<change>-amendment\.json/);
  assert.equal(taskContractOnlyAmendment(template.verifyOnly), true);
  assert.equal(taskContractOnlyAmendment(template.reopenCompleted), true);
  assert.equal(taskContractOnlyAmendment(template.removeUnfinished), true);
  assert.equal(taskContractOnlyAmendment(template.requirementChange), false);
});

// Tasks can be withdrawn while unfinished, and a completed task's check can
// change only by re-opening it, so a changed verify never keeps a completed
// status and finished work never silently disappears.
test("an amendment withdraws unfinished tasks and never completed or depended-on ones", () => {
  const ledger = [
    "- [x] **T001** Build A [key:a-task] [claims:a] — verify: `npm test`",
    "- [ ] **T002** Build B [key:b-task] [claims:b] — verify: `npm run lint`",
    "- [ ] **T003** Extra B [key:b-extra] [claims:b] — verify: `npm run lint:extra`",
    "  - detail line kept with its task",
    "- [ ] **T004** Docs [key:docs] [depends:T003] [claims:a] — verify: `npm run docs`"
  ];
  const removal = (refs, extra = {}) => ({ version: 1, reason: "No longer needed",
    removeTasks: refs, ...extra });
  assert.equal(taskContractOnlyAmendment(removal(["T003"])), true);
  // A depended-on task stays unless the dependent goes too or is updated.
  assert.match(compileSemanticAmendment({ ...verifyFixture(ledger), amendment: removal(["b-extra"]) })
    .issues.join("\n"), /cannot remove T003: task T004 depends on it; remove T004 too or update its dependsOn/);
  const withDependent = compileSemanticAmendment({ ...verifyFixture(ledger),
    amendment: removal(["b-extra", { key: "T004" }]) });
  assert.deepEqual(withDependent.issues, []);
  assert.doesNotMatch(withDependent.tasksContent, /T003|T004|detail line/);
  assert.match(withDependent.tasksContent, /^- \[ \] \*\*T002\*\*/m);
  assert.deepEqual(withDependent.removedTasks.map((task) => task.id), ["T003", "T004"]);
  assert.deepEqual(withDependent.invalidatedClaims, ["b", "a"]);
  // The derived provider command follows the remaining verify commands.
  const derived = compileSemanticAmendment({ ...verifyFixture(ledger, { adapter: "test-discovery",
    command: ["sh", "-c", "(npm test) && (npm run lint) && (npm run lint:extra) && (npm run docs)"] }),
  amendment: removal(["T003"], { updateTasks: [{ key: "docs", dependsOn: [] }] }) });
  assert.deepEqual(derived.issues, []);
  assert.deepEqual(derived.providers.test.command,
    ["sh", "-c", "(npm test) && (npm run lint) && (npm run docs)"]);
  assert.doesNotMatch(derived.tasksContent, /\[depends:/);
  // Completed work and the last task carrying a claim cannot be withdrawn.
  assert.match(compileSemanticAmendment({ ...verifyFixture(ledger), amendment: removal(["T001"]) })
    .issues.join("\n"), /cannot remove completed task 'a-task' \(T001\)/);
  assert.match(compileSemanticAmendment({ ...verifyFixture(ledger), amendment: removal(["T002"]),
    provenClaimIds: ["b"] }).issues.join("\n"), /cannot remove completed task 'b-task'/);
  const lastB = compileSemanticAmendment({ ...verifyFixture(ledger),
    amendment: removal(["T002", "T003", "T004"]) });
  assert.match(lastB.issues.join("\n"),
    /cannot remove task 'b-task' \(T002\): claim\(s\) b would have no task/);
  // Coverage can move to a remaining task in the same amendment.
  const moved = compileSemanticAmendment({ ...verifyFixture(ledger),
    amendment: removal(["T002", "T003", "T004"], { updateTasks: [{ key: "a-task", covers: ["b"] }] }) });
  assert.deepEqual(moved.issues, []);
  assert.match(moved.tasksContent, /^- \[x\] \*\*T001\*\* Build A \[key:a-task\] \[claims:a,b\]/m);
  assert.match(compileSemanticAmendment({ ...verifyFixture(ledger), amendment: removal(["T009"]) })
    .issues.join("\n"), /removeTasks references unknown task 'T009'/);
  // A withdrawn id is never reused by a later amendment.
  const added = compileSemanticAmendment({
    amendment: { version: 1, addRequirements: [{ key: "c", capability: "change",
      scenarios: [{ name: "Task C", when: "C runs", then: "observed" }], outcome: "C" }],
    addTasks: [{ key: "c-task", outcome: "Build C", covers: ["c"], verify: "npm test" }],
    evidence: { c: { capabilities: ["test"] } } },
    ...verifyFixture(ledger.slice(0, 2)), renderTask: (task) => `- [ ] **${task.id}** ${task.outcome}`,
    retiredTaskIds: ["T003", "T004"]
  });
  assert.deepEqual(added.issues, []);
  assert.match(added.tasksContent, /^- \[ \] \*\*T005\*\* Build C$/m);
});

// A multi-task cycle is an amendment repair, never a Build-time planner failure.
test("an amendment refuses task dependency cycles across updated and added tasks", () => {
  const ledger = [
    "- [ ] **T001** Build A [key:a-task] [claims:a] — verify: `npm test`",
    "- [ ] **T002** Build B [key:b-task] [depends:T001] [claims:b] — verify: `npm run lint`"
  ];
  const updated = compileSemanticAmendment({ ...verifyFixture(ledger), amendment: {
    version: 1, updateTasks: [{ key: "a-task", dependsOn: ["b-task"] }] } });
  assert.match(updated.issues.join("\n"),
    /task dependencies contain a cycle: (T001 -> T002 -> T001|T002 -> T001 -> T002)/);
  assert.equal(updated.tasksContent, undefined);
  const added = compileSemanticAmendment({
    ...verifyFixture(ledger), renderTask: (task) => `- [ ] **${task.id}** ${task.outcome}`,
    amendment: { version: 1, addRequirements: [{ key: "c", capability: "change",
      scenario: "C runs", outcome: "C" }],
    evidence: { c: { capabilities: ["test"] } },
    addTasks: [
      { key: "c-one", outcome: "C one", covers: ["c"], verify: "npm test", dependsOn: ["c-two"] },
      { key: "c-two", outcome: "C two", covers: ["c"], verify: "npm test", dependsOn: ["c-one"] }
    ] }
  });
  assert.match(added.issues.join("\n"), /task dependencies contain a cycle: 'c-one' -> 'c-two' -> 'c-one'/);
  // An acyclic reorder still compiles.
  const reordered = compileSemanticAmendment({ ...verifyFixture(ledger), amendment: {
    version: 1, updateTasks: [{ key: "b-task", dependsOn: [] }, { key: "a-task", dependsOn: ["b-task"] }] } });
  assert.deepEqual(reordered.issues, []);
});

test("a completed task's verify changes only by re-opening it", () => {
  const ledger = ["- [x] **T001** Build A [key:impl] [claims:a] — verify: `go test ./...`"];
  const refused = compileSemanticAmendment({ ...verifyFixture(ledger), amendment: { version: 1,
    updateTasks: [{ key: "impl", verify: "go test -v ./..." }] } });
  assert.match(refused.issues.join("\n"),
    /cannot replace verify; add a new task so completed work keeps its meaning, or set "reopen": true/);
  const amendment = taskVerifyAmendment({ task: "T001", verify: "go test -v ./...", reopen: true });
  assert.deepEqual(amendment.updateTasks, [{ key: "T001", verify: "go test -v ./...", reopen: true }]);
  assert.equal(taskContractOnlyAmendment(amendment), true);
  const reopened = compileSemanticAmendment({ ...verifyFixture(ledger), amendment,
    provenClaimIds: ["a"] });
  assert.deepEqual(reopened.issues, []);
  assert.match(reopened.tasksContent,
    /^- \[ \] \*\*T001\*\* Build A \[key:impl\] \[claims:a\] — verify: `go test -v \.\/\.\.\.`$/m);
  assert.deepEqual(reopened.taskContractChanges, [{ key: "impl", id: "T001", claims: ["a"],
    verify: "go test -v ./...", priorVerify: "go test ./...", reopened: true }]);
  assert.deepEqual(reopened.invalidatedClaims, ["a"]);
  // Re-opening never changes an outcome, and reopen with no change is a no-op.
  assert.match(compileSemanticAmendment({ ...verifyFixture(ledger), amendment: { version: 1,
    addRequirements: [{ key: "n", capability: "change", scenario: "N", outcome: "N" }],
    evidence: { n: { capabilities: ["test"] } },
    updateTasks: [{ key: "impl", outcome: "Other", verify: "make", reopen: true, covers: ["n"] }] } })
    .issues.join("\n"), /cannot replace outcome; add a new task/);
  assert.match(compileSemanticAmendment({ ...verifyFixture(ledger), amendment: { version: 1,
    updateTasks: [{ key: "impl", verify: "go test ./...", reopen: true }] } }).issues.join("\n"),
  /changes no verify command or paths/);
  assert.match(compileSemanticAmendment({ ...verifyFixture(ledger), amendment: { version: 1,
    updateTasks: [{ key: "impl", verify: "make", reopen: "yes" }] } }).issues.join("\n"),
  /reopen must be true or false/);
});

for (const initialStatus of ["building", "proven"]) {
test(`change amend from ${initialStatus} installs atomically and restores files and state on validation failure`, (t) => {
  const root = mkdtempSync(join(tmpdir(), "semantic-amend-transaction-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const id = "payment-change";
  const rootChange = join(root, "openspec", "changes", id);
  const change = join(root, ".foundation", "sandboxes", id, "openspec", "changes", id);
  mkdirSync(rootChange, { recursive: true });
  writeFileSync(join(rootChange, "tasks.md"), "# Root packet stays unchanged\n");
  writeFileSync(join(root, "README.md"), "Initial amendment source.\n");
  mkdirSync(join(change, "specs", "payment-control"), { recursive: true });
  writeFileSync(join(change, "tasks.md"), [
    "# Tasks", "",
    "- [x] **T001** Existing outcome [key:existing-task] [claims:existing-claim] — verify: `npm test`",
    ""
  ].join("\n"));
  writeFileSync(join(change, "proposal.md"), "# Payment change\n");
  writeFileSync(join(change, "evidence.yaml"), `${JSON.stringify({
    version: 1,
    claims: [{
      id: "existing-claim", requirementKey: "existing-behavior",
      scenario: "Existing behavior", capabilities: ["lint"]
    }],
    providers: { lint: {
      adapter: "command", capability: "lint", claims: ["existing-claim"],
      inputs: ["src/**"], command: ["sh", "-c", "npm test"]
    } }
  }, null, 2)}\n`);
  writeFileSync(join(change, "specs", "payment-control", "spec.md"), [
    "# payment-control", "", "## ADDED Requirements", "",
    "### Requirement: Existing", "", "The system SHALL keep this.", "",
    "## Operator notes", "", "Preserve this manual section.", ""
  ].join("\n"));
  const amendmentPath = join(root, "amendment.json");
  const writeAmendment = (key, path = amendmentPath) => writeFileSync(path, `${JSON.stringify({
    version: 1,
    reason: `Add ${key}`,
    addRequirements: [{
      key, capability: "payment-control", operation: "added",
      scenarios: [{ name: `${key} case`, when: `${key} is observed`, then: `${key} is handled` }],
      outcome: `${key} is handled`
    }],
    updateTasks: [{ key: "existing-task", covers: ["existing-behavior", key] }],
    evidence: { [key]: { capabilities: ["test"] } },
    discovery: {
      coverage: [
        "current-behavior", "affected-actor", "desired-behavior", "success-path",
        "failure-path", "input-boundary", "compatibility", "non-goals", "verification"
      ].map((dimension) => ({
        dimension, status: "covered", covers: [key],
        ...(dimension === "current-behavior" ? { sources: ["README.md"] } : {})
      })),
      decisions: []
    }
  }, null, 2)}\n`);
  let state = {
    id, status: initialStatus, semanticDraftVersion: 4,
    revision: 0, contractRevision: 0, executionRevision: 0
  };
  const proofAdvancePath = join(root, ".foundation", "evidence", id, "proof-advance.json");
  mkdirSync(dirname(proofAdvancePath), { recursive: true });
  const priorProofAdvance = JSON.stringify({ status: "READY", contractRevision: 0 });
  writeFileSync(proofAdvancePath, priorProofAdvance);
  let rejectValidation = false;
  let rejectRebind = false;
  let rejectRebindChecks = 0;
  let runContender = false;
  let contenderError = null;
  let mutateStateOnFingerprint = false;
  let lifecycle;
  const stableHash = (value) => createHash("sha256")
    .update(JSON.stringify(value)).digest("hex");
  const contractFingerprint = () => {
    if (mutateStateOnFingerprint) {
      mutateStateOnFingerprint = false;
      state = { ...state, revision: Number(state.revision || 0) + 1 };
    }
    return stableHash(JSON.parse(readFileSync(join(change, "evidence.yaml"), "utf8")));
  };
  const receipts = join(root, ".foundation", "receipts", id);
  mkdirSync(receipts, { recursive: true });
  writeFileSync(join(receipts, "lint.json"), `${JSON.stringify({
    provider: "lint", status: "pass", contractFingerprint: contractFingerprint()
  }, null, 2)}\n`);
  const initialLintReceipt = JSON.parse(readFileSync(join(receipts, "lint.json"), "utf8"));
  lifecycle = createChangeLifecycle(changeLifecycleDeps({
    root,
    policy: () => ({ workflow: { grounding: "optional" } }),
    securityTerms: [],
    fail: (message) => { throw new Error(message); },
    pathInside: (parent, candidate) => {
      const rel = relative(parent, candidate);
      return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
    },
    readJson: (path) => JSON.parse(readFileSync(path, "utf8")),
    writeJson: (path, value) => {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
    },
    slugify,
    changePath: () => rootChange,
    activeChangePath: () => change,
    loadRuntime: () => state,
    saveRuntime: (value) => { state = structuredClone(value); },
    validate: (_changeId, validationSource) => {
      assert.equal(validationSource, "active");
      assert.match(readFileSync(join(change, "tasks.md"), "utf8"), /\[x\]/);
      if (runContender) {
        runContender = false;
        try { lifecycle.amendChange(id, "amendment.json"); }
        catch (error) { contenderError = error; }
      }
      if (rejectValidation) throw new Error("synthetic validator failure");
    },
    now: () => "2026-09-03T00:00:00.000Z",
    receiptPath: (_changeId, provider) => join(receipts, `${provider}.json`),
    receiptValidity: (_changeId, provider) => {
      const receipt = JSON.parse(readFileSync(join(receipts, `${provider}.json`), "utf8"));
      return { provider, status: receipt.status,
        validity: rejectRebind && ++rejectRebindChecks > 1 ? "invalid-artifacts" :
          receipt.contractFingerprint === contractFingerprint()
          ? "valid" : "contract-stale" };
    },
    contractFingerprint,
    requiredProviders: () => Object.keys(JSON.parse(
      readFileSync(join(change, "evidence.yaml"), "utf8")).providers),
    providerConfig: (_changeId, provider) => JSON.parse(
      readFileSync(join(change, "evidence.yaml"), "utf8")).providers[provider],
    claimsForProvider: (_changeId, provider) => {
      const contract = JSON.parse(readFileSync(join(change, "evidence.yaml"), "utf8"));
      const config = contract.providers[provider];
      return contract.claims.filter((claim) => config.claims?.includes(claim.id) ||
        claim.capabilities.includes(config.capability || provider));
    },
    relevantHash: () => "workspace",
    providerWorkspaceHash: () => "workspace",
    providerInputIdentity: () => ({ mode: "declared", fingerprint: "inputs" }),
    stableHash
  }));
  const priorLog = console.log;
  console.log = () => {};
  try {
    writeAmendment("malformed-row");
    const firstInspection = lifecycle.inspectAmendment(id, "amendment.json");
    assert.equal(firstInspection.action, "DONE");
    const firstAmendment = JSON.parse(readFileSync(amendmentPath, "utf8"));
    const specPath = join(change, "specs", "payment-control", "spec.md");
    writeFileSync(join(root, "README.md"), "Changed amendment source.\n");
    // A stale intake is inspected in the same call: the action is returned
    // and nothing is amended until the author repairs the amendment.
    const refreshed = lifecycle.amendChange(id, "amendment.json");
    assert.equal(refreshed.action, "EDIT");
    assert.equal(state.contractRevision || 0, 0);
    assert.equal(state.status, initialStatus);
    assert.equal(readFileSync(proofAdvancePath, "utf8"), priorProofAdvance);
    // Changed sources still require the author to re-read and touch the draft.
    firstAmendment.discovery.sourceDigest = refreshed.intakeState.sourceDigest;
    writeFileSync(amendmentPath, `${JSON.stringify(firstAmendment, null, 2)}\n`);
    assert.equal(lifecycle.inspectAmendment(id, "amendment.json").action, "DONE");
    rejectValidation = true;
    const stateBeforeRejectedAmendment = structuredClone(state);
    assert.throws(() => lifecycle.amendChange(id, "amendment.json"),
      /synthetic validator failure; semantic amendment rolled back/);
    assert.deepEqual(state, stateBeforeRejectedAmendment);
    assert.equal(readFileSync(proofAdvancePath, "utf8"), priorProofAdvance);
    assert.equal(JSON.parse(readFileSync(join(receipts, "lint.json"), "utf8")).contractFingerprint,
      initialLintReceipt.contractFingerprint);
    rejectValidation = false;
    runContender = true;
    lifecycle.amendChange(id, "amendment.json");
    assert.match(contenderError?.message || "", /already in progress/);
    assert.equal(state.contractRevision, 1);
    assert.equal(state.status, "building");
    assert.equal(existsSync(proofAdvancePath), false);
    assert.equal(state.amendments.length, 1);
    assert.deepEqual(state.amendments[0].requirementKeys, ["malformed-row"]);
    assert.equal(state.amendments[0].semanticIntakeEffectiveness.history.inspections, 3);
    assert.deepEqual(state.amendments[0].invalidation.affectedTasks, ["T001"]);
    assert.deepEqual(state.amendments[0].invalidation.affectedProviders, ["test"]);
    assert.deepEqual(state.amendments[0].invalidation.proofRecovery.providers.preserved,
      ["lint"]);
    const rebound = JSON.parse(readFileSync(join(receipts, "lint.json"), "utf8"));
    assert.equal(rebound.contractFingerprint, contractFingerprint());
    assert.equal(rebound.contractRebind.reason, "unaffected-semantic-amendment");
    const audits = readdirSync(join(root, ".foundation", "evidence", id, "receipt-rebinds"));
    assert.equal(audits.length, 1);
    const audit = JSON.parse(readFileSync(join(root, ".foundation", "evidence", id,
      "receipt-rebinds", audits[0]), "utf8"));
    assert.equal(audit.priorReceiptDigest, stableHash(initialLintReceipt));
    assert.equal(audit.reboundReceiptDigest, stableHash(rebound));
    assert.equal(state.amendments[0].invalidation.rebindAudits[0].provider, "lint");
    assert.equal(state.amendments[0].invalidation.rebindAudits[0].digest, stableHash(audit));
    assert.match(readFileSync(join(change, "tasks.md"), "utf8"),
      /\[x\].*existing-claim,malformed-row/);
    assert.match(readFileSync(join(change, "proposal.md"), "utf8"),
      /Amendment discovery coverage[\s\S]*malformed-row/);
    const spec = readFileSync(join(change, "specs", "payment-control", "spec.md"), "utf8");
    assert.ok(spec.indexOf("Requirement: malformed-row") < spec.indexOf("## Operator notes"));

    const before = {
      tasks: readFileSync(join(change, "tasks.md"), "utf8"),
      evidence: readFileSync(join(change, "evidence.yaml"), "utf8"),
      proposal: readFileSync(join(change, "proposal.md"), "utf8"),
      spec: readFileSync(join(change, "specs", "payment-control", "spec.md"), "utf8"),
      receipt: readFileSync(join(receipts, "lint.json"), "utf8"),
      state: structuredClone(state)
    };
    writeAmendment("second-behavior");
    const secondInspection = lifecycle.inspectAmendment(id, "amendment.json");
    const secondAmendment = JSON.parse(readFileSync(amendmentPath, "utf8"));
    secondAmendment.discovery.sourceDigest = secondInspection.intakeState.sourceDigest;
    writeFileSync(amendmentPath, `${JSON.stringify(secondAmendment, null, 2)}\n`);
    assert.equal(lifecycle.inspectAmendment(id, "amendment.json").action, "DONE");
    mutateStateOnFingerprint = true;
    assert.throws(() => lifecycle.amendChange(id, "amendment.json"),
      /conflicted with a newer change revision/);
    assert.equal(readFileSync(join(change, "tasks.md"), "utf8"), before.tasks);
    assert.equal(readFileSync(join(receipts, "lint.json"), "utf8"), before.receipt);
    assert.equal(state.revision, before.state.revision + 1);
    before.state = structuredClone(state);
    rejectValidation = true;
    assert.throws(() => lifecycle.amendChange(id, "amendment.json"),
      /synthetic validator failure; semantic amendment rolled back/);
    assert.equal(readFileSync(join(change, "tasks.md"), "utf8"), before.tasks);
    assert.equal(readFileSync(join(change, "evidence.yaml"), "utf8"), before.evidence);
    assert.equal(readFileSync(join(change, "proposal.md"), "utf8"), before.proposal);
    assert.equal(readFileSync(join(change, "specs", "payment-control", "spec.md"), "utf8"), before.spec);
    assert.equal(readFileSync(join(receipts, "lint.json"), "utf8"), before.receipt);
    assert.equal(readFileSync(join(rootChange, "tasks.md"), "utf8"),
      "# Root packet stays unchanged\n");
    assert.deepEqual(state, before.state);

    rejectValidation = false;
    rejectRebind = true;
    rejectRebindChecks = 0;
    writeAmendment("third-behavior");
    const thirdInspection = lifecycle.inspectAmendment(id, "amendment.json");
    const thirdAmendment = JSON.parse(readFileSync(amendmentPath, "utf8"));
    thirdAmendment.discovery.sourceDigest = thirdInspection.intakeState.sourceDigest;
    writeFileSync(amendmentPath, `${JSON.stringify(thirdAmendment, null, 2)}\n`);
    assert.equal(lifecycle.inspectAmendment(id, "amendment.json").action, "DONE");
    const receiptBeforeFailedRebind = readFileSync(join(receipts, "lint.json"), "utf8");
    const auditCountBefore = readdirSync(join(root, ".foundation", "evidence", id,
      "receipt-rebinds")).length;
    assert.throws(() => lifecycle.amendChange(id, "amendment.json"),
      /failed post-rebind validation; semantic amendment rolled back/);
    assert.equal(readFileSync(join(receipts, "lint.json"), "utf8"), receiptBeforeFailedRebind);
    assert.equal(readdirSync(join(root, ".foundation", "evidence", id,
      "receipt-rebinds")).length, auditCountBefore);
    assert.deepEqual(state, before.state);

    // A task added for an existing requirement amends without intake, and the
    // claims it covers are invalidated so Prove runs them again (issue #43).
    rejectRebind = false;
    writeFileSync(amendmentPath, `${JSON.stringify({
      version: 1, reason: "Add a dedicated check for the existing behavior",
      addTasks: [{ key: "check-existing", outcome: "Check the existing behavior",
        covers: ["existing-behavior"], paths: ["src/check.js"], verify: "npm test" }]
    }, null, 2)}\n`);
    const revisionBefore = state.contractRevision;
    lifecycle.amendChange(id, "amendment.json");
    assert.equal(state.contractRevision, revisionBefore + 1);
    const added = state.amendments.at(-1);
    assert.ok(added.invalidation.affectedTasks.some((task) => task !== "T001"),
      JSON.stringify(added.invalidation.affectedTasks));
    assert.ok(added.invalidation.affectedProviders.includes("lint"));
    assert.match(readFileSync(join(change, "tasks.md"), "utf8"),
      /^- \[ \] \*\*T00\d\*\* Check the existing behavior \[key:check-existing\].*\[claims:existing-claim\]/m);
  } finally {
    console.log = priorLog;
  }
});
}

function amendVerifyOnlySameContract(t, lintFingerprint) {
  // The real contract fingerprint covers claims and policy, not task verify
  // commands, so a verify-only amendment leaves it unchanged.
  const root = mkdtempSync(join(tmpdir(), "verify-amend-same-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const id = "verify-change";
  const change = join(root, ".foundation", "sandboxes", id, "openspec", "changes", id);
  mkdirSync(change, { recursive: true });
  writeFileSync(join(change, "tasks.md"), [
    "# Tasks", "",
    "- [ ] **T001** Build A [key:impl] [claims:a] — verify: `npm tset`",
    "- [x] **T002** Build B [key:style] [claims:b] — verify: `npm run lint`", ""
  ].join("\n"));
  writeFileSync(join(change, "evidence.yaml"), `${JSON.stringify({
    version: 1,
    claims: [
      { id: "a", requirementKey: "a", scenario: "A runs", capabilities: ["test"] },
      { id: "b", requirementKey: "b", scenario: "B runs", capabilities: ["lint"] }
    ],
    providers: {
      test: { adapter: "test-discovery", capability: "test", claims: ["a"],
        command: ["sh", "-c", "(npm tset) && (npm run lint)"] },
      lint: { adapter: "command", capability: "lint", claims: ["b"],
        command: ["sh", "-c", "npm run lint"] }
    }
  }, null, 2)}\n`);
  let state = { id, status: "building", semanticDraftVersion: 4,
    revision: 0, contractRevision: 0, executionRevision: 0 };
  const stableHash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
  const contract = () => JSON.parse(readFileSync(join(change, "evidence.yaml"), "utf8"));
  const contractFingerprint = () => stableHash(contract().claims);
  const receipts = join(root, ".foundation", "receipts", id);
  mkdirSync(receipts, { recursive: true });
  const lintReceipt = `${JSON.stringify({ provider: "lint", status: "pass",
    contractFingerprint: lintFingerprint || contractFingerprint() })}\n`;
  writeFileSync(join(receipts, "lint.json"), lintReceipt);
  writeFileSync(join(receipts, "test.json"), `${JSON.stringify({ provider: "test",
    status: "fail", contractFingerprint: contractFingerprint() })}\n`);
  const lifecycle = createChangeLifecycle(changeLifecycleDeps({
    root,
    policy: () => ({ workflow: { grounding: "optional" } }),
    securityTerms: [],
    fail: (message) => { throw new Error(message); },
    pathInside: (parent, candidate) => {
      const rel = relative(parent, candidate);
      return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
    },
    readJson: (path) => JSON.parse(readFileSync(path, "utf8")),
    writeJson: (path, value) => writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`),
    slugify,
    changePath: () => change,
    activeChangePath: () => change,
    loadRuntime: () => state,
    saveRuntime: (value) => { state = structuredClone(value); },
    validate: () => {},
    now: () => "2026-10-01T00:00:00.000Z",
    receiptPath: (_changeId, provider) => join(receipts, `${provider}.json`),
    receiptValidity: (_changeId, provider) => {
      const receipt = JSON.parse(readFileSync(join(receipts, `${provider}.json`), "utf8"));
      return { provider, status: receipt.status,
        validity: receipt.contractFingerprint === contractFingerprint() ? "valid" : "contract-stale" };
    },
    contractFingerprint,
    requiredProviders: () => Object.keys(contract().providers),
    providerConfig: (_changeId, provider) => contract().providers[provider],
    claimsForProvider: (_changeId, provider) => contract().claims.filter((claim) =>
      contract().providers[provider].claims.includes(claim.id)),
    relevantHash: () => "workspace",
    providerWorkspaceHash: () => "workspace",
    providerInputIdentity: () => ({ mode: "declared", fingerprint: "inputs" }),
    stableHash
  }));
  writeFileSync(join(root, "amendment.json"), JSON.stringify({
    version: 1, reason: "Correct the verify command",
    updateTasks: [{ key: "impl", verify: "npm test" }]
  }));
  const priorLog = console.log;
  console.log = () => {};
  try {
    lifecycle.amendChange(id, "amendment.json");
  } finally {
    console.log = priorLog;
  }
  assert.equal(state.contractRevision, 1);
  assert.match(readFileSync(join(change, "tasks.md"), "utf8"), /verify: `npm test`$/m);
  assert.equal(readFileSync(join(receipts, "lint.json"), "utf8"), lintReceipt,
    "the receipt is left as it was");
  return state.amendments.at(-1).invalidation.proofRecovery;
}

test("a verify-only amend keeps a passing receipt whose contract did not change", (t) => {
  const { providers } = amendVerifyOnlySameContract(t);
  assert.ok(providers.preserved.includes("lint"));
});

test("a verify-only amend reruns a receipt already stale for the unchanged contract", (t) => {
  const plan = amendVerifyOnlySameContract(t, "an-older-contract");
  assert.ok(!plan.providers.preserved.includes("lint"), "a stale receipt is not reported preserved");
  assert.ok(plan.providers.rerun.includes("lint"));
  assert.deepEqual(plan.decisions.find((row) => row.provider === "lint"),
    { provider: "lint", action: "rerun", reason: "RECEIPT_STALE_FOR_UNCHANGED_CONTRACT" });
  assert.match(plan.recovery.instruction,
    new RegExp(`retain ${plan.providers.preserved.length} bound receipt\\(s\\) and rerun ${plan.providers.rerun.length}`));
});

test("a verify-only change amend reruns that task's evidence and keeps the rest", (t) => {
  const root = mkdtempSync(join(tmpdir(), "verify-amend-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const id = "verify-change";
  const change = join(root, ".foundation", "sandboxes", id, "openspec", "changes", id);
  mkdirSync(change, { recursive: true });
  writeFileSync(join(change, "tasks.md"), [
    "# Tasks", "",
    "- [ ] **T001** Build A [key:impl] [claims:a] — verify: `npm tset`",
    "- [x] **T002** Build B [key:style] [claims:b] — verify: `npm run lint`", ""
  ].join("\n"));
  writeFileSync(join(change, "evidence.yaml"), `${JSON.stringify({
    version: 1,
    claims: [
      { id: "a", requirementKey: "a", scenario: "A runs", capabilities: ["test"] },
      { id: "b", requirementKey: "b", scenario: "B runs", capabilities: ["lint"] }
    ],
    providers: {
      test: { adapter: "test-discovery", capability: "test", claims: ["a"],
        command: ["sh", "-c", "(npm tset) && (npm run lint)"] },
      lint: { adapter: "command", capability: "lint", claims: ["b"],
        command: ["sh", "-c", "npm run lint"] }
    }
  }, null, 2)}\n`);
  let state = { id, status: "building", semanticDraftVersion: 4,
    revision: 0, contractRevision: 0, executionRevision: 0 };
  let rejectValidation = false;
  const stableHash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
  const contract = () => JSON.parse(readFileSync(join(change, "evidence.yaml"), "utf8"));
  const contractFingerprint = () => stableHash(contract());
  const receipts = join(root, ".foundation", "receipts", id);
  mkdirSync(receipts, { recursive: true });
  const writeReceipt = (provider, status) => writeFileSync(join(receipts, `${provider}.json`),
    `${JSON.stringify({ provider, status, contractFingerprint: contractFingerprint() })}\n`);
  writeReceipt("test", "fail");
  writeReceipt("lint", "pass");
  const lifecycle = createChangeLifecycle(changeLifecycleDeps({
    root,
    policy: () => ({ workflow: { grounding: "optional" } }),
    securityTerms: [],
    fail: (message) => { throw new Error(message); },
    pathInside: (parent, candidate) => {
      const rel = relative(parent, candidate);
      return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
    },
    readJson: (path) => JSON.parse(readFileSync(path, "utf8")),
    writeJson: (path, value) => writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`),
    slugify,
    changePath: () => change,
    activeChangePath: () => change,
    loadRuntime: () => state,
    saveRuntime: (value) => { state = structuredClone(value); },
    validate: () => { if (rejectValidation) throw new Error("synthetic validator failure"); },
    now: () => "2026-10-01T00:00:00.000Z",
    receiptPath: (_changeId, provider) => join(receipts, `${provider}.json`),
    receiptValidity: (_changeId, provider) => {
      const receipt = JSON.parse(readFileSync(join(receipts, `${provider}.json`), "utf8"));
      return { provider, status: receipt.status,
        validity: receipt.contractFingerprint === contractFingerprint() ? "valid" : "contract-stale" };
    },
    contractFingerprint,
    requiredProviders: () => Object.keys(contract().providers),
    providerConfig: (_changeId, provider) => contract().providers[provider],
    claimsForProvider: (_changeId, provider) => contract().claims.filter((claim) =>
      contract().providers[provider].claims.includes(claim.id)),
    relevantHash: () => "workspace",
    providerWorkspaceHash: () => "workspace",
    providerInputIdentity: () => ({ mode: "declared", fingerprint: "inputs" }),
    stableHash
  }));
  const amend = (verify) => {
    writeFileSync(join(root, "amendment.json"), JSON.stringify({
      version: 1, reason: "Correct the verify command",
      updateTasks: [{ key: "impl", verify }]
    }));
    return lifecycle.amendChange(id, "amendment.json");
  };
  const priorLog = console.log;
  console.log = () => {};
  try {
    const failedReceipt = readFileSync(join(receipts, "test.json"), "utf8");
    // Version 4 needs no semantic intake for a verify-only correction.
    amend("npm test");
    assert.equal(state.contractRevision, 1);
    assert.equal(state.pendingApprovalDelta, undefined);
    const [row] = state.amendments;
    assert.deepEqual(row.taskContractChanges,
      [{ key: "impl", id: "T001", claims: ["a"], verify: "npm test",
        priorVerify: "npm tset" }]);
    assert.deepEqual(row.invalidation.affectedTasks, ["T001"]);
    assert.deepEqual(row.invalidation.proofRecovery.providers.rerun, ["test"]);
    assert.deepEqual(row.invalidation.proofRecovery.providers.preserved, ["lint"]);
    assert.match(readFileSync(join(change, "tasks.md"), "utf8"),
      /^- \[ \] \*\*T001\*\* Build A \[key:impl\] \[claims:a\] — verify: `npm test`$/m);
    assert.deepEqual(contract().providers.test.command,
      ["sh", "-c", "(npm test) && (npm run lint)"]);
    // The task's receipt is left stale for Prove to rerun; the other is rebound.
    assert.equal(readFileSync(join(receipts, "test.json"), "utf8"), failedReceipt);
    assert.notEqual(JSON.parse(failedReceipt).contractFingerprint, contractFingerprint());
    const lint = JSON.parse(readFileSync(join(receipts, "lint.json"), "utf8"));
    assert.equal(lint.contractFingerprint, contractFingerprint());
    assert.equal(lint.contractRebind.reason, "unaffected-semantic-amendment");

    const before = { tasks: readFileSync(join(change, "tasks.md"), "utf8"),
      evidence: readFileSync(join(change, "evidence.yaml"), "utf8"), state: structuredClone(state) };
    rejectValidation = true;
    assert.throws(() => amend("npm run test:unit"),
      /synthetic validator failure; semantic amendment rolled back/);
    assert.equal(readFileSync(join(change, "tasks.md"), "utf8"), before.tasks);
    assert.equal(readFileSync(join(change, "evidence.yaml"), "utf8"), before.evidence);
    assert.deepEqual(state, before.state);

    // Once that task's command evidence passes, its verify is finished work.
    rejectValidation = false;
    writeReceipt("test", "pass");
    assert.throws(() => amend("npm run test:unit"), /updateTasks\[0\] cannot replace verify/);
    assert.deepEqual(state, before.state);

    // Re-opening is the only way to change it: the task must pass again.
    writeFileSync(join(root, "amendment.json"), JSON.stringify(
      taskVerifyAmendment({ task: "T001", verify: "npm run test:unit", reopen: true })));
    lifecycle.amendChange(id, "amendment.json");
    assert.deepEqual(state.amendments.at(-1).taskContractChanges, [{ key: "impl", id: "T001",
      claims: ["a"], verify: "npm run test:unit", priorVerify: "npm test", reopened: true }]);
    assert.deepEqual(state.amendments.at(-1).invalidation.proofRecovery.providers.rerun, ["test"]);
    assert.match(readFileSync(join(change, "tasks.md"), "utf8"),
      /^- \[ \] \*\*T001\*\* Build A \[key:impl\] \[claims:a\] — verify: `npm run test:unit`$/m);

    // Withdrawing an unfinished task: refused while it carries the last claim,
    // accepted once another open task carries it, and its id stays retired.
    const remove = (refs) => {
      writeFileSync(join(root, "amendment.json"), JSON.stringify({
        version: 1, reason: "Withdraw duplicated work", removeTasks: refs }));
      return lifecycle.amendChange(id, "amendment.json");
    };
    assert.throws(() => remove(["impl"]), /claim\(s\) a would have no task/);
    writeFileSync(join(change, "tasks.md"), `${readFileSync(join(change, "tasks.md"), "utf8")
      .replace(/\s+$/, "")}\n- [ ] **T003** Build A again [key:impl-2] [claims:a] — verify: \`npm test\`\n`);
    // As an addTasks amendment would have left it: the derived command covers T003.
    const withThird = contract();
    withThird.providers.test.command =
      ["sh", "-c", "(npm run test:unit) && (npm run lint) && (npm test)"];
    writeFileSync(join(change, "evidence.yaml"), `${JSON.stringify(withThird, null, 2)}\n`);
    writeReceipt("lint", "pass");
    const revision = state.contractRevision;
    remove(["impl"]);
    assert.equal(state.contractRevision, revision + 1);
    assert.deepEqual(state.amendments.at(-1).removedTasks, [{ key: "impl", id: "T001",
      claims: ["a"], verify: "npm run test:unit" }]);
    assert.equal(state.pendingApprovalDelta, undefined);
    assert.doesNotMatch(readFileSync(join(change, "tasks.md"), "utf8"), /T001/);
    assert.deepEqual(contract().providers.test.command,
      ["sh", "-c", "(npm run lint) && (npm test)"]);
  } finally {
    console.log = priorLog;
  }
});
