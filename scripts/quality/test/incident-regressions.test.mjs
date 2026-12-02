// Feedback layer: every closed incident of this repository names a regression
// that exists. The records pointed at `.claude/...` paths after the layout moved
// to `src/`, so four closed incidents named a test that was not there.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { incidentSummary } from "../../../src/harness/runtime/quality/incident-records.mjs";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));

test("every closed incident names a regression file that exists", () => {
  const summary = incidentSummary(ROOT);
  assert.ok(summary && summary.closed > 0, "the repository keeps closed incident records");
  assert.deepEqual(summary.missing, []);
  assert.equal(summary.closedWithRegression, summary.closed);
});

test("a stale regression path is reported as missing, not as a regression", (t) => {
  const root = mkdtempSync(join(tmpdir(), "incident-regressions-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "openspec/incidents"), { recursive: true });
  writeFileSync(join(root, "openspec/incidents/2026-01-01-stale.md"),
    "# x\n\n| Field | Value |\n|---|---|\n| Status | closed |\n| Regression | `.claude/harness/tests/gone.test.mjs` |\n");
  assert.deepEqual(incidentSummary(root).missing, ["2026-01-01-stale"]);
});
