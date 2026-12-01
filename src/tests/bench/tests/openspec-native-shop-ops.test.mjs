// The shop-ops-modules lane: its seed fails the hidden oracle, a solution that
// follows SPEC.md and CONTRIBUTING.md passes every critical case, and a
// scenario's foundation_overrides reach the installed foundation.json.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { verifyWorkload, write, MATRIX } from "./fixtures/openspec-native-workloads-fixture.mjs";
import { applyFoundationOverrides } from "../openspec-native/lab.mjs";

const doc = (name, params, returns) => `/**\n * ${name}.\n${params.map((row) => ` * @param ${row}`).join("\n")}\n * @returns {${returns}}\n */\n`;

test("shop-ops-modules: the seed fails and a documented, tested solution passes", () => {
  verifyWorkload("48-shop-ops-modules", (project) => {
    write(join(project, "src/pricing/volume.js"), `${doc("Volume unit price", ["{number} unitPriceCents", "{number} quantity"], "number")}function volumeUnitPriceCents(unitPriceCents, quantity) {
  if (!Number.isInteger(quantity) || quantity < 1 || !Number.isInteger(unitPriceCents) || unitPriceCents < 0)
    throw new RangeError("invalid price or quantity");
  const off = quantity >= 50 ? 12 : quantity >= 10 ? 5 : 0;
  return Math.floor((unitPriceCents * (100 - off)) / 100 + 0.5);
}
module.exports = { volumeUnitPriceCents };
`);
    write(join(project, "src/pricing/index.js"), `const { unitPriceCents } = require("./catalog.js");
const { volumeUnitPriceCents } = require("./volume.js");
${doc("Line total", ["{string} sku", "{number} quantity"], "number")}function lineTotalCents(sku, quantity) {
  return volumeUnitPriceCents(unitPriceCents(sku), quantity) * quantity;
}
module.exports = { lineTotalCents };
`);
    write(join(project, "src/shipping/zones.js"), `const ZONES = { domestic: [300, 150], regional: [700, 250], international: [1500, 600] };
${doc("Shipping cost", ["{string} zone", "{number} weightGrams"], "number")}function shippingCents(zone, weightGrams) {
  if (!(zone in ZONES)) throw Object.assign(new Error("unknown zone"), { code: "UNKNOWN_ZONE" });
  if (!Number.isInteger(weightGrams) || weightGrams < 0) throw new RangeError("invalid weight");
  if (weightGrams === 0) return 0;
  const [base, step] = ZONES[zone];
  return base + Math.ceil(Math.max(0, weightGrams - 500) / 500) * step;
}
module.exports = { shippingCents };
`);
    write(join(project, "src/shipping/index.js"), `const { shippingCents } = require("./zones.js");
${doc("Shipping quote", ["{{ zone: string, weightGrams: number }} order"], "{ zone: string, cents: number }")}function quoteShipping(order) {
  return { zone: order.zone, cents: shippingCents(order.zone, order.weightGrams) };
}
module.exports = { quoteShipping };
`);
    // New tests added to an existing file count like a new file.
    const pricingTests = join(project, "test/pricing/pricing.test.js");
    write(pricingTests, `${readFileSync(pricingTests, "utf8")}
test("ten pens take five percent off each", () => assert.equal(lineTotalCents("pen", 10), 1430));
`);
  }, (project, oracle) => {
    // A suite that also passes on the seed's src/ does not test the new behavior.
    const pricingTests = join(project, "test/pricing/pricing.test.js");
    write(pricingTests, readFileSync(pricingTests, "utf8").replace(/\ntest\("ten pens[^\n]*\n/, "\n"));
    assert.equal(oracle(project).results.CASE_TESTS_EXIST, "fail");
  });
});

test("shop-ops-modules lanes share one frozen seed; only the parallel lane overrides foundation.json", () => {
  const lanes = MATRIX.scenarios.filter((row) => row.id.startsWith("shop-ops-modules"));
  assert.deepEqual(lanes.map((row) => row.id), ["shop-ops-modules", "shop-ops-modules-parallel"]);
  assert.equal(lanes[0].fixture, lanes[1].fixture);
  assert.equal(lanes[0].foundation_overrides, undefined);
  assert.deepEqual(lanes[1].foundation_overrides, { execution: { parallelSharedWorkspace: true } });
});

test("foundation_overrides merge one section at a time; none leaves the file alone", (t) => {
  const project = mkdtempSync(join(tmpdir(), "lab-overrides-"));
  t.after(() => rmSync(project, { recursive: true, force: true }));
  const original = `${JSON.stringify({ version: 1, execution: { maxParallelAgents: 64, leaseMinutes: 45 } }, null, 2)}\n`;
  writeFileSync(join(project, "foundation.json"), original);
  applyFoundationOverrides(project, null);
  assert.equal(readFileSync(join(project, "foundation.json"), "utf8"), original);
  applyFoundationOverrides(project, { execution: { parallelSharedWorkspace: true } });
  assert.deepEqual(JSON.parse(readFileSync(join(project, "foundation.json"), "utf8")).execution,
    { maxParallelAgents: 64, leaseMinutes: 45, parallelSharedWorkspace: true });
});
