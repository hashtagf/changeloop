import assert from "node:assert/strict";
import test from "node:test";
import { releasePreflight } from "../preflight.mjs";

test("the preflight reads the formula this repository publishes", () => {
  const formula = releasePreflight().checks.filter((row) => row.id.startsWith("formula-"));
  assert.ok(formula.length >= 3);
  assert.deepEqual(formula.filter((row) => row.status !== "pass"), []);
});
