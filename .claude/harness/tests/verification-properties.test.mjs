// A reproducible test environment, and property-based tests for every
// domain invariant.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
function project(t, files) {
  const root = mkdtempSync(join(tmpdir(), "verification-properties-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof text === "string" ? text : JSON.stringify(text));
  }
  return root;
}
import { propertyFacts, testEnvironment } from "../runtime/quality/verification-readiness.mjs";
import { pyramidReadiness } from "../runtime/quality/pyramid-readiness.mjs";

const row = (facts, id) => pyramidReadiness(facts).criteria.find((criterion) => criterion.id === id);

test("a compose file, testcontainers, or a test:env script is a test environment", (t) => {
  assert.equal(testEnvironment(project(t, { "docker-compose.test.yml": "services: {}\n" })).kind, "file");
  assert.equal(testEnvironment(project(t, { "package.json": { devDependencies: { testcontainers: "10" } } })).kind, "dependency");
  assert.equal(testEnvironment(project(t, { "go.mod": "require github.com/testcontainers/testcontainers-go v0.30.0\n" })).kind, "dependency");
  assert.equal(testEnvironment(project(t, { "package.json": { scripts: { "test:env": "docker compose up" } } })).source, "npm run test:env");
  assert.equal(testEnvironment(project(t, { ".devcontainer.json": "{}" })).source, ".devcontainer.json");
  assert.equal(testEnvironment(project(t, { ".devcontainer/api/devcontainer.json": "{}" })).source, ".devcontainer/api/devcontainer.json");
  assert.equal(row({ environment: { source: "docker-compose.test.yml", kind: "file" } }, "test-environment").status, "met");
});

test("a test:env script with :up or :start, or a Supabase local stack, is a test environment", (t) => {
  assert.equal(testEnvironment(project(t, { "package.json": { scripts: { "test:env:up": "node scripts/test-env.mjs up" } } })).source,
    "npm run test:env:up");
  assert.equal(testEnvironment(project(t, { "package.json": { scripts: { "db:test:start": "x" } } })).source, "npm run db:test:start");
  assert.equal(testEnvironment(project(t, { "supabase/config.toml": "project_id = \"x\"\n" })).source, "supabase/config.toml");
  assert.equal(testEnvironment(project(t, { "package.json": { scripts: { "test:envx": "x", "test:env:down": "x" } } })), null);
});

test("no test environment is unmet with the next step", (t) => {
  assert.equal(testEnvironment(project(t, { "package.json": { name: "x" } })), null);
  const value = row({ environment: null }, "test-environment");
  assert.equal(value.status, "unmet");
  assert.match(value.next, /docker-compose\.test\.yml/);
});

const wallet = (tests) => ({ version: 1, features: [], domains: [{ id: "wallet", paths: ["src/**"],
  invariants: [{ id: "balance-never-negative", statement: "Never negative", tests }] }] });

test("an invariant tested with fast-check or hypothesis is met", (t) => {
  const root = project(t, { "test/wallet.test.ts": "import fc from 'fast-check';\nfc.assert(fc.property(fc.integer(), () => true));\n",
    "tests/test_wallet.py": "from hypothesis import given\n" });
  assert.deepEqual(propertyFacts(root, wallet(["test/wallet.test.ts"])), { invariants: 1, missing: [] });
  assert.deepEqual(propertyFacts(root, wallet(["tests/test_wallet.py"])).missing, []);
  const decorated = project(t, { "tests/test_w.py": "import x\n\n@given(st.integers())\ndef test_w(n):\n    pass\n",
    "src/test/java/WTest.java": "class WTest {\n  @Property\n  void never(@ForAll int n) {}\n}\n" });
  assert.deepEqual(propertyFacts(decorated, wallet(["tests/test_w.py"])).missing, [], "a bare @given decorator counts");
  assert.deepEqual(propertyFacts(decorated, wallet(["src/test/java/*.java"])).missing, [], "a bare @Property annotation counts");
  assert.equal(row({ properties: { invariants: 1, missing: [] } }, "invariant-properties").status, "met");
});

test("an invariant tested by one example only is unmet and named", (t) => {
  const root = project(t, { "test/wallet.test.ts": "expect(withdraw(10)).toBe(0);\n" });
  const facts = propertyFacts(root, wallet(["test/wallet.test.ts"]));
  assert.deepEqual(facts.missing, ["wallet/balance-never-negative"]);
  const value = row({ properties: facts }, "invariant-properties");
  assert.equal(value.status, "unmet");
  assert.match(value.detail, /wallet\/balance-never-negative/);
  assert.deepEqual(propertyFacts(root, wallet("not-a-list")).missing, ["wallet/balance-never-negative"]);
});

test("no invariant leaves the row unmeasured", () => {
  assert.equal(propertyFacts("/nowhere", { domains: [] }), null);
  assert.equal(row({ properties: null }, "invariant-properties").status, "unmeasured");
});
