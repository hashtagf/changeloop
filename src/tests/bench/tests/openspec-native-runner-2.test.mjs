// Split from openspec-native-runner.test.mjs (file-size ceiling); the fixture is shared.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import {
  assertBaselineProject, assertDisposableProject, oracleRepairLoop
} from "../openspec-native/run.mjs";
import {
  baselineOutcome, baselinePrompt
} from "../openspec-native/run-prompts.mjs";
import {
  externalAuthorityBoundary
} from "../openspec-native/run-boundaries.mjs";
import {
  hostModels, requestedHostModel, guardrailOutcomes, hostFriction, parseHostOutput
} from "../openspec-native/host-stream.mjs";
import { loadMatrix } from "../openspec-native/matrix.mjs";
import { validate, write, projectFixture, runRunner, stubHost, outputScratch, removeAll } from "./fixtures/openspec-native-runner-fixture.mjs";

// A paid smoke recorded null models although the stream named the model, and
// the host's global `rtk` hook rewrote Bash commands into permission prompts.
test("live host runs with user settings isolated and records the streamed models", () => {
  const project = projectFixture();
  const { outputDir, output } = outputScratch("foundation-native-isolation-stub-");
  const argvLog = join(outputDir, "argv.json");
  const host = join(outputDir, "claude-stub");
  stubHost(host, `#!/usr/bin/env node
require("node:fs").writeFileSync(${JSON.stringify(argvLog)}, JSON.stringify(process.argv.slice(2)));
const rows = [
  { type: "system", subtype: "init", model: "claude-opus-5-5" },
  { type: "assistant", message: { id: "r1", model: "claude-opus-5-5", content: [] } },
  { type: "assistant", message: { id: "r2", model: "claude-haiku-4-5", content: [] } },
  { type: "assistant", message: { id: "r3", model: "claude-opus-5-5", content: [] } },
  { type: "result", subtype: "success", is_error: false, total_cost_usd: 1, duration_ms: 5,
    modelUsage: { "claude-opus-5-5": { costUSD: 0.9 }, "claude-haiku-4-5": { costUSD: 0.1 } } }
];
process.stdout.write(rows.map((row) => JSON.stringify(row)).join("\\n") + "\\n");
`);
  try {
    const result = runRunner([ "--scenario", "todolist-r2", "--project", project,
      "--prompt", "/dev create app todolist", "--change-id", "todo",
      "--run-id", "isolation-stub", "--claude-bin", host, "--timeout-ms", "5000",
      "--output", output
    ]);
    assert.equal(result.status, 0, `${result.stderr}\n${result.stdout.slice(0, 3500)}`);
    const argv = JSON.parse(readFileSync(argvLog, "utf8"));
    assert.equal(argv[argv.indexOf("--setting-sources") + 1], "project,local",
      "user-level settings and hooks never load");
    assert.ok(argv.includes("--strict-mcp-config"));
    const scorecard = JSON.parse(readFileSync(output, "utf8").trim());
    assert.deepEqual(scorecard.provenance.hostSettings,
      { isolated: true, settingSources: "project,local", strictMcpConfig: true });
    assert.equal(scorecard.provenance.requestedModel, "claude-sonnet-5-5",
      "every host launch pins Sonnet 5.5");
    assert.equal(argv[argv.lastIndexOf("--model") + 1], "claude-sonnet-5-5");
    assert.equal(scorecard.provenance.actualModel, "claude-opus-5-5");
    assert.equal(validate(scorecard), true, JSON.stringify(validate.errors));
  } finally { removeAll(project, outputDir); }
});

test("host models come from the stream, an explicit --model, or stay unknown", () => {
  assert.deepEqual(hostModels([], {}), { sessionModel: null, actualModel: null });
  assert.deepEqual(hostModels([], { model: "envelope-model" }),
    { sessionModel: null, actualModel: "envelope-model" });
  assert.deepEqual(hostModels([], { modelUsage: { small: { costUSD: 0.1 }, big: { costUSD: 2 } } }),
    { sessionModel: null, actualModel: "big" });
  assert.equal(requestedHostModel(["--permission-mode", "acceptEdits", "--model", "sonnet"]), "sonnet");
  assert.equal(requestedHostModel(["--permission-mode", "acceptEdits"]), "claude-sonnet-5-5",
    "paid runs always pin Sonnet 5.5 unless a model is named");
});

test("live request ceilings stop the host at a resumable user-decision boundary", () => {
  const project = projectFixture();
  const { outputDir, output } = outputScratch("foundation-native-budget-stub-");
  const host = join(outputDir, "claude-stub");
  stubHost(host, `#!/bin/sh
printf '%s\n' '{"type":"assistant","message":{"id":"request-1","content":[]}}'
printf '%s\n' '{"type":"assistant","message":{"id":"request-2","content":[]}}'
sleep 30
`);
  try {
    const result = runRunner([
      "--scenario", "budget-boundary",
      "--project", project,
      "--prompt", "/dev bounded work",
      "--change-id", "todo",
      "--run-id", "budget-stub",
      "--claude-bin", host,
      "--max-model-requests", "2",
      "--timeout-ms", "5000",
      "--output", output
    ]);
    assert.equal(result.status, 1, "a user-decision boundary is not completion");
    const scorecard = JSON.parse(readFileSync(output, "utf8").trim());
    assert.equal(scorecard.outcome.status, "needs-user-decision", JSON.stringify(scorecard));
    assert.equal(scorecard.outcome.complete, false);
    assert.equal(scorecard.outcome.failureClass, "budget-exhausted-model-requests");
    // Process-group termination and child reaping can add a few seconds on a
    // loaded CI runner. The behavioral contract is that the request ceiling
    // ends the run well before the stub's 30-second sleep completes.
    assert.ok(scorecard.timing.wallMs < 15000);
    assert.equal(scorecard.usage.modelRequests, 2);
    assert.equal(scorecard.usage.observedModelRequests, 2);
    assert.equal(scorecard.usage.hostReportedModelRequests, null);
    assert.equal(scorecard.usage.capConsumedModelRequests, 2);
    assert.equal(scorecard.usage.modelRequestsMeasurement, "measured");
    assert.equal(scorecard.usage.measurement, "partial");
    assert.equal(scorecard.usage.costUsd, null,
      "a forced stop without a trustworthy final envelope has unknown cost");
    assert.equal(validate(scorecard), true, JSON.stringify(validate.errors));
  } finally { removeAll(project, outputDir); }
});

test("live tool-call ceilings stop the host at a resumable user-decision boundary", () => {
  const project = projectFixture();
  const { outputDir, output } = outputScratch("foundation-native-tool-stub-");
  const host = join(outputDir, "claude-stub");
  stubHost(host, `#!/bin/sh
printf '%s\n' '{"type":"assistant","message":{"id":"request-1","content":[{"type":"tool_use","id":"t1","name":"Bash","input":{"command":"node .claude/harness/foundation.mjs advance todo"}}]}}'
printf '%s\n' '{"type":"assistant","message":{"id":"request-2","content":[{"type":"tool_use","id":"t2","name":"Read","input":{"file_path":".claude/skills/build/SKILL.md"}}]}}'
sleep 30
`);
  try {
    const result = runRunner([
      "--scenario", "tool-budget-boundary",
      "--project", project,
      "--prompt", "/dev bounded work",
      "--change-id", "todo",
      "--run-id", "tool-budget-stub",
      "--claude-bin", host,
      "--max-tool-calls", "2",
      "--timeout-ms", "5000",
      "--output", output
    ]);
    assert.equal(result.status, 1, "a user-decision boundary is not completion");
    const scorecard = JSON.parse(readFileSync(output, "utf8").trim());
    assert.equal(scorecard.outcome.status, "needs-user-decision");
    assert.equal(scorecard.outcome.failureClass, "budget-exhausted-tool-calls");
    assert.ok(scorecard.timing.wallMs < 15000);
    assert.equal(scorecard.operations.hostToolCalls.total, 2);
    assert.equal(scorecard.operations.hostToolCalls.byCategory.harnessCli, 1);
    assert.equal(scorecard.operations.hostToolCalls.byCategory.harnessDocReads, 1);
    assert.equal(validate(scorecard), true, JSON.stringify(validate.errors));
  } finally { removeAll(project, outputDir); }
});

test("stream parser preserves partial tool telemetry before a final result", () => {
  const output = [
    { type: "assistant", message: { content: [{
      type: "tool_use", id: "one", name: "mcp__browseros-neo__run", input: {}
    }] } },
    { type: "assistant", message: { content: [{
      type: "tool_use", id: "two", name: "Bash",
      input: { command: "foundation task-mirror sync" }
    }] } },
    { type: "assistant", message: { content: [{
      type: "tool_use", id: "one", name: "mcp__browseros-neo__run", input: {}
    }] } }
  ].map(JSON.stringify).join("\n");
  const parsed = parseHostOutput(output);
  assert.deepEqual(parsed.envelope, {});
  assert.deepEqual(parsed.hostTelemetry, {
    total: 2, browserCalls: 1, taskMirrorOperations: 1,
    byTool: { "mcp__browseros-neo__run": 1, Bash: 1 },
    byCategory: {
      harnessCli: 0, harnessDocReads: 0, stateReads: 0, harnessArtifactWrites: 0,
      productWrites: 0, testRuns: 0, other: 2
    },
    friction: { toolErrors: 0, hookBlocks: 0, permissionPrompts: 0, advanceActions: {
      EDIT: 0, REPAIR: 0, RUN_EXTERNAL: 0, WAIT: 0, ASK_USER: 0, DONE: 0 } },
    skillUsage: { skillToolCalls: 0, skillsLoaded: [], skillFilesRead: [] }
  });
  assert.equal(parsed.observedUsage.observedModelRequests, null,
    "tool-use rows sharing no message id are not model-request identities");
});

test("stream parser records skill loads and skill file reads", () => {
  const output = [
    { type: "assistant", message: { content: [{
      type: "tool_use", id: "s1", name: "Skill", input: { skill: "debug-fundamentals" }
    }] } },
    { type: "assistant", message: { content: [{
      type: "tool_use", id: "s2", name: "Skill", input: { skill: "debug-fundamentals" }
    }] } },
    { type: "assistant", message: { content: [{
      type: "tool_use", id: "s1", name: "Skill", input: { skill: "debug-fundamentals" }
    }] } },
    { type: "assistant", message: { content: [{
      type: "tool_use", id: "r1", name: "Read", input: {
        file_path: "/work/app/.claude/skills/debug-fundamentals/references/root-cause.md"
      }
    }] } },
    { type: "assistant", message: { content: [{
      type: "tool_use", id: "r2", name: "Read", input: { file_path: "/work/app/src/index.js" }
    }] } }
  ].map(JSON.stringify).join("\n");
  const parsed = parseHostOutput(output);
  assert.deepEqual(parsed.hostTelemetry.skillUsage, {
    skillToolCalls: 2,
    skillsLoaded: ["debug-fundamentals"],
    skillFilesRead: ["debug-fundamentals/references/root-cause.md"]
  });
});

test("missing collect-only host telemetry remains unknown rather than zero", () => {
  const parsed = parseHostOutput("{}");
  assert.deepEqual(parsed.hostTelemetry, {
    total: null, browserCalls: null, taskMirrorOperations: null,
    byTool: null, byCategory: null, skillUsage: null
  });
  assert.equal(parsed.observedUsage.observedModelRequests, null);
});

test("external-authority parser accepts command prefixes and typed summaries only in tool results", () => {
  const readiness = {
    status: "NEEDS_USER_DECISION",
    budget: { class: "external-authority", reason: "review required" },
    next: [{ provider: "review", kind: "user-decision", decision: {
      kind: "independent-review", options: [{ id: "pause" }, { id: "prepare" }]
    }}]
  };
  const prefixed = externalAuthorityBoundary({
    type: "user", message: { content: [{
      type: "tool_result", content: `EXIT=2\n${JSON.stringify(readiness)}`
    }] }
  });
  assert.equal(prefixed.provider, "review");
  assert.equal(prefixed.detectionSource, "embedded-json");

  const summary = externalAuthorityBoundary({
    type: "user", message: { content: [{ type: "tool_result", content: [
      { type: "text", text: [
        'status = "NEEDS_USER_DECISION"',
        `next = ${JSON.stringify(readiness.next)}`
      ].join("\n") }
    ] }] }
  });
  assert.equal(summary.kind, "independent-review");
  assert.equal(summary.detectionSource, "readiness-summary");
  assert.equal(summary.fingerprint, prefixed.fingerprint,
    "equivalent full and summarized readiness must share an identity");

  assert.equal(externalAuthorityBoundary({
    type: "assistant", message: { content: [{ type: "text", text:
      `Example only: ${JSON.stringify(readiness)}` }] }
  }), null, "assistant prose and prompts must not stop the host");
  assert.equal(externalAuthorityBoundary({
    type: "user", message: { content: [{ type: "tool_result", content:
      'status = "NEEDS_USER_DECISION"\nnext = [{"kind":"command"}]' }] }
  }), null, "a status string without a typed user-decision is not an authority boundary");
});

test("a visual-drift ASK_USER in a tool result stops the host as a user decision", () => {
  const ask = {
    action: "ASK_USER", actor: "user", legacyAction: "DECIDE_VISUAL_DRIFT",
    reason: "2 visual differences remain after 2 repair rounds",
    decision: { kind: "visual-drift", fingerprint: "sha256:abc", recommended: "repair-more",
      options: [{ id: "accept" }, { id: "repair-more" }, { id: "amend-agreement" }, { id: "pause" }] }
  };
  const boundary = externalAuthorityBoundary({
    type: "user", message: { content: [{ type: "tool_result", content: JSON.stringify(ask) }] }
  });
  assert.equal(boundary.kind, "visual-drift");
  assert.equal(boundary.provider, "visual");
  assert.deepEqual(boundary.options, ["accept", "amend-agreement", "pause", "repair-more"]);
  assert.equal(externalAuthorityBoundary({
    type: "user", message: { content: [{ type: "tool_result", content:
      JSON.stringify({ ...ask, decision: { ...ask.decision, kind: "repair-no-progress" } }) }] }
  }), null, "only typed user-only advance decisions stop the host");
  assert.equal(externalAuthorityBoundary({
    type: "assistant", message: { content: [{ type: "text", text: JSON.stringify(ask) }] }
  }), null, "assistant prose must not stop the host");
});

test("external-authority readiness stops before host dispatch and repeats deterministically", () => {
  const project = projectFixture();
  const { outputDir, output } = outputScratch("foundation-native-authority-stub-");
  const host = join(outputDir, "claude-stub");
  const marker = join(outputDir, "host-invoked");
  write(join(project, ".claude/harness/foundation.mjs"), `#!/usr/bin/env node
if (process.argv[2] === "proof-readiness") process.stdout.write(JSON.stringify({
  status: "NEEDS_USER_DECISION",
  pendingTasks: [],
  budget: { eligible: false, class: "external-authority", reason: "needs review" },
  next: [{ provider: "review", kind: "user-decision", decision: {
    kind: "independent-review", recommended: "prepare-for-reviewer",
    options: [{ id: "prepare-for-user" }, { id: "prepare-for-reviewer" }]
  }}]
}));
else if (process.argv[2] === "metrics") process.stdout.write(JSON.stringify({
  requests: 99, cost: 9, usageAvailability: { classification: "measured" }
}));
`);
  stubHost(host, `#!/usr/bin/env node
require("node:fs").writeFileSync(${JSON.stringify(marker)}, "invoked");
`);
  try {
    const runner = new URL("../openspec-native/run.mjs", import.meta.url);
    for (const runId of ["authority-first", "authority-repeat"]) {
      const result = spawnSync(process.execPath, [
        runner.pathname,
        "--scenario", "authority-boundary",
        "--project", project,
        "--prompt", "/dev continue",
        "--change-id", "todo",
        "--run-id", runId,
        "--claude-bin", host,
        "--timeout-ms", "5000",
        "--output", output
      ], { encoding: "utf8" });
      assert.equal(result.status, 1, "a user decision is not benchmark completion");
    }
    assert.equal(existsSync(marker), false, "the paid host must never be dispatched");
    const scorecards = readFileSync(output, "utf8").trim().split("\n").map(JSON.parse);
    assert.equal(scorecards.length, 2);
    assert.equal(scorecards[0].outcome.failureClass, "external-authority-review");
    assert.equal(scorecards[0].outcome.decisionProvider, "review");
    assert.equal(scorecards[0].outcome.decisionKind, "independent-review");
    assert.equal(scorecards[0].outcome.decisionFingerprint,
      scorecards[1].outcome.decisionFingerprint);
    assert.equal(scorecards[0].usage.modelRequests, 0);
    assert.equal(scorecards[0].usage.costUsd, 0);
    assert.equal(scorecards[0].usage.costSource, "runner-preflight");
    assert.equal(scorecards[0].usage.inputTokens, 0);
    assert.equal(scorecards[0].usage.outputTokens, 0);
    assert.equal(scorecards[0].usage.cacheCreationTokens, 0);
    assert.equal(scorecards[0].usage.cacheReadTokens, 0);
    assert.equal(scorecards[0].operations.byCommand["stopped-before-model-dispatch"], 1);
    assert.equal(validate(scorecards[0]), true, JSON.stringify(validate.errors));
  } finally { removeAll(project, outputDir); }
});

test("streamed external-authority output stops the active host before it can loop", () => {
  const project = projectFixture();
  const { outputDir, output } = outputScratch("foundation-native-stream-authority-");
  const host = join(outputDir, "claude-stub");
  stubHost(host, `#!/usr/bin/env node
console.log(JSON.stringify({ type: "assistant", message: { id: "request-1", content: [] } }));
console.log(JSON.stringify({ type: "user", message: { content: [{
  type: "tool_result", content: "EXIT=2\\n" + JSON.stringify({
    status: "NEEDS_USER_DECISION", pendingTasks: [],
    budget: { eligible: false, class: "external-authority", reason: "review required" },
    next: [{ provider: "review", kind: "user-decision", decision: {
      kind: "independent-review", recommended: "prepare-for-reviewer",
      options: [{ id: "prepare-for-reviewer" }, { id: "pause" }]
    }}]
  })
}] } }));
console.log(JSON.stringify({ type: "user", message: { content: [{
  type: "tool_result", content: 'status = "NEEDS_USER_DECISION"\\nnext = ' + JSON.stringify([
    { provider: "review", kind: "user-decision", decision: {
      kind: "independent-review", recommended: "prepare-for-reviewer",
      options: [{ id: "prepare-for-reviewer" }, { id: "pause" }]
    }}
  ])
}] } }));
setTimeout(() => {}, 30000);
`);
  try {
    const result = runRunner([
      "--scenario", "stream-authority-boundary",
      "--project", project,
      "--prompt", "/dev continue",
      "--change-id", "todo",
      "--run-id", "stream-authority",
      "--claude-bin", host,
      "--max-model-requests", "10",
      "--timeout-ms", "5000",
      "--output", output
    ]);
    assert.equal(result.status, 1);
    const scorecard = JSON.parse(readFileSync(output, "utf8").trim());
    assert.equal(scorecard.outcome.status, "needs-user-decision");
    assert.equal(scorecard.outcome.failureClass, "external-authority-review");
    assert.equal(scorecard.outcome.decisionDetectionSource, "embedded-json");
    assert.equal(scorecard.outcome.requestsAtDecision, 1);
    assert.equal(scorecard.outcome.requestsAfterDecision, 0);
    assert.equal(scorecard.outcome.suppressedDuplicateDecisions, 1);
    assert.equal(scorecard.usage.modelRequests, 1);
    assert.equal(scorecard.usage.capConsumedModelRequests, null);
    assert.equal(scorecard.usage.costUsd, null,
      "a live external-authority stop must not look like a zero-cost preflight");
    assert.equal(scorecard.usage.inputTokens, null);
    assert.equal(scorecard.usage.outputTokens, null);
    assert.equal(scorecard.operations.byCommand["stopped-at-external-authority"], 1);
    assert.ok(scorecard.timing.wallMs < 5000);
    assert.equal(validate(scorecard), true, JSON.stringify(validate.errors));
  } finally { removeAll(project, outputDir); }
});

// The baseline paid run lost a turn in every lane to a hook refusal and waited
// on host approval prompts; the stream must count both exactly.
test("host friction counts hook refusals, approval prompts, and harness actions", () => {
  const result = (content, isError = true) => ({ type: "user", message: { content: [
    { type: "tool_result", is_error: isError, content } ] } });
  const rows = [
    result("PreToolUse:Bash hook error: BLOCKED: phase guard (unknown/Bash): active phase is unavailable"),
    result("This Bash command contains multiple operations. The following part requires approval: node --test"),
    result("Exit code 2"),
    result('{"protocol":6,"action":"EDIT"}', false),
    result([{ type: "text", text: '{"action":"REPAIR"} {"action":"DONE"}' }], false),
    { type: "assistant", message: { content: [{ type: "text", text: "done" }] } }
  ];
  assert.deepEqual(hostFriction(rows), {
    toolErrors: 3, hookBlocks: 1, permissionPrompts: 1,
    advanceActions: { EDIT: 1, REPAIR: 1, RUN_EXTERNAL: 0, WAIT: 0, ASK_USER: 0, DONE: 1 }
  });
});

// The 2026-10-07 paid run counted the bench's own stop-on-proven kill of the
// in-flight advance (exit 137) as a tool error in every lane, and missed the
// host's heredoc safety denial as an approval prompt.
test("host friction ignores bench-stopped tool calls and counts host safety denials", () => {
  const assistant = { type: "assistant", message: { content: [{ type: "text", text: "next" }] } };
  const result = (id, content) => ({ type: "user", message: { content: [
    { type: "tool_result", tool_use_id: id, is_error: true, content } ] } });
  const rows = [
    { type: "system", subtype: "init" },
    { type: "system", subtype: "permission_denied", tool_use_id: "heredoc" },
    result("heredoc", "Contains brace with quote character (expansion obfuscation)"),
    assistant,
    result("advance-1", "Exit code 137"),
    { type: "system", subtype: "init" },
    assistant,
    result("advance-2", "Exit code 143")
  ];
  assert.deepEqual(hostFriction(rows), {
    toolErrors: 1, hookBlocks: 0, permissionPrompts: 1,
    advanceActions: { EDIT: 0, REPAIR: 0, RUN_EXTERNAL: 0, WAIT: 0, ASK_USER: 0, DONE: 0 }
  });
});

// A host stream always ends with a `result` row, but the agent saw a failed
// tool result only if an assistant turn followed it; a result row alone means
// the turn ended (stop, max turns) before the agent read it.
test("host friction counts a failed tool result only when an assistant turn follows it", () => {
  const assistant = { type: "assistant", message: { content: [{ type: "text", text: "next" }] } };
  const failed = (id) => ({ type: "user", message: { content: [
    { type: "tool_result", tool_use_id: id, is_error: true, content: "Exit code 1" } ] } });
  const end = { type: "result", subtype: "success" };
  const none = { EDIT: 0, REPAIR: 0, RUN_EXTERNAL: 0, WAIT: 0, ASK_USER: 0, DONE: 0 };
  assert.deepEqual(hostFriction([{ type: "system", subtype: "init" }, failed("seen"),
    assistant, end]), { toolErrors: 1, hookBlocks: 0, permissionPrompts: 0, advanceActions: none });
  assert.deepEqual(hostFriction([{ type: "system", subtype: "init" }, failed("unseen"), end,
    assistant]), { toolErrors: 0, hookBlocks: 0, permissionPrompts: 0, advanceActions: none });
});

test("guard outcomes are counted inside the run window", () => {
  const project = mkdtempSync(join(tmpdir(), "bench-guardrail-"));
  try {
    mkdirSync(join(project, ".foundation/logs"), { recursive: true });
    writeFileSync(join(project, ".foundation/logs/guardrail-audit.jsonl"), [
      { timestamp: "2026-10-06T08:00:00.000Z", outcome: "blocked" },
      { timestamp: "2026-10-06T09:00:00.000Z", outcome: "redirected" },
      { timestamp: "2026-10-06T09:00:01.000Z", outcome: "redirected" },
      { timestamp: "2026-10-06T09:00:02.000Z", outcome: "guided" }
    ].map((row) => JSON.stringify(row)).join("\n"));
    assert.deepEqual(guardrailOutcomes(project, {
      startedAt: "2026-10-06T08:59:00.000Z", finishedAt: "2026-10-06T09:10:00.000Z"
    }), { redirected: 2, guided: 1 });
  } finally { rmSync(project, { recursive: true, force: true }); }
});

function baselineFixture(projectCommand = "node --test") {
  const project = mkdtempSync(join(tmpdir(), "foundation-native-baseline-"));
  write(join(project, ".foundation-benchmark.json"), {
    disposable: true, arm: "baseline", projectCommand
  });
  write(join(project, "src/app.js"), "module.exports = 1;\n");
  return project;
}

test("baseline guard keeps the disposable marker and refuses every Change Loop file", () => {
  const project = baselineFixture();
  try {
    assert.equal(assertBaselineProject(project).projectCommand, "node --test");
    assert.throws(() => assertDisposableProject(project), /installed Change Loop harness/,
      "a harness-free project can never be scored as a Change Loop run");
    for (const path of [".claude/harness/foundation.mjs", "openspec/config.yaml",
      ".foundation/runtime/x.json", "WORKFLOW.md"]) {
      write(join(project, path), "x");
      assert.throws(() => assertBaselineProject(project), /must not contain Change Loop files/);
      rmSync(join(project, path.split("/")[0]), { recursive: true, force: true });
    }
    write(join(project, ".foundation-benchmark.json"), { disposable: false });
    assert.throws(() => assertBaselineProject(project), /disposable=true/);
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("baseline prompt carries every scenario task but no Change Loop instruction", () => {
  const lifecycle = /\/dev|\badvance\b|archiv|\bLand\b|self-review|Before Prove|openspec|claude-foundation|change start|\.foundation|harness/;
  const paid = loadMatrix().scenarios.filter((row) =>
    row.status === "ready" && row.execution === "paid");
  // Only harness-feature lanes opt out of the no-harness arm, and say why.
  const changeLoopOnly = paid.filter((row) => row.baseline_arm === false);
  assert.deepEqual(changeLoopOnly.map(({ id }) => id),
    ["visual-prototype-match", "visual-prototype-drift"]);
  assert.ok(changeLoopOnly.every((row) => row.baseline_arm_reason));
  const scenarios = paid.filter((row) => row.baseline_arm !== false);
  for (const id of ["bare-node-boundary", "typescript-react-state", "python-api-validation",
    "database-migration-rollback", "refactor-no-reproduction", "multi-service-event-flow",
    "tiny-feature", "notes-api", "cart-coupons", "project-tracker-api", "owner-only-delete",
    "idempotent-refund", "speed-up-search", "regression-fix-with-fixes"])
    assert.ok(scenarios.some((row) => row.id === id), `${id} is a baseline-capable scenario`);
  for (const scenario of scenarios) {
    const prompt = baselinePrompt({
      prompt: scenario.prompt, projectCommand: scenario.project_command
    });
    assert.ok(prompt.startsWith(scenario.prompt.replace(/^\/dev\s+/, "")), scenario.id);
    assert.ok(prompt.includes(`\`${scenario.project_command}\``), scenario.id);
    assert.match(prompt, /run that command until it passes/);
    assert.match(prompt, /uncommitted: do not commit, push, or open a pull request/);
    assert.match(prompt, /return-shape partitions/, "the same acceptance hint as Change Loop");
    assert.doesNotMatch(prompt, lifecycle, scenario.id);
  }
  assert.throws(() => baselinePrompt({ prompt: "fix it" }), /projectCommand is required/);
  // The reviewed baseline adds one review-and-repair instruction and nothing
  // of the harness; the plain baseline never mentions a review.
  const plain = baselinePrompt({ prompt: "/dev fix it", projectCommand: "npm test" });
  const reviewed = baselinePrompt({ prompt: "/dev fix it", projectCommand: "npm test", review: true });
  assert.doesNotMatch(plain, /review|REVIEW\.md/i);
  assert.match(reviewed, /review the complete diff \(`git diff`\) once as an independent reviewer/);
  assert.match(reviewed, /fix every blocker and major finding, rerun the test command/);
  assert.doesNotMatch(reviewed, lifecycle);
  assert.equal(reviewed.replace(/After the test command passes.*?REVIEW\.md\. /, ""), plain);
});

test("baseline outcome is host exit, own green project command, and the oracle", () => {
  const pass = { configured: true, measurement: "measured", verdict: "pass" };
  const green = { status: "pass" };
  assert.deepEqual(baselineOutcome({ exitCode: 0, timedOut: false, oracle: pass,
    projectCheck: green }), {
    status: "completed", failureClass: null, changeId: null, workflowStatus: null,
    pendingTasks: null, requiredEvidencePassed: true, proofStatus: null, landStatus: null
  });
  const classify = (input) => {
    const row = baselineOutcome({ exitCode: 0, timedOut: false, oracle: pass,
      projectCheck: green, ...input });
    return `${row.status}:${row.failureClass}`;
  };
  assert.equal(classify({ oracle: { ...pass, verdict: "fail" } }), "failed:task-oracle-failed");
  assert.equal(classify({ oracle: { configured: true, measurement: "unavailable" } }),
    "failed:task-oracle-unavailable");
  assert.equal(classify({ projectCheck: { status: "fail" } }), "failed:project-command-failed");
  assert.equal(classify({ exitCode: 1 }), "failed:host-exit-1");
  assert.equal(classify({ envelope: { is_error: true } }), "failed:host-result-error");
  assert.equal(classify({ timedOut: true, exitCode: 143 }), "timeout:host-timeout");
  assert.equal(classify({ budgetExhausted: { kind: "model-requests" }, exitCode: 143 }),
    "needs-user-decision:budget-exhausted-model-requests");
});

function dryRun(project, extra) {
  const runner = new URL("../openspec-native/run.mjs", import.meta.url);
  const result = spawnSync(process.execPath, [
    runner.pathname, "--scenario", "parity", "--project", project,
    "--prompt", "/dev fix the defect", "--dry-run",
    "--timeout-ms", "900000", "--max-cost-usd", "7", "--max-model-requests", "60",
    "--max-tool-calls", "80", "--claude-arg", "--model", "--claude-arg", "parity-model",
    ...extra
  ], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

test("dry-run plans give both arms the same model, budget, and ceilings without a host", () => {
  const changeLoop = projectFixture();
  rmSync(join(changeLoop, ".foundation/runtime"), { recursive: true, force: true });
  const baseline = baselineFixture();
  const scratch = mkdtempSync(join(tmpdir(), "foundation-dry-run-host-"));
  const sentinel = join(scratch, "host-ran");
  const host = join(scratch, "claude-stub");
  stubHost(host, `#!/bin/sh\ntouch "${sentinel}"\n`);
  try {
    const cl = dryRun(changeLoop, ["--claude-bin", host, "--oracle", "/oracle.sh",
      "--test-land", "true", "--test-self-review", "true"]);
    const base = dryRun(baseline, ["--claude-bin", host, "--oracle", "/oracle.sh",
      "--arm", "baseline"]);
    assert.equal(existsSync(sentinel), false, "a dry run never launches the host");
    assert.equal(cl.arm, "change-loop");
    assert.equal(base.arm, "baseline");
    for (const plan of [cl, base]) {
      assert.equal(plan.dispatch, true);
      assert.equal(plan.argv[0], "-p");
      assert.equal(plan.argv[1], plan.prompt);
      assert.equal(plan.argv[plan.argv.indexOf("--max-budget-usd") + 1], "7");
      assert.equal(plan.argv[plan.argv.lastIndexOf("--model") + 1], "parity-model");
      assert.equal(plan.timeoutMs, 900000);
      assert.equal(plan.maxModelRequests, 60);
      assert.equal(plan.maxToolCalls, 80);
    }
    assert.deepEqual(cl.argv.slice(2), base.argv.slice(2),
      "only the prompt differs when both arms receive the same extra arguments");
    assert.equal(cl.stopOnProven, true);
    assert.equal(base.stopOnProven, false);
    assert.equal(base.stopOnArchived, false, "the baseline stops when its host exits");
    // With a task oracle the backend owns the pre-Land oracle and Land, so the
    // host is told to stop at proven (it is not granted Land authority).
    assert.match(cl.prompt, /does not grant Land authority/);
    assert.doesNotMatch(cl.prompt, /explicitly authorizes Land/);
    assert.doesNotMatch(base.prompt, /Land|self-review|\/dev/);
  } finally {
    for (const path of [changeLoop, baseline, scratch])
      rmSync(path, { recursive: true, force: true });
  }
});

test("baseline live run scores the host's working tree with the oracle and project command", () => {
  const project = baselineFixture("test -f src/feature.js");
  const { outputDir, output } = outputScratch("foundation-native-baseline-live-");
  const host = join(outputDir, "claude-stub");
  const argvLog = join(outputDir, "argv.txt");
  const oracle = join(outputDir, "oracle.sh");
  stubHost(host, `#!/bin/sh
printf '%s\\n' "$@" > "${argvLog}"
printf 'module.exports = 2;\\n' > src/feature.js
printf '%s\\n' '{"type":"assistant","message":{"id":"r1","content":[{"type":"tool_use","id":"t1","name":"Write","input":{"file_path":"src/feature.js"}}]}}'
printf '%s\\n' '{"type":"user","message":{"content":[{"type":"tool_result","tool_use_id":"t1","is_error":true,"content":"This command requires approval"}]}}'
printf '%s\\n' '{"type":"assistant","message":{"id":"r2","content":[]}}'
printf '%s\\n' '{"type":"result","subtype":"success","is_error":false,"total_cost_usd":0.42,"num_turns":2,"model":"stub-model"}'
`);
  write(oracle, `#!/bin/sh
if [ -f "$1/src/feature.js" ] && [ ! -d "$1/.claude" ]; then
  printf '%s\\n' '{"verdict":"pass","score":1,"max":1,"results":{"CASE-1":"pass"}}'
else
  printf '%s\\n' '{"verdict":"fail","score":0,"max":1,"results":{"CASE-1":"fail"}}'
fi
`);
  try {
    const result = runRunner([ "--scenario", "baseline-live", "--arm", "baseline",
      "--project", project, "--prompt", "/dev add the feature",
      "--run-id", "baseline-live", "--claude-bin", host, "--oracle", oracle,
      "--max-cost-usd", "3", "--timeout-ms", "10000", "--output", output
    ]);
    assert.equal(result.status, 0, result.stderr);
    const scorecard = JSON.parse(readFileSync(output, "utf8").trim());
    assert.equal(scorecard.arm, "baseline");
    assert.equal(scorecard.outcome.status, "completed");
    assert.equal(scorecard.outcome.complete, true);
    assert.equal(scorecard.outcome.changeId, null);
    assert.equal(scorecard.outcome.requiredEvidencePassed, true);
    assert.equal(scorecard.oracle.verdict, "pass");
    assert.equal(scorecard.usage.costUsd, 0.42);
    assert.equal(scorecard.usage.modelRequests, 2);
    assert.equal(scorecard.operations.hostToolCalls.total, 1);
    assert.equal(scorecard.friction.permissionPrompts, 1);
    assert.equal(validate(scorecard), true, JSON.stringify(validate.errors));
    const argv = readFileSync(argvLog, "utf8");
    assert.match(argv, /add the feature/);
    assert.match(argv, /--max-budget-usd\n3\n/);
    assert.doesNotMatch(argv, /\/dev|authorizes Land/);
    assert.ok(existsSync(join(outputDir, "openspec-native-runs/baseline-live/project-command.json")));
  } finally { removeAll(project, outputDir); }
});

test('oracle repair receives a cumulative cost allowance and retains session envelopes', () => {
  const project = projectFixture();
  const scratch = mkdtempSync(join(tmpdir(), 'foundation-cumulative-cost-'));
  const host = join(scratch, 'host');
  const oracle = join(scratch, 'oracle.sh');
  const output = join(scratch, 'rows.jsonl');
  const runtime = join(project, '.foundation/runtime/todo.json');
  write(runtime, {id:'todo',status:'building'});
  write(join(project, '.claude/harness/foundation.mjs'), `
import {writeFileSync} from 'node:fs';
if (process.argv[2] === 'advance') writeFileSync(${JSON.stringify(runtime)},JSON.stringify({id:'todo',status:'archived'}));
`);
  stubHost(host, `#!/usr/bin/env node
const fs=require('node:fs');
const args=process.argv.slice(2);
const log=${JSON.stringify(join(scratch, 'budgets.jsonl'))};
const budget=Number(args[args.lastIndexOf('--max-budget-usd')+1]);
fs.appendFileSync(log,JSON.stringify(budget)+'\\n');
fs.writeFileSync(${JSON.stringify(runtime)},JSON.stringify({id:'todo',status:'building'}));
setTimeout(()=>fs.writeFileSync(${JSON.stringify(runtime)},JSON.stringify({id:'todo',status:'proven'})),400);
setTimeout(()=>console.log(JSON.stringify({type:'result',subtype:'success',total_cost_usd:1.5,is_error:false})),500);
setTimeout(()=>{},1500);
`);
  write(oracle, `#!/usr/bin/env node
const fs=require('node:fs');
const log=${JSON.stringify(join(scratch, 'budgets.jsonl'))};
const pass=fs.readFileSync(log,'utf8').trim().split('\\n').length>1;
console.log(JSON.stringify({verdict:pass?'pass':'fail',score:pass?1:0,max:1,results:{CASE:pass?'pass':'fail'}}));
`);
  // The oracle entrypoint is a shell script, matching the runner contract.
  const oracleNode = join(scratch, 'oracle.cjs');
  write(oracleNode, readFileSync(oracle, 'utf8'));
  write(oracle, `exec "${process.execPath}" "${oracleNode}"\n`);
  try {
    const run = spawnSync(process.execPath, [
      fileURLToPath(new URL('../openspec-native/run.mjs',import.meta.url)),
      '--scenario','cost-repair','--project',project,'--prompt','/dev repair',
      '--claude-bin',host,'--oracle',oracle,'--test-land','true',
      '--max-cost-usd','25','--timeout-ms','10000','--output',output,'--run-id','cost-repair'
    ], {encoding:'utf8',timeout:20000});
    assert.equal(run.status,0,run.stderr);
    assert.deepEqual(readFileSync(join(scratch,'budgets.jsonl'),'utf8').trim().split('\n').map(JSON.parse),[25,23.5]);
    const row=JSON.parse(readFileSync(output,'utf8').trim());
    assert.equal(row.usage.costUsd,3);
    assert.equal(row.outcome.status,'completed');
    const sessions=JSON.parse(readFileSync(join(scratch,'openspec-native-runs/cost-repair/host-sessions.json'),'utf8'));
    assert.equal(sessions.length,2);
    assert.equal(sessions[0].envelope.total_cost_usd,1.5);
    assert.equal(validate(row),true,JSON.stringify(validate.errors));
    const originalHost=readFileSync(host,'utf8');
    for (const [name, replacement, failure] of [
      ['unknown','', 'budget-exhausted-cost-measurement'],
      ['spent','total_cost_usd:25,', 'budget-exhausted-cost-usd']
    ]) {
      write(runtime,{id:'todo',status:'building'});
      write(join(scratch,'budgets.jsonl'),'');
      write(host,originalHost.replace('total_cost_usd:1.5,',replacement));
      const paused=spawnSync(process.execPath,[
        fileURLToPath(new URL('../openspec-native/run.mjs',import.meta.url)),
        '--scenario','cost-repair','--project',project,'--prompt','/dev repair',
        '--claude-bin',host,'--oracle',oracle,'--test-land','true',
        '--max-cost-usd','25','--timeout-ms','10000','--output',output,'--run-id',name
      ],{encoding:'utf8',timeout:20000});
      assert.equal(paused.status,1,paused.stderr);
      assert.deepEqual(readFileSync(join(scratch,'budgets.jsonl'),'utf8').trim().split('\n').map(JSON.parse),[25]);
      const latest=JSON.parse(readFileSync(output,'utf8').trim().split('\n').at(-1));
      assert.equal(latest.outcome.status,'needs-user-decision');
      assert.equal(latest.outcome.failureClass,failure);
      assert.equal(latest.usage.costUsd,name==='unknown'?null:25);
    }
  } finally {rmSync(project,{recursive:true,force:true});rmSync(scratch,{recursive:true,force:true});}
});

test("baseline runner refuses a project that has the harness installed", () => {
  const project = projectFixture();
  try {
    const result = runRunner([ "--scenario", "x", "--arm", "baseline", "--project", project,
      "--prompt", "x", "--project-command", "true", "--dry-run"
    ]);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /must not contain Change Loop files/);
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("the pre-Land oracle is rerun after a repair that ends without reporting proven", async () => {
  // Paid project-tracker-api runs on Pi and Claude Code reported 32/33 from
  // before the repair; the repaired work scored 33/33.
  const verdicts = [{ verdict: "fail", score: 32 }, { verdict: "pass", score: 33 }];
  let runs = 0, repairs = 0;
  const oracle = await oracleRepairLoop({
    evaluate: () => verdicts[Math.min(runs++, verdicts.length - 1)],
    repair: async () => { repairs += 1; return true; },
    reachedProven: () => false
  });
  assert.deepEqual([oracle.score, runs, repairs], [33, 2, 1]);
  runs = 0;
  const refused = await oracleRepairLoop({ evaluate: () => verdicts[runs++],
    repair: async () => false, reachedProven: () => true });
  assert.deepEqual([refused.score, runs], [32, 1], "no repair ran, so the verdict is current");
});
