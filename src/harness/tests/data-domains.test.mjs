// Data domains in the feature map: each owns its code and data, and other
// code reaches it only through its API.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { dataDomainFindings } from "../runtime/quality/data-domains.mjs";
import { FINDINGS_ADAPTERS } from "../runtime/quality/findings-ratchet.mjs";
import { validateProjectFeatureMap } from "../runtime/workflow/validation/project-feature-map.mjs";
import { createPyramidReadinessCommand } from "../runtime/composition/pyramid-readiness-command.mjs";

const ORDERS = { id: "orders", name: "Orders", paths: ["src/orders/**"], api: ["src/orders/index.ts"],
  data: [{ name: "orders" }] };
const map = (domains = [ORDERS]) => ({ version: 1, features: [{ id: "checkout", name: "Checkout", summary: "Pay", paths: ["src/**"] }], domains });

function project(t, files) {
  const root = mkdtempSync(join(tmpdir(), "data-domains-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof text === "string" ? text : JSON.stringify(text));
  }
  return root;
}

const base = {
  "src/orders/index.ts": "export { createOrder } from './create';\n",
  "src/orders/create.ts": "export function createOrder() { return db.query('insert into orders values (1)'); }\n",
  "src/orders/repo.ts": "export const repo = {};\n"
};

test("an import through the domain's API is allowed", (t) => {
  const root = project(t, { ...base, "src/billing/x.ts": "import { createOrder } from '../orders/index';\ncreateOrder();\n" });
  assert.deepEqual([...dataDomainFindings(root, {}, { map: map() })], []);
});

test("an import of a domain's internals from outside it is a private-import finding", (t) => {
  const root = project(t, { ...base, "src/billing/x.ts": "import { repo } from '../orders/repo';\n" });
  const findings = dataDomainFindings(root, {}, { map: map() });
  assert.deepEqual(findings.map((row) => [row.path, row.rule, row.line]), [["src/billing/x.ts", "domain/private-import", 1]]);
  assert.match(findings[0].message, /inside domain 'orders'; go through its API \(src\/orders\/index.ts\)/);
});

test("SQL outside the owning domain that names its table is a foreign-data finding", (t) => {
  const root = project(t, { ...base, "src/billing/x.ts": "const total = () => db.query(\"select sum(total) from orders\");\n" });
  const findings = dataDomainFindings(root, {}, { map: map() });
  assert.deepEqual(findings.map((row) => [row.path, row.rule]), [["src/billing/x.ts", "domain/foreign-data"]]);
  assert.match(findings[0].message, /'orders', data owned by domain 'orders'/);
});

test("a property access and a custom match count; tests and the owner itself do not", (t) => {
  const root = project(t, { ...base,
    "src/billing/y.ts": "export const rows = () => prisma.orders.findMany();\n",
    "src/billing/z.ts": "export const ledger = () => read('LEDGER_V2');\n",
    "src/billing/y.test.ts": "db.query('select * from orders');\n" });
  const domains = [ORDERS, { id: "ledger", paths: ["src/ledger/**"], data: [{ name: "ledger", match: "LEDGER_V\\d" }] }];
  const findings = dataDomainFindings(root, {}, { map: map(domains) });
  assert.deepEqual(findings.map((row) => row.path).sort(), ["src/billing/y.ts", "src/billing/z.ts"]);
});

test("data with two owning domains is a feature map issue", () => {
  const issues = validateProjectFeatureMap(map([ORDERS, { id: "billing", paths: ["src/billing/**"], data: ["orders"] }]));
  assert.ok(issues.some((issue) => /data 'orders' is already owned by domain orders/.test(issue)), issues.join("\n"));
  const unknown = validateProjectFeatureMap(map([{ ...ORDERS, owner: "x" }, { id: "Bad", paths: [] }]));
  assert.ok(unknown.some((issue) => /unknown field 'owner'/.test(issue)));
  assert.ok(unknown.some((issue) => /id must be kebab-case/.test(issue)));
  assert.deepEqual(validateProjectFeatureMap(map()), [], "a valid domain adds no issue");
});

test("without declared domains the data-domains row is unmet and points at onboarding", (t) => {
  const root = project(t, { "openspec/feature-map.json": map([]) });
  const value = createPyramidReadinessCommand({ root, log: () => {}, lessonsValue: () => ({ lessons: [] }),
    outcomesValue: () => ({ changes: [] }),
    laneStates: () => ({ lanes: { "data-domains": "ratcheting" }, findings: { "data-domains": 0 }, statuses: {}, histories: {} })
  }).readinessValue();
  const row = value.criteria.find((criterion) => criterion.id === "data-domains");
  assert.equal(row.status, "unmet");
  assert.match(row.next, /onboard skill: it drafts domains/);
});

test("with no feature map, or in a repository row, zero domains is never met", (t) => {
  const lanes = { lanes: { "data-domains": "ratcheting" }, findings: { "data-domains": 0 }, statuses: {}, histories: {} };
  const command = (root, laneStates, repositoryCatalog = () => null) => createPyramidReadinessCommand({ root, log: () => {},
    lessonsValue: () => ({ lessons: [] }), outcomesValue: () => ({ changes: [] }), laneStates, repositoryCatalog }).readinessValue();
  const missing = command(project(t, { "src/a.ts": "" }), () => lanes);
  const row = missing.criteria.find((criterion) => criterion.id === "data-domains");
  assert.equal(row.status, "unmet");
  assert.match(row.detail, /no data domains are declared/);
  const root = project(t, { "openspec/feature-map.json": map([]), "svc/package.json": "{}" });
  const value = command(root, () => ({ ...lanes, repositories: { svc: { lanes: lanes.lanes, findings: lanes.findings, statuses: {} } } }),
    () => ({ repositories: [{ id: "root", type: "root", path: root }, { id: "svc", type: "repository", path: join(root, "svc") }] }));
  const svc = value.repositories.find((row) => row.id === "svc");
  // svc configures only the data-domains lane: with no domain declared neither its row nor its clear row is met.
  assert.equal(svc.layers.find((layer) => layer.layer === "codebase").met, 0, "a repository cannot buy the domain sublayer");
});

test("the built-in lane reads the project's feature map", (t) => {
  const root = project(t, { ...base, "openspec/feature-map.json": map(), "src/billing/x.ts": "import { repo } from '../orders/repo';\n" });
  const result = FINDINGS_ADAPTERS["data-domains"].run({ repository: { id: "root", path: root }, provider: {} });
  assert.equal(result.findings.length, 1);
  assert.equal(result.scanned, 4);
});
