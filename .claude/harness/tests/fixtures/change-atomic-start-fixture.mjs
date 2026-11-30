// Shared fixture for change-atomic-start.test.mjs and change-atomic-start-2.test.mjs.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { createChangeLifecycle } from "../../runtime/workflow/change/change-lifecycle.mjs";
import { changeLifecycleDeps } from "./runtime-deps.mjs";

export function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

// The smallest complete v4 draft: one requirement, one task, low impact.
export function draft(overrides = {}) {
  return {
    version: 4,
    id: "atomic-change",
    intent: "Create one atomic change",
    acceptance: { required: false },
    impact: "low",
    coupling: "isolated",
    requirements: [{
      key: "atomic-outcome", capability: "atomic-change", operation: "added",
      scenarios: [{ name: "Atomic start", when: "start fails", then: "state is removed" }],
      outcome: "The runtime avoids partial state"
    }],
    tasks: [{
      key: "implement-atomic-start", outcome: "Implement atomically",
      covers: ["atomic-outcome"], paths: ["src/**", "test/**"], verify: "npm test"
    }],
    ...overrides
  };
}

export function fixture(t, { validationFailure = null, sandboxFailure = null, catalog = null } = {}) {
  const root = mkdtempSync(join(tmpdir(), "foundation-atomic-start-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const changes = join(root, "openspec", "changes");
  const runtime = join(root, ".foundation", "runtime");
  const calls = { draftReads: 0, rollback: 0, sequence: [] };
  const dirtyTarget = {};
  for (const schema of ["foundation-rapid", "foundation-standard"]) {
    const templates = join(root, "openspec", "schemas", schema, "templates");
    mkdirSync(templates, { recursive: true });
    writeFileSync(join(templates, "proposal.md"), "# <title>\n");
    writeFileSync(join(templates, "tasks.md"), "- [ ] **T001** replace-with-task\n");
    writeJson(join(templates, "evidence.yaml"), {
      version: 2,
      claims: [{
        id: "replace-with-stable-claim-id", scenario: "replace-with", impact: "low",
        capabilities: ["test"]
      }]
    });
    writeJson(join(templates, "execution.yaml"), { version: 1, providers: {}, services: {} });
    writeJson(join(templates, "repositories.yaml"), {
      version: 1, repositories: [{ id: "root", mode: "write", dependsOn: [] }]
    });
    writeJson(join(templates, "handoffs.yaml"), { version: 1, operations: [] });
    writeFileSync(join(templates, "design.md"), "# Design for <title>\n");
    writeFileSync(join(templates, "spec.md"), "## ADDED Requirements\n");
  }
  const draftPath = join(root, "draft.json");
  writeJson(draftPath, draft());
  const fail = (message) => { throw new Error(message); };
  const lifecycle = createChangeLifecycle(changeLifecycleDeps({
    root,
    policy: () => ({ workflow: { grounding: "optional" }, land: {} }),
    securityTerms: ["authentication"],
    fail,
    pathInside: () => true,
    readJson: (path) => {
      if (path === draftPath) calls.draftReads += 1;
      return JSON.parse(readFileSync(path, "utf8"));
    },
    writeJson,
    slugify: (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, ""),
    changePath: (id) => join(changes, id),
    loadRuntime: (id) => JSON.parse(readFileSync(join(runtime, `${id}.json`), "utf8")),
    saveRuntime: (state) => writeJson(join(runtime, `${state.id}.json`), state),
    setOperationChangeId: () => {},
    initialBudget: () => ({}),
    gitHead: () => "head",
    preexistingDirty: () => ({ ...dirtyTarget }),
    now: () => "2026-09-02T00:00:00.000Z",
    bindClaudeSession: () => { calls.sequence.push("bind"); },
    validate: (...args) => {
      calls.sequence.push({ validate: args });
      if (validationFailure) throw new Error(validationFailure);
    },
    createSandbox: () => {
      calls.sequence.push("sandbox");
      if (sandboxFailure) throw new Error(sandboxFailure);
    },
    showPacket: () => { calls.sequence.push("packet"); },
    measureStage: (_stage, operation) => operation(),
    trapFailures: (operation) => operation(),
    rollbackStart: (id) => {
      calls.rollback += 1;
      rmSync(join(changes, id), { recursive: true, force: true });
      rmSync(join(runtime, `${id}.json`), { force: true });
      return [];
    },
    ...(catalog ? { repositoryCatalog: () => catalog(root) } : {})
  }));
  return { root, changes, runtime, draftPath, lifecycle, calls, dirtyTarget };
}

export function minimalRapidV4(overrides = {}) {
  return {
    version: 4,
    id: "single-shot-change",
    intent: "Return the bounded result",
    impact: "low",
    // The four approval lines; a medium or high override of this draft owes them.
    scratch: {
      get: "A bounded result", asIs: "The result is unbounded",
      toBe: "The result is bounded", ifFail: "The caller sees the unbounded result"
    },
    coupling: "isolated",
    requirements: [{
      key: "bounded-result", capability: "single-shot-change", operation: "added",
      scenarios: [{ name: "Bounded input", when: "A bounded input arrives",
        then: "The bounded result is returned" }],
      outcome: "The bounded result is returned"
    }],
    tasks: [{
      key: "implement-bounded-result", outcome: "Implement the bounded result",
      covers: ["bounded-result"], paths: ["src/**", "test/**"], verify: "npm test"
    }],
    evidence: { "bounded-result": { capabilities: ["test"] } },
    ...overrides
  };
}

export function captureLog(operation) {
  const lines = [];
  const prior = console.log;
  console.log = (...args) => { lines.push(args.join(" ")); };
  try { return { result: operation(), output: lines.join("\n") }; }
  finally { console.log = prior; }
}

// A consumer keeps services in submodules declared in openspec/repositories.yaml.
// The catalog row shape is what repository-topology's catalog() returns.
export function submoduleCatalog(root) {
  return { version: 1, repositories: [
    { id: "root", type: "root", path: root, relativePath: "." },
    { id: "hook-api", type: "submodule", path: join(root, "services/hook/hook-api"),
      relativePath: "services/hook/hook-api" },
    { id: "hook-worker", type: "submodule", path: join(root, "services/hook/hook-worker"),
      relativePath: "services/hook/hook-worker" }
  ] };
}
