// cloop outcomes names why each first proof did not pass, lists the providers
// that only one side of onboarding ran, and reports a first-proof pass rate
// that counts only review repairs and providers both sides ran.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { executionProviders, firstProofCauses, providerComparison, providerComparisonText }
  from "../runtime/observability/outcomes-comparison.mjs";
import { onboardingComparison, outcomesText } from "../runtime/observability/outcomes-runtime.mjs";

function execution(t, statuses) {
  const root = mkdtempSync(join(tmpdir(), "outcomes-comparison-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [provider, status] of Object.entries(statuses)) {
    mkdirSync(join(root, "artifacts", provider), { recursive: true });
    writeFileSync(join(root, "artifacts", provider, "run.log"), `status=${status} signal= timedOut=false\n`);
  }
  return root;
}

const change = (archivedAt, providers, causes) => ({ id: archivedAt, archivedAt, cohort: "feature|low|none",
  firstProofPass: causes === null ? null : !causes.length, firstProofProviders: providers, firstProofCauses: causes,
  reviewRepairRounds: 0, userDecisions: 0, leadTimeHours: 1, cost: null, escapedDefects: 0 });

test("a change with a review repair and a failing test provider names both causes", (t) => {
  const first = executionProviders(execution(t, { test: 1, discovery: 0 }));
  assert.deepEqual(first, { providers: ["discovery", "test"], failed: ["test"] });
  assert.deepEqual(firstProofCauses(first, 1), ["review", "provider:test"]);
  assert.deepEqual(firstProofCauses(executionProviders(execution(t, { test: 0 })), 0), []);
});

test("without first-execution artifacts the cause is unknown, never a pass", (t) => {
  assert.equal(executionProviders(execution(t, {})), null);
  assert.equal(firstProofCauses(null, 0), null);
  assert.deepEqual(firstProofCauses(null, 2), ["review"], "a review repair is known without artifacts");
  assert.equal(firstProofCauses(null, null), null);
});

test("a provider only the after side ran is listed and its failures do not count in the comparable rate", () => {
  const before = ["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-04"].map((at) => change(at, ["test"], []));
  const after = [
    change("2026-02-01", ["static-analysis", "test"], ["provider:static-analysis"]),
    change("2026-02-02", ["static-analysis", "test"], ["provider:static-analysis"]),
    change("2026-02-03", ["static-analysis", "test"], []),
    change("2026-02-04", ["static-analysis", "test"], ["review"])];
  const value = providerComparison(before, after);
  assert.deepEqual(value.shared, ["test"]);
  assert.deepEqual(value.shifted, [{ provider: "static-analysis", before: { ran: 0, measured: 4 }, after: { ran: 4, measured: 4 } }]);
  assert.equal(value.comparableFirstProofPass.after.rate, 0.75, "only the review repair counts");
  assert.deepEqual(value.causes.after, { "provider:static-analysis": 2, review: 1 });
  const comparison = onboardingComparison([...before, ...after], { at: "2026-01-15", source: "fixture" });
  assert.equal(comparison.difference.firstProofPassRate, -0.75);
  assert.equal(comparison.difference.comparableFirstProofPassRate, -0.25);
  const text = outcomesText({ changes: [], cohorts: [], onboarding: comparison, skipped: [] });
  assert.match(text, /Provider set changed \(not comparable as-is\): static-analysis ran in 0\/4 before, 4\/4 after/);
  assert.match(text, /Comparable first-proof pass \(review \+ shared providers\): 1 \(n=4\) -> 0\.75 \(n=4\)/);
});

test("an unchanged provider set says so, and unknown causes stay out of the rate", () => {
  const rows = [change("a", ["test"], []), change("b", ["test"], null)];
  const value = providerComparison(rows, rows);
  assert.deepEqual(value.shifted, []);
  assert.deepEqual(value.comparableFirstProofPass.before, { rate: 1, denominator: 1, unknownCount: 1 });
  assert.match(providerComparisonText({ providers: value }, (metric) => String(metric.rate))[0], /^Provider set unchanged/);
});
