// The pi-cli reviewer adapter: a configured reviewer that runs on Pi. Pi is
// faked by scripted spawn results; no model is called.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  PI_READ_ONLY_TOOLS, piResultEnvelope, piReplyObject, piReviewInput, piReviewerArguments, piReviewerFailure,
  piStatusSteps, piVisualRunner
} from "../runtime/evidence/pi-reviewer.mjs";
import { createConfiguredReviewerRuntime, driveReviewSteps } from "../runtime/evidence/configured-reviewer.mjs";
import { REVIEW_SCHEMA } from "../runtime/evidence/review-result-validation.mjs";
import { createRuntimeEnvironment } from "../runtime/core/runtime-environment.mjs";
import { visualProviderConfig, visualReviewerSpec } from "../runtime/evidence/visual-review.mjs";
import { createPromptReviewer } from "../runtime/workflow/change/spec-review.mjs";

const PI = {
  adapter: "pi-cli", executable: "pi", provider: "claude-subscription", modelId: "claude-sonnet-5-5",
  providerFamily: "anthropic", modelFamily: "claude", reasoningEffort: "high", sandbox: "read-only",
  ephemeral: true, extensions: ["/ext/subscription.ts"]
};

const message = (text, extra = {}) => JSON.stringify({ type: "message_end", message: {
  role: "assistant", content: [{ type: "text", text }], model: "claude-sonnet-5-5",
  usage: { input: 10, output: 20, cacheRead: 30, cacheWrite: 40, cost: { total: 0.01 } }, stopReason: "stop", ...extra } });
const piRun = (...lines) => [JSON.stringify({ type: "session", version: 3, id: "pi-session-1" }), ...lines].join("\n");
const HELP = "--print --mode --no-session --tools --thinking --model --no-mcp --no-context-files --no-approve";
const REVIEW = { status: "pass", summary: "No defects", findings: [], verifiedFindingIds: [], scenarioCoverage: [], specGaps: [] };

test("the Pi reviewer runs read-only, ephemeral, and takes its instructions on stdin", () => {
  const args = piReviewerArguments(PI);
  assert.deepEqual(args.slice(0, 3), ["--print", "--mode", "json"]);
  for (const flag of ["--no-session", "--no-mcp", "--no-skills", "--no-context-files", "--no-prompt-templates",
    "--no-approve"]) assert.ok(args.includes(flag), flag);
  assert.equal(args[args.indexOf("--tools") + 1], PI_READ_ONLY_TOOLS);
  assert.equal(PI_READ_ONLY_TOOLS, "read,grep,find,ls");
  assert.equal(args[args.indexOf("--provider") + 1], "claude-subscription");
  assert.equal(args[args.indexOf("--model") + 1], "claude-sonnet-5-5");
  assert.equal(args[args.indexOf("--thinking") + 1], "high");
  assert.equal(args[args.indexOf("-e") + 1], "/ext/subscription.ts");
  assert.equal(args.at(-2), "--");
  assert.doesNotMatch(args.join(" "), /REVIEW PACKET/, "the packet never travels as an argument");
  assert.ok(!piReviewerArguments({ ...PI, provider: undefined, extensions: undefined }).includes("--provider"));
  const input = piReviewInput("Review this.", REVIEW_SCHEMA);
  assert.match(input, /^Review this\.\n\nUse only the read tools; never change a file/);
  assert.ok(input.endsWith(JSON.stringify(REVIEW_SCHEMA)));
});

test("Pi JSON events become a Claude-style envelope with the JSON object, usage, and cost", () => {
  const envelope = piResultEnvelope(piRun(message("Reading files."), message(JSON.stringify(REVIEW))));
  assert.equal(envelope.session_id, "pi-session-1");
  assert.equal(envelope.is_error, false);
  assert.deepEqual(envelope.structured_output, REVIEW);
  assert.deepEqual(envelope.usage, { input_tokens: 20, output_tokens: 40, cache_read_input_tokens: 60,
    cache_creation_input_tokens: 80 });
  assert.equal(envelope.total_cost_usd, 0.02);
  // A fenced object or one wrapped in prose still parses; a list or no object does not.
  assert.deepEqual(piReplyObject("```json\n{\"a\":1}\n```"), { a: 1 });
  assert.deepEqual(piReplyObject("Here it is: {\"a\":1} done"), { a: 1 });
  assert.equal(piReplyObject("[1,2]"), null);
  assert.equal(piReplyObject("no object"), null);
  // A model request that failed ends on stopReason error and names the reason.
  const limited = piResultEnvelope(piRun(message("", { stopReason: "error", errorMessage: "rate limited" })));
  assert.equal(limited.is_error, true);
  assert.equal(piReviewerFailure({ status: 0 }, limited, "pi-session-1").summary, "Pi reviewer failed: rate limited");
  assert.equal(piResultEnvelope(""), null);
  assert.deepEqual(piResultEnvelope(JSON.stringify({ type: "agent_start" })), { envelopeError: "missing-session" });
  assert.match(piReviewerFailure({ status: 2, stderr: "no model" }, null, null).summary, /Pi reviewer failed: no model/);
  assert.equal(piReviewerFailure({ status: 0 }, piResultEnvelope(piRun(message("{}"))), "pi-session-1"), null);
});

test("readiness checks the CLI surface and the credential without a paid request", () => {
  const status = (help, auth, config = PI) => driveReviewSteps(piStatusSteps({ identity: "pi", ...config }, "/repo"),
    (command, args) => args[0] === "--help" ? { status: 0, stdout: help } : auth);
  assert.equal(status(HELP, { status: 0, stdout: "{\"status\":\"ready\"}" }), null);
  assert.equal(status("--print --mode", { status: 0 }).check, "cli-contract");
  // An extension's provider is unknown to `pi auth check`; dispatch proves it.
  assert.equal(status(HELP, { status: 1, stdout: "{\"status\":\"not_ready\",\"reason\":\"provider_not_found\"}" }), null);
  const missing = status(HELP, { status: 1, stdout: "{\"status\":\"not_ready\",\"reason\":\"missing_credentials\"}" });
  assert.equal(missing.check, "authentication");
  assert.match(missing.detail, /not_ready: missing_credentials\); run 'pi auth login claude-subscription'/);
  assert.equal(status(HELP, { status: 1 }, { ...PI, auth: "skip" }), null);
});

test("a configured pi-cli reviewer delivers a review, records usage, and keeps a fresh session", () => {
  const root = mkdtempSync(join(tmpdir(), "foundation-pi-reviewer-"));
  const workspace = join(root, "workspace");
  mkdirSync(workspace, { recursive: true });
  const usage = [];
  const calls = [];
  const runtime = createConfiguredReviewerRuntime({
    root, foundationPolicy: () => ({ review: { defaultReviewer: "pi", reviewers: { pi: PI } } }),
    commandExists: () => true, now: () => "2026-12-03T00:00:00.000Z", fail: (text) => { throw new Error(text); },
    recordUsage: (changeId, rows) => usage.push(...rows),
    spawn: (command, args, options) => {
      calls.push({ command, args, options });
      if (args[0] === "--help") return { status: 0, stdout: HELP };
      if (args[0] === "auth") return { status: 0, stdout: "{\"status\":\"ready\"}" };
      return { status: 0, stdout: piRun(message(JSON.stringify(REVIEW))) };
    }
  });
  try {
    const result = runtime.runReview({ changeId: "c1", workspace, packet: { claims: [] } });
    assert.equal(result.status, "pass");
    assert.equal(result.reviewer.sessionId, "pi-session-1");
    assert.equal(result.command.adapter, "pi-cli");
    const review = calls.at(-1);
    assert.equal(review.command, "pi");
    assert.equal(review.options.cwd, workspace);
    assert.match(review.options.input, /FOUNDATION REVIEW PACKET/);
    assert.equal(review.options.env.FOUNDATION_CHANGE_ID, "c1");
    assert.equal(usage.length, 1);
    assert.equal(usage[0].cost, 0.01);
    assert.ok(existsSync(join(root, result.reportReference)));
    assert.equal(JSON.parse(readFileSync(join(root, result.reportReference), "utf8")).command.adapter, "pi-cli");
    // The implementation's own session never reviews it.
    const reused = runtime.runReview({ changeId: "c1", workspace, packet: { claims: [] },
      forbiddenSessionIds: ["PI-SESSION-1"] });
    assert.equal(reused.status, "error");
    assert.match(reused.summary, /fresh session/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("foundation.json accepts a pi-cli reviewer for any provider family and a Pi visual reviewer", () => {
  const root = mkdtempSync(join(tmpdir(), "foundation-pi-policy-"));
  writeFileSync(join(root, "foundation.json"), "{}\n");
  const policy = (review) => createRuntimeEnvironment({
    root, policyPath: join(root, "foundation.json"), protocols: {}, fail: (text) => { throw new Error(text); },
    readJson: () => ({ review })
  }).foundationPolicy();
  try {
    const openai = { ...PI, provider: "openai", providerFamily: "openai", modelFamily: "gpt", modelId: "gpt-5.6" };
    const value = policy({ defaultReviewer: "pi", visualReviewer: "pi", reviewers: { pi: PI, piOpenai: openai } });
    assert.equal(value.review.reviewers.pi.adapter, "pi-cli");
    assert.throws(() => policy({ reviewers: { pi: { ...PI, extensions: "/ext.ts" } } }), /extensions must be a list/);
    assert.throws(() => policy({ reviewers: { pi: { ...PI, provider: "" } } }), /provider must be a non-empty string/);
    assert.throws(() => policy({ reviewers: { pi: { ...PI, adapter: "pi" } } }), /codex-cli\|claude-cli\|pi-cli/);
    const codex = { ...openai, adapter: "codex-cli", executable: "codex", provider: undefined, extensions: undefined };
    assert.throws(() => policy({ visualReviewer: "codex", reviewers: { codex } }), /claude-cli or pi-cli reviewer/);
    assert.throws(() => policy({ visualReviewer: "missing", reviewers: {} }), /claude-cli or pi-cli reviewer/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the visual reviewer runs on Pi when review.visualReviewer names a pi-cli reviewer", () => {
  assert.equal(visualReviewerSpec({ reviewers: { pi: PI } }), null, "unset keeps Claude Code");
  const spec = visualReviewerSpec({ visualReviewer: "pi", reviewers: { pi: PI } });
  assert.deepEqual(spec, { adapter: "pi-cli", executable: "pi", modelId: "claude-sonnet-5-5",
    provider: "claude-subscription", extensions: ["/ext/subscription.ts"], reasoningEffort: "high" });
  const provider = visualProviderConfig({ changeId: "c1", packetPath: "/p", packetRelative: "openspec/changes/c1",
    binding: { file: "prototype/a.html", claims: ["c1"] }, scriptPath: "/s/visual-review.mjs", reviewer: spec });
  assert.deepEqual(JSON.parse(provider.command[2]).reviewer, spec);
  const seen = [];
  const runner = piVisualRunner({ config: spec, env: { FOUNDATION_CHANGE_ID: "c1" },
    spawn: (command, args, options) => { seen.push({ command, options });
      return { status: 0, stdout: piRun(message("{\"status\":\"pass\",\"summary\":\"Same\",\"findings\":[]}")) }; } });
  assert.deepEqual(runner({ prompt: "Compare.", schema: { type: "object" }, workspace: "/w" }),
    { status: "pass", summary: "Same", findings: [] });
  assert.equal(seen[0].options.cwd, "/w");
  assert.match(seen[0].options.input, /^Compare\./);
  const failed = piVisualRunner({ config: spec, env: {},
    spawn: () => ({ status: 0, stdout: piRun(message("", { stopReason: "error", errorMessage: "weekly limit" })) }) });
  assert.deepEqual(failed({ prompt: "x", schema: {}, workspace: "/w" }), { error: "Pi reviewer failed: weekly limit" });
});

test("spec review runs a pi-cli reviewer through the same prompt and schema", () => {
  const spawned = [];
  const run = createPromptReviewer({
    foundationPolicy: () => ({ review: { defaultReviewer: "pi", reviewers: { pi: PI } } }),
    reviewerStatus: () => ({ ok: true }), fail: (text) => { throw new Error(text); },
    spawn: (command, args, options) => { spawned.push({ command, args, options });
      return { status: 0, stdout: piRun(message("{\"findings\":[]}")) }; }
  });
  const result = run({ changeId: "c1", workspace: "/w", prompt: "Read the packet.", schema: { type: "object" } });
  assert.equal(result.ok, true);
  assert.equal(result.sessionId, "pi-session-1");
  assert.deepEqual(result.output, { findings: [] });
  assert.equal(spawned[0].command, "pi");
  assert.match(spawned[0].options.input, /^Read the packet\./);
});
