// Critical journeys declared in the feature map need outcomes and an
// end-to-end test that exists.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
function project(t, files) {
  const root = mkdtempSync(join(tmpdir(), "verification-readiness-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof text === "string" ? text : JSON.stringify(text));
  }
  return root;
}
import { journeyFacts } from "../runtime/quality/verification-readiness.mjs";
import { pyramidReadiness } from "../runtime/quality/pyramid-readiness.mjs";
import { createPyramidReadinessCommand } from "../runtime/composition/pyramid-readiness-command.mjs";
import { validateProjectFeatureMap } from "../runtime/workflow/validation/project-feature-map.mjs";

const withdraw = (journey) => ({ version: 1, features: [{ id: "withdraw", name: "Withdraw", summary: "Withdraw money",
  paths: ["src/**"], journey }] });
const row = (value) => value.criteria.find((criterion) => criterion.id === "critical-journeys");
const read = (root) => createPyramidReadinessCommand({ root, log: () => {}, laneStates: () => null,
  lessonsValue: () => ({ lessons: [] }), outcomesValue: () => ({ changes: [] }) }).readinessValue();

test("every critical journey with outcomes and an existing e2e test is met", (t) => {
  const root = project(t, { "tests/e2e/withdraw.spec.ts": "",
    "openspec/feature-map.json": withdraw({ critical: true, preconditions: ["verified account"],
      outcomes: ["transaction created", "balance reserved"], e2e: ["tests/e2e/withdraw.spec.ts"] }) });
  assert.equal(row(read(root)).status, "met");
});

test("a critical journey without an e2e test is unmet and named", (t) => {
  const root = project(t, { "openspec/feature-map.json": withdraw({ critical: true, outcomes: ["x"], e2e: [] }) });
  const value = row(read(root));
  assert.equal(value.status, "unmet");
  assert.match(value.detail, /withdraw \(e2e\)/);
});

test("an e2e path that does not exist is unmet; a glob must match a file", (t) => {
  const missing = project(t, { "openspec/feature-map.json": withdraw({ critical: true, outcomes: ["x"], e2e: ["tests/e2e/gone.spec.ts"] }) });
  assert.equal(row(read(missing)).status, "unmet");
  const glob = project(t, { "e2e/withdraw.spec.ts": "", "openspec/feature-map.json": withdraw({ critical: true, outcomes: ["x"], e2e: ["e2e/*.spec.ts"] }) });
  assert.equal(row(read(glob)).status, "met");
});

test("a glob into a hidden or build-named folder matches like the literal path", (t) => {
  const root = project(t, { ".claude/tests/e2e/flow.test.mjs": "", "cypress/e2e/pay.cy.ts": "",
    "openspec/feature-map.json": withdraw({ critical: true, outcomes: ["x"], e2e: [".claude/tests/e2e/*.test.mjs", "cypress/e2e/*.cy.ts"] }) });
  assert.equal(row(read(root)).status, "met");
});

test("no critical journey is unmet and points at onboarding", (t) => {
  const root = project(t, { "openspec/feature-map.json": withdraw(undefined) });
  const value = row(read(root));
  assert.equal(value.status, "unmet");
  assert.match(value.next, /onboard skill: it drafts each critical journey/);
  assert.equal(journeyFacts(root, null), null);
  assert.equal(row(pyramidReadiness({})).status, "unmeasured");
});

test("a malformed journey is a feature map issue", () => {
  const issues = validateProjectFeatureMap(withdraw({ critical: "yes", outcomes: "x" }));
  assert.ok(issues.some((issue) => /journey\.critical must be true or false/.test(issue)));
  assert.ok(issues.some((issue) => /journey\.outcomes must be a list/.test(issue)));
});
