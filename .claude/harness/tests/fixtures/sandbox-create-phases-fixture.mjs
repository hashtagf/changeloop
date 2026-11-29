// Shared fixture for sandbox-create-phases.test.mjs and sandbox-create-phases-2.test.mjs.
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

export const fail = (message) => { throw new Error(message); };

export function fixture(t, overrides = {}) {
  const root = mkdtempSync(join(tmpdir(), "sandbox-create-phases-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const child = join(root, "child-source");
  mkdirSync(child);
  const state = {
    status: "change",
    workspace: {
      mode: "worktree", path: join(root, "root-worktree"), baseHead: "root-base",
      preexisting: { keep: "digest" }
    }
  };
  const calls = {
    cleanupApplied: 0, cleanupRepositories: 0, cleared: 0,
    created: 0, git: [], saved: [], setup: []
  };
  let repositories = [
    { id: "root", mode: "write", path: root },
    { id: "child", mode: "read", path: child, setupCommand: "npm ci" }
  ];
  const context = {
    root,
    policy: () => ({ sandbox: { setupTimeoutMs: 321 } }),
    hostAttestation: { preflight: () => ({ safeForUnattended: true, reasons: [] }) },
    loadRuntime: () => state,
    saveRuntime: (value) => calls.saved.push(structuredClone(value)),
    repositoryCatalog: () => ({ drift: [] }),
    git: (args, path) => {
      if (args[1] === "--show-toplevel")
        return { status: 0, stdout: `${overrides.toplevel?.(path) ?? path}\n`, stderr: "" };
      calls.git.push({ args, path });
      return { status: 0, stdout: "", stderr: "" };
    },
    gitHead: (path) => path === root ? "root-head" : "child-head",
    canonicalPath: (path) => path,
    porcelainStatusRecords: () => [],
    selectedRepositories: (_id, value) => value?.repositories
      ? Object.entries(value.repositories).map(([id, record]) => ({
        id, workspacePath: record.path
      }))
      : repositories,
    cleanupRepositorySandboxes: () => { calls.cleanupRepositories += 1; },
    cleanupAppliedSandbox: () => { calls.cleanupApplied += 1; },
    clearSnapshotCache: () => { calls.cleared += 1; },
    createSingle: () => { calls.created += 1; },
    runSetupCommand: (record, command, timeout, path, id) => {
      calls.setup.push({ command, timeout, path, id });
      record.setup = { status: "ok" };
    },
    fail,
    ...overrides
  };
  return {
    root, child, state, calls, context,
    repositories: () => repositories,
    setRepositories: (value) => { repositories = value; }
  };
}

export function captureConsole(method, run) {
  const prior = console[method];
  const rows = [];
  console[method] = (value) => rows.push(String(value));
  try { return { value: run(), rows }; }
  finally { console[method] = prior; }
}
