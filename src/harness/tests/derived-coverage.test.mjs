import assert from "node:assert/strict";
import test from "node:test";
import { deriveDiscoveryCoverage, isDerivedCoverage } from "../runtime/workflow/validation/derived-coverage.mjs";

// A risk-required discovery dimension the agent did not author is settled from
// the draft content that already answers it; no content, no row.
const requirement = (key, scenarios, extra = {}) => ({ key, description: `${key} behavior`, scenarios, ...extra });
const draft = (extra = {}) => ({ version: 5, requirements: [], discovery: { coverage: [] }, ...extra });
const derivedRows = (value) => value.discovery.coverage.filter(isDerivedCoverage)
  .map(({ dimension, covers, derivedFrom }) => ({ dimension, covers, derivedFrom }));

test("dimensions the draft content answers are derived as covered with their sources", () => {
  const source = draft({
    currentState: "Orders never expire.",
    compatibility: "Existing orders keep their status.",
    nonGoals: ["No refunds"],
    userStories: [{ story: "As a buyer I want holds to expire", covers: ["expiry"] }],
    requirements: [
      requirement("expiry", [
        { kind: "success", when: "the hold lapses", then: "stock returns" },
        { kind: "failure", when: "the clock is unreadable", then: "the hold stays" },
        { kind: "boundary", when: "exactly at expiry", then: "it expires", access: "deny" }
      ], { capabilities: ["test"] }),
      requirement("gone", [{ kind: "success", when: "x", then: "y" }], { operation: "removed" })
    ],
    tasks: [{ verify: "npm test", covers: ["expiry"] }],
    failureMatrix: [{ failure: "db down", userSees: "retry later", covers: ["expiry", "unknown"] }]
  });
  const dimensions = ["current-behavior", "affected-actor", "desired-behavior", "success-path",
    "failure-path", "input-boundary", "compatibility", "non-goals", "verification", "permission-rejection"];
  const rows = derivedRows(deriveDiscoveryCoverage(source, dimensions));
  assert.deepEqual(rows.map((row) => row.dimension), dimensions);
  const byDimension = Object.fromEntries(rows.map((row) => [row.dimension, row]));
  assert.deepEqual(byDimension["failure-path"].covers, ["expiry"], "unknown keys and the removed requirement are dropped");
  assert.deepEqual(byDimension["failure-path"].derivedFrom, ["requirements[].scenarios kind:failure", "failureMatrix"]);
  assert.deepEqual(byDimension.verification.derivedFrom, ["tasks[].verify", "evidence"]);
  assert.deepEqual(byDimension["permission-rejection"].covers, ["expiry"]);
});

test("an authored row wins, unknown or unanswered dimensions stay missing, and drafts it cannot read pass through", () => {
  const authored = { dimension: "current-behavior", status: "decision", decision: "ask" };
  const source = draft({ currentState: "none", discovery: { coverage: [authored] }, compatibility: "`none`" });
  const value = deriveDiscoveryCoverage(source, ["current-behavior", "compatibility", "no-such-dimension", "verification"]);
  assert.equal(value, source, "nothing derived: the same draft comes back");
  assert.equal(isDerivedCoverage(authored), false);
  assert.equal(isDerivedCoverage({ ...authored, derived: true }), false, "a draft cannot mark its own row derived");
  for (const unreadable of [{ version: 3 }, draft({ discovery: [] }), draft({ discovery: { coverage: {} } })])
    assert.equal(deriveDiscoveryCoverage(unreadable, ["current-behavior"]), unreadable);
});

test("data, integration, job, and UI dimensions need every row to carry the answering field", () => {
  const complete = draft({
    dataModel: [{ migration: "add column", rollback: "drop column" }],
    integrations: [{ documentation: { source: "https://api", version: "2" }, relatesTo: ["pay"], concerns: ["retry on 5xx"] }],
    jobContract: [{ retry: "3 times", timeout: "30s", idempotency: "job id" }],
    uiStates: [{ accessibility: "focus returns to the trigger" }],
    requirements: [requirement("pay", [])]
  });
  const dimensions = ["data-migration", "rollout-rollback", "integration-contract", "timeout-retry-idempotency", "accessibility"];
  const rows = derivedRows(deriveDiscoveryCoverage(complete, dimensions));
  assert.deepEqual(rows.map((row) => row.dimension), dimensions);
  assert.deepEqual(rows.find((row) => row.dimension === "timeout-retry-idempotency").derivedFrom,
    ["integrations[].concerns", "jobContract"]);
  const partial = draft({
    dataModel: [{ migration: "add" }, { rollback: "drop" }],
    integrations: [{ documentation: { source: "https://api" }, relatesTo: ["pay"], concerns: ["auth"] }],
    jobContract: [{ retry: "3 times" }], uiStates: [{}]
  });
  assert.deepEqual(derivedRows(deriveDiscoveryCoverage(partial, dimensions)), []);
});
