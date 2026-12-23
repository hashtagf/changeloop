import assert from "node:assert/strict";
import test from "node:test";
import { commandKind, repeatedWork, roundCauses, sessionTimes } from "../harness-time.mjs";

test("a shell command is grouped by kind after its cd, env, and rtk prefixes", () => {
  assert.equal(commandKind("cd /repo && env -u A cloop advance x --through proven"), "advance proven");
  assert.equal(commandKind("rtk proxy while ! grep -q EXIT log; do sleep 10; done"), "poll loop");
  assert.equal(commandKind("rtk test bash src/tests/run-all.sh --affected"), "run-all affected");
  assert.equal(commandKind("cd /repo"), "cd alone");
  assert.equal(commandKind("node scripts/x.mjs"), "other");
});

test("session time splits into model, tool, user wait, and idle gaps", () => {
  const at = (seconds) => Date.parse("2026-12-01T00:00:00Z") + seconds * 1000;
  const totals = sessionTimes([
    { at: at(0), message: { role: "user" } },
    { at: at(10), message: { role: "assistant", content: [{ type: "toolCall", id: "a", arguments: { command: "git status" } }] } },
    { at: at(13), message: { role: "toolResult", toolCallId: "a", toolName: "bash" } },
    { at: at(20), message: { role: "assistant", content: [] } },
    { at: at(80), message: { role: "user" } },
    { at: at(80 + 600), message: { role: "assistant", content: [] } }
  ]);
  assert.equal(totals.model, 17_000);
  assert.equal(totals.tool, 3_000);
  assert.equal(totals.userWait, 60_000);
  assert.equal(totals.idle, 600_000, "a gap over five minutes before the model is idle, not model time");
  assert.deepEqual(totals.byCommand, { git: { count: 1, ms: 3_000 } });
});

test("repeated work counts rounds after the first, late stops, and advance on unchanged input", () => {
  const advance = (fingerprint) => ({ phase: "meta", operation: "advance", inputFingerprint: fingerprint, durationMs: 1000 });
  const work = repeatedWork([
    { operation: "quality-run", status: "completed", durationMs: 1_000 },
    { operation: "quality-run", status: "blocked", durationMs: 200_000 },
    { operation: "quality-run", status: "blocked", durationMs: 20_000 },
    { operation: "quality-run", status: "completed", durationMs: 130_000 },
    advance("a"), advance("a"), advance("a"), advance("a"), advance("b")
  ]);
  // The 1s and 20s runs are single-lane preflights, not Prove rounds.
  assert.deepEqual(work, { proveRounds: 2, proveMs: 330_000, afterFirstRoundMs: 130_000,
    lateStops: 1, lateStopMs: 200_000, repeatedAdvances: 2 });
});

test("quality rounds are grouped by cause and by how the round before ended", () => {
  assert.deepEqual(roundCauses([{ cause: "first", previousStatus: null, durationMs: 5 },
    { cause: "same-content", previousStatus: "pass", durationMs: 7 }, { cause: "same-content", previousStatus: "pass", durationMs: 3 }]),
  { first: { count: 1, ms: 5 }, "same-content after pass": { count: 2, ms: 10 } });
});
