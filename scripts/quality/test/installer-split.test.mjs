// The installer smoke suite runs two files since the host-adapter half moved
// out of run-installer-tests.sh (file-size ceiling). Before the split the one
// file ran 436 assertions; the two halves together must still run all of them
// (441 since the five shim-fallback assertions, 444 since the three
// foundation.json formatting assertions).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { REPO_ROOT } from "../coverage-ratchet.mjs";

const HARNESS = join(REPO_ROOT, "src/tests/harness");

test("the installer smoke suite runs both halves", () => {
  const runAll = readFileSync(join(REPO_ROOT, "src/tests/run-all.sh"), "utf8");
  assert.match(runAll, /^installer smoke\|sh "\$HERE\/harness\/run-installer-tests\.sh" && sh "\$HERE\/harness\/run-installer-host-tests\.sh"$/m);
  for (const file of ["run-installer-tests.sh", "run-installer-host-tests.sh"])
    assert.ok(readFileSync(join(HARNESS, file), "utf8").split("\n").length <= 1000, file);
});

// Running both halves is the installer smoke itself, a slow-tier suite the
// default gate leaves out. Inside the default gate or an affected run it made
// this suite the gate's critical path (about 140 of 320 seconds), so it runs
// where the installer smoke runs: --full (CI), --release, or directly.
const defaultTier = ["fast", "affected"].includes(process.env.FOUNDATION_RUN_ALL_TIER || "");

test("the two halves run every installer assertion the single file ran", {
  timeout: 900_000, skip: defaultTier && "the installer smoke runs in --full; the default gate leaves it out"
}, () => {
  const run = (file) => {
    const result = spawnSync("sh", [join(HARNESS, file)], { cwd: REPO_ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    const output = `${result.stdout}\n${result.stderr}`;
    assert.equal(result.status, 0, output.slice(-2000));
    return { pass: (output.match(/^PASS/gm) || []).length, fail: (output.match(/^FAIL/gm) || []).length };
  };
  const main = run("run-installer-tests.sh");
  const hosts = run("run-installer-host-tests.sh");
  assert.equal(main.fail + hosts.fail, 0);
  assert.equal(main.pass + hosts.pass, 444);
});
