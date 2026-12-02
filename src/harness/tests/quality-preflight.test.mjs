import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import test from "node:test";
import {
  createQualityGates, findingsCapabilities, preflightFailures, preflightPlan, preflightRepairMessage
} from "../runtime/quality/quality-preflight.mjs";
import { createQualityRuntime } from "../runtime/quality/quality-runtime.mjs";
import { validateLane } from "../runtime/quality/quality-lanes.mjs";

delete process.env.FOUNDATION_CHANGE_ID;
const POLICY = JSON.parse(readFileSync(new URL("../../../quality/foundation-quality.json", import.meta.url), "utf8")).policy;
const config = (providers) => ({ version: 1, policy: POLICY, exceptions: [],
  repositories: [{ id: "root", profiles: ["application-js-ts"], include: ["**/*"], exclude: [], providers }] });
const enforcing = (providers) => ({ ...config(providers), policy: { ...POLICY, mode: "enforce" } });
const write = (path, value) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof value === "string" ? value : `${JSON.stringify(value, null, 2)}\n`);
};

function preflightWorld(t, providers) {
  const root = mkdtempSync(join(tmpdir(), "quality-preflight-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  if (providers) write(join(root, "quality/foundation-quality.json"), config(providers));
  const runs = [];
  const state = { hash: "content-1", lanes: { "file-size": "pass", lint: "pass" }, affectedOutput: RUN_ALL_FAILURE };
  const { qualityPreflight: preflight } = createQualityGates({
    root, loadRuntime: () => ({ workspace: null }), contentHash: () => state.hash,
    logs: join(root, ".foundation/logs"),
    run: ({ capability, affected }) => {
      runs.push(affected ? "test:affected" : capability);
      const status = state.lanes[affected ? "test:affected" : capability] || "pass";
      if (affected) return { lanes: [{ repository: "root", capability, lane: "test:affected", status, durationMs: 1234.4,
        ...(status === "pass" ? { stdout: state.affectedPassOutput || "foundation tests: ALL SUITES PASS (3 suites, 4-way, affected)" } : {}),
        ...(status === "fail" ? { reason: "provider exited 1", ...state.affectedOutput } : {}) }] };
      return { lanes: [{ repository: "root", capability, status, durationMs: 10,
        ...(status === "fail" ? { reason: "findings ratchet failed",
          evaluation: { regressions: [{ path: "src/big.mjs", rule: "file-size", value: 749 }] } } : {}) }] };
    }
  });
  return { root, runs, state, preflight };
}

// What run-all.sh --affected prints when one suite fails: the early `✗`
// line, a long node failure tail with unindented `✖` case lines, then the
// closing `failed suites:` list. The provider keeps only the last 4000
// characters of stderr, so the early line is gone.
const NODE_TAIL = ["✖ failing tests:", "", "✖ uncoded findings keep their shape (0.3ms)",
  ...Array.from({ length: 60 }, (_, index) => `      at frame${index} (file:///x/y/z/review-repair-attempt.test.mjs:${index}:1)`)].join("\n");
const RUN_ALL_FAILURE = { stdout: "single-source tables: ALL PASS\n",
  stderr: `✗ review repair attempt store\n\n── tail of review repair attempt store (1s) ──\n${NODE_TAIL}\n` +
    "failed suites:\n  ✗ review repair attempt store\nfoundation tests: SOME SUITES FAILED\n" };
RUN_ALL_FAILURE.stderr = RUN_ALL_FAILURE.stderr.slice(-4000);

const FINDINGS = { "file-size": { kind: "builtin", adapter: "file-size", isolation: "read-only" },
  lint: { kind: "builtin", adapter: "generic-findings-json", isolation: "read-only", command: ["true"], inputs: { report: "-" } },
  test: { kind: "command", command: ["npm", "test"] } };

test("a file grown past its ratchet is a repair before Prove starts", (t) => {
  const world = preflightWorld(t, FINDINGS);
  world.state.lanes["file-size"] = "fail";
  const result = world.preflight("a");
  assert.equal(result.status, "fail");
  assert.deepEqual(world.runs, ["file-size", "lint"], "only findings lanes run, never the test lane");
  assert.match(result.failures[0], /root\/file-size: findings ratchet failed — src\/big\.mjs file-size \(749\)/);
  assert.match(preflightRepairMessage(result.failures), /^quality preflight failed before Prove: .*resume advance --through proven$/);
});

test("passing lanes are remembered for the content and not run again", (t) => {
  const world = preflightWorld(t, FINDINGS);
  assert.equal(world.preflight("a").status, "pass");
  assert.equal(world.preflight("a").status, "reused");
  assert.equal(world.runs.length, 2, "the second call ran nothing");
  world.state.hash = "content-2";
  assert.equal(world.preflight("a").status, "pass", "new content is checked again");
  assert.equal(world.runs.length, 4);
});

test("a failed preflight is checked again on the next resume", (t) => {
  const world = preflightWorld(t, FINDINGS);
  world.state.lanes.lint = "fail";
  assert.equal(world.preflight("a").status, "fail");
  world.state.lanes.lint = "pass";
  assert.equal(world.preflight("a").status, "pass");
});

test("no quality configuration, or no findings lane, skips the preflight", (t) => {
  assert.equal(preflightWorld(t, null).preflight("a").status, "skipped");
  const onlyTests = preflightWorld(t, { test: { kind: "command", command: ["npm", "test"] } });
  assert.equal(onlyTests.preflight("a").status, "skipped");
  assert.deepEqual(onlyTests.runs, []);
  assert.deepEqual(findingsCapabilities(config(FINDINGS)), ["file-size", "lint"]);
  assert.deepEqual(preflightFailures([{ lanes: [{ status: "pass" }] }, null]), []);
});

// A test lane that declares an affected command runs it inside Prove, not in
// the preflight (which would run the same tests twice), and the whole suite
// runs once before Land (affected-prove-full-land.test.mjs).
const AFFECTED = { ...FINDINGS, test: { kind: "command", command: ["npm", "test"], affected: ["npm", "run", "test:affected"] } };
const marker = (world) => JSON.parse(readFileSync(join(world.root, ".foundation/logs/a/quality-preflight.json"), "utf8"));

test("the preflight runs only findings lanes, even when the test lane declares affected", (t) => {
  const world = preflightWorld(t, AFFECTED);
  assert.equal(world.preflight("a").status, "pass");
  assert.deepEqual(world.runs, ["file-size", "lint"]);
  assert.equal(marker(world).kind, "findings");
  assert.equal(world.preflight("a").status, "reused");
  assert.deepEqual(world.runs, ["file-size", "lint"]);
});

test("run-all --affected selects suites from the quality lane's paths", () => {
  const runAll = new URL("../../tests/run-all.sh", import.meta.url).pathname;
  const env = { ...process.env, FOUNDATION_QUALITY_CHANGED_FILES: ".claude/harness/runtime/evidence/configured-reviewer.mjs" };
  delete env.FOUNDATION_CHANGED_FILES;
  const listed = spawnSync("sh", [runAll, "--affected", "--list"], { encoding: "utf8", env });
  assert.equal(listed.status, 0, listed.stderr);
  assert.match(listed.stdout, /configured reviewer adapters/);
  const none = spawnSync("sh", [runAll, "--affected", "--list"], { encoding: "utf8",
    env: { ...env, FOUNDATION_QUALITY_CHANGED_FILES: "" , FOUNDATION_CHANGED_FILES: "" } });
  assert.doesNotMatch(none.stdout, /configured reviewer adapters/);
});

test("run-all's closing suite list names the failure even after a long tail", () => {
  assert.equal(RUN_ALL_FAILURE.stderr.startsWith("✗ review"), false, "the early line fell out of the window");
  assert.deepEqual(preflightFailures([{ lanes: [{ repository: "root", capability: "test", status: "fail",
    reason: "provider exited 1", ...RUN_ALL_FAILURE }] }]),
  ["root/test: provider exited 1 — ✗ review repair attempt store"]);
  assert.deepEqual(preflightFailures([{ lanes: [{ repository: "root", capability: "test", status: "fail",
    reason: "provider exited 1", stdout: "ok 1 - a\nnot ok 2 - pkg/b\n", stderr: "✖ case (1ms)" }] }]),
  ["root/test: provider exited 1 — not ok 2 - pkg/b"], "TAP suites, never node case lines");
});

test("a failing provider keeps its stdout tail", (t) => {
  const root = mkdtempSync(join(tmpdir(), "quality-stdout-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  write(join(root, "openspec/config.yaml"), "schema: spec-driven\n");
  write(join(root, "quality/foundation-quality.json"), config({ test: { kind: "command",
    command: ["node", "-e", "console.log('not ok 1 - pkg/x'); process.exit(1)"] } }));
  const repository = { id: "root", path: root, relativePath: "." };
  const runtime = createQualityRuntime({
    root, repositoryCatalog: () => ({ repositories: [repository] }),
    selectedRepositories: () => [{ ...repository, workspacePath: root }],
    canonicalChangedSurface: () => [], declaredSurfaceMatcher: () => () => true,
    loadRuntime: () => ({ id: "a", impact: "low", workspace: null }),
    git: (args, cwd = root) => spawnSync("git", args, { cwd, encoding: "utf8" }), gitHead: () => "abc",
    readJson: (path) => JSON.parse(readFileSync(path, "utf8")), writeJson: write,
    pathInside: (parent, candidate) => !relative(resolve(parent), resolve(candidate)).startsWith(".."),
    fail: (message) => { throw new Error(message); }, log: () => {}
  });
  const summary = runtime.run({ capability: "test", reportOnly: true });
  assert.match(summary.lanes[0].stdout, /not ok 1 - pkg\/x/);
  assert.deepEqual(preflightFailures([summary]), ["root/test: provider exited 1 — not ok 1 - pkg/x"]);
});

test("a corrupt or older marker is not a pass", (t) => {
  const world = preflightWorld(t, AFFECTED);
  write(join(world.root, ".foundation/logs/a/quality-preflight.json"), "{not json");
  assert.equal(world.preflight("a").status, "pass");
  write(join(world.root, ".foundation/logs/a/quality-preflight.json"), { hash: "content-1", status: "pass", affectedTests: true });
  assert.equal(world.preflight("a").status, "pass", "a marker of the older shape runs again");
  assert.equal(world.runs.length, 4);
});

test("affected must be a non-empty array of non-empty strings", () => {
  const issues = [];
  for (const affected of ["npm test", [], [""], [1]])
    validateLane("test", { kind: "command", command: ["npm", "test"], affected }, "providers.test", (message) => issues.push(message));
  assert.equal(issues.length, 4);
  assert.match(issues[0], /providers\.test\.affected must be a non-empty array/);
  const ok = [];
  for (const affected of [["npm", "run", "x"], undefined, null])
    validateLane("test", { kind: "command", command: ["npm", "test"], affected }, "providers.test", (message) => ok.push(message));
  assert.deepEqual(ok, []);
});

test("an affected run uses its own lane key and leaves the full test lane's history alone", (t) => {
  const root = mkdtempSync(join(tmpdir(), "quality-affected-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  write(join(root, "openspec/config.yaml"), "schema: spec-driven\n");
  const ran = join(root, "ran.txt");
  const node = (label) => ["node", "-e", `require("fs").appendFileSync(${JSON.stringify(ran)}, "${label}:" + (process.env.FOUNDATION_QUALITY_CHANGED_FILES ?? "") + "\\n")`];
  write(join(root, "quality/foundation-quality.json"), config({ test: { kind: "command", command: node("full"), affected: node("affected") } }));
  const repository = { id: "root", path: root, relativePath: "." };
  const runtime = createQualityRuntime({
    root, repositoryCatalog: () => ({ repositories: [repository] }),
    selectedRepositories: () => [{ ...repository, workspacePath: root }],
    canonicalChangedSurface: () => [{ repositoryId: "root", path: "src/a.js" }],
    declaredSurfaceMatcher: () => () => true,
    loadRuntime: () => ({ id: "a", impact: "low", workspace: null }),
    git: (args, cwd = root) => spawnSync("git", args, { cwd, encoding: "utf8" }), gitHead: () => "abc",
    readJson: (path) => JSON.parse(readFileSync(path, "utf8")), writeJson: write,
    pathInside: (parent, candidate) => !relative(resolve(parent), resolve(candidate)).startsWith(".."),
    fail: (message) => { throw new Error(message); }, log: () => {}
  });
  runtime.run({ capability: "test" });
  const statusDir = join(root, ".foundation/quality/results/root");
  const before = readFileSync(join(statusDir, "test.status.json"), "utf8");
  const summary = runtime.run({ change: "a", capability: "test", affected: true, reportOnly: true });
  assert.equal(readFileSync(ran, "utf8"), "full:\naffected:src/a.js\n");
  assert.equal(summary.lanes[0].lane, "test:affected");
  assert.equal(readFileSync(join(statusDir, "test.status.json"), "utf8"), before, "the full lane's status is unchanged");
});

test("every lane sees the paths the change touched, and none without a change", (t) => {
  const root = mkdtempSync(join(tmpdir(), "quality-changed-files-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  write(join(root, "openspec/config.yaml"), "schema: spec-driven\n");
  const seen = join(root, "seen.txt");
  write(join(root, "quality/foundation-quality.json"), config({ test: { kind: "command",
    command: ["node", "-e", `require("fs").writeFileSync(${JSON.stringify(seen)}, process.env.FOUNDATION_QUALITY_CHANGED_FILES ?? "unset")`] } }));
  const repository = { id: "root", path: root, relativePath: "." };
  const runtime = createQualityRuntime({
    root, repositoryCatalog: () => ({ repositories: [repository] }),
    selectedRepositories: () => [{ ...repository, workspacePath: root }],
    canonicalChangedSurface: () => [{ repositoryId: "root", path: "test/a.test.js" }, { repositoryId: "root", path: "src/a.js" }],
    declaredSurfaceMatcher: () => () => true,
    loadRuntime: () => ({ id: "a", impact: "low", workspace: null }),
    git: (args, cwd = root) => spawnSync("git", args, { cwd, encoding: "utf8" }), gitHead: () => "abc",
    readJson: (path) => JSON.parse(readFileSync(path, "utf8")), writeJson: write,
    pathInside: (parent, candidate) => !relative(resolve(parent), resolve(candidate)).startsWith(".."),
    fail: (message) => { throw new Error(message); }, log: () => {}
  });
  runtime.run({ change: "a", capability: "test", full: true });
  assert.equal(readFileSync(seen, "utf8"), "src/a.js\ntest/a.test.js");
  runtime.run({ capability: "test" });
  assert.equal(readFileSync(seen, "utf8"), "");
});

// The wiring: in an installed consumer, a findings regression stops advance
// with a repair before Prove runs any provider.
test("advance returns the preflight repair before Prove in an installed consumer", async (t) => {
  const { installConsumer } = await import("./fixtures/installed-consumer.mjs");
  const temp = mkdtempSync(join(tmpdir(), "quality-preflight-consumer-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const project = join(temp, "consumer");
  mkdirSync(project);
  installConsumer(project, { sourceRoot: resolve(dirname(new URL(import.meta.url).pathname), "../../..") });
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const sh = (command, args, cwd = project) => spawnSync(command, args, { cwd, encoding: "utf8", env });
  const cli = (...args) => sh("node", [".claude/harness/foundation.mjs", ...args]);
  sh("git", ["config", "user.email", "f@example.test"]);
  sh("git", ["config", "user.name", "F"]);
  const policy = JSON.parse(readFileSync(join(project, "foundation.json"), "utf8"));
  policy.workflow.grounding = "optional";
  write(join(project, "foundation.json"), policy);
  write(join(project, "package.json"), { name: "calc", type: "module", scripts: { test: "node --test" } });
  write(join(project, "src/calc.js"), "export const add = (a, b) => a + b;\n");
  write(join(project, "test/calc.test.js"), 'import test from "node:test";\nimport assert from "node:assert/strict";\n' +
    'import { add } from "../src/calc.js";\ntest("add", () => assert.equal(add(1, 2), 3));\n');
  // A lint lane that reports every BAD marker in src/. Seeded in report mode,
  // then enforced: the preflight must still name the finding, not a bare gate stop.
  const lanes = { lint: { kind: "builtin", adapter: "generic-findings-json",
    isolation: "read-only", inputs: { report: "-" }, command: ["node", "-e",
      "const s=require('fs').readFileSync('src/calc.js','utf8');console.log(JSON.stringify({findings:s.includes('BAD')?" +
      "[{path:'src/calc.js',rule:'no-bad',message:'BAD marker'}]:[]}))"] } };
  write(join(project, "quality/foundation-quality.json"), config(lanes));
  assert.equal(cli("quality-run").status, 0);
  assert.equal(cli("quality-baseline", "--write", "--decision-ref", "fixture", "--reason", "start").status, 0);
  write(join(project, "quality/foundation-quality.json"), enforcing(lanes));
  sh("git", ["add", "-A"]);
  sh("git", ["commit", "-qm", "seed"]);
  write(join(project, ".foundation/drafts/subtract.json"), {
    intent: "Calc exports subtract that returns a minus b",
    requirements: [{ description: "The calc module SHALL export subtract(a, b) returning a minus b",
      scenarios: [{ when: "subtract(5, 3) is called", then: "it returns 2" }] }],
    tasks: [{ outcome: "Add subtract with a test", verify: "node --test", paths: ["src/**", "test/**"] }] });
  const started = cli("start", ".foundation/drafts/subtract.json", "--approve-spec", "--decision-ref", "fixture://spec");
  const id = started.stdout.match(/CREATED (\S+)/)?.[1];
  assert.ok(id, started.stderr || started.stdout);
  assert.match(cli("advance", id, "--through", "build").stdout, /"action":"EDIT"/);
  const workspace = JSON.parse(readFileSync(join(project, ".foundation/runtime", `${id}.json`), "utf8")).workspace.path;
  write(join(workspace, "src/calc.js"), "export const add = (a, b) => a + b;\n// BAD\nexport const subtract = (a, b) => a - b;\n");
  write(join(workspace, "test/calc.test.js"), 'import test from "node:test";\nimport assert from "node:assert/strict";\n' +
    'import { add, subtract } from "../src/calc.js";\ntest("add", () => assert.equal(add(1, 2), 3));\n' +
    'test("subtract", () => assert.equal(subtract(5, 3), 2));\n');
  const proving = cli("advance", id, "--through", "proven");
  // stdout is the advance envelope alone: the preflight's quality runs print nothing.
  const envelope = JSON.parse(proving.stdout);
  assert.match(JSON.stringify(envelope), /quality preflight failed before Prove: root\/lint: .*src\/calc\.js no-bad/,
    proving.stderr || proving.stdout);
  assert.notEqual(envelope.reached, "proven");
  const receipts = join(project, ".foundation/receipts", id);
  assert.equal(spawnSync("test", ["-e", join(receipts, "static-analysis.json")]).status, 1, "no provider ran");
});

const CRAP_SHARED = { ...FINDINGS, crap: { kind: "builtin", adapter: "crap", isolation: "read-only" },
  test: { kind: "command", command: ["npm", "test"], affected: ["npm", "run", "test:affected"] } };

test("the preflight covers CRAP as a touched self-check only when it shares coverage with an affected test lane", () => {
  assert.deepEqual(preflightPlan(config(FINDINGS)), { capabilities: ["file-size", "lint"], touched: false });
  assert.deepEqual(preflightPlan(config({ ...FINDINGS, crap: CRAP_SHARED.crap })).touched, false,
    "CRAP without an affected test lane keeps today's preflight");
  assert.deepEqual(preflightPlan(config(CRAP_SHARED)), { capabilities: ["file-size", "lint", "crap"], touched: true });
  assert.deepEqual(preflightPlan(null), { capabilities: [], touched: false });
});

test("a preflight with CRAP runs touched, so Prove reuses its statuses", (t) => {
  const world = preflightWorld(t, CRAP_SHARED);
  const calls = [];
  const { qualityPreflight } = createQualityGates({
    root: world.root, loadRuntime: () => ({ workspace: null }), contentHash: () => "h", logs: join(world.root, "logs"),
    run: (options) => { calls.push(options); return { lanes: [] }; } });
  assert.equal(qualityPreflight("a").status, "pass");
  assert.deepEqual(calls.map((call) => [call.capability, call.touched, call.reportOnly]),
    [["file-size", true, true], ["lint", true, true], ["crap", true, true]]);
  const plain = [];
  const gates = createQualityGates({ root: preflightWorld(t, FINDINGS).root, loadRuntime: () => ({ workspace: null }),
    contentHash: () => "h", logs: join(world.root, "logs2"), run: (options) => { plain.push(options); return { lanes: [] }; } });
  gates.qualityPreflight("a");
  assert.ok(plain.every((call) => !("touched" in call)), "a findings-only project runs as before");
});

test("failures form one list in dependency order", () => {
  const lane = (capability) => ({ repository: "root", capability, status: "fail", reason: "failed" });
  const failures = preflightFailures([{ lanes: [lane("crap"), lane("test"), lane("file-size"), lane("lint"), lane("type-check")] }]);
  assert.deepEqual(failures.map((line) => line.split(": ")[0]),
    ["root/type-check", "root/lint", "root/file-size", "root/test", "root/crap"]);
});
