// A lane that passed in this change on the same declared files is reused, not
// rerun; anything else (a failure, another change, --full, no paths, reuse
// off, a changed file) runs the lane for real.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { createQualityRuntime } from "../runtime/quality/quality-runtime.mjs";
import { laneInputDigest, reusedLane } from "../runtime/quality/lane-reuse.mjs";

function project(t) {
  const root = mkdtempSync(join(tmpdir(), "lane-reuse-"));
  const outside = mkdtempSync(join(tmpdir(), "lane-reuse-runs-"));
  t.after(() => {
    rmSync(root, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  });
  for (const dir of ["openspec", "api", "web"]) mkdirSync(join(root, dir), { recursive: true });
  writeFileSync(join(root, "openspec", "config.yaml"), "schema: spec-driven\n");
  writeFileSync(join(root, "api", "a.js"), "export const a = 1;\n");
  writeFileSync(join(root, "web", "x.js"), "export const x = 1;\n");
  // Each real run of the lane appends one line here.
  const counter = join(outside, "runs");
  const lane = join(outside, "lane.mjs");
  writeFileSync(lane, `import { appendFileSync } from "node:fs";\nappendFileSync(${JSON.stringify(counter)}, "run\\n");\n` +
    "process.exit(process.env.LANE_FAIL === '1' ? 1 : 0);\n");
  spawnSync("git", ["init", "-q"], { cwd: root });
  const writeJson = (path, value) => {
    mkdirSync(resolve(path, ".."), { recursive: true });
    writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
  };
  const repository = { id: "root", path: root, relativePath: "." };
  const runtime = createQualityRuntime({
    root, repositoryCatalog: () => ({ repositories: [repository] }),
    selectedRepositories: () => [{ ...repository, workspacePath: root }],
    canonicalChangedSurface: () => [{ repositoryId: "root", path: "api/a.js" }, { repositoryId: "root", path: "web/x.js" }],
    declaredSurfaceMatcher: () => () => true, loadRuntime: () => ({ id: "change" }),
    git: (args, cwd = root) => spawnSync("git", args, { cwd, encoding: "utf8" }), gitHead: () => "abc",
    readJson: (path) => JSON.parse(readFileSync(path, "utf8")), writeJson, pathInside: () => true,
    fail: (message) => { throw new Error(message); }, log: () => {}
  });
  const configure = (provider, extra = {}) => {
    const config = runtime.draft();
    config.repositories[0].profiles = [];
    config.repositories[0].providers = { "test:api": { kind: "command", command: [process.execPath, lane],
      isolation: "read-only", ...provider } };
    Object.assign(config.repositories[0], extra);
    writeJson(join(root, "quality", "foundation-quality.json"), config);
  };
  const runs = () => {
    try { return readFileSync(counter, "utf8").split("\n").filter(Boolean).length; }
    catch (error) { if (error.code === "ENOENT") return 0; throw error; }
  };
  const lane_ = (summary) => summary.lanes.find((row) => row.capability === "test");
  return { root, runtime, configure, runs, lane: lane_ };
}

function withoutChangeEnv(t) {
  const saved = process.env.FOUNDATION_CHANGE_ID;
  delete process.env.FOUNDATION_CHANGE_ID;
  t.after(() => { if (saved !== undefined) process.env.FOUNDATION_CHANGE_ID = saved; });
}

test("a lane that passed in this change on the same declared files is reused", (t) => {
  withoutChangeEnv(t);
  const value = project(t);
  value.configure({ paths: ["api/**"] });
  const first = value.lane(value.runtime.run({ change: "change" }));
  assert.equal(first.assurance, "full", JSON.stringify(first));
  assert.equal(value.runs(), 1);
  writeFileSync(join(value.root, "web", "x.js"), "export const x = 2;\n");
  const second = value.lane(value.runtime.run({ change: "change" }));
  assert.equal(second.status, "pass");
  assert.equal(second.assurance, "reused");
  assert.ok(second.reusedFrom);
  assert.equal(value.runs(), 1, "the lane's command did not run again");
});

test("a changed declared file runs the lane and records the new digest", (t) => {
  withoutChangeEnv(t);
  const value = project(t);
  value.configure({ paths: ["api/**"] });
  value.runtime.run({ change: "change" });
  writeFileSync(join(value.root, "api", "a.js"), "export const a = 2;\n");
  assert.equal(value.lane(value.runtime.run({ change: "change" })).assurance, "full");
  assert.equal(value.runs(), 2);
  assert.equal(value.lane(value.runtime.run({ change: "change" })).assurance, "reused");
});

test("a failure, --full, another change, no paths, or reuse off always runs", (t) => {
  withoutChangeEnv(t);
  const value = project(t);
  value.configure({ paths: ["api/**"] });
  process.env.LANE_FAIL = "1";
  t.after(() => { delete process.env.LANE_FAIL; });
  assert.equal(value.lane(value.runtime.run({ change: "change" })).status, "fail");
  assert.equal(value.lane(value.runtime.run({ change: "change" })).status, "fail", "a failure is never reused");
  assert.equal(value.runs(), 2);
  delete process.env.LANE_FAIL;
  value.runtime.run({ change: "change" });
  assert.equal(value.lane(value.runtime.run({ change: "change", full: true })).assurance, "full");
  assert.equal(value.lane(value.runtime.run({ change: "other" })).assurance, "full", "another change runs");
  value.configure({ paths: ["api/**"] }, { reuse: false });
  value.runtime.run({ change: "change" });
  assert.equal(value.lane(value.runtime.run({ change: "change" })).assurance, "full", "reuse off runs");
  value.configure({});
  value.runtime.run({ change: "change" });
  assert.equal(value.lane(value.runtime.run({ change: "change" })).assurance, "full", "no paths runs");
});

test("reuse needs a matching pass by the same change and a digest", () => {
  const pass = { status: "pass", assurance: "full", change: "c", inputDigest: "d", at: "t" };
  const args = { change: "c", inputDigest: "d", repository: "root", capability: "test" };
  assert.equal(reusedLane({ ...args, status: pass }).assurance, "reused");
  assert.equal(reusedLane({ ...args, status: { ...pass, inputDigest: "e" } }), null);
  assert.equal(reusedLane({ ...args, status: { ...pass, change: undefined } }), null);
  assert.equal(reusedLane({ ...args, inputDigest: null, status: pass }), null);
  assert.equal(reusedLane({ ...args, status: { ...pass, assurance: "reduced" } }), null, "a reduced pass runs again");
  assert.equal(reusedLane({ ...args, status: pass, provider: { protocol: "foundation-findings-v1" } }), null,
    "a structured result is measured on the current workspace");
  assert.equal(reusedLane({ ...args, status: pass, provider: { kind: "builtin" } }), null,
    "a built-in adapter's result feeds ratchets and is measured again");
  assert.equal(laneInputDigest({ path: "/x", key: "test", provider: { paths: ["a/**"] }, listFiles: () => null }), null);
  assert.equal(laneInputDigest({ path: "/x", key: "test", provider: {} }), null);
});
