// Duplication finds Type-2 clones: a block copied and then renamed.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { duplicatesIn, normalizedLine } from "../runtime/quality/code-health-findings.mjs";
import { FINDINGS_ADAPTERS } from "../runtime/quality/findings-ratchet.mjs";

const original = [
  "export function totalOrders(orders) {",
  "  let sum = 0;",
  "  for (const order of orders) {",
  "    if (order.status === 'paid') sum += order.amount;",
  "    else if (order.status === 'refunded') sum -= order.amount;",
  "  }",
  "  const fee = sum * 0.03;",
  "  const rounded = Math.round(fee * 100) / 100;",
  "  log('total', sum, rounded);",
  "  return sum - rounded;",
  "}"
].join("\n");
// The same code with every name, string, and number changed.
const renamed = original.replace(/totalOrders/g, "sumInvoices").replace(/orders/g, "invoices").replace(/order/g, "invoice")
  .replace(/sum/g, "acc").replace(/'paid'/g, "'settled'").replace(/0\.03/g, "0.05").replace(/'total'/g, "'invoice-total'");

test("a block copied with renamed variables and changed literals is one duplication finding", () => {
  assert.notEqual(renamed, original);
  const findings = duplicatesIn([{ path: "src/a.js", text: original }, { path: "src/b.js", text: renamed }], 8);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].path, "src/b.js");
  assert.equal(findings[0].rule, "duplication/block");
});

test("the Type-1 option keeps an older ratchet comparing lines as written", () => {
  const files = [{ path: "src/a.js", text: original }, { path: "src/b.js", text: renamed }];
  assert.deepEqual(duplicatesIn(files, 8, { clones: 1 }), []);
  assert.equal(duplicatesIn([{ path: "src/a.js", text: original }, { path: "src/b.js", text: original }], 8, { clones: 1 }).length, 1);
});

test("a run of same-shaped lines is data, not a copy of itself", () => {
  const table = Array.from({ length: 12 }, (_, index) => `const VERSION_${index} = "${index}";`).join("\n");
  assert.deepEqual(duplicatesIn([{ path: "src/versions.js", text: table }], 8), []);
});

test("blocks that differ in structure (if versus for) are not duplicates", () => {
  const structural = original.replace("for (const order of orders) {", "if (orders.length) {")
    .replace("    if (order.status", "    while (order.status").replace("    else if", "    if");
  assert.deepEqual(duplicatesIn([{ path: "src/a.js", text: original }, { path: "src/b.js", text: structural }], 8), []);
});

test("normalization keeps keywords and erases names and literals; import lines never count", () => {
  assert.equal(normalizedLine("if (order.total > 10) return 'x';"), "if (I.I > N) return S;");
  const imports = Array.from({ length: 10 }, (_, index) => `import { x${index} } from './m${index}.js';`).join("\n");
  assert.deepEqual(duplicatesIn([{ path: "a.js", text: imports }, { path: "b.js", text: imports.replace(/x/g, "y") }], 8), []);
});

test("the duplication lane's configuration digest marks the Type-2 scan", () => {
  const repository = { id: "root", path: mkdtempSync(join(tmpdir(), "type2-")) };
  try {
    mkdirSync(dirname(join(repository.path, "src/a.js")), { recursive: true });
    writeFileSync(join(repository.path, "src/a.js"), original);
    writeFileSync(join(repository.path, "src/b.js"), renamed);
    const result = FINDINGS_ADAPTERS.duplication.run({ repository, provider: {} });
    assert.equal(result.findings.length, 1);
    assert.ok(result.tool.configDigest);
  } finally { rmSync(repository.path, { recursive: true, force: true }); }
});
