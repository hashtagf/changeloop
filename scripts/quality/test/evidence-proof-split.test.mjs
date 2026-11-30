// contracts/evidence-proof.sh sources its shard c from evidence-proof-c.sh
// (file-size ceiling): the browser, telemetry, and waiver shards must stay
// reachable through the one entry run-harness-tests.sh sources, in order.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { REPO_ROOT } from "../coverage-ratchet.mjs";

const CONTRACTS = join(REPO_ROOT, ".claude/tests/harness/contracts");
const read = (name) => readFileSync(join(CONTRACTS, name), "utf8");

test("evidence-proof.sh sources its shard c last, and each file is under the ceiling", () => {
  const main = read("evidence-proof.sh");
  const shardC = read("evidence-proof-c.sh");
  assert.match(main.trimEnd().split("\n").at(-1), /^\. "\$HERE\/contracts\/evidence-proof-c\.sh"$/);
  for (const shard of ["c c-browser", "c c-telemetry", "c c-waive"]) {
    assert.ok(shardC.includes(`if shard_selected all ${shard}; then`), shard);
    assert.ok(!main.includes(`if shard_selected all ${shard}; then`), `${shard} runs once`);
  }
  for (const text of [main, shardC]) assert.ok(text.split("\n").length <= 1000);
});

// The shards themselves, through the runner that sources the fragment: each
// still passes every assertion it had before the move (counted on main before
// the split: c-browser 24, c-telemetry 58, c-waive 31), plus the one fragment
// guard that now also refuses a direct run of evidence-proof-c.sh.
// As run-all.sh does: a host session's FOUNDATION_* and CLAUDE_* variables
// (an agent shell running Prove) would make telemetry read the caller's usage.
function hostFreeEnv() {
  return Object.fromEntries(Object.entries(process.env)
    .filter(([key]) => !/^(FOUNDATION_|CLAUDE_FOUNDATION_PROJECT$|CLAUDE_PROJECT_DIR$|CODEX_THREAD_ID$)/.test(key)));
}

const BEFORE = { "c-browser": 24, "c-telemetry": 58, "c-waive": 31 };
for (const [shard, before] of Object.entries(BEFORE)) {
  test(`shard ${shard} runs from evidence-proof-c.sh with every assertion it had`, () => {
    const run = spawnSync("sh", [join(REPO_ROOT, ".claude/tests/harness/run-harness-tests.sh"), `evidence-proof-${shard}`],
      { cwd: REPO_ROOT, encoding: "utf8", env: hostFreeEnv(), maxBuffer: 64 * 1024 * 1024 });
    const output = `${run.stdout}\n${run.stderr}`;
    assert.equal(run.status, 0, output.slice(-2000));
    assert.equal((output.match(/^FAIL/gm) || []).length, 0);
    assert.equal((output.match(/^PASS/gm) || []).length, before + 1);
    assert.match(output, /^PASS: contract fragment refuses a direct run: evidence-proof-c\.sh/m);
  });
}
