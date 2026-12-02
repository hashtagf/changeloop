// Review finding → check: recurring codes get a draft check by kind, the
// per-folder checklist for envelopes, and closed incidents without a
// regression name the record and a draft test path.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { LESSONS_DEFAULT_MIN_CHANGES, createLessonsRuntime, minChangesValue, recurringReviewFindings, suggestedCheck }
  from "../runtime/observability/lessons-runtime.mjs";
import { incidentHintText, incidentSummary } from "../runtime/quality/incident-records.mjs";

const finding = (code, path = "src/a/x.mjs") => ({ id: "F", severity: "major", path, message: "m", ...(code ? { code } : {}) });
const attemptDir = (root, id) => join(root, ".foundation", "evidence", id, "review-attempts");
function archive(root, id, findings) {
  mkdirSync(attemptDir(root, id), { recursive: true });
  writeFileSync(join(attemptDir(root, id), "001.json"), JSON.stringify({ findings }));
}
const temp = (t) => { const root = mkdtempSync(join(tmpdir(), "finding-checks-")); t.after(() => rmSync(root, { recursive: true, force: true })); return root; };

test("a review code in two archived changes is a lesson by default, with a draft check by kind", (t) => {
  const root = temp(t);
  archive(root, "alpha", [finding("boundary-violation"), finding("docs-drift")]);
  archive(root, "beta", [finding("boundary-violation"), finding("silent-pass")]);
  archive(root, "gamma", [finding("docs-drift")]);
  const store = join(root, ".foundation");
  const runtime = createLessonsRuntime({ runtimeDir: join(store, "runtime"), evidenceDir: join(store, "evidence"),
    logsDir: join(store, "logs"), fail: (m) => { throw new Error(m); },
    reviewAttemptRecords: (id) => [{ findings: id === "alpha" ? [finding("boundary-violation"), finding("docs-drift")]
      : id === "beta" ? [finding("boundary-violation"), finding("silent-pass")] : [finding("docs-drift")] }] });
  assert.equal(LESSONS_DEFAULT_MIN_CHANGES, 2);
  const { lessons } = runtime.lessonsValue();
  assert.deepEqual(lessons.map((row) => row.code).sort(), ["boundary-violation", "docs-drift"], "silent-pass has one change");
  const kind = (code) => lessons.find((row) => row.code === code).adoption.draftCheck;
  assert.equal(kind("boundary-violation").kind, "architecture-rule");
  assert.equal(kind("boundary-violation").path, "quality/foundation-quality.json");
  assert.equal(kind("docs-drift").kind, "lint-rule");
  assert.equal(suggestedCheck("silent-pass", "review"), "silent-pass-test");
  assert.equal(suggestedCheck("silent-pass"), "investigate", "blocker mapping is unchanged");
  assert.equal(runtime.lessonsValue(3).lessons.length, 0, "the flag still raises the threshold");
  assert.equal(minChangesValue("1"), null);
});

test("a test-kind review code drafts a test path", (t) => {
  const store = join(temp(t), ".foundation");
  const runtime = createLessonsRuntime({ runtimeDir: join(store, "runtime"), evidenceDir: join(store, "evidence"),
    logsDir: join(store, "logs"), fail: () => {},
    reviewAttemptRecords: () => [{ findings: [finding("missing-failure-path")] }] });
  mkdirSync(join(store, "logs", "a"), { recursive: true }); mkdirSync(join(store, "logs", "b"), { recursive: true });
  const [lesson] = runtime.lessonsValue().lessons;
  assert.deepEqual(lesson.adoption.draftCheck, { kind: "test", check: "failure-path-test",
    path: "tests/regression/missing-failure-path", outline: lesson.enforcement.how });
});

test("recurringReviewFindings returns at most three recurring codes under the folder", (t) => {
  const root = temp(t);
  for (const id of ["a", "b", "c"]) archive(root, id, [
    finding("silent-pass"), finding("docs-drift"), finding("scope-drift"), finding("security"), finding("silent-pass", "src/other/y.mjs")]);
  archive(root, "d", [finding("silent-pass")]);
  const rows = recurringReviewFindings(root, "src/a");
  assert.equal(rows.length, 3);
  assert.deepEqual(Object.keys(rows[0]), ["code", "summary", "changes"]);
  assert.deepEqual(rows.map((row) => row.code), ["silent-pass", "docs-drift", "scope-drift"], "most changes first, ties by code");
  assert.deepEqual(recurringReviewFindings(root, "src/other"), [{ code: "silent-pass", summary: rows[0].summary, changes: 3 }]);
  assert.deepEqual(recurringReviewFindings(root, "src/a/x.mjs").length, 3, "a file path matches too");
  assert.deepEqual(recurringReviewFindings(root, "src/none"), []);
  assert.deepEqual(recurringReviewFindings(join(root, "missing"), "src"), [], "no store measures nothing");
});

test("a closed incident without a regression names its record and a draft test path", (t) => {
  const root = temp(t);
  mkdirSync(join(root, "openspec/incidents"), { recursive: true });
  writeFileSync(join(root, "openspec/incidents/2026-01-02-b.md"), "| Status | closed |\n| Regression | none yet |\n");
  writeFileSync(join(root, "openspec/incidents/2026-01-01-a.md"), "| Status | closed |\n| Regression | `t.test.js` |\n");
  writeFileSync(join(root, "t.test.js"), "");
  const summary = incidentSummary(root);
  assert.deepEqual(summary.missing, ["2026-01-02-b"]);
  assert.deepEqual(summary.hints, [{ id: "2026-01-02-b", file: "openspec/incidents/2026-01-02-b.md",
    draftTestPath: "tests/regression/incident-2026-01-02-b.test" }]);
  assert.match(incidentHintText(summary.hints), /2026-01-02-b \(openspec\/incidents\/2026-01-02-b\.md → add tests\/regression\/incident-2026-01-02-b\.test\)/);
});
