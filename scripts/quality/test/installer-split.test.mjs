// The installer smoke suite runs two files since the host-adapter half moved
// out of run-installer-tests.sh (file-size ceiling). Before the split the one
// file ran 436 assertions; the two halves together must still run all of them.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { REPO_ROOT } from "../coverage-ratchet.mjs";

const HARNESS = join(REPO_ROOT, ".claude/tests/harness");

test("the installer smoke suite runs both halves", () => {
  const runAll = readFileSync(join(REPO_ROOT, ".claude/tests/run-all.sh"), "utf8");
  assert.match(runAll, /^installer smoke\|sh "\$HERE\/harness\/run-installer-tests\.sh" && sh "\$HERE\/harness\/run-installer-host-tests\.sh"$/m);
  for (const file of ["run-installer-tests.sh", "run-installer-host-tests.sh"])
    assert.ok(readFileSync(join(HARNESS, file), "utf8").split("\n").length <= 1000, file);
});

test("the two halves run every installer assertion the single file ran", { timeout: 900_000 }, () => {
  const run = (file) => {
    const result = spawnSync("sh", [join(HARNESS, file)], { cwd: REPO_ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    const output = `${result.stdout}\n${result.stderr}`;
    assert.equal(result.status, 0, output.slice(-2000));
    return { pass: (output.match(/^PASS/gm) || []).length, fail: (output.match(/^FAIL/gm) || []).length };
  };
  const main = run("run-installer-tests.sh");
  const hosts = run("run-installer-host-tests.sh");
  assert.equal(main.fail + hosts.fail, 0);
  assert.equal(main.pass + hosts.pass, 436);
});
