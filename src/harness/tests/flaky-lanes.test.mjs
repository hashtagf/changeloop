// A lane that fails on a workspace it already passed on runs once more:
// a passing rerun is a pass labeled flaky (recorded), a failing one a failure
// noting the earlier pass. A failure on a new workspace runs once.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { createQualityRuntime } from "../runtime/quality/quality-runtime.mjs";
import { FLAKY_LOG_RELATIVE, passOnWorkspace, settleNondeterministic } from "../runtime/quality/flaky-lanes.mjs";

// `script` decides each run's exit from the run number (1-based) it reads.
function project(t, head = () => "abc") {
  const root = mkdtempSync(join(tmpdir(), "flaky-lanes-"));
  const outside = mkdtempSync(join(tmpdir(), "flaky-lanes-runs-"));
  t.after(() => {
    rmSync(root, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  });
  mkdirSync(join(root, "openspec"), { recursive: true });
  writeFileSync(join(root, "openspec", "config.yaml"), "schema: spec-driven\n");
  writeFileSync(join(root, "src.js"), "export const a = 1;\n");
  const counter = join(outside, "runs");
  const lane = join(outside, "lane.mjs");
  const plan = join(outside, "plan.json");
  writeFileSync(lane, "import { appendFileSync, readFileSync } from \"node:fs\";\n" +
    `appendFileSync(${JSON.stringify(counter)}, "run\\n");\n` +
    `const runs = readFileSync(${JSON.stringify(counter)}, "utf8").split("\\n").filter(Boolean).length;\n` +
    `const failing = JSON.parse(readFileSync(${JSON.stringify(plan)}, "utf8"));\n` +
    "process.exit(failing.includes(runs) ? 1 : 0);\n");
  const writeJson = (path, value) => {
    mkdirSync(resolve(path, ".."), { recursive: true });
    writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
  };
  const repository = { id: "root", path: root, relativePath: "." };
  const runtime = createQualityRuntime({
    root, repositoryCatalog: () => ({ repositories: [repository] }),
    selectedRepositories: () => [{ ...repository, workspacePath: root }],
    canonicalChangedSurface: () => [{ repositoryId: "root", path: "src.js" }],
    declaredSurfaceMatcher: () => () => true, loadRuntime: () => ({ id: "change" }),
    git: (args, cwd = root) => spawnSync("git", args, { cwd, encoding: "utf8" }), gitHead: head,
    readJson: (path) => JSON.parse(readFileSync(path, "utf8")), writeJson, pathInside: () => true,
    fail: (message) => { throw new Error(message); }, log: () => {}
  });
  const config = runtime.draft();
  config.repositories[0].profiles = [];
  config.repositories[0].providers = { test: { kind: "command", command: [process.execPath, lane], isolation: "read-only" } };
  writeJson(join(root, "quality", "foundation-quality.json"), config);
  const runs = () => {
    try { return readFileSync(counter, "utf8").split("\n").filter(Boolean).length; }
    catch (error) { if (error.code === "ENOENT") return 0; throw error; }
  };
  const failOn = (numbers) => writeFileSync(plan, JSON.stringify(numbers));
  const run = () => runtime.run({}).lanes.find((row) => row.capability === "test");
  return { root, runs, failOn, run };
}

test("a failure on a workspace the lane passed on reruns once and a passing rerun is flaky", (t) => {
  const value = project(t);
  value.failOn([2]);
  assert.equal(value.run().status, "pass");
  const lane = value.run();
  assert.equal(value.runs(), 3, "the failing run was followed by one rerun");
  assert.equal(lane.status, "pass");
  assert.equal(lane.flaky.firstStatus, "fail");
  assert.equal(lane.flaky.rerunStatus, "pass");
  const rows = readFileSync(join(value.root, FLAKY_LOG_RELATIVE), "utf8").trim().split("\n").map((line) => JSON.parse(line));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].lane, "test");
  const history = JSON.parse(readFileSync(join(value.root, ".foundation", "quality", "results", "root", "test.status.json"), "utf8")).history;
  assert.deepEqual(history.map((entry) => entry.status), ["pass", "fail", "pass"],
    "the failed first run stays in history, so readiness sees the instability");
  assert.equal(history[1].flaky, true);
});

test("failing twice on a workspace the lane passed on stays a failure with the earlier pass", (t) => {
  const value = project(t);
  value.failOn([2, 3]);
  value.run();
  const lane = value.run();
  assert.equal(lane.status, "fail");
  assert.ok(lane.nondeterministic.passedAt);
  assert.equal(value.runs(), 3);
});

test("a failure on a workspace the lane never passed on runs once", (t) => {
  let head = 0;
  const value = project(t, () => `head-${head++}`);
  value.failOn([2, 3]);
  value.run();
  assert.equal(value.run().status, "fail");
  assert.equal(value.runs(), 2, "no rerun on new code");
});

test("only a pass on the exact workspace counts", () => {
  const history = [{ status: "pass", workspaceDigest: "a", at: "1" }, { status: "fail", workspaceDigest: "b", at: "2" }];
  assert.equal(passOnWorkspace(history, "a").at, "1");
  assert.equal(passOnWorkspace(history, "b"), null);
  assert.equal(passOnWorkspace(history, null), null);
  const first = { status: "pass" };
  assert.equal(settleNondeterministic(first, () => { throw new Error("not rerun"); },
    { history, workspaceDigest: "a", root: "/x", repository: "root", lane: "test" }), first);
});
