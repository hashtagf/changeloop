// Split from sandbox-create-phases.test.mjs (file-size ceiling); the fixture is shared.
import assert from "node:assert/strict";
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";
import {
  createSandboxRuntime, dependencyDigest, refreshChangedSandboxDependencies, runWorkspaceSetupPlan, sandboxSetupLine, workspaceSetupPlan
} from "../runtime/workflow/sandbox/sandbox-runtime.mjs";
import { assertSandboxGroundingPortable } from "../runtime/workflow/sandbox/sandbox-replay.mjs";
import { createSandbox, prepareBuildSandbox, reportMultiRepositorySandbox } from "../runtime/workflow/sandbox/sandbox-repositories.mjs";
import {
  carryableGitMetadata, copiedPreexistingDigests, copySandboxEntries, copyTrackedRootMetadata, ignoredSandboxPaths, sandboxCopyPlan, sandboxCopyWorkspace
} from "../runtime/workflow/sandbox/sandbox-copy.mjs";
import { carriedLandedExcludes } from "../runtime/workflow/transaction/target-edits.mjs";
import { fail, fixture, captureConsole } from "./fixtures/sandbox-create-phases-fixture.mjs";

test("multi-repository report resolves workspace paths at call time", (t) => {
  const f = fixture(t);
  f.state.repositories = {
    root: { path: "/sandbox/root" }, child: { path: "/sandbox/child" }
  };
  const output = captureConsole("log", () =>
    reportMultiRepositorySandbox(f.context, "change", f.state));
  assert.deepEqual(output.rows, [
    "MULTI-REPOSITORY SANDBOX change",
    "  root: /sandbox/root",
    "  child: /sandbox/child"
  ]);
});

test("create sandbox keeps the root-only fast path", (t) => {
  const f = fixture(t);
  f.setRepositories([{ id: "root", mode: "write", path: f.root }]);
  createSandbox(f.context, "change");
  assert.equal(f.calls.created, 1);
  assert.equal(f.calls.saved.length, 0);
  assert.equal(f.calls.cleared, 0);
});

test("create sandbox completes the multi-repository lifecycle", (t) => {
  const f = fixture(t);
  const output = captureConsole("log", () => createSandbox(f.context, "change"));
  assert.equal(f.calls.created, 1);
  assert.equal(f.calls.setup.length, 1);
  assert.equal(f.calls.saved.at(-1).status, "building");
  assert.equal(f.calls.cleared, 1);
  assert.match(output.rows[0], /MULTI-REPOSITORY SANDBOX change/);

  const all = fixture(t);
  all.setRepositories([{ id: "root", mode: "write", path: all.root }]);
  captureConsole("log", () => createSandbox(all.context, "change", { all: true }));
  assert.equal(all.calls.saved.at(-1).status, "building");
});

test("create sandbox repairs an existing partial repository topology", (t) => {
  const f = fixture(t);
  const expected = join(f.root, ".foundation", "repository-sandboxes",
    "change", "child");
  mkdirSync(expected, { recursive: true });
  f.state.repositories = { root: {
    mode: "worktree", path: f.state.workspace.path, targetPath: f.root,
    baseHead: "root-base", access: "write"
  } };
  f.context.worktreeOwnedByTarget = () => true;
  f.context.selectedRepositories = () => f.repositories();
  f.context.gitHead = (path) => path === expected || path === f.child
    ? "child-head" : "root-head";
  captureConsole("log", () => createSandbox(f.context, "change"));
  assert.equal(f.state.repositories.child.path, expected);
  assert.equal(f.calls.setup.length, 1);
  assert.equal(f.calls.saved.at(-1).status, "building");
});

// A building sandbox whose inspection reports `repositories`; prepareBuild
// records each create and setup retry it makes in `calls`.
function assertRepaired(context, calls) {
  assert.deepEqual(prepareBuildSandbox(context, "change"), { repaired: true });
  assert.deepEqual(calls, [["create", "change", { quiet: true }], ["retry", "change"]]);
}

function repairContext(calls, repositories, state = {}) {
  return {
    loadRuntime: () => ({ status: "building", workspace: { path: "/sandbox/root" }, ...state }),
    validate: () => calls.push("validate"),
    workspaceInspection: () => ({ status: "active", repositories }),
    create: (...args) => calls.push(["create", ...args]),
    retryFailedSetups: (...args) => calls.push(["retry", ...args])
  };
}

test("prepareBuild repairs an incomplete child repository before execution", () => {
  const calls = [];
  const context = repairContext(calls, [
    { id: "root", status: "missing-record" },
    { id: "api", status: "missing-record" }
  ]);
  assertRepaired(context, calls);
});

test("prepareBuild reuses a complete building sandbox", () => {
  const calls = [];
  const context = { ...repairContext(calls, [{ id: "api", status: "active" }]), create: () => calls.push("create") };
  assert.deepEqual(prepareBuildSandbox(context, "change"), { repaired: false });
  assert.deepEqual(calls, [["retry", "change"]]);
});

test("prepareBuild synchronizes revised agreements before setup and stops on conflicts", () => {
  const calls = [];
  const context = {
    loadRuntime: () => ({ status: "building", workspace: { path: "/sandbox/root" } }),
    workspaceInspection: () => ({ status: "active", repositories: [] }),
    synchronizeAgreement: (id) => calls.push(["sync", id]),
    retryFailedSetups: (id) => calls.push(["setup", id])
  };
  prepareBuildSandbox(context, "change");
  assert.deepEqual(calls, [["sync", "change"], ["setup", "change"]]);
  calls.length = 0;
  context.synchronizeAgreement = () => { throw new Error("packet edits would be lost"); };
  assert.throws(() => prepareBuildSandbox(context, "change"), /packet edits would be lost/);
  assert.deepEqual(calls, []);
});

test("prepareBuild repairs a missing root record in multi-repository state", () => {
  const calls = [];
  const context = {
    ...repairContext(calls, [
      { id: "root", status: "missing-record" },
      { id: "api", status: "active" }
    ], { repositories: { api: { path: "/sandbox/api" } } }),
    validate: () => assert.fail("building state is already agreed")
  };
  assertRepaired(context, calls);
});

test("prepareBuild uses workspace state for a root-only change", () => {
  const calls = [];
  const context = {
    ...repairContext(calls, [{ id: "root", status: "missing-record" }]),
    validate: () => assert.fail("building state is already agreed"),
    create: () => assert.fail("root-only workspace is already active"),
    retryFailedSetups: (...args) => calls.push(args)
  };
  assert.deepEqual(prepareBuildSandbox(context, "change"), { repaired: false });
  assert.deepEqual(calls, [["change"]]);
});

test("copy planning recognizes carryable Git metadata and ignored paths", (t) => {
  const root = mkdtempSync(join(tmpdir(), "sandbox-copy-plan-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.equal(carryableGitMetadata(root), false);
  writeFileSync(join(root, ".git"), "gitdir: elsewhere\n");
  assert.equal(carryableGitMetadata(root), false);
  rmSync(join(root, ".git"));
  mkdirSync(join(root, ".git"));
  assert.equal(carryableGitMetadata(root), true);

  const ignored = ignoredSandboxPaths(root, () => ({
    status: 0, stdout: "coverage/\0dist/file.js\0\0"
  }));
  assert.deepEqual([...ignored], ["coverage", "dist/file.js"]);
  assert.deepEqual([...ignoredSandboxPaths(root, () => ({ status: 1 }))], []);

  const git = (args) => args.includes("--others")
    ? { status: 0, stdout: "ignored/\0" }
    : { status: 0, stdout: "node_modules/fixture.txt\0src/app.mjs\0" };
  const plan = sandboxCopyPlan({
    root, carriesGit: true, git,
    sandboxCopyExcludedDirs: new Set(["node_modules"]),
    excludedWorkspaceDirs: new Set([".git", "node_modules"])
  });
  assert.equal(plan.excludes("ignored"), true);
  assert.equal(plan.excludes("node_modules"), false);
  assert.equal(plan.excludes("node_modules/fixture.txt"), false);
  assert.equal(plan.excludes("node_modules/untracked.txt"), true);
  assert.equal(plan.excludes("src/app.mjs"), false);

  // No carried `.git` still asks the target for its ignore rules; a target
  // that is no repository answers nothing and nothing is treated as ignored.
  const noGit = sandboxCopyPlan({
    root, carriesGit: false, git: (args) => {
      if (args.includes("--others")) return { status: 128, stdout: "" };
      throw new Error("tracked listing is not read without a carried .git");
    },
    sandboxCopyExcludedDirs: new Set(),
    excludedWorkspaceDirs: new Set([".git", "node_modules"])
  });
  assert.deepEqual(noGit.listedPaths, []);
  assert.equal(noGit.excludes(".git/config"), true);
});

test("sandbox tree copy preserves links and removes partial output on failure", (t) => {
  const root = mkdtempSync(join(tmpdir(), "sandbox-copy-tree-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, "source.txt"), "content\n");
  symlinkSync("source.txt", join(root, "source-link"));
  mkdirSync(join(root, "skip"));
  writeFileSync(join(root, "skip", "ignored.txt"), "ignored\n");
  const destination = join(root, ".foundation", "sandboxes", "ok");
  mkdirSync(destination, { recursive: true });
  copySandboxEntries({
    root, requestedPath: destination,
    plan: {
      excludes: (rel) => rel === ".foundation" || rel === "skip",
      filter: () => true
    }, fail
  });
  assert.equal(readFileSync(join(destination, "source.txt"), "utf8"), "content\n");
  assert.equal(readFileSync(join(destination, "source-link"), "utf8"), "content\n");
  assert.equal(existsSync(join(destination, "skip")), false);

  const failed = join(root, ".foundation", "sandboxes", "failed");
  mkdirSync(failed, { recursive: true });
  assert.throws(() => copySandboxEntries({
    root, requestedPath: failed,
    plan: {
      excludes: (rel) => rel === ".foundation" || rel === "skip",
      filter: () => { throw new Error("disk full"); }
    }, fail
  }), /disk full; partial copy removed/);
  assert.equal(existsSync(failed), false);

  // A path that vanishes mid-copy (git auto-gc pruning objects) restarts it.
  const vanished = join(root, ".foundation", "sandboxes", "vanished");
  let pruned = 0;
  copySandboxEntries({
    root, requestedPath: vanished,
    plan: {
      excludes: (rel) => rel === ".foundation" || rel === "skip",
      filter: () => {
        if (pruned++) return true;
        throw Object.assign(new Error("ENOENT: no such file or directory, lstat 'objects/59'"),
          { code: "ENOENT" });
      }
    }, fail
  });
  assert.equal(readFileSync(join(vanished, "source.txt"), "utf8"), "content\n");
  assert.throws(() => copySandboxEntries({
    root, requestedPath: join(root, ".foundation", "sandboxes", "gone"),
    plan: {
      excludes: (rel) => rel === ".foundation",
      filter: () => { throw Object.assign(new Error("ENOENT: gone"), { code: "ENOENT" }); }
    }, fail
  }), /ENOENT: gone; partial copy removed/);
});

test("tracked root metadata and preexisting digests carry only existing allowed files", (t) => {
  const root = mkdtempSync(join(tmpdir(), "sandbox-copy-metadata-"));
  const destination = join(root, "destination");
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, ".foundation"));
  writeFileSync(join(root, ".foundation", "shipped.txt"), "ship\n");
  writeFileSync(join(root, "ordinary.txt"), "ordinary\n");
  copyTrackedRootMetadata(root, destination, [
    ".foundation/shipped.txt", ".workflow/missing.txt", "ordinary.txt"
  ]);
  assert.equal(readFileSync(join(destination, ".foundation", "shipped.txt"), "utf8"),
    "ship\n");
  assert.equal(existsSync(join(destination, "ordinary.txt")), false);

  writeFileSync(join(destination, "good.txt"), "good\n");
  writeFileSync(join(destination, "bad.txt"), "bad\n");
  const digests = copiedPreexistingDigests(destination, {
    "good.txt": "old", "bad.txt": "old", "missing.txt": "old"
  }, (path) => {
    if (path.endsWith("bad.txt")) throw new Error("unreadable");
    return `digest:${readFileSync(path, "utf8").trim()}`;
  });
  assert.deepEqual(digests, { "good.txt": "digest:good" });
  assert.deepEqual(copiedPreexistingDigests(destination, null, () => "digest"), {});
});

test("copy workspace state binds source and sandbox snapshots for Git and no-Git modes", (t) => {
  const root = mkdtempSync(join(tmpdir(), "sandbox-copy-state-"));
  const path = join(root, "copy");
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(path);
  writeFileSync(join(path, "pre.txt"), "pre\n");
  const calls = [];
  const input = {
    id: "change", root, path, reason: "dirty", carriesGit: true,
    preexisting: { "pre.txt": "prior" }, gitHead: () => "head",
    workspaceManifest: (workspacePath, id, includeDirty) => {
      calls.push([workspacePath, id, includeDirty]);
      return { workspacePath };
    },
    fileDigest: () => "copied-digest", directoryHash: () => "change-hash",
    changePath: () => join(root, "openspec", "changes", "change"),
    packetManifest: (packet) => ({ packet })
  };
  const carried = sandboxCopyWorkspace(input);
  assert.equal(carried.baseHead, "head");
  assert.equal(carried.git, "carried");
  assert.deepEqual(carried.sandboxPreexisting, { "pre.txt": "copied-digest" });
  assert.equal(carried.changeSourceHash, "change-hash");
  assert.equal(calls.length, 2);
  const absent = sandboxCopyWorkspace({ ...input, carriesGit: false, preexisting: {} });
  assert.equal(absent.baseHead, null);
  assert.equal(absent.git, "absent");
});

function copyRuntimeFixture(t, {
  carriesGit = false, setup = false, status = 0,
  statusOutput = "?? outside.txt\0", worktreeAddStatus = 0,
  gitBuffer = () => ({ status: 0 }),
  fileDigest = (value) => `digest:${readFileSync(value, "utf8").length}`
} = {}) {
  const root = mkdtempSync(join(tmpdir(), "sandbox-copy-runtime-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const packet = join(root, "openspec", "changes", "change");
  mkdirSync(packet, { recursive: true });
  writeFileSync(join(packet, "tasks.md"), "- [ ] task\n");
  writeFileSync(join(root, "source.txt"), "source\n");
  if (carriesGit) {
    mkdirSync(join(root, ".git", "worktrees", "outside"), { recursive: true });
    writeFileSync(join(root, ".git", "HEAD"), "ref: refs/heads/main\n");
  }
  const state = { status: "change", workspace: {
    mode: "current", path: root, preexisting: { "source.txt": "old" }
  } };
  const saved = [];
  const gitCalls = [];
  const git = (args) => {
    gitCalls.push(args);
    if (args[0] === "status")
      return { status, stdout: statusOutput, stderr: "status failed" };
    if (args[0] === "worktree" && args[1] === "add") {
      if (worktreeAddStatus === 0) mkdirSync(args[3], { recursive: true });
      return { status: worktreeAddStatus, stdout: "", stderr: "add failed" };
    }
    if (args.includes("--others")) return { status: 0, stdout: "ignored/\0" };
    if (args[0] === "ls-files")
      return { status: 0, stdout: ".git/HEAD\0openspec/changes/change/tasks.md\0source.txt\0" };
    return { status: 0, stdout: "", stderr: "" };
  };
  const runtime = createSandboxRuntime({
    root,
    policy: () => ({ sandbox: setup ? { setupCommand: "true", setupTimeoutMs: 1000 } : {} }),
    excludedWorkspaceDirs: new Set([".git", "node_modules", "ignored"]),
    sandboxCopyExcludedDirs: new Set(["node_modules", "ignored"]),
    hostAttestation: { createChallenge: () => ({}) },
    loadRuntime: () => state, saveRuntime: (value) => saved.push(structuredClone(value)),
    canonicalPath: (value) => value,
    workspaceManifest: (value) => ({ root: value }),
    directoryHash: () => "change-hash",
    fileDigest,
    changePath: () => packet,
    gitHead: () => carriesGit ? "head" : null,
    git, gitBuffer,
    porcelainStatusRecords: () => statusOutput
      ? [{ status: "??", path: "outside.txt" }]
      : [],
    selectedRepositories: () => [], cleanupRepositorySandboxes: () => {},
    cleanupAppliedSandbox: () => {}, repositoryCatalog: () => ({ drift: [] }),
    clearSnapshotCache: () => {}, validate: () => {},
    repositorySelectionIdsAt: () => [], contractFingerprint: () => "contract",
    executionFingerprint: () => "execution", taskBlocks: () => [],
    proofPath: () => join(root, "proof.json"), relevantHash: () => "hash",
    now: () => "now", fail
  });
  return { root, state, saved, gitCalls, runtime };
}

test("createSingle records isolated copies with and without carried Git metadata", (t) => {
  const noGit = copyRuntimeFixture(t);
  const first = captureConsole("log", () => noGit.runtime.createSingle("change"));
  assert.equal(noGit.state.workspace.mode, "copy");
  assert.equal(noGit.state.workspace.git, "absent");
  assert.equal(noGit.state.status, "building");
  assert.match(first.rows[0], /git: absent/);
  assert.equal(noGit.saved.length, 1);
  assert.throws(() => noGit.runtime.createSingle("change"), /sandbox already exists/);

  const carried = copyRuntimeFixture(t, { carriesGit: true, setup: true });
  const second = captureConsole("log", () => carried.runtime.createSingle("change"));
  assert.equal(carried.state.workspace.git, "carried");
  assert.equal(carried.state.workspace.baseHead, "head");
  assert.equal(existsSync(join(carried.state.workspace.path, ".git", "worktrees")), false);
  assert.equal(carried.saved.length, 2);
  assert.match(second.rows[0], /setup: ok/);
});

test("createSingle rejects archived changes and Git inspection failures", (t) => {
  const archived = copyRuntimeFixture(t);
  archived.state.status = "archived";
  assert.throws(() => archived.runtime.createSingle("change"), /already archived/);

  const failed = copyRuntimeFixture(t, { carriesGit: true, status: 128 });
  assert.throws(() => failed.runtime.createSingle("change"),
    /cannot inspect target workspace: status failed/);
});

test("createSingle creates clean worktrees and reports add failures", (t) => {
  const failed = copyRuntimeFixture(t, {
    carriesGit: true, statusOutput: "", worktreeAddStatus: 1
  });
  assert.throws(() => failed.runtime.createSingle("change"),
    /cannot create sandbox: add failed/);
  assert.equal(failed.gitCalls.some((args) => args[1] === "prune"), true);

  const clean = copyRuntimeFixture(t, { carriesGit: true, statusOutput: "" });
  const output = captureConsole("log", () => clean.runtime.createSingle("change"));
  assert.equal(clean.state.workspace.mode, "worktree");
  assert.equal(clean.state.workspace.baseHead, "head");
  assert.equal(clean.state.status, "building");
  assert.equal(readFileSync(join(clean.state.workspace.path,
    "openspec", "changes", "change", "tasks.md"), "utf8"), "- [ ] task\n");
  assert.equal(clean.saved.length, 1);
  assert.match(output.rows[0], /SANDBOX change/);
});

test("a new worktree sandbox carries another change's landed, uncommitted files", (t) => {
  // Neither file exists at HEAD.
  const f = copyRuntimeFixture(t, { carriesGit: true, statusOutput: "",
    gitBuffer: (args) => args[0] === "show" ? { status: 128, stdout: Buffer.alloc(0) } : { status: 0 },
    // Land journals record colon-free content digests.
    fileDigest: (value) => `d${readFileSync(value, "utf8").length}` });
  const landedBytes = "export const a = 1;\n";
  mkdirSync(join(f.root, "src"), { recursive: true });
  writeFileSync(join(f.root, "src", "a.js"), landedBytes);
  // A user's own edit no Land journal vouches for.
  writeFileSync(join(f.root, "src", "user.js"), "mine\n");
  const run = join(f.root, ".foundation", "transactions", "change-a", "run-1");
  mkdirSync(run, { recursive: true });
  writeFileSync(join(run, "journal.json"), JSON.stringify({
    changeId: "change-a", status: "verified", entries: [
      { path: "src/a.js", after: `d${landedBytes.length}` },
      { path: "src/stale.js", after: "d999" }
    ]
  }));
  const output = captureConsole("log", () => f.runtime.createSingle("change"));
  const sandbox = f.state.workspace.path;
  assert.equal(f.state.workspace.mode, "worktree");
  assert.equal(readFileSync(join(sandbox, "src", "a.js"), "utf8"), landedBytes);
  assert.equal(existsSync(join(sandbox, "src", "user.js")), false,
    "a user-edited target file is never carried");
  assert.equal(existsSync(join(sandbox, "src", "stale.js")), false);
  assert.deepEqual(f.state.workspace.landedCarried,
    { "src/a.js": { changeId: "change-a", digest: `d${landedBytes.length}` } });
  assert.equal(f.state.workspace.sandboxPreexisting["src/a.js"], `d${landedBytes.length}`,
    "carried bytes are not this change's surface while unchanged");
  assert.match(output.rows[0], /carried landed work: src\/a\.js \(change-a\)/);
});

test("carried landed paths leave the change's contribution only while unchanged", (t) => {
  const root = mkdtempSync(join(tmpdir(), "carried-excludes-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, "a.js"), "landed\n");
  writeFileSync(join(root, "b.js"), "landed\n");
  const identity = (path) => readFileSync(path, "utf8");
  const workspace = { path: root, landedCarried: {
    "a.js": { changeId: "change-a", digest: "landed\n" },
    "b.js": { changeId: "change-a", digest: "landed\n" }
  } };
  writeFileSync(join(root, "b.js"), "landed plus this change\n");
  assert.deepEqual(carriedLandedExcludes(workspace, identity), [":(exclude,literal)a.js"],
    "a carried file this change edited is its contribution again");
  assert.deepEqual(carriedLandedExcludes({ path: root }, identity), []);
});

// Three consumer Builds started in a worktree without node_modules and spent
// their first turns linking the checkout's install — which the guard refuses —
// before finding `npm ci`. The harness now runs that install itself.
test("without a setup command the harness installs from the workspace lockfile", () => {
  const present = (files) => (path) =>
    ["package.json", ...files].some((file) => path === `/ws/${file}`);
  // A lockfile without its manifest is not an installable project.
  assert.equal(workspaceSetupPlan({ sandbox: {}, workspace: "/ws",
    pathExists: (path) => path === "/ws/package-lock.json" }), null);
  assert.deepEqual(workspaceSetupPlan({
    sandbox: {}, workspace: "/ws", pathExists: present(["package-lock.json", "node_modules"])
  }), { command: "npm ci", source: "lockfile", lockfile: "package-lock.json" });
  assert.equal(workspaceSetupPlan({
    sandbox: {}, workspace: "/ws", pathExists: present(["pnpm-lock.yaml"])
  }).command, "pnpm install --frozen-lockfile");
  assert.equal(workspaceSetupPlan({
    sandbox: {}, workspace: "/ws", pathExists: present(["yarn.lock"])
  }).command, "yarn install --frozen-lockfile");
  assert.equal(workspaceSetupPlan({
    sandbox: {}, workspace: "/ws", pathExists: present(["bun.lockb"])
  }).command, "bun install --frozen-lockfile");
  // Detection reads the workspace, never the checkout's installed tree.
  assert.equal(workspaceSetupPlan({
    sandbox: {}, workspace: "/ws", pathExists: (path) => path === "/proj/package-lock.json"
  }), null);
  // A configured command wins; an explicit opt-out or no lockfile runs nothing.
  assert.deepEqual(workspaceSetupPlan({
    sandbox: { setupCommand: "make deps" }, workspace: "/ws",
    pathExists: present(["package-lock.json"])
  }), { command: "make deps", source: "configured" });
  assert.equal(workspaceSetupPlan({
    sandbox: { installDependencies: false }, workspace: "/ws",
    pathExists: present(["package-lock.json"])
  }), null);
  assert.equal(workspaceSetupPlan({
    sandbox: {}, workspace: "/ws", pathExists: () => false
  }), null);

  const record = {};
  const setup = runWorkspaceSetupPlan((target, command, timeoutMs, cwd) => {
    target.setup = { command, status: "failed", exitCode: 127, cwd,
      logTail: "exit 127\nsh: npm: not found" };
  }, record, { command: "npm ci", source: "lockfile", lockfile: "package-lock.json" },
  50, "/ws", null);
  assert.equal(setup, record.setup);
  assert.deepEqual(record.setup, {
    command: "npm ci", status: "failed", exitCode: 127, cwd: "/ws",
    logTail: "exit 127\nsh: npm: not found", source: "lockfile",
    lockfile: "package-lock.json"
  });
  assert.equal(sandboxSetupLine(record.setup),
    "\n  setup: failed (npm ci, detected from package-lock.json)");
  assert.equal(sandboxSetupLine({ status: "ok", command: "make deps" }), "\n  setup: ok");
  assert.equal(sandboxSetupLine(null), "");
});

// A paid dependency-upgrade Build edited package.json and the lockfile after
// setup ran `npm ci`; the check then loaded the old package, the guard refused
// the agent's relinking, and the Build stopped to ask the user.
test("a Build edit to the manifest or lockfile reruns the workspace setup before the next check", (t) => {
  const ws = mkdtempSync(join(tmpdir(), "sandbox-dependency-refresh-"));
  t.after(() => rmSync(ws, { recursive: true, force: true }));
  writeFileSync(join(ws, "package.json"), "{\"dependencies\":{\"slugkit\":\"1.0.0\"}}\n");
  writeFileSync(join(ws, "package-lock.json"), "{\"v\":1}\n");
  const runs = [];
  const runSetupCommand = (record, command, timeoutMs, cwd, label) => {
    runs.push({ command, cwd, label });
    record.setup = { command, status: "ok", exitCode: 0 };
  };
  const state = { status: "building", workspace: { path: ws } };
  const plan = workspaceSetupPlan({ sandbox: {}, workspace: ws, pathExists: existsSync });
  runWorkspaceSetupPlan(runSetupCommand, state.workspace, plan, 50, ws, null, dependencyDigest);
  const recorded = state.workspace.setup.dependencies;
  assert.match(recorded, /^sha256:[0-9a-f]{64}$/);
  let saved = 0;
  const context = {
    loadRuntime: () => state, saveRuntime: () => { saved += 1; }, policy: () => ({}),
    runSetupCommand, pathExists: existsSync, dependencyDigest
  };

  // Unchanged dependency files never repeat a valid install.
  assert.equal(refreshChangedSandboxDependencies(context, "change"), false);
  assert.equal(runs.length, 1);

  writeFileSync(join(ws, "package.json"), "{\"dependencies\":{\"slugkit\":\"2.0.0\"}}\n");
  assert.equal(refreshChangedSandboxDependencies(context, "change"), true);
  assert.deepEqual(runs[1], { command: "npm ci", cwd: ws, label: "root" });
  assert.equal(saved, 1);
  assert.equal(state.workspace.setup.source, "lockfile");
  assert.notEqual(state.workspace.setup.dependencies, recorded);
  assert.equal(state.workspace.setup.dependencies, dependencyDigest(ws));
  assert.equal(refreshChangedSandboxDependencies(context, "change"), false);

  // A lockfile edit alone is a change too.
  writeFileSync(join(ws, "package-lock.json"), "{\"v\":2}\n");
  assert.equal(refreshChangedSandboxDependencies(context, "change"), true);
  assert.equal(runs.length, 3);

  // Outside Build, without a recorded digest, or after a failed setup the
  // refresh stays out of the way; the failed record belongs to the retry route.
  writeFileSync(join(ws, "package-lock.json"), "{\"v\":3}\n");
  for (const variant of [
    { ...state, status: "proven" },
    { ...state, workspace: { ...state.workspace, setup: { command: "npm ci", status: "ok" } } },
    { ...state, workspace: { ...state.workspace, setup: { ...state.workspace.setup, status: "failed" } } }
  ]) assert.equal(refreshChangedSandboxDependencies(context, "change", variant), false);
  assert.equal(runs.length, 3);
});

test("grounding that cites an untracked investigation record never blocks the sandbox or asks for a commit", (t) => {
  const root = mkdtempSync(join(tmpdir(), "sandbox-grounding-investigation-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const packet = join(root, "openspec", "changes", "change");
  mkdirSync(packet, { recursive: true });
  mkdirSync(join(root, "openspec", "investigations"), { recursive: true });
  writeFileSync(join(root, "openspec", "investigations", "retry.report.md"), "finding\n");
  writeFileSync(join(root, "notes.md"), "untracked note\n");
  const context = {
    changePath: () => packet,
    pathExists: existsSync,
    readText: readFileSync,
    selectedRepositories: () => [{ id: "root", path: root, baseHead: "head" }],
    fileDigest: () => "digest",
    gitBuffer: () => ({ status: 128 }),
    fail
  };
  const cite = (path) => writeFileSync(join(packet, "grounding.yaml"), JSON.stringify({ readSet: [{
    repository: "root", path, sha256: "digest"
  }] }));
  cite("openspec/investigations/retry.report.md");
  assert.doesNotThrow(() => assertSandboxGroundingPortable(context, "change", { groundingRequired: true }),
    "a digest-pinned investigation record is portable untracked evidence");
  cite("notes.md");
  assert.throws(() => assertSandboxGroundingPortable(context, "change", { groundingRequired: true }),
    (error) => /not sandbox-portable/.test(error.message) && !/commit/i.test(error.message) &&
      /openspec\/changes\/change\//.test(error.message),
    "other untracked sources name the packet route, never a commit");
});
