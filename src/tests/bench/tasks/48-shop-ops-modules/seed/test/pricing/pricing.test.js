const test = require("node:test");
const assert = require("node:assert/strict");
const { lineTotalCents } = require("../../src/pricing/index.js");

test("a single pen costs its unit price", () => {
  assert.equal(lineTotalCents("pen", 1), 150);
});
