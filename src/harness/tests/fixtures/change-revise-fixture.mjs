// Shared fixture for the change revise tests: a temporary project with
// OpenSpec templates and a change lifecycle whose dependencies are in memory.
import {
  existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { tmpdir } from "node:os";
import { createChangeLifecycle } from "../../runtime/workflow/change/change-lifecycle.mjs";
import { changeLifecycleDeps } from "./runtime-deps.mjs";

export function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

export function requirement(key, outcome) {
  return {
    key, capability: "change", operation: "added",
    scenarios: [{ name: `${key} works`, when: `${key} is exercised`, then: outcome }], outcome
  };
}

// The four approval lines a medium or high draft owes when started or revised.
export const APPROVER_SCRATCH = {
  get: "Intake accepts orders at a bounded rate", asIs: "Intake has no stated rate",
  toBe: "Intake accepts 20 messages per second", ifFail: "Orders are rejected naming storage"
};

export function semanticDraft({ requirements, id = undefined, version = 4 } = {}) {
  const rows = requirements || [
    requirement("throughput", "The service accepts 20 messages per second"),
    requirement("ack-path", "The webhook acknowledges after Temporal accepts")
  ];
  return {
    version,
    ...(id === undefined ? { id: "revisable-change" } : id === null ? {} : { id }),
    intent: "Revisable change",
    why: "Exercise pre-Build revision",
    impact: "medium",
    scratch: APPROVER_SCRATCH,
    coupling: "isolated",
    requirements: rows,
    tasks: [{
      key: "implement", outcome: "Implement the requirements",
      covers: rows.map((row) => row.key), verify: "npm test"
    }],
    evidence: Object.fromEntries(rows.map((row) => [row.key, { capabilities: ["test"] }])),
    acceptance: { required: false },
    decisions: []
  };
}

export function snapshot(root) {
  const files = {};
  const walk = (dir) => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else files[relative(root, path)] = readFileSync(path, "utf8");
    }
  };
  walk(join(root, "openspec", "changes"));
  walk(join(root, ".foundation", "runtime"));
  return files;
}

export function fixture(t, { approvalLanes = undefined, decisionGateNotice = undefined } = {}) {
  const root = mkdtempSync(join(tmpdir(), "foundation-change-revise-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const changes = join(root, "openspec", "changes");
  const runtime = join(root, ".foundation", "runtime");
  const control = { validationFailure: null, output: [] };
  for (const schema of ["foundation-rapid", "foundation-standard"]) {
    const templates = join(root, "openspec", "schemas", schema, "templates");
    mkdirSync(templates, { recursive: true });
    writeFileSync(join(templates, "proposal.md"), "# <title>\n");
    writeFileSync(join(templates, "tasks.md"), "- [ ] **T001** replace-with-task\n");
    writeJson(join(templates, "evidence.yaml"), { version: 2, claims: [] });
    writeJson(join(templates, "execution.yaml"), { version: 1, providers: {}, services: {} });
    writeJson(join(templates, "repositories.yaml"), {
      version: 1, repositories: [{ id: "root", mode: "write", dependsOn: [] }]
    });
    writeJson(join(templates, "handoffs.yaml"), { version: 1, operations: [] });
    writeFileSync(join(templates, "design.md"), "# Design for <title>\n");
    writeFileSync(join(templates, "spec.md"), "## ADDED Requirements\n");
  }
  const draftPath = join(root, "draft.json");
  const lifecycle = createChangeLifecycle(changeLifecycleDeps({
    root,
    ...(approvalLanes ? { approvalLanes } : {}),
    ...(decisionGateNotice ? { decisionGateNotice } : {}),
    policy: () => ({ workflow: { grounding: "optional" }, land: {} }),
    securityTerms: ["authentication"],
    fail: (message) => { throw new Error(message); },
    pathInside: () => true,
    readJson: (path) => {
      if (path === draftPath && control.onReadDraft) control.onReadDraft();
      return JSON.parse(readFileSync(path, "utf8"));
    },
    writeJson,
    slugify: (value) => String(value).toLowerCase().replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, ""),
    changePath: (id) => join(changes, id),
    loadRuntime: (id) => JSON.parse(readFileSync(join(runtime, `${id}.json`), "utf8")),
    saveRuntime: (state) => writeJson(join(runtime, `${state.id}.json`), state),
    setOperationChangeId: () => {},
    initialBudget: () => ({ tokens: 0 }),
    gitHead: () => "head",
    preexistingDirty: () => ({}),
    now: () => "2026-09-24T00:00:00.000Z",
    bindClaudeSession: () => {},
    validate: () => {
      if (control.validationFailure) throw new Error(control.validationFailure);
    },
    showPacket: () => {},
    measureStage: (_stage, operation) => operation(),
    trapFailures: (operation) => operation(),
    rollbackStart: () => []
  }));
  const start = (value = semanticDraft()) => {
    writeJson(draftPath, value);
    lifecycle.startAtomic(draftPath);
  };
  const revise = (value, options = {}) => {
    writeJson(draftPath, value);
    const log = console.log;
    console.log = (line) => control.output.push(String(line));
    try { return lifecycle.reviseChange("revisable-change", draftPath, options); }
    finally { console.log = log; }
  };
  const state = () => JSON.parse(readFileSync(join(runtime, "revisable-change.json"), "utf8"));
  const quiet = (operation) => {
    const log = console.log;
    console.log = () => {};
    try { return operation(); } finally { console.log = log; }
  };
  return { root, changes, runtime, draftPath, lifecycle, control, start: (v) => quiet(() => start(v)), revise, state };
}
