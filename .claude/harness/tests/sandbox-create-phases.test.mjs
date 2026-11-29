import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";
import {
  executeSandboxSetupBatch, runMeasuredSandboxSetupBatch, runSandboxSetupBatch, runSandboxSetupCommand
} from "../runtime/workflow/sandbox/sandbox-runtime.mjs";
import {
  assertSandboxGroundingPortable, carrySandboxIgnoredArtifacts, commitSandboxReplay, unrelatedSandboxTargetChanges
} from "../runtime/workflow/sandbox/sandbox-replay.mjs";
import {
  applySetupResult, isolateSelectedRepositories, repairSelectedRepositories, retryFailedSandboxSetups, sandboxCreatePreflight, setupSelectedRepositories
} from "../runtime/workflow/sandbox/sandbox-repositories.mjs";
import { inspectSandbox, showSandboxInspection } from "../runtime/workflow/sandbox/sandbox-inspection.mjs";
import { isInvestigationPath, sandboxCodePathspec } from "../runtime/core/workspace-surface.mjs";
import { fail, fixture, captureConsole } from "./fixtures/sandbox-create-phases-fixture.mjs";

test("sandbox inspection classifies interactive and unattended execution", () => {
  const workspaceIsolation = {
    kind: "git-worktree", status: "active", drift: "target-moved",
    baseHead: "1234567890", targetHead: "abcdef1234", repositories: []
  };
  const preflight = {
    securityBoundary: { kind: "container", status: "verified" },
    attestation: { issuer: "host" }, boundaryDetected: true,
    safeForUnattended: false, reasons: ["owner mismatch", "attestation stale"]
  };
  const context = {
    workspaceInspection: () => workspaceIsolation,
    hostAttestation: { preflight: () => preflight }
  };
  const interactive = inspectSandbox(context, "change");
  assert.equal(interactive.execution.mode, "interactive");
  assert.equal(interactive.execution.decision, "allow");
  assert.equal(interactive.securityBoundary.kind, "container");
  assert.deepEqual(interactive.attestation, { issuer: "host" });
  const unattended = inspectSandbox(context, "change", { unattended: true });
  assert.equal(unattended.execution.mode, "unattended");
  assert.equal(unattended.execution.decision, "block");
  preflight.safeForUnattended = true;
  assert.equal(inspectSandbox(context, "change", { unattended: true }).execution.decision,
    "allow");
});

test("sandbox inspection output covers text, JSON, drift, reasons, and blocking", () => {
  const result = {
    version: 1, changeId: "change",
    workspaceIsolation: {
      kind: "git-worktree", status: "active", drift: "target-moved",
      baseHead: "1234567890", targetHead: "abcdef1234"
    },
    securityBoundary: { kind: "container", status: "unverified" },
    execution: { safeForUnattended: false, reasons: ["owner mismatch"] }
  };
  const rows = [];
  const runtimeProcess = {};
  let blocked = 0;
  const context = {
    inspect: () => result,
    output: { log: (value) => rows.push(String(value)) },
    markBlocked: () => { blocked += 1; },
    runtimeProcess
  };
  showSandboxInspection(context, "change");
  assert.ok(rows.some((row) => row.includes("target drift: base 12345678")));
  assert.ok(rows.some((row) => row.includes("safe for unattended: no")));
  assert.ok(rows.some((row) => row.includes("reason: owner mismatch")));
  assert.equal(blocked, 0);
  showSandboxInspection(context, "change", { json: true });
  assert.ok(rows.some((row) => row.includes('"changeId": "change"')));
  showSandboxInspection(context, "change", { unattended: true });
  assert.equal(blocked, 1);
  assert.equal(runtimeProcess.exitCode, 1);

  result.workspaceIsolation.drift = "none";
  result.execution.safeForUnattended = true;
  result.execution.reasons = [];
  showSandboxInspection(context, "change", { unattended: true });
  assert.equal(blocked, 1);
});

test("sandbox setup records success and actionable process failures", () => {
  const record = {};
  const warnings = [];
  let result = { status: 0, stdout: "", stderr: "" };
  const context = {
    spawn: () => result,
    output: { error: (value) => warnings.push(String(value)) }
  };
  assert.deepEqual(runSandboxSetupCommand(
    context, record, "npm ci", 1000, "/workspace", null
  ), { command: "npm ci", status: "ok", exitCode: 0 });
  assert.deepEqual(warnings, []);

  result = {
    status: null, error: { code: "ETIMEDOUT" },
    stdout: "one\ntwo\nthree\nfour\nfive\nsix", stderr: "seven"
  };
  assert.equal(runSandboxSetupCommand(
    context, record, "npm ci", 1000, "/workspace", "api"
  ).exitCode, null);
  assert.match(warnings[0], /for 'api' \(ETIMEDOUT\)/);
  assert.doesNotMatch(warnings[0], /one|two/);
  assert.match(warnings[0], /three[\s\S]*seven/);

  result = { status: 2, stdout: "", stderr: "install failed" };
  runSandboxSetupCommand(context, record, "npm ci", 1000, "/workspace", null);
  assert.match(warnings[1], /\(exit 2\)/);
  assert.equal(record.setup.status, "failed");
});

test("sandbox setup batch runs independent commands concurrently within capacity", (t) => {
  const markers = mkdtempSync(join(tmpdir(), "sandbox-setup-batch-"));
  t.after(() => rmSync(markers, { recursive: true, force: true }));
  const first = join(markers, "first");
  const second = join(markers, "second");
  const rows = runSandboxSetupBatch([
    {
      command: `touch '${first}'; while [ ! -e '${second}' ]; do sleep 0.01; done`,
      cwd: process.cwd(), timeoutMs: 1000
    },
    {
      command: `touch '${second}'; while [ ! -e '${first}' ]; do sleep 0.01; done`,
      cwd: process.cwd(), timeoutMs: 1000
    }
  ], 2);
  assert.deepEqual(rows.map((row) => row.result.status), [0, 0]);
});

test("sandbox setup batch runner surfaces worker failures", () => {
  assert.throws(() => executeSandboxSetupBatch({
    executable: "node",
    spawn: () => ({ status: 1, stderr: "worker crashed" })
  }, "unused", []), /parallel sandbox setup runner failed: worker crashed/);
});

test("sandbox setup batch bounds captured output per job", () => {
  const [row] = runSandboxSetupBatch([{
    command: `node -e "process.stdout.write('x'.repeat(70000))"`,
    // This checks truncation, not startup latency under the shared suite pool.
    cwd: process.cwd(), timeoutMs: 10000
  }]);
  assert.equal(row.result.status, 0);
  assert.equal(row.result.stdout.length, 65536);
});

test("measured sandbox setup reports bounded waves", () => {
  const events = [];
  const rows = runMeasuredSandboxSetupBatch({
    policy: () => ({ execution: { maxParallelSetups: 2 } }),
    recordScheduler: (event) => events.push(event)
  }, [
    { command: "true", cwd: process.cwd(), timeoutMs: 1000 },
    { command: "true", cwd: process.cwd(), timeoutMs: 1000 },
    { command: "true", cwd: process.cwd(), timeoutMs: 1000 }
  ]);
  assert.deepEqual(rows.map((row) => row.wave), [1, 1, 2]);
  assert.deepEqual(events.map((event) => [event.readyNodes, event.executedNodes]),
    [[3, 2], [1, 1]]);
});

test("ignored artifact carry skips failures, existing targets, and unmovable entries", () => {
  const actions = [];
  let listStatus = 1;
  const context = {
    git: () => ({ status: listStatus, stdout: "cache/\0exists/\0broken/\0" }),
    pathExists: (path) => path.endsWith("exists/"),
    makeDirectory: (path) => actions.push(["mkdir", path]),
    rename: (from, to) => {
      actions.push(["rename", from, to]);
      if (from.endsWith("broken/")) throw new Error("cross-device");
    }
  };
  carrySandboxIgnoredArtifacts(context, "/source", "/staging");
  assert.deepEqual(actions, []);
  listStatus = 0;
  carrySandboxIgnoredArtifacts(context, "/source", "/staging");
  assert.equal(actions.filter(([kind]) => kind === "rename").length, 2);
  assert.equal(actions.some(([, path]) => path?.includes("exists")), false);
});

function replayFixture(overrides = {}) {
  const calls = { carry: 0, setup: 0, git: [] };
  let removeStatus = 0;
  let moveStatus = 0;
  let statusResult = { status: 0, stdout: " M generated", stderr: "" };
  const repositories = [{
    id: "api", access: "read", setupCommand: "npm ci"
  }];
  const context = {
    carryIgnoredArtifacts: () => { calls.carry += 1; },
    git: (args, path) => {
      calls.git.push({ args, path });
      if (args[1] === "remove")
        return { status: removeStatus, stdout: "", stderr: "remove failed" };
      if (args[1] === "move")
        return { status: moveStatus, stdout: "", stderr: "move failed" };
      return statusResult;
    },
    fail,
    selectedRepositories: () => repositories,
    runSetupCommand: (record) => {
      calls.setup += 1;
      record.setup = { status: "ok" };
    },
    policy: () => ({ sandbox: { setupTimeoutMs: 1000 } }),
    ...overrides
  };
  return {
    context, calls, repositories,
    setRemoveStatus: (value) => { removeStatus = value; },
    setMoveStatus: (value) => { moveStatus = value; },
    setStatusResult: (value) => { statusResult = value; }
  };
}

test("replay commit preserves recovery artifacts and validates worktree replacement", () => {
  const fixture = replayFixture();
  const state = { workspace: { baseHead: "old" } };
  const prepared = {
    movement: { repository: "api", to: "new" },
    record: { path: "/sandbox/api", access: "read" },
    targetPath: "/target/api", staging: "/staging/api", patch: "/patch/api.diff"
  };
  fixture.setRemoveStatus(1);
  assert.throws(() => commitSandboxReplay(fixture.context, "change", state, prepared),
    /cannot replace.*Prepared replay remains/);
  fixture.setRemoveStatus(0);
  fixture.setMoveStatus(1);
  assert.throws(() => commitSandboxReplay(fixture.context, "change", state, prepared),
    /replacement could not be moved/);
  fixture.setMoveStatus(0);
  commitSandboxReplay(fixture.context, "change", state, prepared);
  assert.equal(prepared.record.baseHead, "new");
  assert.equal(prepared.record.setup.status, "failed");
  assert.match(prepared.record.setup.reason, /read-only repository/);
  assert.equal(prepared.movement.rebased, true);
  assert.equal(fixture.calls.setup, 1);

  prepared.movement = { repository: "root", to: "root-new" };
  prepared.record = { path: "/sandbox/root", access: "write" };
  commitSandboxReplay(fixture.context, "change", state, prepared);
  assert.equal(state.workspace.baseHead, "root-new");
  assert.equal(fixture.calls.setup, 1);
});

test("sandbox target dirt excludes owned and unchanged carried-in paths", () => {
  const rows = [
    { status: "??", path: "openspec/changes/change" },
    { status: " M", path: "openspec/changes/change/tasks.md" },
    { status: "??", path: ".foundation" },
    { status: "??", path: ".foundation/cache/data" },
    { status: "??", path: "openspec/changes" },
    { status: "??", path: "openspec/changes/other/proposal.md" },
    { status: "??", path: "openspec/investigations/retry.json" },
    { status: " M", path: "openspec/investigations/retry.md" },
    { status: " M", path: "carried.txt" },
    { status: " M", path: "changed.txt" },
    { status: " D", path: "missing.txt" },
    { status: " M", path: "unreadable.txt" },
    { status: "??", path: "new.txt" }
  ];
  const state = { workspace: { preexisting: {
    "carried.txt": "same", "changed.txt": "old",
    "missing.txt": "old", "unreadable.txt": "old"
  } } };
  const result = unrelatedSandboxTargetChanges({
    root: "/repo",
    porcelainStatusRecords: () => rows,
    pathExists: (path) => !path.endsWith("missing.txt"),
    fileDigest: (path) => {
      if (path.endsWith("unreadable.txt")) throw new Error("permission denied");
      return path.endsWith("carried.txt") ? "same" : "new";
    }
  }, "change", state, "ignored by fixture");
  assert.deepEqual(result, rows.slice(9),
    "investigation records are control-plane state and keep the worktree mode");

  assert.deepEqual(unrelatedSandboxTargetChanges({
    root: "/repo", porcelainStatusRecords: () => [{ status: "??", path: "new.txt" }],
    pathExists: () => true, fileDigest: () => "digest"
  }, "change", {}, ""), [{ status: "??", path: "new.txt" }]);
});

test("sandbox grounding validation accepts absent and packet-local evidence", (t) => {
  const root = mkdtempSync(join(tmpdir(), "sandbox-grounding-check-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const packet = join(root, "openspec", "changes", "change");
  mkdirSync(packet, { recursive: true });
  const evidence = join(packet, "decision.md");
  writeFileSync(evidence, "decision\n");
  const groundingPath = join(packet, "grounding.yaml");
  const state = { groundingRequired: false };
  const context = {
    changePath: () => packet,
    pathExists: existsSync,
    readText: readFileSync,
    selectedRepositories: () => [{ id: "root", path: root, baseHead: "head" }],
    fileDigest: () => "digest",
    gitBuffer: () => ({ status: 0 }),
    fail
  };
  assert.doesNotThrow(() => assertSandboxGroundingPortable(context, "change", state));
  state.groundingRequired = true;
  writeFileSync(groundingPath, "not-json");
  assert.doesNotThrow(() => assertSandboxGroundingPortable(context, "change", state));
  writeFileSync(groundingPath, JSON.stringify({ readSet: [{
    repository: "root", path: "openspec/changes/change/decision.md", sha256: "digest"
  }] }));
  assert.doesNotThrow(() => assertSandboxGroundingPortable(context, "change", state));
});

test("sandbox grounding validation reports unreadable or changed evidence", (t) => {
  const root = mkdtempSync(join(tmpdir(), "sandbox-grounding-failure-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const packet = join(root, "openspec", "changes", "change");
  mkdirSync(packet, { recursive: true });
  writeFileSync(join(packet, "grounding.yaml"), JSON.stringify({ readSet: [{
    repository: "root", path: "missing.md", sha256: "expected"
  }] }));
  const context = {
    changePath: () => packet,
    pathExists: existsSync,
    readText: readFileSync,
    selectedRepositories: () => [{ id: "root", path: root, baseHead: "head" }],
    fileDigest: () => { throw new Error("unreadable"); },
    gitBuffer: () => ({ status: 0 }),
    fail
  };
  assert.throws(
    () => assertSandboxGroundingPortable(context, "change", { groundingRequired: true }),
    /root:missing\.md \(working-tree-digest-mismatch\)/
  );
});

test("sandbox create preflight accepts safe targets and selects repositories", (t) => {
  const f = fixture(t);
  const result = sandboxCreatePreflight(f.context, "change", { unattended: true });
  assert.equal(result.initial, f.state);
  assert.deepEqual(result.repositories, f.repositories());
  assert.equal(f.calls.git.length, 0,
    "target dirt is decided by the worktree choice, not a preflight status gate");
});

test("sandbox create preflight rejects unsafe hosts and topology drift", (t) => {
  const unsafe = fixture(t, {
    hostAttestation: { preflight: () => ({
      safeForUnattended: false, reasons: ["owner unknown", "attestation stale"]
    }) }
  });
  assert.throws(
    () => sandboxCreatePreflight(unsafe.context, "change", { unattended: true }),
    /owner unknown; attestation stale/
  );

  const drift = fixture(t, {
    repositoryCatalog: () => ({ drift: [{ path: "vendor/unregistered" }] })
  });
  assert.throws(
    () => sandboxCreatePreflight(drift.context, "change"),
    /unregistered submodule.*vendor\/unregistered/s
  );
});

test("untracked investigation records and notes never block Build or ask for a commit", (t) => {
  const rows = [
    { status: " M", path: "openspec/investigations/tracked.md" },
    { status: "??", path: "openspec/investigations/retry.json" },
    { status: "??", path: "openspec/investigations/race.md" },
    { status: "??", path: "openspec/investigations/retry.report.md" }
  ];
  const f = fixture(t, { porcelainStatusRecords: () => rows });
  mkdirSync(join(f.root, "openspec/investigations"), { recursive: true });
  writeFileSync(join(f.root, "openspec/investigations/retry.report.md"), "authored report\n");
  let result;
  assert.doesNotThrow(() => { result = sandboxCreatePreflight(f.context, "change"); });
  assert.deepEqual(result.repositories, f.repositories());
});

test("Land never projects or replays investigation records", () => {
  assert.ok(sandboxCodePathspec("change")
    .includes(":(exclude)openspec/investigations/**"));
  assert.equal(isInvestigationPath("openspec/investigations/retry.md"), true);
  assert.equal(isInvestigationPath("openspec/investigations"), true);
  assert.equal(isInvestigationPath("openspec/investigations-old/x.md"), false);
  assert.equal(isInvestigationPath("src/openspec/investigations/x.md"), false);
});

test("repository isolation records root and child worktrees", (t) => {
  const f = fixture(t);
  f.state.workspace.baseHead = "";
  isolateSelectedRepositories(f.context, "change", f.state, f.repositories());
  assert.deepEqual(f.state.repositories.root, {
    mode: "worktree", path: f.state.workspace.path, targetPath: f.root,
    baseHead: "root-head", access: "write"
  });
  assert.equal(f.state.repositories.child.baseHead, "child-head");
  assert.equal(f.state.repositories.child.access, "read");
  assert.equal(f.calls.git.at(-1).args[1], "add");
});

test("an uninitialized submodule is never isolated as its superproject", (t) => {
  // An empty submodule directory answers Git commands for the superproject;
  // a worktree made from it would fork the wrong repository.
  const f = fixture(t, { toplevel: (path) => path === undefined ? path : "/superproject" });
  assert.throws(
    () => isolateSelectedRepositories(f.context, "change", f.state, f.repositories()),
    /'child' cannot be isolated because .* is not an initialized Git repository of its own.*rolled back/s
  );
  assert.equal(f.calls.git.some(({ args }) => args[1] === "add"), false);
});

test("repository repair recovers a partial binding without recreating work", (t) => {
  const f = fixture(t);
  const expected = join(f.root, ".foundation", "repository-sandboxes",
    "change", "child");
  mkdirSync(expected, { recursive: true });
  f.state.repositories = {
    root: {
      mode: "worktree", path: f.state.workspace.path,
      targetPath: f.root, baseHead: "root-base", access: "write"
    }
  };
  f.context.worktreeOwnedByTarget = () => true;
  f.context.gitHead = (path) => path === expected || path === f.child
    ? "child-head" : "root-head";
  const setup = repairSelectedRepositories(
    f.context, "change", f.state, f.repositories());
  assert.deepEqual(setup.map((repository) => repository.id), ["child"]);
  assert.equal(f.state.repositories.child.path, expected);
  assert.equal(f.state.repositories.child.targetPath, f.child);
  assert.equal(f.state.repositories.child.baseHead, "child-head");
  assert.equal(f.calls.git.some(({ args }) => args[1] === "add"), false);
});

test("repository repair creates a missing canonical worktree", (t) => {
  const f = fixture(t);
  f.state.repositories = {};
  const setup = repairSelectedRepositories(
    f.context, "change", f.state, f.repositories());
  assert.deepEqual(setup.map((repository) => repository.id), ["child"]);
  assert.equal(f.state.repositories.child.baseHead, "child-head");
  assert.equal(f.state.repositories.child.applied, false);
  assert.equal(f.calls.git.some(({ args }) => args[1] === "add"), true);
});

test("repository repair removes only worktrees created by a failed attempt", (t) => {
  const f = fixture(t);
  const broken = join(f.root, "broken-source");
  mkdirSync(broken);
  f.state.repositories = {};
  f.context.gitHead = (path) => path === broken ? null :
    (path === f.root ? "root-head" : "child-head");
  const repositories = [
    ...f.repositories(),
    { id: "broken", mode: "write", path: broken }
  ];
  assert.throws(() => repairSelectedRepositories(
    f.context, "change", f.state, repositories),
  /broken.*not an initialized Git repository.*existing work was preserved/);
  assert.equal("child" in f.state.repositories, false);
  assert.equal(f.calls.git.some(({ args }) => args[1] === "remove"), true);
  assert.equal(f.calls.saved.length, 1);
});

test("repository isolation rolls back an uninitialized repository", (t) => {
  const f = fixture(t);
  f.context.gitHead = (path) => path === f.child ? null : "root-head";
  assert.throws(
    () => isolateSelectedRepositories(f.context, "change", f.state, f.repositories()),
    /not an initialized Git repository.*rolled back/
  );
  assert.equal(f.calls.cleanupRepositories, 1);
  assert.equal(f.calls.cleanupApplied, 1);
  assert.deepEqual(f.state.workspace.preexisting, { keep: "digest" });
  assert.equal(f.state.workspace.mode, "current");
  assert.equal(f.state.status, "change");
  assert.equal("repositories" in f.state, false);
  assert.equal(f.calls.saved.length, 1);
});

test("repository isolation rolls back existing paths and failed worktree adds", (t) => {
  const existing = fixture(t);
  mkdirSync(join(existing.root, ".foundation", "repository-sandboxes", "change", "child"), {
    recursive: true
  });
  assert.throws(
    () => isolateSelectedRepositories(
      existing.context, "change", existing.state, existing.repositories()),
    /repository sandbox already exists.*rolled back/
  );

  const failed = fixture(t);
  failed.context.git = (args, path) => args[1] === "add"
    ? { status: 1, stdout: "", stderr: "permission denied" }
    : { status: 0, stdout: args[1] === "--show-toplevel" ? `${path}\n` : "", stderr: "" };
  assert.throws(
    () => isolateSelectedRepositories(failed.context, "other", failed.state, failed.repositories()),
    /cannot create sandbox for 'child': permission denied.*rolled back/
  );
});

test("repository setup skips inapplicable records and runs write setup", (t) => {
  const f = fixture(t);
  f.state.repositories = {
    root: { mode: "current", access: "write", path: f.root },
    write: { mode: "worktree", access: "write", path: f.child }
  };
  setupSelectedRepositories(f.context, f.state, [
    { id: "none" },
    { id: "missing", setupCommand: "skip" },
    { id: "root", setupCommand: "skip" },
    { id: "write", setupCommand: "build" }
  ]);
  assert.deepEqual(f.calls.setup, [{
    command: "build", timeout: 321, path: f.child, id: "write"
  }]);
  assert.equal(f.calls.git.length, 0);
});

test("parallel repository setup records and reports command failures", (t) => {
  const f = fixture(t);
  f.state.repositories = {
    child: { mode: "worktree", access: "write", path: f.child }
  };
  const context = {
    ...f.context,
    output: console,
    runSetupBatch: (jobs) => jobs.map((job) => ({
      ...job, result: { status: 2, error: "2", stdout: "", stderr: "install failed" }
    }))
  };
  const output = captureConsole("error", () => setupSelectedRepositories(
    context, f.state, [{ id: "child", setupCommand: "install" }]
  ));
  assert.equal(f.state.repositories.child.setup.status, "failed");
  assert.match(output.rows[0], /exit 2[\s\S]*install failed/);
});

test("setup result retains non-process failures without warning", () => {
  const record = { access: "write" };
  applySetupResult({ git: () => assert.fail("write repositories need no status") }, {
    repository: { id: "child" }, record, command: "install",
    result: { status: null, error: "spawn failed", stdout: "", stderr: "" }
  });
  assert.deepEqual(record.setup, {
    command: "install", status: "failed", exitCode: null
  });

  const warnings = captureConsole("error", () => applySetupResult({
    git: () => assert.fail("write repositories need no status")
  }, {
    repository: { id: "child" }, record, command: "install",
    result: { status: null, error: "spawn failed" }
  }, true));
  assert.match(warnings.rows[0], /spawn failed/);
  assert.doesNotMatch(warnings.rows[0], /\n    /);
});

test("parallel repository setup validates successful read-only worktrees", (t) => {
  const f = fixture(t);
  f.state.repositories = {
    child: { mode: "worktree", access: "read", path: f.child }
  };
  const context = {
    ...f.context,
    runSetupBatch: (jobs) => jobs.map((job) => ({
      ...job, result: { status: 0, error: null, stdout: "", stderr: "" }
    })),
    git: () => ({ status: 0, stdout: "", stderr: "" })
  };
  setupSelectedRepositories(context, f.state,
    [{ id: "child", setupCommand: "install" }]);
  assert.deepEqual(f.state.repositories.child.setup, {
    command: "install", status: "ok", exitCode: 0
  });
});

test("failed setup retry batches only failed child records", () => {
  const state = {
    workspace: { path: "/root", setup: { status: "ok" } },
    repositories: {
      api: { path: "/api", access: "write", setup: { status: "failed" } },
      ready: { path: "/ready", access: "write", setup: { status: "ok" } }
    }
  };
  const saved = [];
  const attempted = retryFailedSandboxSetups({
    loadRuntime: () => state,
    saveRuntime: (value) => saved.push(value),
    selectedRepositories: () => [
      { id: "root" }, { id: "api", setupCommand: "install" },
      { id: "ready", setupCommand: "install" }
    ],
    policy: () => ({ sandbox: { setupTimeoutMs: 100 } }),
    runSetupCommand: () => assert.fail("batch path expected"),
    runSetupBatch: (jobs) => jobs.map((job) => ({
      ...job, result: { status: 0, error: null, stdout: "", stderr: "" }
    })),
    git: () => ({ status: 0, stdout: "", stderr: "" })
  }, "change", state);
  assert.deepEqual(attempted, ["api"]);
  assert.equal(state.repositories.api.setup.status, "ok");
  assert.equal(saved.length, 1);
});

test("read-only setup reports dirty output and git failures", (t) => {
  const dirty = fixture(t);
  dirty.state.repositories = {
    child: { mode: "worktree", access: "read", path: dirty.child }
  };
  dirty.context.git = () => ({ status: 0, stdout: " M lockfile\n", stderr: "" });
  const first = captureConsole("error", () => setupSelectedRepositories(
    dirty.context, dirty.state, [{ id: "child", setupCommand: "install" }]
  ));
  assert.match(first.rows[0], /M lockfile/);
  assert.deepEqual(dirty.state.repositories.child.setup, {
    status: "failed", reason: "setup modified a read-only repository"
  });

  const failed = fixture(t);
  failed.state.repositories = {
    child: { mode: "worktree", access: "read", path: failed.child }
  };
  failed.context.git = () => ({ status: 1, stdout: "", stderr: "" });
  const second = captureConsole("error", () => setupSelectedRepositories(
    failed.context, failed.state, [{ id: "child", setupCommand: "install" }]
  ));
  assert.match(second.rows[0], /git status failed/);
});
