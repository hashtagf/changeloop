import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  DIGEST_MAX_CHARS, failureDigest, failureDigests, receiptFailureDigest
} from "../runtime/evidence/failure-digest.mjs";
import { assertProofCollectionOutcomes } from "../runtime/evidence/proof-execution-steps.mjs";
import { proofOperationAction } from "../runtime/workflow/advance/advance-actions.mjs";
import { createProofRepairStops } from "../runtime/evidence/proof-execution/repair-stops.mjs";

const NODE_LOG = [
  "status=1 signal= timedOut=false",
  "durationMs=120",
  "",
  "✔ passes (0.3ms)",
  "✖ rejects an empty title (1.2ms)",
  "✖ keeps the order (0.8ms)",
  "ℹ tests 3",
  "ℹ fail 2",
  "",
  "✖ failing tests:",
  "",
  "test at src/a.test.mjs:12:3",
  "✖ rejects an empty title (1.2ms)",
  "  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:",
  "    at TestContext.<anonymous> (/work/sandbox/src/a.test.mjs:14:10)",
  "    at node:internal/test_runner/test:1:1",
  "    at Object.run (/work/sandbox/node_modules/x/index.js:3:1)"
].join("\n");

test("a node test log names the failed tests, their locations, and the assertion", () => {
  const digest = failureDigest(NODE_LOG, { logPath: "/logs/test.log", workspace: "/work/sandbox" });
  assert.equal(digest.kind, "excerpt");
  assert.deepEqual(digest.failures, ["rejects an empty title", "keeps the order"]);
  assert.ok(digest.locations.includes("src/a.test.mjs:12"));
  assert.ok(digest.locations.includes("src/a.test.mjs:14"));
  assert.equal(digest.locations.some((row) => row.includes("node_modules") || row.startsWith("node:")), false);
  assert.match(digest.excerpt, /AssertionError/);
  assert.doesNotMatch(digest.excerpt, /✔ passes/);
  assert.equal(digest.logPath, "/logs/test.log");
});

test("an unrecognized log falls back to its tail", () => {
  const lines = Array.from({ length: 100 }, (_, index) => `line ${index}`);
  const digest = failureDigest(lines.join("\n"));
  assert.equal(digest.kind, "tail");
  assert.match(digest.excerpt, /line 99$/);
  assert.doesNotMatch(digest.excerpt, /line 10\n/);
});

test("a huge log is bounded and reports what it cut", () => {
  const huge = Array.from({ length: 20000 }, (_, index) => `✖ test number ${index} failed badly`).join("\n");
  const digest = failureDigest(huge);
  assert.ok(digest.excerpt.length <= DIGEST_MAX_CHARS);
  assert.ok(digest.truncated > 0);
  assert.equal(digest.failures.length, 10);
});

test("a secret in a failure line is redacted", () => {
  const token = `ghp_${"a1B2c3D4e5".repeat(4)}`;
  const digest = failureDigest(`✖ uses ${token} to call the API`);
  assert.equal(JSON.stringify(digest).includes(token), false);
  assert.match(digest.excerpt, /\[redacted: secret\/github-token\]/);
});

test("escaped suite output inside a JSON log is expanded", () => {
  const stderr = "affected tests: 3\n✗ lint ratchet\n\nlint ratchet: 1 regression(s) over the baseline\n  src/x.mjs: 833 lines (allowed 797 lines)\n";
  const log = `status=0\n{\n  "lanes": [\n    {\n      "stderr": ${JSON.stringify(stderr)},\n      "status": "fail"\n    }\n  ]\n}`;
  const digest = failureDigest(log);
  assert.match(digest.excerpt, /✗ lint ratchet/);
  assert.match(digest.excerpt, /1 regression\(s\) over the baseline/);
  assert.match(digest.excerpt, /833 lines \(allowed 797 lines\)/);
  assert.ok(digest.failures.includes("lint ratchet"));
});

function receiptStore(t) {
  const root = mkdtempSync(join(tmpdir(), "failure-digest-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, ".foundation", "logs", "c"), { recursive: true });
  writeFileSync(join(root, ".foundation", "logs", "c", "test.log"), NODE_LOG);
  const receipts = {
    test: { provider: "test", status: "fail", artifacts: [{ type: "command-log", sourcePath: ".foundation/logs/c/test.log" }] },
    lint: { provider: "lint", status: "fail", artifacts: [] }
  };
  return { root, read: (_id, provider) => receipts[provider] || null };
}

test("failed receipts with a readable command log get a digest with an absolute log path", (t) => {
  const { root, read } = receiptStore(t);
  const digest = receiptFailureDigest(read("c", "test"), "test", { start: join(root, ".foundation", "sandboxes") });
  assert.equal(digest.provider, "test");
  assert.equal(digest.logPath, join(root, ".foundation", "logs", "c", "test.log"));
  assert.equal(receiptFailureDigest(read("c", "lint"), "lint", { start: root }), null);
  assert.equal(receiptFailureDigest({ status: "pass", artifacts: [] }), null);
});

test("an evidence collection failure carries the failed providers' digests", () => {
  const digests = [{ provider: "test", kind: "excerpt" }];
  assert.throws(() => assertProofCollectionOutcomes(
    [{ provider: "test", status: "fail" }, { provider: "lint", status: "pass" }],
    (failed) => failed.map((row) => row.provider) && digests),
  (error) => /evidence collection failed: test:fail/.test(error.message) &&
    error.details.failureDigests === digests);
  assert.throws(() => assertProofCollectionOutcomes([{ provider: "test", status: "fail" }], () => []),
    (error) => error.details === undefined);
});

test("failureDigests leaves out providers without a readable log", () => {
  assert.deepEqual(failureDigests(() => null, "c", [{ provider: "test" }]), []);
});

test("a failed provider receipt becomes REPAIR failureDigests through the evidence repair stop", (t) => {
  const { root, read } = receiptStore(t);
  const previous = process.cwd();
  process.chdir(join(root, ".foundation"));
  t.after(() => process.chdir(previous));
  let record = null;
  const stops = createProofRepairStops({
    visualReceipt: read, loadRuntime: () => ({}), saveRuntime: () => {},
    performanceRegression: () => null, deliveredAiAttempts: () => [], stableHash: JSON.stringify,
    writeAdvance: (_id, value) => { record = value; return value; }
  });
  const written = stops.writeEvidenceRepairStop("c", { workspaceHash: "h" }, {}, [
    { provider: "test", capability: "test", validity: "fail", reason: "test is fail" },
    { provider: "lint", capability: "static-analysis", validity: "fail", reason: "lint is fail" }
  ]);
  assert.equal(written.status, "ACTION_REQUIRED");
  assert.deepEqual(record.failureDigests.map((row) => row.provider), ["test"]);
  assert.equal(record.failureDigests[0].logPath,
    join(realpathSync(root), ".foundation", "logs", "c", "test.log"));
  assert.deepEqual(record.failureDigests[0].failures, ["rejects an empty title", "keeps the order"]);
  const envelope = proofOperationAction("c", written);
  assert.equal(envelope.action, "REPAIR");
  assert.deepEqual(envelope.failureDigests, record.failureDigests);
});

test("a REPAIR envelope carries the proof result's failure digests", () => {
  const digests = [{ provider: "test", kind: "excerpt", failures: ["x"] }];
  const value = proofOperationAction("c", {
    status: "ACTION_REQUIRED", next: [{ reason: "repair" }], repairPlan: { tasks: [] }, failureDigests: digests
  });
  assert.equal(value.action, "REPAIR");
  assert.deepEqual(value.failureDigests, digests);
});
