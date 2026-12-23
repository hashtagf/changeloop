// Lane scheduling: a `schedule: "land"` lane is deferred out of every Prove
// round and runs once in the Land gate; an `after` lane reads the output an
// earlier lane wrote in the same run and falls back to its `standalone`
// command otherwise, so a stale artifact is never read.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import test from "node:test";
import { createQualityGates, declaresLandLanes, landAfterFullGate } from "../runtime/quality/quality-preflight.mjs";
import { createQualityRuntime } from "../runtime/quality/quality-runtime.mjs";
import { validateConsumerQualityConfig } from "../runtime/quality/quality-policy.mjs";
import { deferredLane, heavyLanes, orderLanes, scheduledProvider } from "../runtime/quality/lane-schedule.mjs";
import { roundCause } from "../runtime/quality/quality-rounds.mjs";
import { coverageReuseHints, laneCostHints, unscopedLaneHints } from "../runtime/quality/lane-cost-hints.mjs";

delete process.env.FOUNDATION_CHANGE_ID;
const POLICY = JSON.parse(readFileSync(new URL("../../../quality/foundation-quality.json", import.meta.url), "utf8")).policy;
const config = (providers) => ({ version: 1, policy: POLICY, exceptions: [],
  repositories: [{ id: "root", profiles: [], include: ["**/*"], exclude: [], providers }] });
const write = (path, value) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof value === "string" ? value : `${JSON.stringify(value, null, 2)}\n`);
};

// A consumer whose lanes append their label to ran.txt; `fail` labels exit 1.
function world(t, providers) {
  const root = mkdtempSync(join(tmpdir(), "lane-schedule-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  write(join(root, "openspec/config.yaml"), "schema: spec-driven\n");
  write(join(root, "quality/foundation-quality.json"), config(providers));
  // One repository whose workspace is the project root; the change touches src/a.js.
  const repository = { id: "root", path: root, relativePath: "." };
  const deps = {
    root, writeJson: write, log: () => {},
    fail: (/** @type {string} */ message) => { throw new Error(message); },
    readJson: (/** @type {string} */ path) => JSON.parse(readFileSync(path, "utf8")),
    pathInside: (/** @type {string} */ parent, /** @type {string} */ candidate) =>
      !relative(resolve(parent), resolve(candidate)).startsWith(".."),
    git: (/** @type {string[]} */ args, cwd = root) => spawnSync("git", args, { cwd, encoding: "utf8" }),
    gitHead: () => "abc",
    loadRuntime: () => ({ id: "a", impact: "low", workspace: null }),
    repositoryCatalog: () => ({ repositories: [repository] }),
    selectedRepositories: () => [{ ...repository, workspacePath: root }],
    declaredSurfaceMatcher: () => () => true,
    canonicalChangedSurface: () => [{ repositoryId: "root", path: "src/a.js" }]
  };
  const runtime = createQualityRuntime(deps);
  const ran = () => existsSync(join(root, "ran.txt")) ? readFileSync(join(root, "ran.txt"), "utf8").trim().split("\n") : [];
  return { root, runtime, ran };
}
const node = (root, label, exit = 0) => ["node", "-e",
  `require("fs").appendFileSync(${JSON.stringify(join(root, "ran.txt"))}, "${label}\\n"); process.exit(${exit})`];

test("a Land-scheduled lane is deferred in every Prove round and runs once in the Land gate", (t) => {
  const probe = world(t, {});
  const providers = { test: { kind: "command", command: node(probe.root, "test") },
    integration: { kind: "command", command: node(probe.root, "slow"), schedule: "land" } };
  write(join(probe.root, "quality/foundation-quality.json"), config(providers));
  const prove = probe.runtime.run({ change: "a", reportOnly: true });
  const slow = prove.lanes.find((lane) => lane.capability === "integration");
  assert.equal(slow.assurance, "deferred");
  assert.equal(slow.status, "pass");
  assert.match(slow.reason, /Land gate/);
  assert.equal(prove.status, "pass", "a deferred lane does not stop Prove");
  assert.deepEqual(probe.ran(), ["test"], "Prove never ran the slow command");

  const gate = probe.runtime.run({ change: "a", landGate: true, reportOnly: true });
  assert.deepEqual(gate.lanes.map((lane) => lane.capability), ["integration"], "the gate runs only Land lanes");
  assert.deepEqual(probe.ran(), ["test", "slow"]);

  probe.runtime.run({ reportOnly: true });
  assert.deepEqual(probe.ran().slice(2), ["test", "slow"], "without a change every lane runs");
  probe.runtime.run({ change: "a", full: true, reportOnly: true });
  assert.deepEqual(probe.ran().slice(4), ["test", "slow"], "--full runs every lane");
});

test("the Land gate fails on a Land lane's failure and on one that could not run", (t) => {
  const root = mkdtempSync(join(tmpdir(), "lane-schedule-gate-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  write(join(root, "quality/foundation-quality.json"), config({
    test: { kind: "command", command: ["true"] }, mutation: { kind: "command", command: ["true"], schedule: "land" } }));
  assert.equal(declaresLandLanes(JSON.parse(readFileSync(join(root, "quality/foundation-quality.json"), "utf8"))), true);
  const state = { hash: "c1", status: "fail", calls: [] };
  const { landFullGate } = createQualityGates({ root, loadRuntime: () => ({ workspace: null }),
    contentHash: () => state.hash, logs: join(root, ".foundation/logs"), spawnGate: null,
    run: (options) => {
      state.calls.push(options.landGate ? "land" : options.capability);
      return { lanes: [{ repository: "root", capability: "automated-mutation", lane: "mutation", status: state.status,
        reason: state.status === "fail" ? "mutation score regressed" : "tool missing" }] };
    } });
  const failed = landFullGate("a");
  assert.equal(failed.status, "fail");
  assert.deepEqual(state.calls, ["land"], "no affected test lane, so only the Land lanes run");
  assert.match(failed.failures.join(" "), /mutation score regressed/);
  assert.throws(() => landAfterFullGate("a", () => failed, () => "landed"), /Land-scheduled lanes/);
  state.hash = "c2";
  state.status = "unavailable";
  assert.match(landFullGate("a").failures.join(" "), /did not run in the Land gate \(tool missing\)/);
  state.hash = "c3";
  state.status = "pass";
  assert.equal(landFullGate("a").status, "pass");
  assert.equal(landFullGate("a").status, "reused", "a pass on the same content is not run again");
});

test("an after lane reads the producer's fresh output, and otherwise runs its standalone command", (t) => {
  const probe = world(t, {});
  const providers = {
    test: { kind: "command", command: node(probe.root, "test") },
    crap: { kind: "command", command: node(probe.root, "crap-reads-coverage"), after: "test",
      standalone: node(probe.root, "crap-runs-tests") }
  };
  write(join(probe.root, "quality/foundation-quality.json"), config(providers));
  probe.runtime.run({ change: "a", reportOnly: true });
  assert.deepEqual(probe.ran(), ["test", "crap-reads-coverage"]);
  probe.runtime.run({ change: "a", capability: "crap", reportOnly: true });
  assert.deepEqual(probe.ran().slice(2), ["crap-runs-tests"], "the test lane did not run, so its output is not read");
  providers.test.command = node(probe.root, "test", 1);
  write(join(probe.root, "quality/foundation-quality.json"), config(providers));
  probe.runtime.run({ change: "a", reportOnly: true });
  // A failure on a workspace the lane passed on runs once more (flaky check); either way the
  // producer failed, so the CRAP lane collects its own coverage.
  const after = probe.ran().slice(3);
  assert.equal(after.at(-1), "crap-runs-tests", "a failed producer's output is not read");
  assert.ok(!after.includes("crap-reads-coverage"));
});

test("after lanes run after their producer, whatever the config order", () => {
  const lanes = [{ key: "crap", provider: { after: "test" } }, { key: "lint", provider: {} }, { key: "test", provider: {} }];
  assert.deepEqual(orderLanes(lanes).map((lane) => lane.key), ["lint", "test", "crap"]);
  assert.equal(scheduledProvider({ after: "test", command: ["a"], standalone: ["b"] }, new Set(["test"])).command[0], "a");
  assert.equal(scheduledProvider({ after: "test", command: ["a"], standalone: ["b"] }, new Set(["test:affected"])).command[0], "b",
    "an affected run is not the producer's full output");
  assert.equal(deferredLane({ activeChange: null, repository: "root", provider: { schedule: "land" } }), null);
});

test("the config refuses a schedule or after that cannot run", () => {
  const base = (providers) => () => validateConsumerQualityConfig(config(providers));
  assert.throws(base({ test: { kind: "command", command: ["true"], schedule: "nightly" } }), /schedule must be prove\|land/);
  assert.throws(base({ crap: { kind: "command", command: ["true"], after: "test", standalone: ["true"] } }), /not a lane of this repository/);
  assert.throws(base({ test: { kind: "command", command: ["true"] },
    crap: { kind: "command", command: ["true"], after: "test" } }), /standalone must be the command/);
  assert.throws(base({ test: { kind: "command", command: ["true"] },
    crap: { kind: "command", command: ["true"], standalone: ["true"] } }), /standalone needs after/);
  assert.throws(base({ test: { kind: "command", command: ["true"], schedule: "land" },
    crap: { kind: "command", command: ["true"], after: "test", standalone: ["true"] } }), /runs only in the Land gate/);
  assert.doesNotThrow(base({ test: { kind: "command", command: ["true"] },
    crap: { kind: "command", command: ["true"], after: "test", standalone: ["true"] },
    mutation: { kind: "command", command: ["true"], schedule: "land" } }));
});

test("the doctor names schedule land for a costly lane and after for a CRAP lane that reruns the tests", () => {
  const history = (ms, n = 6) => Array.from({ length: n }, () => ({ status: "pass", durationMs: ms }));
  const lanes = [
    { key: "test", capability: "test", provider: {}, record: { history: history(80000) } },
    { key: "crap", capability: "crap", provider: {}, record: { history: history(65000) } },
    { key: "lint", capability: "lint", provider: {}, record: { history: history(2000) } }
  ];
  const hints = laneCostHints("root", lanes);
  const costly = hints.find((hint) => hint.code === "provider-costly");
  assert.match(costly.message, /"schedule": "land"/);
  const rerun = hints.find((hint) => hint.code === "coverage-rerun");
  assert.match(rerun.message, /"after": "test"/);
  assert.deepEqual(coverageReuseHints("root", [lanes[0], { ...lanes[1], provider: { after: "test" } }]), [],
    "a CRAP lane that already reads the test lane's coverage is not hinted");
  assert.deepEqual(coverageReuseHints("root", [lanes[0], { ...lanes[1], record: { history: history(20000) } }]), [],
    "a CRAP lane far quicker than the tests does not rerun them");
});

// Records that a lane's earlier runs took this long.
const measured = (root, lane, durationMs) => write(join(root, ".foundation/quality/results/root", `${lane}.status.json`),
  { status: "pass", history: [{ status: "pass", durationMs }] });
const rounds = (root) => readFileSync(join(root, ".foundation/logs/a/quality-rounds.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line));

test("a heavy lane waits while a light lane fails, is never a pass, and runs once the light lanes pass", (t) => {
  const probe = world(t, {});
  const setup = (exit) => write(join(probe.root, "quality/foundation-quality.json"), config({
    integration: { kind: "command", command: node(probe.root, "slow") },
    test: { kind: "command", command: node(probe.root, "test", exit) } }));
  setup(1);
  measured(probe.root, "integration", 90000);
  assert.throws(() => probe.runtime.run({ change: "a", enforce: true }),
    /quality gate fail: root\/test: .* \| not run until these pass: root\/integration/);
  assert.deepEqual(probe.ran(), ["test"], "the slow command did not run");
  const summary = JSON.parse(readFileSync(join(probe.root, ".foundation/quality/results/summary.json"), "utf8"));
  assert.deepEqual(summary.lanes.map((lane) => [lane.capability, lane.status, lane.assurance]),
    [["integration", "unavailable", "postponed"], ["test", "fail", "missing"]], "lanes keep their configured order");
  setup(0);
  assert.equal(probe.runtime.run({ change: "a", enforce: true }).status, "pass");
  assert.deepEqual(probe.ran().slice(1), ["test", "slow"], "light first, then heavy");
});

test("only an enforced run of the whole change postpones a heavy lane", (t) => {
  const probe = world(t, {});
  write(join(probe.root, "quality/foundation-quality.json"), config({
    integration: { kind: "command", command: node(probe.root, "slow") },
    test: { kind: "command", command: node(probe.root, "test", 1) } }));
  measured(probe.root, "integration", 90000);
  probe.runtime.run({ change: "a" });
  assert.deepEqual(probe.ran(), ["test", "slow"], "report mode does not stop, so nothing may be left unrun");
  assert.throws(() => probe.runtime.run({ change: "a", enforce: true, full: true }));
  assert.throws(() => probe.runtime.run({ enforce: true }));
  assert.equal(probe.ran().filter((label) => label === "slow").length, 3, "--full and a run without a change run every lane");
});

test("heavy lanes come from recorded time; a test lane and an unmeasured lane are never heavy", () => {
  const lanes = [{ key: "test", capability: "test", provider: {} }, { key: "coverage", capability: "coverage", provider: {} },
    { key: "crap", capability: "crap", provider: { after: "coverage" } }, { key: "lint", capability: "lint", provider: {} }];
  const history = { test: [{ durationMs: 200000 }], coverage: [{ durationMs: 61000 }], crap: [{ durationMs: 10 }] };
  assert.deepEqual([...heavyLanes(lanes, (key) => history[key] || [])], ["coverage", "crap"], "a consumer waits with its producer");
  const record = { history: [{ durationMs: 90000 }] };
  const [hint, ...rest] = unscopedLaneHints("root", [{ key: "crap", capability: "crap", provider: {}, record },
    { key: "integration", capability: "integration", provider: { paths: ["src/**"] }, record },
    { key: "mutation", capability: "automated-mutation", provider: { schedule: "land" }, record }]);
  assert.equal(hint.code, "provider-unscoped");
  assert.equal(rest.length, 0);
});

test("each quality round of a change records why it ran", (t) => {
  const probe = world(t, {});
  const setup = (exit) => write(join(probe.root, "quality/foundation-quality.json"),
    config({ test: { kind: "command", command: node(probe.root, "test", exit) } }));
  write(join(probe.root, "src/a.js"), "1");
  setup(1);
  assert.throws(() => probe.runtime.run({ change: "a", enforce: true }));
  write(join(probe.root, "src/a.js"), "2");
  assert.throws(() => probe.runtime.run({ change: "a", enforce: true }));
  setup(0);
  probe.runtime.run({ change: "a", enforce: true });
  probe.runtime.run({ change: "a", enforce: true });
  probe.runtime.run({ change: "a", capability: "test" });
  probe.runtime.run({ change: "a", reportOnly: true });
  assert.deepEqual(rounds(probe.root).map((row) => [row.round, row.cause, row.previousStatus, row.changedFiles, row.status]), [
    [1, "first", null, [], "fail"],
    [2, "files-changed", "fail", ["root:src/a.js"], "fail"],
    [3, "quality-config-changed", "fail", [], "pass"],
    [4, "same-content", "pass", [], "pass"]], "one lane and a report-only run are not rounds");
  assert.equal(rounds(probe.root)[0].lanes[0].lane, "root/test");
  // An unreadable record starts again and never fails the run.
  write(join(probe.root, ".foundation/logs/a/quality-round-state.json"), "{");
  assert.equal(probe.runtime.run({ change: "a", enforce: true }).status, "pass");
  assert.equal(rounds(probe.root).at(-1).cause, "first");
});

test("a round's cause names the base before the files it moved", () => {
  const inputs = (over = {}) => ({ base: "b", config: "c", workspace: "w", files: { "root:a": "1" }, ...over });
  assert.equal(roundCause(inputs(), inputs({ base: "b2", files: {} })).cause, "base-moved");
  assert.deepEqual(roundCause(inputs(), inputs({ base: "b2", files: {} })).changedFiles, ["root:a"]);
  assert.equal(roundCause(inputs(), inputs({ workspace: "w2" })).cause, "other-files-changed");
});
