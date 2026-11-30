// A test file split into <name>.test.mjs and <name>-N.test.mjs keeps its
// meaning only if every command that ran the first file now runs them all.
// CI run 46375918509 went red after splits: lifecycle safety mutation ran
// only semantic-draft.test.mjs (22/23 killed) and two agent evals filtered
// change-atomic-start.test.mjs by names that had moved to its second file.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { REPO_ROOT } from "../coverage-ratchet.mjs";

const SOURCES = [
  ".claude/tests/harness/run-lifecycle-safety-mutation.mjs",
  "quality/rule-enforcement.json",
  ...readdirSync(join(REPO_ROOT, ".claude/tests/evals/cases")).map((name) => `.claude/tests/evals/cases/${name}`)
];

// Each first file that has split siblings, and those siblings.
export function splitSiblings(path, exists = (p) => existsSync(join(REPO_ROOT, p))) {
  const match = /^(.*)\.test\.mjs$/.exec(path);
  if (!match || /-\d+$/.test(match[1])) return [];
  const siblings = [];
  for (let n = 2; exists(`${match[1]}-${n}.test.mjs`); n += 1) siblings.push(`${match[1]}-${n}.test.mjs`);
  return siblings;
}

// One command or registry entry: the paths it names together.
export function missingSiblings(text, exists) {
  const named = new Set(text.match(/[\w./-]+\.test\.mjs/g) || []);
  return [...named].flatMap((path) => splitSiblings(path, exists).filter((sibling) => !named.has(sibling))
    .map((sibling) => `${path} without ${sibling}`));
}

// Each unit that runs or credits tests on its own: a JSON array of strings
// (a command or an enforcedBy list), or one `const ... = [ ... ];` detector.
export function commandUnits(text) {
  const units = [];
  const walk = (value) => {
    if (Array.isArray(value)) {
      if (value.some((item) => typeof item === "string")) units.push(JSON.stringify(value));
      value.forEach(walk);
    } else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  try { walk(JSON.parse(text)); return units; } catch { /* a script, not JSON */ }
  return text.match(/\[[^\[\]]*\.test\.mjs[^\[\]]*\]/g) || [];
}

test("every command that names a split test file names all of its parts", () => {
  const problems = SOURCES.flatMap((source) => commandUnits(readFileSync(join(REPO_ROOT, source), "utf8"))
    .flatMap((unit) => missingSiblings(unit)).map((row) => `${source}: ${row}`));
  assert.deepEqual(problems, []);
});

test("a command naming only the first file of a split is reported", () => {
  const exists = (path) => ["a/x-2.test.mjs", "a/x-3.test.mjs"].includes(path);
  assert.deepEqual(missingSiblings('["node","--test","a/x.test.mjs"]', exists),
    ["a/x.test.mjs without a/x-2.test.mjs", "a/x.test.mjs without a/x-3.test.mjs"]);
  assert.deepEqual(missingSiblings('"a/x.test.mjs", "a/x-2.test.mjs", "a/x-3.test.mjs"', exists), []);
  assert.deepEqual(splitSiblings("a/x-2.test.mjs", exists), [], "a part is not itself a first file");
});

// Review of this change: one enforcedBy list could drop its parts and pass
// while another list in the same file still named them.
test("each command or list is judged on its own, not the whole file", () => {
  const exists = (path) => path === "a/x-2.test.mjs";
  const registry = JSON.stringify({ rules: [{ enforcedBy: ["a/x.test.mjs", "a/x-2.test.mjs"] },
    { enforcedBy: ["a/x.test.mjs"] }] });
  assert.deepEqual(commandUnits(registry).flatMap((unit) => missingSiblings(unit, exists)),
    ["a/x.test.mjs without a/x-2.test.mjs"]);
  const script = 'const A = ["node", "--test", "a/x.test.mjs", "a/x-2.test.mjs"];\nconst B = ["node", "--test", "a/x.test.mjs"];';
  assert.deepEqual(commandUnits(script).flatMap((unit) => missingSiblings(unit, exists)),
    ["a/x.test.mjs without a/x-2.test.mjs"]);
});
