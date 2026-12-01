// Code-health findings: the duplication lane finds renamed copies (Type-2)
// and never matches blocks whose structure differs.
import assert from "node:assert/strict";
import test from "node:test";
import { duplicatesIn } from "../runtime/quality/code-health-findings.mjs";

const block = (names) => [
  `export function ${names.fn}(${names.list}) {`,
  `  let ${names.acc} = 0;`,
  `  for (const ${names.item} of ${names.list}) {`,
  `    if (${names.item}.state === '${names.word}') ${names.acc} += ${names.item}.value;`,
  `    else ${names.acc} -= ${names.item}.value * ${names.rate};`,
  "  }",
  `  const ${names.fee} = Math.round(${names.acc} * ${names.rate} * 100) / 100;`,
  `  report('${names.word}', ${names.acc}, ${names.fee});`,
  `  return ${names.acc} - ${names.fee};`,
  "}"
].join("\n");

const first = block({ fn: "totalOrders", list: "orders", acc: "sum", item: "order", word: "paid", rate: "0.03", fee: "fee" });
const renamed = block({ fn: "sumInvoices", list: "invoices", acc: "acc", item: "invoice", word: "settled", rate: "0.05", fee: "charge" });

test("a block copied with every variable, string, and number renamed is one duplication finding", () => {
  const findings = duplicatesIn([{ path: "src/a.js", text: first }, { path: "src/b.js", text: renamed }], 8);
  assert.deepEqual(findings.map((row) => [row.path, row.rule]), [["src/b.js", "duplication/block"]]);
  assert.match(findings[0].message, /repeat src\/a\.js:1/);
});

test("a block with a different structure (a while loop instead of for) is not a duplicate", () => {
  const structural = renamed.replace(/for \(const (\w+) of (\w+)\) \{/, "while ($2.length) {").replace("    else ", "    if (x) ");
  assert.deepEqual(duplicatesIn([{ path: "src/a.js", text: first }, { path: "src/b.js", text: structural }], 8), []);
});
