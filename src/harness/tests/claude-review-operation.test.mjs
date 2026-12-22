import assert from "node:assert/strict";
import test from "node:test";

import {
  claudeReviewerArguments, claudeReviewerEnvironment, claudeReviewerFailure, claudeStructuredReview, driveReviewSteps, reviewerSessionIsForbidden, runClaudeReviewSteps
} from "../runtime/evidence/configured-reviewer.mjs";
import { REVIEW_SCHEMA } from "../runtime/evidence/review-result-validation.mjs";

const runClaudeReviewOperation = (context, ...args) =>
  driveReviewSteps(runClaudeReviewSteps(context, ...args), context.spawn);

const config = {
  executable: "claude", modelId: "opus", reasoningEffort: "high"
};
const review = {
  status: "pass", summary: "review passed", findings: [],
  verifiedFindingIds: []
};

function envelope(overrides = {}) {
  return JSON.stringify({
    type: "result", subtype: "success", is_error: false,
    session_id: "fresh-session", structured_output: review,
    ...overrides
  });
}

function fixture(result, overrides = {}) {
  const calls = { persisted: [], normalized: [], spawned: [] };
  const context = {
    env: { CLAUDECODE: "nested", KEEP: "yes" },
    uuid: () => "requested-session",
    spawn: (...args) => { calls.spawned.push(args); return result; },
    persist: (...args) => { calls.persisted.push(args); return args[3]; },
    normalizeReview: (...args) => {
      calls.normalized.push(args);
      return { status: "normalized", sessionId: args[4] };
    },
    ...overrides
  };
  return { calls, context };
}

test("Claude environment and arguments isolate the reviewer invocation", () => {
  // A reviewer reads untrusted repository text: it gets an allow-list, not the shell.
  const source = { CLAUDECODE: "nested", PATH: "/bin", HOME: "/h", ANTHROPIC_API_KEY: "k",
    GITHUB_TOKEN: "secret", DATABASE_URL: "postgres://x", AWS_SECRET_ACCESS_KEY: "aws", LC_ALL: "C" };
  const environment = claudeReviewerEnvironment(source, "change-a");
  assert.deepEqual(environment, { PATH: "/bin", HOME: "/h", ANTHROPIC_API_KEY: "k", LC_ALL: "C",
    FOUNDATION_CHANGE_ID: "change-a" });
  assert.equal(source.CLAUDECODE, "nested");
  assert.equal(claudeReviewerEnvironment({ ...source, CLAUDE_CODE_USE_BEDROCK: "1" }, "c").AWS_SECRET_ACCESS_KEY, "aws",
    "Bedrock credentials pass only when Claude Code is set to Bedrock");
  assert.equal(claudeReviewerEnvironment(source, "c", ["DATABASE_URL"]).DATABASE_URL, "postgres://x",
    "envFrom names an extra variable explicitly");

  const args = claudeReviewerArguments(config, { schemaVersion: 4 }, "session-a");
  assert.equal(args[args.indexOf("--model") + 1], "opus");
  assert.equal(args[args.indexOf("--effort") + 1], "high");
  assert.equal(args[args.indexOf("--session-id") + 1], "session-a");
  assert.equal(args[args.indexOf("--tools") + 1], "Read,Glob,Grep");
  assert.deepEqual(JSON.parse(args[args.indexOf("--json-schema") + 1]),
    REVIEW_SCHEMA);
  assert.match(args.at(-1), /"schemaVersion":4/);
});

test("Claude failure classification preserves envelope and process diagnostics", () => {
  assert.deepEqual(claudeReviewerFailure({ status: 0 }, {
    envelopeError: "missing-result"
  }, ""), {
    status: "error", sessionId: null,
    summary: "Claude Code reviewer returned an invalid event envelope (missing-result)"
  });
  assert.equal(claudeReviewerFailure({ status: 0 }, {
    envelopeError: "conflict"
  }, "session-a").sessionId, "session-a");
  assert.match(claudeReviewerFailure({ status: 0, error: new Error("spawn") },
    null, null).summary, /spawn/);
  assert.match(claudeReviewerFailure({ status: 9, stderr: "denied" },
    null, "session-a").summary, /denied/);
  assert.match(claudeReviewerFailure({ status: 0 }, { is_error: true }, "").summary,
    /status 0/);
  assert.match(claudeReviewerFailure({ status: 0 }, { subtype: "failed" }, "").summary,
    /status 0/);
  assert.equal(claudeReviewerFailure({ status: 0 }, { subtype: "success" }, "x"),
    null);
  assert.equal(claudeReviewerFailure({ status: 0 }, {}, "x"), null);
  // The result event's reason wins over an unrelated stderr warning.
  const limited = claudeReviewerFailure({ status: 1, stderr: "Ignoring 22 permissions.allow entries from " +
    ".claude/settings.json: this workspace has not been trusted." },
  { is_error: true, subtype: "success", result: "You've hit your weekly limit · resets Dec 5 at 11am" }, "s");
  assert.equal(limited.summary, "Claude Code reviewer failed: You've hit your weekly limit · resets Dec 5 at 11am");
  // A timeout names itself even when stderr carries an unrelated warning.
  const timedOut = claudeReviewerFailure({ status: null, stderr: "Ignoring 22 permissions.allow entries",
    error: Object.assign(new Error("spawn ETIMEDOUT"), { code: "ETIMEDOUT" }) }, null, "s");
  assert.equal(timedOut.summary, "Claude Code reviewer failed: timed out before returning a review");
});

test("Claude review helpers enforce independent sessions and parse all result forms", () => {
  assert.equal(reviewerSessionIsForbidden("", ["session-a"]), false);
  assert.equal(reviewerSessionIsForbidden("SESSION-A", [" session-a "]), true);
  assert.equal(reviewerSessionIsForbidden("session-b", ["session-a", 0]), false);
  assert.equal(claudeStructuredReview({ structured_output: review }), review);
  assert.deepEqual(claudeStructuredReview({ result: review }), review);
  assert.deepEqual(claudeStructuredReview({ result: JSON.stringify(review) }), review);
  assert.equal(claudeStructuredReview({ result: "not-json" }), null);
  assert.equal(claudeStructuredReview(null), null);
});

test("Claude operation persists invalid envelopes with the default timeout", () => {
  const { calls, context } = fixture({
    status: 0, stdout: JSON.stringify({ type: "system", session_id: "session-a" })
  });
  const result = runClaudeReviewOperation(
    context, config, "change-a", "/workspace", {}, []);
  assert.equal(result.status, "error");
  assert.match(result.summary, /missing-result/);
  assert.equal(calls.persisted.length, 1);
  assert.equal(calls.normalized.length, 0);
  const [executable, args, options] = calls.spawned[0];
  assert.equal(executable, "claude");
  assert.equal(args[args.indexOf("--session-id") + 1], "requested-session");
  assert.equal(options.timeout, 30 * 60 * 1000);
  assert.equal(options.cwd, "/workspace");
  assert.equal(options.env.CLAUDECODE, undefined);
});

test("Claude operation rejects reused and missing actual sessions", () => {
  const reused = fixture({ status: 0, stdout: envelope() });
  const reusedResult = runClaudeReviewOperation(
    reused.context, config, "change-a", "/workspace", {}, ["FRESH-SESSION"]);
  assert.match(reusedResult.summary, /reused an implementation session/);
  assert.equal(reused.calls.persisted[0][3].sessionId, "fresh-session");

  const missing = fixture({
    status: 0, stdout: envelope({ session_id: null })
  });
  const missingResult = runClaudeReviewOperation(
    missing.context, config, "change-a", "/workspace", {}, []);
  assert.match(missingResult.summary, /did not return an actual fresh session ID/);
  assert.equal(missing.calls.persisted[0][3].sessionId, null);
});

test("Claude operation normalizes a fresh structured review", () => {
  const custom = { ...config, timeoutMs: "2500" };
  const { calls, context } = fixture({ status: 0, stdout: envelope() });
  const result = runClaudeReviewOperation(
    context, custom, "change-a", "/workspace", { schemaVersion: 4 }, ["old"]);
  assert.deepEqual(result, { status: "normalized", sessionId: "fresh-session" });
  assert.equal(calls.persisted.length, 0);
  assert.equal(calls.spawned[0][2].timeout, 2500);
  assert.deepEqual(calls.normalized[0], [
    custom, "change-a", "/workspace", review, "fresh-session", ["old"],
    { schemaVersion: 4 }
  ]);
});

test("clipped text keeps its limit and names what it dropped", async () => {
  const { clipText } = await import("../runtime/core/clip-text.mjs");
  assert.equal(clipText("short", 10), "short");
  const clipped = clipText("x".repeat(100), 40);
  assert.ok(clipped.length <= 40);
  assert.match(clipped, /^x+… \[truncated \d+ chars\]$/);
  assert.equal(Number(clipped.match(/truncated (\d+)/)[1]) + clipped.indexOf("…"), 100);
});

test("a configured reviewer timeout above the cap runs at the cap and says so", async () => {
  const { reviewerTimeout, REVIEWER_TIMEOUT_CAP_MS } = await import("../runtime/core/reviewer-timeout.mjs");
  const { drainSignals } = await import("../runtime/core/signals.mjs");
  drainSignals();
  assert.equal(reviewerTimeout(60000, REVIEWER_TIMEOUT_CAP_MS, "fast"), 60000);
  assert.deepEqual(drainSignals(), []);
  assert.equal(reviewerTimeout(2 * REVIEWER_TIMEOUT_CAP_MS, REVIEWER_TIMEOUT_CAP_MS, "slow"), REVIEWER_TIMEOUT_CAP_MS);
  assert.match(drainSignals()[0].message, /'slow' timeoutMs .* exceeds the .* cap/);
  assert.equal(reviewerTimeout(undefined, 5000), 5000, "a shorter request still wins");
});
