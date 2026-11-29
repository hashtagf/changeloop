// The shared contract fixtures in .claude/tests/lib/harness-fixture.sh, and the
// duplication ratchet that keeps the copies they replaced from coming back.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { repositoryFindings } from "../repository-findings.mjs";
import { evaluateFindingsRatchet, normalizeFindingsReport } from "../../../.claude/harness/runtime/quality/findings-ratchet.mjs";

const ROOT = resolve(fileURLToPath(new URL("../../..", import.meta.url)));
const FIXTURE = join(ROOT, ".claude/tests/lib/harness-fixture.sh");

test("counting_provider counts every run and prints the report it was given", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "counting-provider-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, ".foundation"));
  const report = '{"numTotalTests":4,"criticalCases":[{"id":"BOUNDARY","status":"pass"}]}';
  execFileSync("sh", ["-c", `. "$1" && counting_provider provider.sh runs.txt "$2"`, "sh", FIXTURE, report], { cwd: dir });
  const first = execFileSync("sh", ["provider.sh"], { cwd: dir, encoding: "utf8" });
  const second = execFileSync("sh", ["provider.sh"], { cwd: dir, encoding: "utf8" });
  assert.equal(first, `${report}\n`);
  assert.equal(second, `${report}\n`);
  assert.equal(readFileSync(join(dir, ".foundation/runs.txt"), "utf8"), "2\n", "two runs leave the counter at 2");
});

// The recorded baseline is the ceiling: no file may hold more copied blocks
// than it records, so the copies the helpers replaced cannot come back.
test("the repository's duplication stays within its recorded baseline", async () => {
  const baseline = JSON.parse(readFileSync(join(ROOT, "quality/baselines/root/duplication-v1.json"), "utf8"));
  const value = evaluateFindingsRatchet({ baseline,
    current: normalizeFindingsReport({ repository: "root", tool: baseline.tool, findings: await repositoryFindings("duplication") }) });
  assert.equal(value.status, "pass", JSON.stringify(value.regressions.slice(0, 5)));
  assert.ok(baseline.findings.filter((row) => row.path.endsWith("evidence-proof.sh")).length <= 3,
    "evidence-proof.sh keeps its copies at or below 3");
});
