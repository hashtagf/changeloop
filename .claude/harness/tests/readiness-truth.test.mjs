// Readiness counts a lane the project declared, and a rate just under its
// target is never shown as the target.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { createPyramidReadinessCommand } from "../runtime/composition/pyramid-readiness-command.mjs";
import { pyramidReadiness } from "../runtime/quality/pyramid-readiness.mjs";

function project(t, files) {
  const root = mkdtempSync(join(tmpdir(), "readiness-truth-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, value] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof value === "string" ? value : JSON.stringify(value));
  }
  return root;
}
const read = (root) => createPyramidReadinessCommand({ root, log: () => {}, laneStates: () => null,
  lessonsValue: () => ({ lessons: [] }), outcomesValue: () => ({ changes: [] }) }).readinessValue();
const row = (value, id) => value.criteria.find((criterion) => criterion.id === id);
const config = (providers) => ({ version: 1, repositories: [{ id: "root", providers }] });

test("an api-compatibility lane the project declares is measured even without an OpenAPI file", (t) => {
  const declared = project(t, { "src/cli.js": "export const run = () => 1;\n",
    "quality/foundation-quality.json": config({ "api-compatibility": { kind: "builtin", adapter: "generic-findings-json",
      command: ["node", "check.mjs"], inputs: { report: "-" } } }) });
  assert.notEqual(row(read(declared), "api-compatibility").status, "not-applicable");
});

test("without an OpenAPI file and without a lane, api-compatibility stays not applicable", (t) => {
  const plain = project(t, { "src/cli.js": "export const run = () => 1;\n", "quality/foundation-quality.json": config({}) });
  assert.equal(row(read(plain), "api-compatibility").status, "not-applicable");
});

const outcomes = (passes, measured) => ({ archived: measured, measured, firstProofPasses: passes, escapedDefects: 0 });

test("a first-proof rate just under its target shows one decimal, not the target", () => {
  const value = row(pyramidReadiness({ outcomes: outcomes(72, 103) }), "first-proof-pass");
  assert.equal(value.status, "unmet");
  assert.equal(value.detail, "69.9% first-proof pass (target 70%)");
});

test("a rate between 69.95% and 70% rounds down, never to the target", () => {
  const value = row(pyramidReadiness({ outcomes: outcomes(142, 203) }), "first-proof-pass");
  assert.equal(value.status, "unmet");
  assert.equal(value.detail, "69.9% first-proof pass (target 70%)");
  for (let measured = 100; measured <= 3000; measured += 1) {
    const passes = Math.ceil(measured * 0.7) - 1;
    const detail = row(pyramidReadiness({ outcomes: outcomes(passes, measured) }), "first-proof-pass").detail;
    assert.doesNotMatch(detail, /^70% /, `${passes}/${measured}`);
  }
});

test("a whole first-proof rate shows no decimal", () => {
  assert.equal(row(pyramidReadiness({ outcomes: outcomes(7, 10) }), "first-proof-pass").detail, "70% first-proof pass");
});
