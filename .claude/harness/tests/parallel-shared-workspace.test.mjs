// execution.parallelSharedWorkspace: path-scoped tasks of one repository are
// planned into one wave, hold leases at once, and release without claiming
// each other's files; off (the default), they keep running one at a time.
import assert from "node:assert/strict";
import test from "node:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createAgentPlanner, enrichAgentTasks, groupAgentTasks } from "../runtime/workflow/authority/agent-planning.mjs";
import { createLeaseRuntime, leaseHoldsWorkspace } from "../runtime/workflow/authority/lease-runtime.mjs";
import { conflictKeysOverlap } from "../runtime/core/graph-execution.mjs";
import { agentPlannerDeps } from "./fixtures/runtime-deps.mjs";

// The real planner (its own conflict predicate) under a given policy.
function planGroups(t, tasks, parallelSharedWorkspace) {
  const changePath = mkdtempSync(join(tmpdir(), "parallel-plan-"));
  t.after(() => rmSync(changePath, { recursive: true, force: true }));
  writeFileSync(join(changePath, "tasks.md"), "# Tasks\n");
  const planner = createAgentPlanner(agentPlannerDeps({
    root: changePath, plans: changePath, runtime: join(changePath, "absent-runtime"), schemaVersion: 3,
    validate: () => {}, loadRuntime: () => ({ revision: 0, contractRevision: 0 }),
    policy: () => ({ execution: { maxParallelAgents: 3, parallelSharedWorkspace },
      models: { fast: { family: "haiku" }, standard: { family: "sonnet" }, deep: { family: "opus" } } }),
    selectedRepositories: () => [{ id: "root", mode: "write", workspacePath: "." }],
    safeSelectedRepositories: () => null, taskBlocks: () => tasks, taskMetadata: (task) => task,
    activeChangePath: () => changePath, evidence: () => ({ claims: [] }), relevantHash: () => "hash",
    contractFingerprint: () => "fingerprint", stableHash: (value) => JSON.stringify(value).length.toString(16),
    now: () => "now", readJson: () => ({}), writeJson: () => {}, recordInstructionManifest: null,
    recordScheduler: () => {}, modelForTask: () => ({ tier: "standard", family: "sonnet" }),
    fail: (message) => { throw new Error(message); }
  }));
  return planner.planValue("c1");
}

const plannerTask = (id, paths) => ({ id, done: false, repository: "root", dependsOn: [], resources: [], paths,
  kind: "code", text: id, requestedModel: null });

test("agents plan through the real planner: opted in shares the wave, default and overlap serialize", (t) => {
  const disjoint = [plannerTask("T001", ["src/a.mjs"]), plannerTask("T002", ["src/b.mjs"])];
  const shared = planGroups(t, disjoint, true);
  assert.deepEqual(shared.groups, [["T001", "T002"]]);
  assert.equal(shared.recommendedExecution === "single-agent", false, "two ready tasks dispatch as a group");
  assert.deepEqual(planGroups(t, disjoint, false).groups, [["T001"], ["T002"]]);
  assert.deepEqual(planGroups(t, [plannerTask("T001", ["src/a.mjs"]), plannerTask("T002", ["src/a.mjs"])], true).groups,
    [["T001"], ["T002"]]);
});

const task = (id, paths) => ({ id, repository: "root", dependsOn: [], resources: [], paths, claims: [`claim-${id}`], done: false });
const policy = (parallelSharedWorkspace) => ({ execution: { maxParallelAgents: 8, parallelSharedWorkspace } });
const conflict = (left, right) => left.resources.some((resource) => right.resources.includes(resource)) ||
  left.leaseKeys.some((key) => right.leaseKeys.some((held) => conflictKeysOverlap(key, held)));

function waves(tasks, parallel) {
  const { tasks: enriched, completed } = enrichAgentTasks({ modelForTask: () => ({ tier: "standard" }), fail: (message) => { throw new Error(message); } },
    "change", tasks, [{ id: "root" }], policy(parallel));
  return { enriched, groups: groupAgentTasks(enriched, completed, 8, conflict, (message) => { throw new Error(message); }) };
}

test("opted in, path-scoped tasks with disjoint paths share the first wave", () => {
  const { enriched, groups } = waves([task("T001", ["src/a.mjs"]), task("T002", ["src/b.mjs"])], true);
  assert.deepEqual(groups, [["T001", "T002"]]);
  assert.deepEqual(enriched[0].resources, [], "no whole-workspace resource");
  assert.equal(enriched[0].sharesWorkspace, true);
});

test("by default the workspace is one resource and tasks run one at a time", () => {
  const { enriched, groups } = waves([task("T001", ["src/a.mjs"]), task("T002", ["src/b.mjs"])], false);
  assert.deepEqual(groups, [["T001"], ["T002"]]);
  assert.deepEqual(enriched[0].resources, ["workspace:root"]);
});

test("overlapping paths or a repository-wide task still serialize when opted in", () => {
  assert.deepEqual(waves([task("T001", ["src/a.mjs"]), task("T002", ["src/a.mjs"])], true).groups, [["T001"], ["T002"]]);
  const wide = waves([task("T001", ["src/a.mjs"]), task("T002", [])], true);
  assert.deepEqual(wide.groups, [["T001"], ["T002"]]);
  assert.deepEqual(wide.enriched[1].resources, ["workspace:root"]);
});

// The real lease runtime over a temporary lease store and a mutable surface.
function leaseRuntime(t, tasks, parallel) {
  const leases = mkdtempSync(join(tmpdir(), "parallel-leases-"));
  t.after(() => rmSync(leases, { recursive: true, force: true }));
  const { enriched } = waves(tasks, parallel);
  const surface = new Map();
  const plan = { dispatchable: true, tasks: enriched, graphRevision: "g", graphIdentity: "gi", planDigest: "p",
    contractRevision: 1, workspaceHash: "w", graph: { nodes: [] } };
  const runtime = createLeaseRuntime({
    leases, stableHash: (value) => JSON.stringify(value).replace(/[^a-z0-9]/gi, "").slice(-40), agentPlanValue: () => plan,
    policy: () => ({ execution: { leaseMinutes: 45 } }),
    readJson: (path, fallback = null) => { try { return JSON.parse(readFileSync(path, "utf8")); } catch { return fallback; } },
    writeJson: (path, value) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, JSON.stringify(value)); },
    now: () => new Date().toISOString(), observedTaskSurface: () => [...surface].map(([path, identity]) => ({ path, identity })),
    fail: (message) => { throw new Error(message); }
  });
  return { runtime, surface };
}

const acquire = (runtime, taskId) => runtime.acquire("change", taskId, { owner: `agent-${taskId}` }, { quiet: true });

test("real leases: disjoint path-scoped tasks hold leases at once; overlap or the default waits", (t) => {
  const shared = leaseRuntime(t, [task("T001", ["src/a.mjs"]), task("T002", ["src/b.mjs"]), task("T003", ["src/a.mjs"])], true);
  assert.equal(acquire(shared.runtime, "T001").taskId, "T001");
  assert.equal(acquire(shared.runtime, "T002").taskId, "T002", "a disjoint task is granted beside T001");
  assert.throws(() => acquire(shared.runtime, "T003"), /conflicts/, "an overlapping path waits");
  const serial = leaseRuntime(t, [task("T001", ["src/a.mjs"]), task("T002", ["src/b.mjs"])], false);
  acquire(serial.runtime, "T001");
  assert.throws(() => acquire(serial.runtime, "T002"), /conflicts/, "by default the workspace is held");
  assert.equal(leaseHoldsWorkspace({ taskId: "legacy" }), true, "leases from before always held their workspace");
});

test("real release leaves a concurrent task's file to it instead of refusing", (t) => {
  const shared = leaseRuntime(t, [task("T001", ["src/a.mjs"]), task("T002", ["src/b.mjs"])], true);
  acquire(shared.runtime, "T001");
  acquire(shared.runtime, "T002");
  shared.surface.set("src/a.mjs", "new").set("src/b.mjs", "new");
  assert.deepEqual(shared.runtime.release("change", "T001", { owner: "agent-T001" }, { quiet: true }).observedWrites, ["src/a.mjs"]);
  // T001 has released, so its file is now ordinary out-of-scope bookkeeping for T002.
  assert.ok(shared.runtime.release("change", "T002", { owner: "agent-T002" }, { quiet: true }).observedWrites.includes("src/b.mjs"));
});
