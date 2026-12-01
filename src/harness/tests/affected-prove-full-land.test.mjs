// Inside a change, a test lane that declares `affected` runs its affected
// command (Prove rounds stay short); --full and the gate before Land run the
// whole suite, once per content, and a failure stops Land before it applies.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import test from "node:test";
import { createQualityRuntime } from "../runtime/quality/quality-runtime.mjs";
import { createQualityGates, landAfterFullGate } from "../runtime/quality/quality-preflight.mjs";

delete process.env.FOUNDATION_CHANGE_ID;
const write = (path, value) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof value === "string" ? value : `${JSON.stringify(value, null, 2)}\n`);
};
const POLICY = JSON.parse(readFileSync(new URL("../../../quality/foundation-quality.json", import.meta.url), "utf8")).policy;
const config = (providers) => ({ version: 1, policy: POLICY, exceptions: [],
  repositories: [{ id: "root", profiles: [], include: ["**/*"], exclude: [], providers }] });

function project(t, test) {
  const root = mkdtempSync(join(tmpdir(), "affected-prove-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  write(join(root, "openspec/config.yaml"), "schema: spec-driven\n");
  write(join(root, "quality/foundation-quality.json"), config({ test }));
  const repository = { id: "root", path: root, relativePath: "." };
  const runtime = createQualityRuntime({
    root, repositoryCatalog: () => ({ repositories: [repository] }),
    selectedRepositories: () => [{ ...repository, workspacePath: root }],
    canonicalChangedSurface: () => [{ repositoryId: "root", path: "src/a.js" }], declaredSurfaceMatcher: () => () => true,
    loadRuntime: () => ({ id: "a", impact: "low", workspace: null }),
    git: (args, cwd = root) => spawnSync("git", args, { cwd, encoding: "utf8" }), gitHead: () => "abc",
    readJson: (path) => JSON.parse(readFileSync(path, "utf8")), writeJson: write,
    pathInside: (parent, candidate) => !relative(resolve(parent), resolve(candidate)).startsWith(".."),
    fail: (message) => { throw new Error(message); }, log: () => {}
  });
  return { root, runtime };
}
const record = (root, label) => ["node", "-e", `require("fs").appendFileSync(${JSON.stringify(join(root, "ran.txt"))}, "${label}\\n")`];
const ran = (root) => readFileSync(join(root, "ran.txt"), "utf8").trim().split("\n");

test("inside a change, a lane that declares affected runs its affected command under test:affected", (t) => {
  const { root, runtime } = project(t, {});
  write(join(root, "quality/foundation-quality.json"), config({ test: { kind: "command", command: record(root, "full"), affected: record(root, "affected") } }));
  const summary = runtime.run({ change: "a", capability: "test", reportOnly: true });
  assert.deepEqual(ran(root), ["affected"]);
  assert.equal(summary.lanes[0].lane, "test:affected");
});

test("--full, or no change, runs the whole suite", (t) => {
  const { root, runtime } = project(t, {});
  write(join(root, "quality/foundation-quality.json"), config({ test: { kind: "command", command: record(root, "full"), affected: record(root, "affected") } }));
  runtime.run({ change: "a", capability: "test", full: true, reportOnly: true });
  runtime.run({ capability: "test", reportOnly: true });
  assert.deepEqual(ran(root), ["full", "full"]);
});

test("a lane without affected runs its full command inside a change", (t) => {
  const { root, runtime } = project(t, {});
  write(join(root, "quality/foundation-quality.json"), config({ test: { kind: "command", command: record(root, "full") } }));
  runtime.run({ change: "a", capability: "test", reportOnly: true });
  assert.deepEqual(ran(root), ["full"]);
});

function gateWorld(t, { declares = true, status = "pass" } = {}) {
  const root = mkdtempSync(join(tmpdir(), "land-gate-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  write(join(root, "quality/foundation-quality.json"), config({ test: { kind: "command", command: ["npm", "test"],
    ...(declares ? { affected: ["npm", "run", "test:affected"] } : {}) } }));
  const state = { hash: "content-1", status, runs: [] };
  const { landFullGate: gate } = createQualityGates({ root, loadRuntime: () => ({ workspace: null }), contentHash: () => state.hash,
    logs: join(root, ".foundation/logs"),
    run: (options) => {
      state.runs.push(options);
      if (state.status === "empty") return null;
      return { lanes: [{ repository: "root", capability: "test", status: state.status, durationMs: 150000,
        ...(state.status === "unavailable" ? { reason: "executable not found: make" } : {}),
        ...(state.status === "fail" ? { reason: "provider exited 1", stderr: "failed suites:\n  ✗ lint ratchet\n" } : {}) }] };
    } });
  return { gate, state };
}

test("a failing full suite before Land is a repair naming the suite, and Land does not run", (t) => {
  const { gate, state } = gateWorld(t, { status: "fail" });
  let landed = false;
  assert.throws(() => landAfterFullGate("a", gate, () => { landed = true; }),
    /full test gate failed before Land: root\/test: provider exited 1 — ✗ lint ratchet; .*resume advance --through archived/);
  assert.equal(landed, false);
  assert.deepEqual(state.runs, [{ change: "a", capability: "test", full: true, reportOnly: true }]);
});

test("a passing full suite lets Land run, once per content", (t) => {
  const { gate, state } = gateWorld(t);
  let lands = 0;
  landAfterFullGate("a", gate, () => { lands += 1; });
  landAfterFullGate("a", gate, () => { lands += 1; });
  assert.equal(lands, 2);
  assert.equal(state.runs.length, 1, "the same content does not run the suite again");
  state.hash = "content-2";
  landAfterFullGate("a", gate, () => { lands += 1; });
  assert.equal(state.runs.length, 2, "new content runs it again");
});

test("a full suite that could not run, or left no result, stops Land and is not remembered", (t) => {
  for (const status of ["unavailable", "empty"]) {
    const { gate, state } = gateWorld(t, { status });
    let landed = false;
    assert.throws(() => landAfterFullGate("a", gate, () => { landed = true; }),
      status === "empty" ? /the full test lane produced no result/ : /root\/test: full suite did not run \(unavailable: executable not found: make\)/);
    assert.equal(landed, false);
    assert.throws(() => landAfterFullGate("a", gate, () => {}), /full test gate failed/, "the next resume runs it again");
    assert.equal(state.runs.length, 2);
  }
});

test("without a lane that declares affected there is no extra gate", (t) => {
  const { gate, state } = gateWorld(t, { declares: false });
  let landed = false;
  landAfterFullGate("a", gate, () => { landed = true; });
  assert.equal(landed, true);
  assert.deepEqual(state.runs, []);
});
