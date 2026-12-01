// The codebase layer's score is right when a clean project meets every
// codebase criterion and each injected defect turns unmet only the criteria
// that name it. The fixture (fixtures/codebase-golden) is JavaScript and
// Python with three data domains, contracts, invariants, references, and a
// payments SDK; every lane runs for real over a copy of it.
import assert from "node:assert/strict";
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { CODEBASE_CAPABILITIES, FINDINGS_ADAPTERS } from "../runtime/quality/findings-ratchet.mjs";
import { laneThreshold } from "../runtime/quality/quality-policy.mjs";
import { pyramidReadiness } from "../runtime/quality/pyramid-readiness.mjs";
import { validateProjectFeatureMap } from "../runtime/workflow/validation/project-feature-map.mjs";

const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "codebase-golden");
const CAPABILITIES = [...CODEBASE_CAPABILITIES, "file-size", "nesting-depth", "duplication", "module-boundaries"];
const MODULES = {
  modules: [{ name: "app", paths: ["src/index.js"] }, { name: "orders", paths: ["src/orders/**"] },
    { name: "billing", paths: ["src/billing/**"] }, { name: "payments", paths: ["src/payments/**"] },
    { name: "reporting", paths: ["pkg/**"] }],
  allow: { app: ["orders", "billing"], billing: ["orders", "payments"] }
};

function copy(t) {
  const root = mkdtempSync(join(tmpdir(), "codebase-golden-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(FIXTURE, root, { recursive: true });
  return root;
}

// Every codebase lane run over the project, as readiness sees it.
function codebaseRows(root, settings = {}) {
  const repository = { id: "root", path: root };
  const findings = {};
  const unscanned = {};
  const applied = {};
  for (const capability of CAPABILITIES) {
    const provider = { kind: "builtin", adapter: capability, ...(capability === "module-boundaries" ? MODULES : {}) };
    const result = FINDINGS_ADAPTERS[capability].run({ repository, provider });
    findings[capability] = result.findings.length;
    if (result.scanned === 0) unscanned[capability] = true;
    const threshold = laneThreshold(capability, provider);
    if (threshold !== undefined) applied[capability] = threshold;
  }
  applied["module-boundaries"] = "directed";
  const map = JSON.parse(readFileSync(join(root, "openspec/feature-map.json"), "utf8"));
  const value = pyramidReadiness({ configured: true,
    lanes: Object.fromEntries(CAPABILITIES.map((capability) => [capability, "ratcheting"])),
    findings, unscanned, settings: { ...applied, ...settings }, ui: { present: false },
    featureMap: { features: map.features.length, domains: (map.domains || []).length,
      issues: validateProjectFeatureMap(map).length } });
  return value.criteria.filter((row) => row.layer === "codebase" && row.status !== "not-applicable");
}

const unmet = (rows) => rows.filter((row) => row.status !== "met").map((row) => row.id).sort();
const edit = (root, path, change) => writeFileSync(join(root, path), change(readFileSync(join(root, path), "utf8")));
const editMap = (root, change) => edit(root, "openspec/feature-map.json",
  (text) => JSON.stringify(change(JSON.parse(text)), null, 2));

test("the clean fixture meets every codebase criterion, in JavaScript and Python", (t) => {
  const rows = codebaseRows(copy(t));
  assert.deepEqual(unmet(rows), [], rows.filter((row) => row.status !== "met").map((row) => `${row.id}: ${row.detail}`).join("\n"));
  assert.ok(rows.length >= 29);
});

const DEFECTS = {
  "an import of another domain's internals": [["data-domains-clear"], (root) =>
    edit(root, "src/billing/index.js", (text) => `import { createOrder } from '../orders/create-order.js';\n${text}`)],
  "SQL that names another domain's table": [["data-domains-clear"], (root) =>
    appendFileSync(join(root, "src/billing/index.js"), "export const count = (db) => db.get('select count(*) from orders');\n")],
  "an invariant without a test": [["domain-invariants-clear"], (root) =>
    editMap(root, (map) => { map.domains[0].invariants[0].tests = []; return map; })],
  "a domain API whose contract file is gone": [["api-contracts-clear"], (root) => rmSync(join(root, "contracts/orders.json"))],
  "an import against the declared direction": [["module-boundaries-clear"], (root) =>
    appendFileSync(join(root, "src/orders/index.js"), "import { charge } from '../payments/index.js';\nexport const pay = charge;\n")],
  "an import cycle": [["import-cycles-clear"], (root) => {
    writeFileSync(join(root, "src/orders/validate.js"), "import * as api from './index.js';\nexport const validate = () => api;\n");
    appendFileSync(join(root, "src/orders/index.js"), "export { validate } from './validate.js';\n");
  }],
  "a direct import of the payment provider": [["shared-sdk-clear"], (root) =>
    edit(root, "src/billing/index.js", (text) => `import Stripe from 'stripe';\n${text}export const raw = Stripe;\n`)],
  "a file no feature owns and nothing imports": [["dead-code-clear", "feature-ownership-clear"], (root) =>
    writeFileSync(join(root, "src/helper.js"), "export const helper = () => 1;\n")],
  "a block copied with new names": [["duplication-clear"], (root) =>
    appendFileSync(join(root, "src/billing/index.js"), readFileSync(join(root, "src/billing/create-invoice.js"), "utf8")
      .replace("// The reference for building a document from lines.\n", "")
      .replace(/buildInvoice/g, "buildCredit").replace(/order/g, "refund").replace(/lines/g, "items").replace(/INV-/g, "CRN-"))],
  "a reference carrying a stopgap comment": [["reference-implementations-clear"], (root) =>
    appendFileSync(join(root, "src/orders/create-order.js"), "// TODO: validate the customer\n")],
  "a file over the size ceiling": [["file-size-clear"], (root) =>
    appendFileSync(join(root, "src/billing/index.js"), "\n".repeat(1001))],
  "a function over the length limit": [["function-size-clear"], (root) =>
    appendFileSync(join(root, "src/billing/index.js"), `export function long() {\n${"\n".repeat(79)}  return 1;\n}\n`)],
  "a function over the complexity limit": [["cognitive-complexity-clear"], (root) =>
    appendFileSync(join(root, "src/billing/index.js"), "export function route(a, b, c, d) {\n" +
      ["a && b || c", "b && c || d", "c && d || a", "d && a || b", "a || b && c", "b || c && d"]
        .map((condition, index) => `  if (${condition}) return ${index};\n`).join("") + "  return -1;\n}\n")],
  "a Python function over the complexity limit": [["cognitive-complexity-clear"], (root) => {
    appendFileSync(join(root, "pkg/__init__.py"), "from . import rules\n");
    writeFileSync(join(root, "pkg/rules.py"), "def decide(a, b, c, d):\n" +
      ["a and b or c", "b and c or d", "c and d or a", "d and a or b", "a or b and c", "b or c and d"]
        .map((condition, index) => `    if ${condition}:\n        return ${index}\n`).join("") + "    return -1\n");
  }],
  "code nested past the depth limit": [["nesting-depth-clear"], (root) =>
    appendFileSync(join(root, "src/billing/index.js"),
      "export const deep = () => {\n  return () => {\n    return () => {\n      return () => {\n        return () => {\n          return () => {\n            return 1;\n          };\n        };\n      };\n    };\n  };\n};\n")]
};

for (const [name, [expected, inject]] of Object.entries(DEFECTS))
  test(`${name} turns unmet only ${expected.join(" and ")}`, (t) => {
    const root = copy(t);
    inject(root);
    const rows = codebaseRows(root);
    assert.deepEqual(unmet(rows), expected, rows.filter((row) => row.status !== "met").map((row) => `${row.id}: ${row.detail}`).join("\n"));
  });

// Both file-size rows: zero findings counted at a lax ceiling says nothing
// about files between the floor and that ceiling.
test("a lax ceiling turns unmet only the file-size rows", (t) => {
  assert.deepEqual(unmet(codebaseRows(copy(t), { "file-size": 5000 })), ["file-size", "file-size-clear"]);
});
