import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Build actions name no skills; an agent chooses skills from their own
// descriptions. Each description names the spec signals that call for the
// skill (workType, riskSignals, requirement, scenario) and when to skip it.
test("skill descriptions speak the spec's vocabulary", () => {
  for (const name of ["testing-fundamentals", "database-fundamentals", "api-design-fundamentals",
    "security-fundamentals", "debug-fundamentals"]) {
    const text = readFileSync(new URL(`../../skills/${name}/SKILL.md`, import.meta.url), "utf8");
    const description = text.match(/^description: (.*)$/m)?.[1] || "";
    assert.match(description, /workType|riskSignals|requirement|scenario/, name);
    assert.match(description, /Skip /, name);
  }
});

// Paid A/B 2026-12-17/18: the first request of a small change read ~17k tokens
// against ~7.4k without the harness; 44 skill descriptions were ~4k of it. Only
// the phase skills stay model-invocable; the rest load by path or `/<name>`.
test("only the Change Loop phase skills are offered to the model", async () => {
  const { readdirSync } = await import("node:fs");
  const dir = new URL("../../skills/", import.meta.url);
  const offered = readdirSync(dir).filter((name) => {
    const text = readFileSync(new URL(`${name}/SKILL.md`, dir), "utf8");
    return !/^disable-model-invocation: true$/m.test(text.match(/^---\n([\s\S]*?)\n---/)?.[1] || "");
  }).sort();
  assert.deepEqual(offered, ["build", "change", "changes", "dev", "feature", "investigate", "land", "onboard", "prove"]);
});
