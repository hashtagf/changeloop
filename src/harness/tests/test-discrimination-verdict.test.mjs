import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

import {
  BASE_RUN_TIMEOUT_MS, baseRunOutcome, baseRunTimeoutMs, createTestDiscriminationRuntime, declaresNoTests,
  earlyBaseFailure, inconclusiveLine
} from "../runtime/evidence/test-discrimination.mjs";
import { configuredCommand } from "../runtime/evidence/evidence-results.mjs";
import { lightKind } from "../runtime/workflow/validation/dev-document.mjs";
import { landAdvisoryLines } from "../runtime/workflow/land/land-runtime.mjs";

// A behavior change whose base check gives no verdict is named to the user
// (Prove outcome, Land report); a repository with changed product code and no
// test provider is a repair.

const stableHash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const fileDigest = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");

function git(cwd, ...args) {
  const result = spawnSync("git", args, { cwd, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}

function fixture(t, { slowTest = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), "discrimination-verdict-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = join(root, "repo");
  const write = (files) => {
    for (const [file, content] of Object.entries(files)) {
      mkdirSync(dirname(join(path, file)), { recursive: true });
      writeFileSync(join(path, file), content);
    }
  };
  mkdirSync(path);
  git(path, "init", "-q");
  git(path, "config", "user.email", "fixture@example.invalid");
  git(path, "config", "user.name", "fixture");
  write({ "package.json": "{\"type\":\"module\"}\n", "src/greet.js": "export const greet = (n) => `Hello ${n}`;\n" });
  git(path, "add", "-A");
  git(path, "commit", "-qm", "base");
  const baseHead = git(path, "rev-parse", "HEAD");
  write({
    "src/greet.js": "export const greet = (n) => `Hello, ${n}!`;\n",
    "test/greet.test.mjs": "import test from 'node:test';\nimport assert from 'node:assert/strict';\n" +
      "import { greet } from '../src/greet.js';\n" +
      (slowTest ? "await new Promise((r) => setTimeout(r, 5000));\n" : "") +
      "test('formats', () => assert.equal(greet('Ada'), 'Hello, Ada!'));\n"
  });
  return { root, repo: { id: "root", mode: "write", workspacePath: path, baseHead } };
}

function runtime(repo, logs, { providers, timeoutMs, baseHead = repo.baseHead, config = {},
  binding = null } = {}) {
  const state = { repositories: { root: { baseHead } },
    ...(binding ? { scenarioTestBinding: { version: 1, rows: binding } } : {}) };
  return createTestDiscriminationRuntime({
    LOGS: logs,
    requiredProviders: () => providers ?? ["test-root"],
    providerConfig: () => ({ adapter: "command", command: ["node", "--test"],
      ...(timeoutMs ? { timeoutMs } : {}), ...config }),
    providerCapability: () => "test",
    providerRepository: () => repo,
    selectedRepositories: () => [repo],
    repositoryBaseHead: () => baseHead,
    changedSurface: () => {
      const tracked = git(repo.workspacePath, "diff", "--name-only", repo.baseHead);
      const untracked = git(repo.workspacePath, "ls-files", "--others", "--exclude-standard");
      return [...tracked.split("\n"), ...untracked.split("\n")].filter(Boolean)
        .map((path) => ({ repositoryId: "root", path }));
    },
    pathKind: lightKind,
    changeWorkTypes: () => ["feature"],
    receiptValidity: () => ({ validity: "valid" }),
    configuredCommand, fileDigest, stableHash,
    loadRuntime: () => state,
    environment: Object.fromEntries(Object.entries(process.env)
      .filter(([name]) => name !== "NODE_TEST_CONTEXT"))
  });
}

test("discrimination-no-verdict-visible-no-provider: changed product code without a test provider is a repair", (t) => {
  const { root, repo } = fixture(t);
  const result = runtime(repo, join(root, "logs"), { providers: [] }).evaluate("change-a", "hash-a");
  assert.equal(result.repositories[0].outcome, "no-test-provider");
  assert.equal(result.status, "fail");
  assert.equal(result.findings.length, 1);
  assert.equal(result.findings[0].rootCause, "no-test-provider");
  assert.match(result.findings[0].message, /repository 'root'.*no test provider.*change amend/);
});

test("discrimination-no-verdict-visible-no-provider: a test provider that cannot run on base is no verdict, not a repair", (t) => {
  const { root, repo } = fixture(t);
  for (const config of [{ service: "db" }, { readiness: { url: "http://localhost" } },
    { repositories: ["root", "web"] }, { adapter: "playwright" }]) {
    const result = runtime(repo, join(root, "logs"), { config }).evaluate("change-a", "hash-a");
    assert.equal(result.repositories[0].outcome, "test-provider-not-runnable-on-base", JSON.stringify(config));
    assert.equal(result.status, "not-applicable");
    assert.deepEqual(result.findings, []);
    assert.deepEqual(result.inconclusive, [{ repositoryId: "root",
      reason: "test-provider-not-runnable-on-base", provider: "test-root" }]);
  }
});

test("discrimination-no-verdict-visible-timed-out: a timed-out bound file stays visible beside a file that fails on base", (t) => {
  const { root, repo } = fixture(t);
  writeFileSync(join(repo.workspacePath, "test/slow.test.mjs"),
    "import test from 'node:test';\nawait new Promise((r) => setTimeout(r, 20000));\ntest('slow', () => {});\n");
  // Wide enough for the other file's base run on a loaded machine.
  const result = runtime(repo, join(root, "logs"), { timeoutMs: 6000, binding: [
    { claimId: "formats", requirementKey: "greet", scenario: "formats", regression: false, files: ["test/greet.test.mjs"] },
    { claimId: "slow", requirementKey: "greet", scenario: "slow", regression: false, files: ["test/slow.test.mjs"] }
  ] }).evaluate("change-a", "hash-a");
  assert.equal(result.repositories[0].outcome, "fails-on-base");
  assert.equal(result.status, "pass");
  assert.deepEqual(result.inconclusive, [{ repositoryId: "root", reason: "timed-out",
    file: "test/slow.test.mjs", provider: "test-root" }]);
  assert.match(inconclusiveLine(result.inconclusive[0]), /'root' for test\/slow\.test\.mjs: timed-out/);
});

test("discrimination-no-verdict-visible-timed-out: a base run past its timeout is reported, not blocked", (t) => {
  const { root, repo } = fixture(t, { slowTest: true });
  const result = runtime(repo, join(root, "logs"), { timeoutMs: 300 }).evaluate("change-a", "hash-a");
  assert.equal(result.repositories[0].outcome, "timed-out");
  assert.equal(result.status, "not-applicable");
  assert.deepEqual(result.findings, []);
  assert.deepEqual(result.inconclusive, [{ repositoryId: "root", reason: "timed-out", provider: "test-root" }]);
  const line = inconclusiveLine(result.inconclusive[0]);
  assert.match(line, /no verdict.*'root': timed-out/);
  // The Land report names the same row from the stored change state.
  assert.deepEqual(landAdvisoryLines({ testDiscrimination: { inconclusive: result.inconclusive } }), [line]);
});

test("discrimination-no-verdict-visible-unavailable: a base that cannot be prepared is reported", (t) => {
  const { root, repo } = fixture(t);
  const result = runtime(repo, join(root, "logs"), { baseHead: "0".repeat(40) })
    .evaluate("change-a", "hash-a");
  assert.equal(result.repositories[0].outcome, "unavailable");
  assert.equal(result.status, "not-applicable");
  assert.equal(result.inconclusive[0].reason, "unavailable");
  assert.match(landAdvisoryLines({ testDiscrimination: { inconclusive: result.inconclusive } })[0],
    /no verdict.*unavailable/);
});

test("discrimination-no-verdict-visible-verdict: a verdict leaves no no-verdict row", (t) => {
  const { root, repo } = fixture(t);
  const result = runtime(repo, join(root, "logs")).evaluate("change-a", "hash-a");
  assert.equal(result.repositories[0].outcome, "fails-on-base");
  assert.equal(result.status, "pass");
  assert.deepEqual(result.inconclusive, []);
  assert.deepEqual(landAdvisoryLines({}), []);
});

test("discrimination-hung-base-run: a base run is capped and partial output is not a verdict", (t) => {
  assert.equal(baseRunTimeoutMs({ timeoutMs: 600000 }), BASE_RUN_TIMEOUT_MS, "a base run does not inherit the ten-minute provider timeout");
  assert.equal(baseRunTimeoutMs({ timeoutMs: 30000 }), 30000);
  // Bounded by the head run of the same tests, never below the 15 s floor.
  assert.equal(baseRunTimeoutMs({ timeoutMs: 600000 }, 109), 15000, "a 0.1 s head run does not wait two minutes on base");
  assert.equal(baseRunTimeoutMs({ timeoutMs: 600000 }, 3000), 60000);
  assert.equal(baseRunTimeoutMs({ timeoutMs: 600000 }, 30000), BASE_RUN_TIMEOUT_MS);
  assert.equal(baseRunTimeoutMs({ timeoutMs: 600000 }, null), BASE_RUN_TIMEOUT_MS);
  assert.equal(baseRunOutcome({ error: { code: "ETIMEDOUT" }, status: null,
    stdout: "not ok 1 - register\n" }), "timed-out");
  // A test that never settles while a server keeps the process alive.
  // (--test-force-exit ends a run whose tests finished; this one never does.)
  const { root, repo } = fixture(t);
  writeFileSync(join(repo.workspacePath, "test/hangs.test.mjs"),
    "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { createServer } from 'node:http';\n" +
    "createServer().listen(0);\ntest('needs the change', () => new Promise(() => assert.ok(true)));\n");
  const result = runtime(repo, join(root, "logs"), { timeoutMs: 4000, binding: [
    { claimId: "hangs", requirementKey: "greet", scenario: "hangs", regression: false, files: ["test/hangs.test.mjs"] }
  ] }).evaluate("change-a", "hash-b");
  assert.deepEqual(result.repositories[0].files.find((row) => row.file === "test/hangs.test.mjs"),
    { file: "test/hangs.test.mjs", outcome: "timed-out" });
});

test("discrimination-early-failure: Prove stops a base run as soon as a test fails, without waiting on its handles", async (t) => {
  // A paid notes-api run waited the full two-minute cap twice: every test had
  // failed in milliseconds, but a server kept the base run alive.
  assert.equal(earlyBaseFailure("✖ needs the change (1.2ms)\n"), 1);
  assert.equal(earlyBaseFailure("not ok 1 - needs the change\n"), 1);
  assert.equal(earlyBaseFailure("ℹ fail 3\n"), 1);
  assert.equal(earlyBaseFailure("✔ a (1ms)\nok 1 - b\n# fail 0\n"), null, "passing output is no verdict yet");
  const { root, repo } = fixture(t);
  writeFileSync(join(repo.workspacePath, "test/hangs.test.mjs"),
    "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { createServer } from 'node:http';\n" +
    "createServer().listen(0);\ntest('needs the change', () => assert.equal(1, 2));\n");
  const started = Date.now();
  const result = await runtime(repo, join(root, "logs"), { timeoutMs: 20000, binding: [
    { claimId: "hangs", requirementKey: "greet", scenario: "hangs", regression: false, files: ["test/hangs.test.mjs"] }
  ] }).evaluateAsync("change-a", "hash-b");
  assert.deepEqual(result.repositories[0].files.find((row) => row.file === "test/hangs.test.mjs"),
    { file: "test/hangs.test.mjs", outcome: "fails-on-base" });
  assert.ok(Date.now() - started < 15000, "the run stopped on its first failure, not at the cap");
});

test("discrimination-helper-file: a helper without tests beside a test that fails on base is no finding", (t) => {
  // Paid project-tracker-api runs split helpers into test/helpers.js; node
  // --test reported the file as one passing test and Prove asked for a repair.
  const { root, repo } = fixture(t);
  writeFileSync(join(repo.workspacePath, "test/helpers.mjs"), "export const name = 'Ada';\n");
  const binding = [{ claimId: "formats", requirementKey: "greet", scenario: "formats", regression: false,
    files: ["test/**"] }];
  const result = runtime(repo, join(root, "logs"), { binding }).evaluate("change-a", "hash-a");
  const row = result.repositories[0];
  assert.equal(row.outcome, "fails-on-base");
  assert.deepEqual(row.files.find((entry) => entry.file === "test/helpers.mjs"),
    { file: "test/helpers.mjs", outcome: "no-tests" });
  assert.equal(row.undecided, undefined, "a helper is not a no-verdict row");
});

test("discrimination-helper-file: a real test that passes on base is still a repair", (t) => {
  const { root, repo } = fixture(t);
  writeFileSync(join(repo.workspacePath, "test/b.test.mjs"),
    "import test from 'node:test';\nimport assert from 'node:assert/strict';\ntest('base already', () => assert.ok(true));\n");
  const binding = [{ claimId: "b", requirementKey: "greet", scenario: "b", regression: false,
    files: ["test/b.test.mjs"] }];
  const row = runtime(repo, join(root, "logs"), { binding }).evaluate("change-a", "hash-a").repositories[0];
  assert.equal(row.outcome, "passes-on-base");
  assert.deepEqual(row.testFiles, ["test/b.test.mjs"]);
});

test("discrimination-helper-file: only file-level or zero-count output means no tests", () => {
  assert.equal(declaresNoTests("✔ test/helpers.js (46.2ms)\nℹ tests 1\nℹ pass 1\n", "test/helpers.js"), true);
  assert.equal(declaresNoTests("ok 1 - /tmp/x/test/helpers.js\n# tests 1\n", "test/helpers.js"), true);
  assert.equal(declaresNoTests("# tests 0\n", "test/a.test.js"), true);
  assert.equal(declaresNoTests("✔ formats (1ms)\nℹ tests 1\n", "test/a.test.js"), false);
  assert.equal(declaresNoTests("PASS everything\n", "test/a.test.js"), false, "unknown output keeps the exit code");
  assert.equal(baseRunOutcome({ status: 0, stdout: "✔ test/h.js (2ms)\n" }, ["test/h.js"]), "no-tests");
  assert.equal(baseRunOutcome({ status: 0, stdout: "✔ test/h.js (2ms)\n" }), "passes-on-base",
    "an aggregated run keeps the exit code");
});
