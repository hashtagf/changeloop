// The repository's own formatting, CRAP and fast-test lanes (scripts/quality/
// format-list.mjs, crap-report.mjs, test-fast.mjs): what each reports, and
// that each reads as unmeasured rather than clean when it did not run.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { parseFormatList, FORMAT_DONE } from "../../../src/harness/runtime/quality/static-adapters.mjs";
import { normalizeCrapReport } from "../../../src/harness/runtime/quality/quality-protocol.mjs";
import { formatViolations, listUnformatted } from "../format-list.mjs";
import { protocolFunctions } from "../crap-report.mjs";
import { SLOW_UNITS, fastTestFiles, hostFreeEnvironment } from "../test-fast.mjs";

test("formatViolations names each whitespace defect and accepts a clean file", () => {
  assert.deepEqual(formatViolations("a.mjs", "const a = 1;\n"), []);
  assert.deepEqual(formatViolations("a.mjs", "const a = 1;"), ["no final newline"]);
  assert.deepEqual(formatViolations("a.mjs", "a\r\nb\r\n").includes("CRLF"), true);
  assert.deepEqual(formatViolations("a.mjs", "a \n"), ["trailing whitespace"]);
  assert.deepEqual(formatViolations("a.mjs", "a\n\n"), ["blank lines at end of file"]);
  assert.deepEqual(formatViolations("a.json", "{\n\t\"a\": 1\n}\n"), ["tab indentation"]);
  // A Markdown hard break (two trailing spaces after text) is deliberate.
  assert.deepEqual(formatViolations("a.md", "line  \nnext\n"), []);
  assert.deepEqual(formatViolations("a.md", "line \nnext\n"), ["trailing whitespace"]);
});

test("the format lane lists a dirty file and ends with the completion marker", (t) => {
  const root = mkdtempSync(join(tmpdir(), "format-list-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  spawnSync("git", ["init", "-q"], { cwd: root });
  mkdirSync(join(root, "src"));
  writeFileSync(join(root, "src/dirty.mjs"), "const a = 1; \n");
  writeFileSync(join(root, "src/clean.mjs"), "const b = 2;\n");
  assert.deepEqual(listUnformatted(root), ["src/dirty.mjs"]);
  const run = spawnSync(process.execPath, [join(import.meta.dirname, "../format-list.mjs"), root], { encoding: "utf8" });
  assert.equal(run.status, 0);
  assert.ok(run.stdout.trim().endsWith(FORMAT_DONE));
  assert.deepEqual(parseFormatList(run.stdout).map((finding) => finding.path), ["src/dirty.mjs"]);
});

test("a formatter listing without the marker is an error, not a clean lane", () => {
  assert.throws(() => parseFormatList(""), /may not be installed/);
});

test("crap rows keep unmapped functions unscored and map coverage kinds to the protocol", () => {
  const rows = protocolFunctions({ functions: [
    { path: "src/harness/runtime/a.mjs", name: "f", line: 3, column: 1, endLine: 9, cyclomatic: 4, coverageStatus: "mapped", coveragePercent: 50, crap: 6, },
    { path: "src/harness/runtime/a.mjs", name: "g", line: 12, column: 1, endLine: 12, cyclomatic: 2, coverageStatus: "unmapped", coveragePercent: null, crap: null }
  ] });
  assert.deepEqual(rows.map((row) => [row.coverageKind, row.mapping, row.crap]),
    [["branch", "exact", 6], ["unavailable", "unmapped", null]]);
  const report = { protocol: "foundation-crap-v1", repository: "root", repositoryCommit: null,
    workspaceDigest: `sha256:${"0".repeat(64)}`, language: "javascript",
    tool: { name: "t", version: "1", adapterVersion: "1", configDigest: `sha256:${"1".repeat(64)}` }, functions: rows };
  assert.doesNotThrow(() => normalizeCrapReport(report));
});

test("the fast tier excludes the fixture-heavy suites and the host session variables", () => {
  const files = fastTestFiles();
  assert.ok(files.length > 100);
  for (const name of SLOW_UNITS) assert.equal(files.some((file) => file.endsWith(name)), false);
  const env = hostFreeEnvironment({ PATH: "/bin", CLAUDE_FOUNDATION_PROJECT: "/x", FOUNDATION_GUARDRAIL_MODE: "block", FOUNDATION_TEST_JOBS: "2" });
  assert.equal(env.CLAUDE_FOUNDATION_PROJECT, undefined);
  assert.equal(env.FOUNDATION_GUARDRAIL_MODE, undefined);
  assert.equal(env.FOUNDATION_TEST_JOBS, "2");
});
