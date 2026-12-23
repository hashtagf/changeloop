// EDIT/REPAIR envelopes carry the severe review findings archived changes
// hit in the same file or folder: same file first, newest first, at most
// three, archived changes only, files that still exist only.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { MAX_PRIOR_FAILURES, priorFailures, selfCheck, withPriorFailures } from "../runtime/observability/repair-memory.mjs";
import { relatedFiles } from "../runtime/quality/related-files.mjs";
import { envelopeContextFiles } from "../runtime/workflow/advance/advance-envelope.mjs";

function write(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof value === "string" ? value : JSON.stringify(value));
}

function stores(t) {
  const root = mkdtempSync(join(tmpdir(), "repair-memory-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const runtimeDir = join(root, "runtime");
  const evidenceDir = join(root, "evidence");
  const workspace = join(root, "workspace");
  for (const path of ["src/pay/x.mjs", "src/pay/y.mjs", "src/other/z.mjs"]) write(join(workspace, path), "export {};\n");
  const change = (id, status, at, findings) => {
    write(join(runtimeDir, `${id}.json`), { id, status, archivedAt: at });
    write(join(evidenceDir, id, "review-attempts", "0001-a.json"), { resultStatus: "fail", completedAt: at, findings });
  };
  return { runtimeDir, evidenceDir, workspace, change };
}

const finding = (path, code, severity = "major", line = 10) => ({ path: `root/${path}`, line, code, severity, message: `${code} happened` });

test("a severe finding on the task's file from an archived change is shown", (t) => {
  const value = stores(t);
  value.change("a", "archived", "2026-11-01T00:00:00Z", [finding("src/pay/x.mjs", "idempotency"), finding("src/pay/x.mjs", "style", "minor")]);
  const result = priorFailures(value, { workspace: value.workspace, files: [join(value.workspace, "src/pay/x.mjs")] });
  assert.deepEqual(result.priorFailures, [{ change: "a", path: "src/pay/x.mjs", line: 10, code: "idempotency",
    severity: "major", summary: "idempotency happened", at: "2026-11-01T00:00:00Z" }]);
});

test("unarchived changes and deleted files are left out", (t) => {
  const value = stores(t);
  value.change("open", "building", "2026-11-02T00:00:00Z", [finding("src/pay/x.mjs", "open-change")]);
  value.change("gone", "archived", "2026-11-03T00:00:00Z", [finding("src/pay/deleted.mjs", "deleted-file")]);
  const result = priorFailures(value, { workspace: value.workspace, files: [join(value.workspace, "src/pay/x.mjs")] });
  assert.deepEqual(result.priorFailures, []);
});

test("same file first, then newest, at most three", (t) => {
  const value = stores(t);
  value.change("old", "archived", "2026-10-01T00:00:00Z", [finding("src/pay/x.mjs", "old-same-file")]);
  value.change("new", "archived", "2026-11-20T00:00:00Z", [finding("src/pay/y.mjs", "folder-1"), finding("src/pay/y.mjs", "folder-2", "blocker", 3),
    finding("src/pay/y.mjs", "folder-3", "major", 4), finding("src/other/z.mjs", "elsewhere")]);
  const result = priorFailures(value, { workspace: value.workspace, files: [join(value.workspace, "src/pay/x.mjs")] });
  assert.equal(result.priorFailures.length, MAX_PRIOR_FAILURES);
  assert.equal(result.priorFailures[0].code, "old-same-file");
  assert.equal(result.priorFailures.some((row) => row.code === "elsewhere"), false);
});

test("the EDIT/REPAIR context carries prior failures beside related files through the composed builder", (t) => {
  const value = stores(t);
  value.change("a", "archived", "2026-11-01T00:00:00Z", [finding("src/pay/x.mjs", "idempotency")]);
  write(join(value.workspace, "src/pay/x.test.mjs"), "import \"./x.mjs\";\n");
  write(join(value.workspace, "openspec/changes/c/proposal.md"), "# c\n");
  const context = envelopeContextFiles({
    packetDir: join(value.workspace, "openspec", "changes", "c"),
    state: { workspace: { path: value.workspace, mode: "copy" } },
    tasks: [{ id: "T001", allowedPaths: ["src/pay/x.mjs"] }],
    related: withPriorFailures(relatedFiles, { runtimeDir: value.runtimeDir, evidenceDir: value.evidenceDir })
  });
  assert.equal(context.priorFailures[0].code, "idempotency");
  assert.equal(context.relatedFiles[0].reason, "covering-test", "related files are kept");
  const wiring = readFileSync(fileURLToPath(new URL("../runtime/composition/delivery-wiring.mjs", import.meta.url)), "utf8");
  assert.match(wiring, /relatedFiles: withRepairLessons\(withQualityContext\(withInvariantGaps\(withPriorFailures\(relatedFiles, \{ runtimeDir: RUNTIME, evidenceDir: EVIDENCE_VAULT \}\)\), \{ root: ROOT, recurring: recurringReviewFindings \}\), lessonStores\)/,
    "the advance runtime receives the composed builder over the real runtime and evidence stores");
  assert.match(wiring, /lessonDraft: \(id\) => lessonDraft\(lessonStores, id\)/);
});

test("the self-check lists the project's most frequent checkable review codes", (t) => {
  const value = stores(t);
  value.change("a", "archived", "2026-11-01T00:00:00Z", [finding("src/pay/x.mjs", "silent-pass"),
    finding("src/pay/x.mjs", "silent-pass", "blocker", 2), finding("src/pay/y.mjs", "silent-pass", "major", 3),
    finding("src/pay/y.mjs", "data-integrity"), finding("src/pay/y.mjs", "data-integrity", "major", 4),
    ...Array.from({ length: 5 }, (_, index) => finding("src/pay/x.mjs", "style", "major", index + 20))]);
  value.change("open", "building", "2026-11-02T00:00:00Z", Array.from({ length: 9 }, (_, index) =>
    finding("src/pay/x.mjs", "scope-drift", "major", index + 40)));
  assert.deepEqual(selfCheck(value).selfCheck.map((row) => [row.code, row.seen]), [["silent-pass", 3], ["data-integrity", 2]]);
  assert.match(selfCheck(value).selfCheck[0].check, /reports success without doing the work/);
});

test("without history the self-check is the three default checks", (t) => {
  const value = stores(t);
  assert.deepEqual(selfCheck(value).selfCheck.map((row) => [row.code, row.seen]),
    [["test-cannot-fail", 0], ["silent-pass", 0], ["missing-failure-path", 0]]);
  const context = withPriorFailures(() => ({}), value)({ workspace: value.workspace, files: [] });
  assert.equal(context.selfCheck.length, 3, "the composed envelope builder carries it");
});

test("no workspace or no task file gives an empty list", (t) => {
  const value = stores(t);
  assert.deepEqual(priorFailures(value, {}).priorFailures, []);
  assert.deepEqual(priorFailures(value, { workspace: value.workspace, files: [] }).priorFailures, []);
});
