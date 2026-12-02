// Recurring blocker `policy-guard`: three input refusals recorded as the generic
// guard in 4 changes. Each must stay a clear refusal that names its fix, so an
// agent corrects the command instead of retrying it.
//  - baseline not measured on the change: src/harness/tests/quality-baseline.test.mjs
//  - unknown pending task: src/harness/tests/agent-plan-view.test.mjs
//  - decision metadata without --decision: this file
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const FOUNDATION = fileURLToPath(new URL("../../../src/harness/foundation.mjs", import.meta.url));

function project(t) {
  const root = mkdtempSync(join(tmpdir(), "policy-guard-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, body] of [["openspec/config.yaml", "schema: foundation-standard\n"],
    [".claude/harness/foundation.mjs", "// project marker\n"], ["foundation.json", "{}\n"]]) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), body);
  }
  return root;
}

for (const flag of ["--decision-ref", "--decision-fingerprint", "--reason"]) {
  test(`advance ${flag} without --decision is refused and names --decision`, (t) => {
    const root = project(t);
    const run = spawnSync(process.execPath, [FOUNDATION, "advance", "some-change", flag, "x"],
      { cwd: root, encoding: "utf8", env: { ...process.env, CLAUDE_FOUNDATION_PROJECT: root, FOUNDATION_TELEMETRY: "0" } });
    assert.notEqual(run.status, 0);
    assert.match(`${run.stdout}${run.stderr}`, /advance decision metadata requires --decision/);
  });
}
