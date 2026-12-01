// Reference implementations exist and are clean under the codebase checks.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { referenceFindings, referencesOf } from "../runtime/quality/reference-implementations.mjs";
import { FINDINGS_ADAPTERS } from "../runtime/quality/findings-ratchet.mjs";

function project(t, files) {
  const root = mkdtempSync(join(tmpdir(), "reference-implementations-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof text === "string" ? text : JSON.stringify(text));
  }
  return root;
}

const map = (references) => ({ version: 1, features: [{ id: "orders", name: "Orders", summary: "Orders", paths: ["src/**"] }],
  domains: [{ id: "orders", paths: ["src/orders/**"], references }] });

test("a clean reference is fine", (t) => {
  const root = project(t, { "src/orders/create-order.ts": "export function createOrder(input) {\n  return { ...input };\n}\n",
    "src/orders/index.ts": "export { createOrder } from './create-order';\n" });
  const references = [{ pattern: "create an order", path: "src/orders/create-order.ts" }];
  assert.deepEqual([...referenceFindings(root, {}, { map: map(references) })], []);
});

test("a reference with a function over the length limit is unclean and names the rule", (t) => {
  const long = `export function createOrder(input) {\n${"  input.n += 1;\n".repeat(90)}}\n`;
  const root = project(t, { "src/orders/create-order.ts": long });
  const findings = referenceFindings(root, {}, { map: map([{ pattern: "create an order", path: "src/orders/create-order.ts" }]) });
  assert.deepEqual(findings.map((row) => row.rule), ["reference/unclean"]);
  assert.match(findings[0].message, /function\/size\/createOrder/);
});

test("a reference to a missing file is a finding, and a domain without one is too", (t) => {
  const root = project(t, {});
  assert.deepEqual(referenceFindings(root, {}, { map: map([{ pattern: "x", path: "src/orders/gone.ts" }]) }).map((row) => row.rule),
    ["reference/missing"]);
  assert.deepEqual(referenceFindings(root, {}, { map: map([]) }).map((row) => row.rule), ["reference/none/orders"]);
});

test("a reference in an import cycle, unused, unowned, or across a forbidden boundary is unclean", (t) => {
  const root = project(t, {
    "src/orders/create-order.ts": "import { helper } from './helper';\nexport const createOrder = helper;\n",
    "src/orders/helper.ts": "import { createOrder } from './create-order';\nexport const helper = () => createOrder;\n",
    "src/orders/index.ts": "export { createOrder } from './create-order';\n",
    "src/billing/pay.ts": "import { createOrder } from '../orders/create-order';\nexport const pay = createOrder;\n"
  });
  const domainMap = { version: 1, features: [{ id: "orders", name: "O", summary: "O", paths: ["src/orders/**"] }],
    domains: [{ id: "orders", paths: ["src/orders/**"], references: [{ pattern: "create", path: "src/orders/create-order.ts" },
      { pattern: "pay", path: "src/billing/pay.ts" }] }] };
  const findings = referenceFindings(root, {}, { map: domainMap, boundaries: [{ path: "src/billing/pay.ts", rule: "boundary/billing->orders" }] });
  const message = (path) => findings.find((row) => row.path === path)?.message || "";
  assert.match(message("src/orders/create-order.ts"), /import-cycle\//);
  assert.match(message("src/billing/pay.ts"), /dead\/file/);
  assert.match(message("src/billing/pay.ts"), /feature\/unowned/);
  assert.match(message("src/billing/pay.ts"), /boundary\/billing->orders/);
});

test("every member of a cycle is unclean, not only the file the finding sits on", (t) => {
  const root = project(t, {
    "src/orders/create-order.ts": "import { helper } from './helper';\nexport const createOrder = helper;\n",
    "src/orders/helper.ts": "import { createOrder } from './create-order';\nexport const helper = () => createOrder;\n",
    "src/orders/index.ts": "export { createOrder } from './create-order';\n"
  });
  const findings = referenceFindings(root, {}, { map: map([{ pattern: "helper", path: "src/orders/helper.ts" }]) });
  assert.match(findings[0]?.message || "", /import-cycle\//);
});

test("the lane reads the repository's module-boundaries lane from the quality config", (t) => {
  const boundaries = { kind: "builtin", adapter: "module-boundaries",
    modules: [{ name: "orders", paths: ["src/orders/**"] }, { name: "billing", paths: ["src/billing/**"] }] };
  const root = project(t, {
    "src/orders/create-order.ts": "import { x } from '../billing/x';\nexport const createOrder = x;\n",
    "src/orders/index.ts": "export { createOrder } from './create-order';\n",
    "src/billing/x.ts": "export const x = 1;\n",
    "openspec/feature-map.json": map([{ pattern: "create", path: "src/orders/create-order.ts" }]),
    "quality/foundation-quality.json": { version: 1, repositories: [{ id: "root", providers: { "module-boundaries": boundaries } }] }
  });
  const result = FINDINGS_ADAPTERS["reference-implementations"].run({ repository: { id: "root", path: root },
    provider: { kind: "builtin", adapter: "reference-implementations" } });
  assert.match(result.findings.find((row) => row.rule === "reference/unclean")?.message || "", /boundary\/orders->billing/);
});

test("the lane passes the provider's module boundaries to the reference check", (t) => {
  const root = project(t, {
    "src/orders/create-order.ts": "import { x } from '../billing/x';\nexport const createOrder = x;\n",
    "src/billing/x.ts": "export const x = 1;\n",
    "openspec/feature-map.json": map([{ pattern: "create", path: "src/orders/create-order.ts" }])
  });
  const provider = { modules: [{ name: "orders", paths: ["src/orders/**"] }, { name: "billing", paths: ["src/billing/**"] }] };
  const result = FINDINGS_ADAPTERS["reference-implementations"].run({ repository: { id: "root", path: root }, provider });
  assert.match(result.findings.find((row) => row.rule === "reference/unclean")?.message || "", /boundary\/orders->billing/);
});

test("top-level and domain references are both read, in declared order", () => {
  const value = referencesOf({ references: [{ pattern: "a", path: "x.ts", domain: "orders" }],
    domains: [{ id: "orders", references: [{ pattern: "b", path: "y.ts" }] }] });
  assert.deepEqual(value.map((row) => [row.path, row.domain]), [["x.ts", "orders"], ["y.ts", "orders"]]);
});

test("the lane reads the project's feature map", (t) => {
  const root = project(t, { "openspec/feature-map.json": map([{ pattern: "x", path: "src/orders/gone.ts" }]) });
  const result = FINDINGS_ADAPTERS["reference-implementations"].run({ repository: { id: "root", path: root }, provider: {} });
  assert.equal(result.findings[0].rule, "reference/missing");
});
