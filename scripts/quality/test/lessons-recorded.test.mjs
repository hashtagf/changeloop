// The repository's recurring lessons each name how they are enforced: a check
// that exists, or a recorded judgment. cloop lessons reads openspec/lessons.md.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { enforcementKind } from "../../../.claude/harness/runtime/contracts/lesson-enforcement.mjs";
import { REPO_ROOT } from "../coverage-ratchet.mjs";

const rows = readFileSync(join(REPO_ROOT, "openspec/lessons.md"), "utf8").split("\n")
  .filter((line) => /^\| 20\d\d-/.test(line)).map((line) => line.split(" | "));
const cellFor = (code) => rows.find((row) => new RegExp(`(^|[^a-z0-9-])${code}([^a-z0-9-]|$)`).test(row[1]))?.[3]?.replace(/ \|$/, "");
const exists = (path) => existsSync(join(REPO_ROOT, path));

test("authority-required is enforced by tests that exist", () => {
  assert.equal(enforcementKind(cellFor("authority-required"), exists), "check");
});

test("the semantic lessons are recorded judgments that name their automated part", () => {
  for (const code of ["scope-drift", "missing-failure-path", "docs-drift", "data-integrity"]) {
    const cell = cellFor(code);
    assert.equal(enforcementKind(cell, exists), "judgment", code);
    const named = [...cell.matchAll(/`([^`]+\.mjs)`/g)].map((match) => match[1]);
    assert.ok(named.length && named.every(exists), `${code} names an existing check: ${named.join(", ")}`);
  }
});
