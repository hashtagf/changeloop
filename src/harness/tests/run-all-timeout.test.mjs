import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const RUN_ALL = fileURLToPath(new URL("../../tests/run-all.sh", import.meta.url));

// The hidden forms of run-all.sh that expose its watchdog decisions.
const run = (args, env = {}) => spawnSync("sh", [RUN_ALL, ...args], {
  encoding: "utf8", env: { ...process.env, FOUNDATION_SUITE_TIMEOUT_SECONDS: "", ...env }
});
const limitOf = (label, env) => run(["--timeout-seconds", label], env).stdout.trim();

function work(t, files) {
  const dir = mkdtempSync(join(tmpdir(), "foundation-run-all-timeout-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(dir, { recursive: true });
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  return dir;
}

test("installer smoke ได้ 600 วินาที", () => {
  assert.equal(limitOf("installer smoke"), "600");
});

test("topology planning ได้ 1200 วินาที", () => {
  // It made 110 of its 163 assertions in 600s on the macOS CI runner before it was killed.
  assert.equal(limitOf("harness contracts (topology planning)"), "1200");
});

test("harness coverage ratchet ได้ 1200 วินาที", () => {
  assert.equal(limitOf("harness coverage ratchet"), "1200");
});

test("suite ยาวอื่นยังได้ 600 วินาที", () => {
  for (const label of ["installer smoke", "pull request delivery",
    "proof loop end to end", "apply conflict", "concurrent repositories seam",
    "harness contracts (topology siblings)", "upgrade from 3.7.0",
    "upgrade from 3.7.0 (legacy review)", "upgrade compatibility", "harness reliability gaps"])
    assert.equal(limitOf(label), "600", label);
});

test("suite อื่นยังได้ 300 วินาที", () => {
  assert.equal(limitOf("scratch router"), "300");
  assert.equal(limitOf("installer transaction"), "300");
});

test("ตัวแปรสภาพแวดล้อมครอบทุก suite", () => {
  const env = { FOUNDATION_SUITE_TIMEOUT_SECONDS: "45" };
  assert.equal(limitOf("harness contracts (topology planning)", env), "45");
  assert.equal(limitOf("harness coverage ratchet", env), "45");
  assert.equal(limitOf("installer smoke", env), "45");
  assert.equal(limitOf("scratch router", env), "45");
});

test("suite ที่ถูกฆ่ารายงาน timed out", (t) => {
  const dir = work(t, { "7.timeout": "300\n", "7.status": "1\n" });
  assert.equal(run(["--timeout-note", dir, "7"]).stdout, " (timed out after 300s)");
});

test("suite ที่ถูกฆ่านับว่าล้มแม้สถานะเป็น 0", (t) => {
  // The tree is stopped child first, so the suite's own shell can finish and
  // record success before the watchdog's TERM reaches it.
  const dir = work(t, { "7.timeout": "300\n", "7.status": "0\n" });
  assert.equal(run(["--suite-failed", dir, "7"]).stdout.trim(), "failed");
});

test("suite ปกติไม่มีหมายเหตุ", (t) => {
  const dir = work(t, { "8.status": "0\n", "9.status": "1\n" });
  assert.equal(run(["--timeout-note", dir, "8"]).stdout, "");
  assert.equal(run(["--suite-failed", dir, "8"]).stdout.trim(), "passed");
  // An ordinary failure is still a failure and is not blamed on the watchdog.
  assert.equal(run(["--suite-failed", dir, "9"]).stdout.trim(), "failed");
  assert.equal(run(["--timeout-note", dir, "9"]).stdout, "");
});

test("a suite with no recorded status counts as failed", (t) => {
  const dir = work(t, {});
  assert.equal(run(["--suite-failed", dir, "10"]).stdout.trim(), "failed");
});

// A copy of the runner whose table holds only the given rows, inside its own
// Git checkout so the residue check has a repository to compare.
function runnerWith(t, rows) {
  const root = mkdtempSync(join(tmpdir(), "foundation-run-all-retry-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const source = readFileSync(RUN_ALL, "utf8");
  const table = /cat <<'TABLE'\n[\s\S]*?\nTABLE\n/;
  assert.match(source, table);
  mkdirSync(join(root, ".claude", "tests"), { recursive: true });
  writeFileSync(join(root, ".claude", "tests", "run-all.sh"),
    source.replace(table, () => `cat <<'TABLE'\n${rows.join("\n")}\nTABLE\n`));
  spawnSync("git", ["init", "-q"], { cwd: root });
  return join(root, ".claude", "tests", "run-all.sh");
}

// A suite that timed out in a loaded pool once made the change repair a
// timeout that was not a defect; now it runs once more on its own.
test("a timed-out suite runs once alone; only an assertion failure stays failed without a retry", (t) => {
  const marks = work(t, {});
  const runner = runnerWith(t, [
    `timeout once|sh -c 'if [ -f ${marks}/once ]; then exit 0; fi; touch ${marks}/once; sleep 5'`,
    "timeout always|sleep 5",
    `assertion failure|sh -c 'echo ran >> ${marks}/failures; exit 1'`
  ]);
  const result = spawnSync("sh", [runner, "--full"], { encoding: "utf8",
    env: { ...process.env, FOUNDATION_SUITE_TIMEOUT_SECONDS: "1", FOUNDATION_TEST_JOBS: "3" } });
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stdout, /✓ timeout once\n/);
  assert.match(result.stdout, /first run timed out after 1s in the shared pool:/);
  assert.match(result.stderr, /passed after a timeout retry:\n  ↻ timeout once passed alone after timing out at 1s/);
  assert.match(result.stderr, /✗ timeout always \(timed out after 1s\)/);
  assert.match(result.stderr, /✗ assertion failure\n/);
  assert.equal(readFileSync(join(marks, "failures"), "utf8"), "ran\n", "an assertion failure is not retried");

  const off = spawnSync("sh", [runnerWith(t, ["timeout always|sleep 5"]), "--full"], { encoding: "utf8",
    env: { ...process.env, FOUNDATION_SUITE_TIMEOUT_SECONDS: "1", FOUNDATION_TIMEOUT_RETRY: "0" } });
  assert.equal(off.status, 1);
  assert.doesNotMatch(off.stderr, /running it once alone/);
});

test("the hidden forms refuse missing arguments instead of guessing", () => {
  for (const args of [["--timeout-seconds"], ["--timeout-note"], ["--timeout-note", "dir"], ["--suite-failed"]])
    assert.equal(run(args).status, 2, args.join(" "));
});

// A commit made while the gate ran failed on the checkout's index.lock, taken
// by the suites' read-only `git status` refreshes.
test("suites run without optional git locks", (t) => {
  const marks = work(t, {});
  const runner = runnerWith(t, [`lock probe|sh -c 'printf %s "$GIT_OPTIONAL_LOCKS" > ${marks}/locks'`]);
  const result = spawnSync("sh", [runner, "--full"], { encoding: "utf8", env: { ...process.env, GIT_OPTIONAL_LOCKS: "" } });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(join(marks, "locks"), "utf8"), "0");
});
