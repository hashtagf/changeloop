// A lane that passed in this change on the same declared files is reused, not
// rerun; anything else (a failure, another change, --full, no paths, reuse
// off, a changed file) runs the lane for real.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { createQualityRuntime } from "../runtime/quality/quality-runtime.mjs";
import { laneSkip } from "../runtime/quality/lane-skip.mjs";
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
  assert.equal(reusedLane({ ...args, capability: "dependency-vulnerabilities", status: pass }), null,
    "a lane judged against an outside database runs again");
  const touched = { ...pass, touched: true };
  assert.equal(reusedLane({ ...args, capability: "dependency-vulnerabilities", status: touched }).assurance, "reused",
    "a touched self-check's result is reused");
  assert.equal(reusedLane({ ...args, status: touched }).durationMs, 0);
  assert.equal(reusedLane({ ...args, status: { ...touched, status: "fail" } }), null);
  assert.equal(laneInputDigest({ path: "/x", key: "test", provider: { paths: ["a/**"] }, listFiles: () => null }), null);
  assert.equal(laneInputDigest({ path: "/x", key: "test", provider: {} }), null);
});

test("the touched digest covers adapter, baseline, policy and changed files; none changes the legacy digest", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "lane-digest-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, "a.js"), "1");
  const base = { path: dir, key: "lint", provider: { kind: "builtin" }, changedFiles: ["a.js"],
    extra: { adapterVersion: "1/1", baselineDigest: "b", policyDigest: "p" } };
  const digest = laneInputDigest(base);
  assert.match(digest, /^[0-9a-f]{64}$/);
  assert.equal(laneInputDigest(base), digest);
  for (const extra of [{ adapterVersion: "2/1" }, { baselineDigest: "c" }, { policyDigest: "q" }])
    assert.notEqual(laneInputDigest({ ...base, extra: { ...base.extra, ...extra } }), digest);
  writeFileSync(join(dir, "a.js"), "2");
  assert.notEqual(laneInputDigest(base), digest, "a changed file changes the digest");
  assert.equal(laneInputDigest({ ...base, extra: null }), null, "no opt-in, no paths: no digest");
  const declared = { path: dir, key: "test", provider: { paths: ["*.js"] }, listFiles: () => ["a.js"] };
  assert.equal(laneInputDigest(declared), laneInputDigest({ ...declared, changedFiles: ["x"] }),
    "without extra a declared-paths digest is unchanged");
});

const builtin = { kind: "builtin", adapter: "file-size", isolation: "read-only" };
const configureLint = (value, provider = builtin, extra = {}) => {
  const config = value.runtime.draft();
  config.repositories[0].profiles = [];
  config.repositories[0].providers = { "file-size": provider };
  Object.assign(config, extra);
  writeFileSync(join(value.root, "quality", "foundation-quality.json"), `${JSON.stringify(config, null, 2)}\n`);
};
// A recorded baseline makes the findings lane a full pass (without one it is reduced and runs again).
const recordBaseline = (value) => {
  value.runtime.run({ change: "change", reportOnly: true });
  mkdirSync(join(value.root, "quality", "baselines", "root"), { recursive: true });
  writeFileSync(join(value.root, "quality", "baselines", "root", "file-size-v1.json"),
    readFileSync(join(value.root, ".foundation/quality/results/root/file-size.json")));
};
const sizeLane = (summary) => summary.lanes.find((row) => row.capability === "file-size");

test("a touched self-check lets Prove reuse a built-in lane; a baseline or file change runs it", (t) => {
  withoutChangeEnv(t);
  const value = project(t);
  mkdirSync(join(value.root, "quality"), { recursive: true });
  configureLint(value);
  recordBaseline(value);
  const touched = value.runtime.run({ change: "change", touched: true, reportOnly: true });
  assert.equal(sizeLane(touched).assurance, "full", JSON.stringify(touched));
  const status = JSON.parse(readFileSync(join(value.root, ".foundation/quality/results/root/file-size.status.json"), "utf8"));
  assert.equal(status.touched, true);
  assert.deepEqual(Object.keys(status.history.at(-1)).filter((key) => ["status", "durationMs", "inputDigest", "at"].includes(key)).sort(),
    ["at", "durationMs", "inputDigest", "status"]);
  assert.match(status.inputDigest, /^[0-9a-f]{64}$/);
  const prove = sizeLane(value.runtime.run({ change: "change" }));
  assert.equal(prove.assurance, "reused");
  assert.equal(prove.durationMs, 0);
  assert.equal(prove.status, "pass", "same verdict as the run it reuses");
  const baselineFile = join(value.root, "quality", "baselines", "root", "file-size-v1.json");
  writeFileSync(baselineFile, `${readFileSync(baselineFile, "utf8")}\n`);
  assert.notEqual(sizeLane(value.runtime.run({ change: "change" })).assurance, "reused", "a changed baseline runs the lane");
});

test("without a touched self-check a built-in lane that declares no paths always runs", (t) => {
  withoutChangeEnv(t);
  const value = project(t);
  mkdirSync(join(value.root, "quality"), { recursive: true });
  configureLint(value);
  recordBaseline(value);
  value.runtime.run({ change: "change" });
  assert.equal(sizeLane(value.runtime.run({ change: "change" })).assurance, "full");
});

test("--touched runs findings and affected tests only, keeps the summary, and needs a change", (t) => {
  withoutChangeEnv(t);
  const value = project(t);
  mkdirSync(join(value.root, "quality"), { recursive: true });
  const config = value.runtime.draft();
  config.repositories[0].profiles = [];
  config.repositories[0].providers = { "file-size": builtin,
    "test:api": { kind: "command", command: [process.execPath, "-e", "0"], isolation: "read-only" } };
  writeFileSync(join(value.root, "quality", "foundation-quality.json"), JSON.stringify(config));
  assert.throws(() => value.runtime.run({ touched: true }), /requires --change/);
  const summary = value.runtime.run({ change: "change", touched: true });
  assert.deepEqual(summary.lanes.map((lane) => lane.capability), ["file-size"], "a test lane without affected is skipped");
  assert.equal(existsSync(join(value.root, ".foundation/quality/results/summary.json")), false);
});

test("an affected test lane without paths is reused after a touched self-check on the same changed files", (t) => {
  withoutChangeEnv(t);
  const value = project(t);
  value.configure({ affected: [process.execPath, join(tmpdir(), "x-never")] });
  const config = JSON.parse(readFileSync(join(value.root, "quality", "foundation-quality.json"), "utf8"));
  const lane = config.repositories[0].providers["test:api"];
  lane.affected = lane.command;
  writeFileSync(join(value.root, "quality", "foundation-quality.json"), JSON.stringify(config));
  const touched = value.runtime.run({ change: "change", touched: true });
  assert.equal(value.lane(touched).assurance, "full", JSON.stringify(touched));
  assert.equal(value.runs(), 1);
  assert.equal(value.lane(value.runtime.run({ change: "change" })).assurance, "reused");
  assert.equal(value.runs(), 1, "Prove did not run the tests again");
  writeFileSync(join(value.root, "api", "a.js"), "export const a = 9;\n");
  assert.equal(value.lane(value.runtime.run({ change: "change" })).assurance, "full", "a changed file runs it");
});

test("a built-in lane that declares paths is reused until something its verdict depends on changes", (t) => {
  withoutChangeEnv(t);
  const value = project(t);
  mkdirSync(join(value.root, "quality"), { recursive: true });
  const scoped = { ...builtin, paths: ["api/**"] };
  configureLint(value, scoped);
  recordBaseline(value);
  const assurance = () => sizeLane(value.runtime.run({ change: "change" })).assurance;
  assert.equal(assurance(), "full");
  assert.equal(assurance(), "reused", "same files, baseline, and policy");
  writeFileSync(join(value.root, "web", "x.js"), "export const x = 3;\n");
  assert.equal(assurance(), "reused", "a file outside its paths");
  writeFileSync(join(value.root, "api", "a.js"), "export const a = 3;\n");
  assert.equal(assurance(), "full", "a file it reads");
  const baselineFile = join(value.root, "quality", "baselines", "root", "file-size-v1.json");
  writeFileSync(baselineFile, `${readFileSync(baselineFile, "utf8")}\n`);
  assert.equal(assurance(), "full", "its baseline");
  const { policy } = value.runtime.draft();
  configureLint(value, scoped, { policy: { ...policy, crap: { ...policy.crap, warning: 19 } } });
  assert.equal(assurance(), "full", "the quality policy");
  assert.equal(assurance(), "reused");
  assert.equal(sizeLane(value.runtime.run({ change: "change", full: true })).assurance, "full", "--full always runs");
});

test("a structured lane runs again when the change's base or changed files move", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "lane-skip-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  spawnSync("git", ["init", "-q"], { cwd: dir });
  writeFileSync(join(dir, "a.js"), "1");
  const statusPath = join(dir, "status.json");
  const skip = ({ baseHead = "b1", files = ["a.js"], exceptions = [] } = {}) => laneSkip({ activeChange: "c", full: false,
    repository: { id: "root", path: dir, baseHead }, repositoryConfig: {}, key: "crap", capability: "crap",
    provider: { kind: "builtin", paths: ["*.js"] }, changed: new Map([["root", new Set(files)]]), statusPath, exceptions });
  writeFileSync(statusPath, JSON.stringify({ status: "pass", assurance: "full", change: "c", inputDigest: skip().inputDigest }));
  assert.equal(skip().skipped.assurance, "reused");
  assert.equal(skip({ baseHead: "b2" }).skipped, null);
  assert.equal(skip({ files: ["a.js", "b.js"] }).skipped, null);
  assert.equal(skip({ exceptions: [{ id: "x" }] }).skipped, null);
});
