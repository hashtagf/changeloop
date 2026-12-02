// Lane cost and outcome alignment: history durations and `caught`, the doctor's
// costly-lane hint, the outcomes-alignment and quality-config-committed verdicts,
// and the provider-hygiene reason and hint.
import assert from "node:assert/strict";
import test from "node:test";
import { historyWithEntry, laneCostFacts, flakyHistoryEntries } from "../runtime/quality/flaky-lanes.mjs";
import { laneCostHints } from "../runtime/quality/lane-cost-hints.mjs";
import { outcomesAlignmentVerdict, qualityConfigCommittedVerdict } from "../runtime/quality/outcomes-alignment.mjs";
import { changedStatePaths, providerHygieneHints, stateChangeReason } from "../runtime/quality/provider-hygiene.mjs";

const entry = (status, workspaceDigest, change, durationMs = 1000, extra = {}) =>
  ({ status, workspaceDigest, change, durationMs, at: "2026-12-01T00:00:00Z", ...extra });

test("a failure then a pass for the same change on new code marks the failure caught", () => {
  let history = historyWithEntry([], [], entry("fail", "w1", "c1"), 10);
  assert.equal(history[0].caught, false);
  history = historyWithEntry(history, [], entry("pass", "w2", "c1"), 10);
  assert.deepEqual(history.map((row) => row.caught), [true, undefined]);
  assert.equal(history[0].durationMs, 1000);
});

test("a pass on the same workspace, another change, or a flaky first run is not a catch", () => {
  const failed = historyWithEntry([], [], entry("fail", "w1", "c1"), 10);
  assert.equal(historyWithEntry(failed, [], entry("pass", "w1", "c1"), 10)[0].caught, false);
  assert.equal(historyWithEntry(failed, [], entry("pass", "w2", "c2"), 10)[0].caught, false);
  const flaky = flakyHistoryEntries({ flaky: { firstStatus: "fail", firstAt: "t", firstDurationMs: 40 } }, entry("pass", "w1", "c1"));
  assert.deepEqual(flaky[0], { status: "fail", workspaceDigest: "w1", at: "t", flaky: true, durationMs: 40 });
  assert.equal(laneCostFacts([...flaky, entry("pass", "w2", "c1")]).caught, 0);
});

test("history keeps only the last entries", () => {
  const history = historyWithEntry([entry("pass", "a", null), entry("pass", "b", null)], [], entry("pass", "c", null), 2);
  assert.deepEqual(history.map((row) => row.workspaceDigest), ["b", "c"]);
});

test("cost facts derive catches for entries written before the flag and stay null without durations", () => {
  const legacy = [entry("fail", "w1", "c1"), entry("pass", "w2", "c1"), entry("pass", "w3", "c2")];
  assert.deepEqual(laneCostFacts(legacy), { runs: 3, timedRuns: 3, meanMs: 1000, caught: 1 });
  assert.equal(laneCostFacts([{ status: "pass" }]), null);
  assert.equal(laneCostFacts(undefined), null);
});

const runs = (count, ms, extra) => Array.from({ length: count }, (_, index) => entry("pass", `w${index}`, `c${index % 3}`, ms, extra));
const lane = (key, ms, capability = key, count = 10) => ({ key, capability, provider: {}, record: { history: runs(count, ms) } });

test("a lane over 40% of static time catching under 5% of runs is hinted with the options", () => {
  const hints = laneCostHints("api", [lane("lint", 2000), lane("automated-mutation", 28000), lane("crap", 1000)]);
  assert.equal(hints.length, 1);
  assert.equal(hints[0].code, "provider-costly");
  assert.equal(hints[0].lane, "automated-mutation");
  assert.equal(hints[0].share, 0.9);
  assert.match(hints[0].message, /paths.*Land gate.*L4\+/);
});

test("the hint skips a lane that declares paths' narrowing option, catches, is cheap, has few runs, or is a test lane", () => {
  const withPaths = { ...lane("automated-mutation", 28000), provider: { paths: ["src/**"] } };
  assert.doesNotMatch(laneCostHints("api", [withPaths, lane("lint", 2000)])[0].message, /declare "paths"/);
  const catching = lane("crap", 28000);
  catching.record.history = [entry("fail", "x", "z", 28000), entry("pass", "y", "z", 28000), ...runs(8, 28000)];
  assert.deepEqual(laneCostHints("api", [catching, lane("lint", 2000)]), []);
  assert.deepEqual(laneCostHints("api", [lane("lint", 1000), lane("types", 1000), lane("crap", 1000)]), []);
  assert.deepEqual(laneCostHints("api", [lane("crap", 28000, "crap", 4), lane("lint", 2000)]), []);
  assert.deepEqual(laneCostHints("api", [lane("test", 90000), lane("lint", 2000)]), []);
  assert.deepEqual(laneCostHints("api", [{ key: "crap", capability: "crap", record: null }]), []);
});

const outcomes = (before, after, causes = {}) => ({ status: "measured", before: { firstProofPass: { rate: before } },
  after: { firstProofPass: { rate: after } }, providers: { causes: { before: {}, after: causes } } });

test("outcomes-alignment is unmet at 90%+ readiness when first-proof pass fell 10+ points", () => {
  const verdict = outcomesAlignmentVerdict({ readinessPercent: 93,
    onboarding: outcomes(0.8, 0.6, { review: 4, "provider:test": 2, "provider:lint": 2 }) });
  assert.equal(verdict.status, "unmet");
  assert.match(verdict.detail, /80% -> 60%.*top causes: review \(4\), provider:lint \(2\), provider:test \(2\)/);
});

test("outcomes-alignment is met on a small drop or lower readiness and unmeasured without both sides", () => {
  assert.equal(outcomesAlignmentVerdict({ readinessPercent: 93, onboarding: outcomes(0.8, 0.75) }).status, "met");
  assert.equal(outcomesAlignmentVerdict({ readinessPercent: 80, onboarding: outcomes(0.9, 0.5) }).status, "met");
  assert.equal(outcomesAlignmentVerdict({ readinessPercent: 95, onboarding: { status: "insufficient", reason: "1 change(s) before" } }).status, "unmeasured");
  assert.equal(outcomesAlignmentVerdict({ readinessPercent: 95, onboarding: outcomes(null, 0.5) }).status, "unmeasured");
  assert.equal(outcomesAlignmentVerdict({ readinessPercent: null, onboarding: outcomes(0.9, 0.5) }).status, "unmeasured");
  assert.equal(outcomesAlignmentVerdict({ readinessPercent: 95 }).status, "unmeasured");
});

test("quality-config-committed is unmet when outcomes cannot date onboarding", () => {
  const unavailable = { status: "unavailable", reason: "no onboarding date" };
  assert.equal(qualityConfigCommittedVerdict({ configured: true, onboarding: unavailable }).status, "unmet");
  assert.match(qualityConfigCommittedVerdict({ configured: true, onboarding: unavailable }).next, /commit quality\/foundation-quality\.json/);
  assert.equal(qualityConfigCommittedVerdict({ configured: true, onboarding: { status: "insufficient", onboardedAt: "2026-11-01" } }).status, "met");
  assert.equal(qualityConfigCommittedVerdict({ configured: false, onboarding: unavailable }).status, "unmeasured");
  assert.equal(qualityConfigCommittedVerdict({ configured: true }).status, "unmeasured");
});

test("a state change names the changed files, the command, and the fix", () => {
  const files = changedStatePaths(" M a.js\0", " M a.js\0?? out/report.json\0R  new.js\0old.js\0");
  assert.deepEqual(files, ["new.js", "out/report.json"]);
  const reason = stateChangeReason(["sh", "-c", "make mutate"], files);
  assert.match(reason, /^provider changed repository state and did not restore it \(new\.js, out\/report\.json\)/);
  assert.match(reason, /command: sh -c make mutate/);
  assert.match(reason, /"isolation": "harness-sandbox".*outside the repository/);
});

test("doctor flags the latest lane status that left files changed", () => {
  const stateChange = { files: ["out/report.json"], command: "make mutate" };
  const hints = providerHygieneHints("api", "automated-mutation", "automated-mutation",
    { history: [{ status: "fail" }, { status: "fail", stateChange }] });
  assert.equal(hints.length, 1);
  assert.equal(hints[0].code, "provider-changes-repository-state");
  assert.match(hints[0].message, /out\/report\.json.*make mutate.*harness-sandbox/);
  assert.deepEqual(providerHygieneHints("api", "lint", "lint", { history: [{ status: "fail", stateChange }, { status: "pass" }] }), []);
  assert.deepEqual(providerHygieneHints("api", "lint", "lint", null), []);
});
