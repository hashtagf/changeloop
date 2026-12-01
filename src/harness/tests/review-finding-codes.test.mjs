// AI review findings name a category from a fixed list, so `cloop lessons`
// can count one kind of mistake across changes. A reviewer that sends no
// code, or one outside the list, still validates and counts as uncoded.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { REVIEW_FINDING_CODES, REVIEW_FINDING_CODE_GUIDE } from "../runtime/contracts/review-finding-codes.mjs";
import { REVIEW_SCHEMA, validReview } from "../runtime/evidence/review-result-validation.mjs";
import { normalizeReviewCompletionFindings } from "../runtime/evidence/review-attempt-values.mjs";
import { normalizedReviewFinding } from "../runtime/evidence/review-closure-receipts.mjs";
import { createHash } from "node:crypto";

// The harness's stableHash: plain JSON, so key order matters as well as values.
const stableHash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
import { createLessonsRuntime } from "../runtime/observability/lessons-runtime.mjs";

const finding = (extra = {}) => ({ id: "F1", severity: "major", path: "src/a.js", line: 1, message: "m",
  claimIds: [], verificationCaseIds: [], ...extra });
const review = (findings) => ({ status: "fail", summary: "s", findings, verifiedFindingIds: [], scenarioCoverage: [], specGaps: [] });

test("the review schema asks every finding for a code from the fixed list, or null", () => {
  const item = REVIEW_SCHEMA.properties.findings.items;
  assert.ok(item.required.includes("code"), "structured output requires every property");
  assert.deepEqual(item.properties.code.anyOf[0].enum, [...REVIEW_FINDING_CODES]);
  assert.deepEqual(item.properties.code.anyOf[1], { type: "null" });
  assert.deepEqual(Object.keys(REVIEW_FINDING_CODE_GUIDE), [...REVIEW_FINDING_CODES], "every code is explained to the reviewer");
  assert.equal(REVIEW_FINDING_CODES.length, 12);
});

test("a reviewer without a code still validates; a valid code is kept and an unknown one dropped", () => {
  assert.equal(validReview(review([finding()])), true, "an older reviewer without code");
  assert.equal(validReview(review([finding({ code: "silent-pass" })])), true);
  const [kept, malformed, unlisted, absent] = normalizeReviewCompletionFindings({ findings: [
    finding({ id: "a", code: "silent-pass" }), finding({ id: "b", code: "Made Up" }), finding({ id: "c", code: "flaky" }),
    finding({ id: "d" })] });
  assert.equal(kept.code, "silent-pass");
  for (const row of [malformed, unlisted, absent]) assert.equal("code" in row, false, row.id);
});

test("the repository's lessons.md marks contract-invalid enforced by an existing check", (t) => {
  const repository = new URL("../../../", import.meta.url).pathname;
  const root = mkdtempSync(join(tmpdir(), "lessons-enforced-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const logs = join(root, "logs");
  for (const id of ["alpha", "beta", "gamma"]) {
    mkdirSync(join(logs, id), { recursive: true });
    writeFileSync(join(logs, id, "operations.jsonl"),
      `${JSON.stringify({ status: "blocked", blocker: { code: "contract-invalid" } })}\n`);
  }
  const value = createLessonsRuntime({ runtimeDir: join(root, "runtime"), evidenceDir: join(root, "evidence"), logsDir: logs,
    reviewAttemptRecords: () => [], lessonsDocument: join(repository, "openspec/lessons.md"),
    projectFileExists: (path) => existsSync(join(repository, path)), fail: (message) => { throw new Error(message); } }).lessonsValue(3);
  assert.equal(value.lessons.find((row) => row.code === "contract-invalid")?.status, "enforced");
});

test("lessons count a coded review finding that recurs across three changes", (t) => {
  const root = mkdtempSync(join(tmpdir(), "review-finding-codes-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const store = join(root, ".foundation");
  const attempts = {};
  for (const id of ["alpha", "beta", "gamma"]) {
    mkdirSync(join(store, "runtime"), { recursive: true });
    writeFileSync(join(store, "runtime", `${id}.json`), JSON.stringify({ id, status: "archived" }));
    // The attempt record keeps only listed codes, so an invented one arrives uncoded.
    attempts[id] = [{ findings: normalizeReviewCompletionFindings({ findings: [
      finding({ code: "silent-pass" }), finding({ id: "F2" }), finding({ id: "F3", code: "made-up" })] }) }];
  }
  const value = createLessonsRuntime({ runtimeDir: join(store, "runtime"), evidenceDir: join(store, "evidence"),
    logsDir: join(store, "logs"), reviewAttemptRecords: (id) => attempts[id] || [],
    fail: (message) => { throw new Error(message); } }).lessonsValue(3);
  const lesson = value.lessons.find((row) => row.code === "silent-pass");
  assert.equal(lesson.source, "review");
  assert.equal(lesson.changeCount, 3);
  assert.equal(value.uncoded.review, 6, "the uncoded and unlisted findings are still counted, not lost");
  assert.equal(value.lessons.some((row) => row.code === "made-up"), false);
});

// The receipt records findings through normalizedReviewFinding and the attempt
// through normalizeReviewCompletionFindings; the receipt is valid only when
// both digests match, so a coded finding must look the same on both sides.
test("a receipt's finding row equals the attempt's for coded, uncoded, and unlisted codes", () => {
  for (const code of ["missing-failure-path", undefined, "made-up", null]) {
    const raw = finding(code === undefined ? {} : { code });
    const [attempt] = normalizeReviewCompletionFindings({ findings: [raw] });
    const receipt = normalizedReviewFinding(raw);
    assert.deepEqual(receipt, attempt, String(code));
    assert.equal(stableHash([receipt]), stableHash([attempt]), String(code));
  }
  assert.equal(normalizedReviewFinding(finding({ code: "missing-failure-path" })).code, "missing-failure-path");
  assert.equal("code" in normalizedReviewFinding(finding()), false, "an uncoded row keeps its prior shape");
});
