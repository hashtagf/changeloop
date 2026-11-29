// Domain invariants name tests that exist; domain APIs name contracts that exist.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { contractFindings, invariantFindings } from "../runtime/quality/domain-declarations.mjs";
import { FINDINGS_ADAPTERS } from "../runtime/quality/findings-ratchet.mjs";
import { validateProjectFeatureMap } from "../runtime/workflow/validation/project-feature-map.mjs";

function project(t, files) {
  const root = mkdtempSync(join(tmpdir(), "domain-declarations-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof text === "string" ? text : JSON.stringify(text));
  }
  return root;
}

const wallet = (invariant) => ({ version: 1, features: [], domains: [{ id: "wallet", paths: ["src/wallet/**"],
  invariants: [{ id: "balance-never-negative", statement: "A balance never goes below zero", ...invariant }] }] });

test("an invariant whose test exists is enforced", (t) => {
  const root = project(t, { "test/wallet.test.ts": "" });
  assert.deepEqual([...invariantFindings(root, {}, { map: wallet({ tests: ["test/wallet.test.ts"] }) })], []);
});

test("an invariant without a test is untested", (t) => {
  const root = project(t, {});
  const findings = invariantFindings(root, {}, { map: wallet({ tests: [] }) });
  assert.deepEqual(findings.map((row) => row.rule), ["domain/invariant-untested/wallet/balance-never-negative"]);
  assert.match(findings[0].message, /A balance never goes below zero/);
});

test("an invariant whose test glob matches no file is a missing-test finding", (t) => {
  const root = project(t, { "test/other.test.js": "" });
  const findings = invariantFindings(root, {}, { map: wallet({ tests: ["test/never-*.test.js"] }) });
  assert.deepEqual(findings.map((row) => row.rule), ["domain/invariant-missing-test/wallet/balance-never-negative"]);
  assert.match(findings[0].message, /matches no file/);
  assert.deepEqual([...invariantFindings(root, {}, { map: wallet({ tests: ["test/*.test.js"] }) })], []);
});

test("an invariant naming a missing test file is a missing-test finding", (t) => {
  const root = project(t, {});
  const findings = invariantFindings(root, {}, { map: wallet({ tests: ["test/wallet.test.ts"] }) });
  assert.deepEqual(findings.map((row) => row.rule), ["domain/invariant-missing-test/wallet/balance-never-negative"]);
});

const orders = (domain) => ({ version: 1, features: [], domains: [{ id: "orders", paths: ["src/orders/**"],
  api: ["src/orders/index.ts"], ...domain }] });

test("a domain API with an existing contract is fine", (t) => {
  const root = project(t, { "contracts/orders.yaml": "openapi: 3.1.0\n" });
  assert.deepEqual([...contractFindings(root, {}, { map: orders({ contract: ["contracts/orders.yaml"] }) })], []);
});

test("a domain API without a contract is a no-contract finding", (t) => {
  const root = project(t, {});
  assert.deepEqual(contractFindings(root, {}, { map: orders({}) }).map((row) => row.rule), ["domain/no-contract/orders"]);
  assert.deepEqual([...contractFindings(root, {}, { map: orders({ api: [] }) })], [], "a domain without an API needs no contract");
});

test("a contract that points at a missing or misplaced file is a finding", (t) => {
  const root = project(t, { "docs/orders.yaml": "" });
  assert.deepEqual(contractFindings(root, {}, { map: orders({ contract: ["contracts/missing.yaml"] }) }).map((row) => row.rule),
    ["domain/missing-contract/orders"]);
  assert.deepEqual(contractFindings(root, {}, { map: orders({ contract: ["docs/orders.yaml"] }) }).map((row) => row.rule),
    ["domain/misplaced-contract/orders"]);
  assert.deepEqual([...contractFindings(root, { contractRoots: ["docs"] }, { map: orders({ contract: ["docs/orders.yaml"] }) })], []);
});

test("both lanes run from the project's feature map, and a malformed invariant is a map issue", (t) => {
  const root = project(t, { "openspec/feature-map.json": orders({ invariants: [{ id: "x", statement: "y", tests: [] }] }) });
  const run = (adapter) => FINDINGS_ADAPTERS[adapter].run({ repository: { id: "root", path: root }, provider: {} }).findings.length;
  assert.equal(run("domain-invariants"), 1);
  assert.equal(run("api-contracts"), 1);
  assert.ok(validateProjectFeatureMap(wallet({ statement: "" })).some((issue) => /each invariant needs id, statement/.test(issue)));
});
