const test = require("node:test");
const assert = require("node:assert/strict");
const { quoteShipping } = require("../../src/shipping/index.js");

test("a quote names its zone", () => {
  assert.equal(quoteShipping({ zone: "domestic", weightGrams: 100 }).zone, "domestic");
});
