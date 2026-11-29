import assert from "node:assert/strict";
import test from "node:test";
import { durationsTable, suiteDurations } from "../suite-durations.mjs";

test("a CI log yields each suite's longest time, longest first", () => {
  const log = [
    "deterministic (1/4)\tUNKNOWN STEP\t2026-11-29T15:24:02Z ▶ harness coverage ratchet (250s)",
    "deterministic (2/4)\tUNKNOWN STEP\t2026-11-29T15:24:02Z ▶ installer smoke (168s)",
    "deterministic (3/4)\tUNKNOWN STEP\t2026-11-29T15:24:02Z ▶ installer smoke (171s)",
    "▶ a (3s)", "▶ b (3s)", "✓ installer smoke", "▶ not a suite line"
  ].join("\n");
  assert.deepEqual(suiteDurations(log), [[250, "harness coverage ratchet"], [171, "installer smoke"], [3, "a"], [3, "b"]]);
  assert.equal(durationsTable(suiteDurations("▶ x (2s)\r\n")), "2\tx\n");
});

test("a log without suite lines yields nothing", () => {
  assert.deepEqual(suiteDurations("foundation tests: ALL SUITES PASS"), []);
});
