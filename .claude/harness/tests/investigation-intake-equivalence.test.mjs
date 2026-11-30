// intakeIssues was split into one check per section (complexity 203). Every
// case in the fixture carries the issues the original single function returned
// (all 49 distinct messages); the split must return them unchanged, in order.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { intakeIssues } from "../runtime/workflow/validation/investigation-intake.mjs";

const CASES = JSON.parse(readFileSync(new URL("./fixtures/investigation-intake-cases.json", import.meta.url), "utf8"));

for (const { name, record, previous, issues } of CASES)
  test(`intake '${name}' reports the same issues in the same order`, () => {
    assert.deepEqual(intakeIssues(record, previous), issues);
  });

test("the cases reach every message intakeIssues can emit", () => {
  const messages = new Set(CASES.flatMap((row) => row.issues)
    .map((line) => line.replace(/^intake [^:]+: /, "").replace(/'[^']*'/g, "X")));
  assert.equal(messages.size, 49);
});
