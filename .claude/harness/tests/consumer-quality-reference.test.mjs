// The shipped runtime reference names every findings capability and every
// readiness criterion the runtime has, so a new lane or row cannot ship
// undocumented. A `<lane>-clear` row is documented by its lane plus the
// stated <lane>-clear rule.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { FINDINGS_CAPABILITIES } from "../runtime/quality/findings-ratchet.mjs";
import { CRITERIA, LAYERS } from "../runtime/quality/pyramid-readiness.mjs";

const reference = readFileSync(new URL("../CONSUMER-QUALITY.md", import.meta.url), "utf8");
const named = (id) => reference.includes(`\`${id}\``);

test("every findings capability is named in CONSUMER-QUALITY.md", () => {
  assert.deepEqual([...FINDINGS_CAPABILITIES].filter((name) => !named(name)), []);
});

test("every readiness criterion is named, a -clear row through its lane and the stated rule", () => {
  assert.ok(named("<lane>-clear"), "the reference states the <lane>-clear rule");
  const missing = CRITERIA.map((row) => row.id)
    .filter((id) => id.endsWith("-clear") ? !named(id.slice(0, -"-clear".length)) : !named(id));
  assert.deepEqual(missing, []);
});

test("the reference describes all six layers in order", () => {
  assert.equal(LAYERS.length, 6);
  const positions = LAYERS.map((layer) => reference.indexOf(`**${layer}**`));
  assert.ok(positions.every((position) => position > 0), positions.join(","));
  assert.deepEqual(positions, [...positions].sort((left, right) => left - right));
});
