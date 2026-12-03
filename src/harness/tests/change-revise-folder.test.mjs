// Change revise from a v5 draft folder, and task-only amendments whose verify
// commands are checked before anything is written.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import test from "node:test";
import { unnumbered } from "./fixtures/section-numbers.mjs";
import {
  APPROVER_SCRATCH, fixture, requirement, semanticDraft, snapshot, writeJson
} from "./fixtures/change-revise-fixture.mjs";

// Draft v5: typed fields in change.json, authored prose in proposal.md and
// design.md. A revise reads the folder through the same draft source as start.
function folderDraft(outcome = "The service accepts 20 messages per second") {
  const rows = [
    { key: "throughput", capability: "change", operation: "added", outcome,
      scenarios: [{ name: "Fast intake", when: "messages arrive", then: outcome }] },
    { key: "ack-path", capability: "change", operation: "added",
      outcome: "Each order is stored once",
      scenarios: [{ name: "Stored once", when: "an order is saved twice",
        then: "one order row exists" },
      { name: "Store down", kind: "failure", when: "storage is unavailable",
        then: "the order is rejected naming storage", recovery: "resend the order" }] }
  ];
  return {
    version: 5, id: "revisable-change", intent: "Revisable change",
    why: "Exercise pre-Build revision", impact: "medium", coupling: "isolated",
    scratch: APPROVER_SCRATCH,
    requirements: rows,
    tasks: [{ key: "implement", outcome: "Implement the requirements",
      covers: rows.map((row) => row.key), paths: ["src/**", "test/**"], verify: "npm test" }],
    evidence: Object.fromEntries(rows.map((row) => [row.key, { capabilities: ["test"] }]))
  };
}

const FOLDER_SUMMARY = "Intake accepts orders at a bounded rate.\n\n  Kept *exactly*  ";
const FOLDER_OVERVIEW = "One intake path feeds storage.\n\n```md\n## not a heading\n```\n";
const FOLDER_RISKS = "- Duplicate orders are stored once";

function writeFolder(root, name, draft, { design = null } = {}) {
  const dir = join(root, ".foundation", "drafts", name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  writeJson(join(dir, "change.json"), draft);
  writeFileSync(join(dir, "proposal.md"), `# Revisable change\n\n## Summary\n\n${FOLDER_SUMMARY}\n\n`);
  writeFileSync(join(dir, "design.md"), design ??
    `## Overview\n\n${FOLDER_OVERVIEW}\n## Risks\n\n${FOLDER_RISKS}\n`);
  return relative(root, dir);
}

function startFolder(value, path) {
  const output = [];
  quietly(() => value.lifecycle.startAtomic(path), output);
  assert.ok(existsSync(join(value.changes, "revisable-change")), output.join("\n"));
}

function quietly(operation, output = []) {
  const log = console.log;
  console.log = (line) => output.push(String(line));
  try { return operation(); } finally { console.log = log; }
}

function section(text, heading) {
  const start = text.indexOf(`## ${heading}\n`);
  assert.ok(start >= 0, `missing ## ${heading}\n${text}`);
  const end = text.indexOf("\n## ", start + 1);
  return end < 0 ? text.slice(start) : text.slice(start, end + 1);
}

test("a v5 folder revise keeps unchanged prose byte-identical and reports the requirement delta", (t) => {
  const value = fixture(t);
  const first = writeFolder(value.root, "revisable-change", folderDraft());
  startFolder(value, first);
  const packet = join(value.changes, "revisable-change");
  const proposalBefore = unnumbered(readFileSync(join(packet, "proposal.md"), "utf8"));
  const designBefore = unnumbered(readFileSync(join(packet, "design.md"), "utf8"));
  assert.ok(proposalBefore.includes(`## Goal\n\n${FOLDER_SUMMARY}\n\n`), proposalBefore);

  const second = writeFolder(value.root, "revisable-change-2",
    folderDraft("The service accepts 50 messages per second"));
  const output = [];
  const delta = quietly(() => value.lifecycle.reviseChange("revisable-change", second), output);
  assert.deepEqual(delta, { added: [], revised: ["throughput"], removed: [] });
  assert.match(output.join("\n"), /^REVISED revisable-change/m);
  assert.match(output.join("\n"), /revised: throughput/);
  const proposal = unnumbered(readFileSync(join(packet, "proposal.md"), "utf8"));
  const design = unnumbered(readFileSync(join(packet, "design.md"), "utf8"));
  assert.equal(section(proposal, "Goal"), section(proposalBefore, "Goal"));
  assert.equal(section(design, "Overview"), section(designBefore, "Overview"));
  assert.equal(section(design, "Risks"), section(designBefore, "Risks"));
  assert.ok(design.includes(`## Overview\n\n${FOLDER_OVERVIEW}`), design);
  const spec = readFileSync(join(packet, "specs", "change", "spec.md"), "utf8");
  assert.match(spec, /50 messages per second/);
  const state = value.state();
  assert.equal(state.draftSource.draft.prose.design.overview, `\n${FOLDER_OVERVIEW}\n`);
  assert.equal(state.pendingApprovalDelta.revised[0], "throughput");
});

test("revise --inspect reads a v5 folder", (t) => {
  const value = fixture(t);
  const first = writeFolder(value.root, "revisable-change", folderDraft());
  startFolder(value, first);
  const before = snapshot(value.root);
  const second = writeFolder(value.root, "revisable-change-2",
    folderDraft("The service accepts 50 messages per second"));
  const result = quietly(() => value.lifecycle.inspectRevision("revisable-change", second));
  assert.equal(result.action, "DONE");
  assert.deepEqual(snapshot(value.root), before);
});

test("a v5 change revises from a v4 JSON draft and back to a folder", (t) => {
  const value = fixture(t);
  const first = writeFolder(value.root, "revisable-change", folderDraft());
  startFolder(value, first);
  const { version: _v, ...typed } = folderDraft("The service accepts 30 messages per second");
  writeJson(value.draftPath, { ...typed, version: 4 });
  assert.deepEqual(quietly(() => value.lifecycle.reviseChange("revisable-change", value.draftPath)),
    { added: [], revised: ["throughput"], removed: [] });
  const packet = join(value.changes, "revisable-change");
  assert.doesNotMatch(readFileSync(join(packet, "design.md"), "utf8"), /One intake path feeds storage/);
  assert.equal(value.state().draftSource.draft.prose, undefined);
  const again = writeFolder(value.root, "revisable-change-3", folderDraft());
  quietly(() => value.lifecycle.reviseChange("revisable-change", again));
  assert.ok(unnumbered(readFileSync(join(packet, "design.md"), "utf8")).includes(`## Overview\n\n${FOLDER_OVERVIEW}`));
  assert.equal(value.state().draftSource.draft.prose.proposal.summary, `\n${FOLDER_SUMMARY}\n\n`);
});

test("a v5 folder with an unknown heading returns EDIT and leaves the packet unchanged", (t) => {
  const value = fixture(t);
  const first = writeFolder(value.root, "revisable-change", folderDraft());
  startFolder(value, first);
  const before = snapshot(value.root);
  const bad = writeFolder(value.root, "revisable-change-bad",
    folderDraft("The service accepts 50 messages per second"),
    { design: "## Overview\n\nText\n\n## Wishlist\n\nMore\n" });
  for (const run of [
    () => value.lifecycle.reviseChange("revisable-change", bad),
    () => value.lifecycle.inspectRevision("revisable-change", bad)
  ]) {
    const result = quietly(run);
    assert.equal(result.action, "EDIT");
    assert.match(JSON.stringify(result), /Wishlist/);
    assert.match(result.resume, /change revise revisable-change .*revisable-change-bad --inspect/);
  }
  assert.deepEqual(snapshot(value.root), before);
});

// A task-only amendment skips semantic intake, but its added or changed
// verify commands are still checked before anything is written.
function productDraft() {
  const draft = semanticDraft();
  draft.tasks[0].paths = ["src/**", "test/**"];
  // Product paths infer feature work, which owes these sections.
  draft.userFlow = { purpose: "Intake path", source: "flowchart LR\n  A --> B" };
  draft.releaseNote = "Intake accepts a bounded rate.";
  draft.failureMatrix = [{ failure: "Rate exceeded", userSees: "429", recovery: "Retry later" }];
  return draft;
}

function amendTasks(value, amendment) {
  const path = join(value.root, "task-amendment.json");
  writeJson(path, { version: 1, reason: "Correct the task contract", ...amendment });
  const log = console.log;
  console.log = () => {};
  try { return value.lifecycle.amendChange("revisable-change", path); }
  finally { console.log = log; }
}

test("a task-only amendment refuses a product verify that runs no test", (t) => {
  const value = fixture(t);
  value.start(productDraft());
  const before = snapshot(value.root);
  assert.throws(() => amendTasks(value, { updateTasks: [{ key: "implement", verify: "true" }] }),
    /task 'implement' edits product code but its verify .* runs no test/);
  assert.deepEqual(snapshot(value.root), before, "tasks.md and state are unchanged");
});

test("a task-only amendment refuses a lint-only verify on an added product task", (t) => {
  const value = fixture(t);
  value.start(productDraft());
  const revision = value.state().contractRevision;
  assert.throws(() => amendTasks(value, { addTasks: [{ key: "polish", outcome: "Polish the intake",
    covers: ["throughput"], paths: ["src/**"], verify: "npm run lint" }] }), /runs no test/);
  assert.equal(value.state().contractRevision, revision);
});

test("a task-only amendment refuses a verify naming a test file nothing creates", (t) => {
  const value = fixture(t);
  value.start(productDraft());
  assert.throws(() => amendTasks(value, { updateTasks: [{ key: "implement",
    verify: "node --test docs/missing.test.mjs" }] }), /docs\/missing\.test\.mjs/);
});

test("a task-only amendment with a test-running verify still amends", (t) => {
  const value = fixture(t);
  value.start(productDraft());
  const revision = value.state().contractRevision;
  amendTasks(value, { updateTasks: [{ key: "implement", verify: "npm test -- --runInBand" }] });
  assert.ok(value.state().contractRevision > revision);
  assert.match(readFileSync(join(value.changes, "revisable-change", "tasks.md"), "utf8"),
    /npm test -- --runInBand/);
});

test("a covers-only task amendment is not checked for verify shape", (t) => {
  const value = fixture(t);
  // The start-time check refuses a no-op verify, so seed one after start.
  value.start(productDraft());
  const tasksPath = join(value.changes, "revisable-change", "tasks.md");
  writeFileSync(tasksPath, readFileSync(tasksPath, "utf8").replace("verify: `npm test`", "verify: `true`"));
  const output = [];
  const log = console.log;
  console.log = (line) => output.push(String(line));
  try {
    const path = join(value.root, "covers-amendment.json");
    writeJson(path, { version: 1, reason: "Cover a new requirement",
      addRequirements: [requirement("retry", "The webhook retries a failed delivery")],
      updateTasks: [{ key: "implement", covers: ["retry"] }],
      evidence: { retry: { capabilities: ["test"] } } });
    value.lifecycle.amendChange("revisable-change", path);
  } catch (error) { output.push(String(error.message)); }
  finally { console.log = log; }
  assert.doesNotMatch(output.join("\n"), /runs no test/, "a covers-only row is not checked for verify shape");
});

// ci-shard-balance had to be abandoned: an amendment dropped a test path from
// its task, but the stored binding kept it and Prove looked for the file.
test("an amendment that drops a task's test path drops it from the stored binding", (t) => {
  const value = fixture(t);
  const draft = productDraft();
  draft.tasks[0].paths = ["src/**", "test/intake.test.mjs", "test/old.test.mjs"];
  value.start(draft);
  const files = () => [...new Set(value.state().scenarioTestBinding.rows.flatMap((row) => row.files))].sort();
  assert.deepEqual(files(), ["test/intake.test.mjs", "test/old.test.mjs"]);
  amendTasks(value, { updateTasks: [{ key: "implement", reopen: true, verify: "npm test",
    paths: ["src/**", "test/intake.test.mjs"] }] });
  assert.deepEqual(files(), ["test/intake.test.mjs"]);
});
