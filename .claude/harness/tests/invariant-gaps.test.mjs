// invariantGaps: the domain invariants of the task's files that no
// property-based test checks yet, with the workspace's property library.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { MAX_INVARIANT_GAPS, invariantGaps, propertyLibrary, withInvariantGaps } from "../runtime/quality/invariant-gaps.mjs";

function project(t, files) {
  const root = mkdtempSync(join(tmpdir(), "invariant-gaps-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof body === "string" ? body : JSON.stringify(body));
  }
  return root;
}

const map = (invariants) => ({ version: 1, features: [], domains: [
  { id: "wallet", paths: ["src/wallet/**"], invariants },
  { id: "docs", paths: ["docs/**"], invariants: [] }] });
const example = "expect(withdraw(10)).toBe(0);\n";
const property = "import fc from 'fast-check';\nfc.assert(fc.property(fc.integer(), () => true));\n";

test("a task file in a domain lists its invariants without a property test", (t) => {
  const root = project(t, {
    "openspec/feature-map.json": map([
      { id: "balance-never-negative", statement: "A balance is never negative", tests: ["test/wallet.test.ts"] },
      { id: "transfer-conserves", statement: "A transfer keeps the total", tests: ["test/transfer.test.ts"] }]),
    "test/wallet.test.ts": example, "test/transfer.test.ts": property,
    "package.json": { devDependencies: { "fast-check": "3" } }, "src/wallet/pay.ts": "export {}\n" });
  assert.deepEqual(invariantGaps({ workspace: root, files: [join(root, "src/wallet/pay.ts")] }), { invariantGaps: [{
    invariant: "wallet/balance-never-negative", statement: "A balance is never negative",
    tests: ["test/wallet.test.ts"], library: { name: "fast-check", installed: true } }] });
});

test("an invariant with a property test, a file outside every domain, or no map lists nothing", (t) => {
  const root = project(t, {
    "openspec/feature-map.json": map([{ id: "transfer-conserves", statement: "Kept", tests: ["test/transfer.test.ts"] }]),
    "test/transfer.test.ts": property });
  assert.deepEqual(invariantGaps({ workspace: root, files: [join(root, "src/wallet/pay.ts")] }), { invariantGaps: [] });
  const gapped = project(t, { "openspec/feature-map.json": map([{ id: "x", statement: "X", tests: [] }]) });
  assert.deepEqual(invariantGaps({ workspace: gapped, files: [join(gapped, "docs/readme.md")] }), { invariantGaps: [] });
  assert.deepEqual(invariantGaps({ workspace: project(t, {}), files: ["src/wallet/pay.ts"] }), { invariantGaps: [] });
  assert.deepEqual(invariantGaps({ workspace: null, files: ["src/wallet/pay.ts"] }), { invariantGaps: [] });
});

test("at most three gaps, in feature map order", (t) => {
  const invariants = ["a", "b", "c", "d"].map((id) => ({ id, statement: id, tests: [] }));
  const root = project(t, { "openspec/feature-map.json": map(invariants) });
  const { invariantGaps: gaps } = invariantGaps({ workspace: root, files: ["src/wallet/pay.ts"] });
  assert.equal(MAX_INVARIANT_GAPS, 3);
  assert.deepEqual(gaps.map((gap) => gap.invariant), ["wallet/a", "wallet/b", "wallet/c"]);
  assert.equal(gaps[0].library, null, "no known manifest: no library");
});

test("an unreadable feature map gives an empty list with a status, not an error", (t) => {
  const root = project(t, { "openspec/feature-map.json": "{ not json" });
  const value = invariantGaps({ workspace: root, files: ["src/wallet/pay.ts"] });
  assert.deepEqual(value.invariantGaps, []);
  assert.match(value.invariantGapsStatus, /^unavailable: /);
});

test("the library follows the workspace's ecosystem and whether it is installed", (t) => {
  assert.deepEqual(propertyLibrary(project(t, { "package.json": { devDependencies: { "fast-check": "3" } } })),
    { name: "fast-check", installed: true });
  assert.deepEqual(propertyLibrary(project(t, { "package.json": { name: "x" } })), { name: "fast-check", installed: false });
  assert.deepEqual(propertyLibrary(project(t, { "pyproject.toml": "[project]\ndependencies = [\"requests\"]\n" })),
    { name: "hypothesis", installed: false });
  assert.deepEqual(propertyLibrary(project(t, { "requirements-dev.txt": "hypothesis==6.0\n" })), { name: "hypothesis", installed: true });
  assert.deepEqual(propertyLibrary(project(t, { "pyproject.toml": "[project]\ndependencies = [\"hypothesis>=6\"]\n" })),
    { name: "hypothesis", installed: true });
  assert.deepEqual(propertyLibrary(project(t, { "pyproject.toml": "[project.optional-dependencies]\ntest = [\"pytest\", \"hypothesis\"]\n" })),
    { name: "hypothesis", installed: true });
  assert.deepEqual(propertyLibrary(project(t, { "setup.cfg": "[options]\ntests_require = hypothesis\n" })),
    { name: "hypothesis", installed: true });
  assert.deepEqual(propertyLibrary(project(t, { "pyproject.toml": "dependencies = [\"hypothesis-jsonschema\"]\n" })),
    { name: "hypothesis", installed: false }, "a plugin name is not the library");
  assert.deepEqual(propertyLibrary(project(t, { "go.mod": "require pgregory.net/rapid v1.1.0\n" })),
    { name: "pgregory.net/rapid", installed: true });
  assert.deepEqual(propertyLibrary(project(t, { "Cargo.toml": "[dev-dependencies]\nproptest = \"1\"\n" })),
    { name: "proptest", installed: true });
  assert.deepEqual(propertyLibrary(project(t, { "pom.xml": "<artifactId>junit</artifactId>" })), { name: "jqwik", installed: false });
  assert.equal(propertyLibrary(project(t, {})), null);
});

test("withInvariantGaps adds the gaps beside the other context", (t) => {
  const root = project(t, { "openspec/feature-map.json": map([{ id: "a", statement: "A", tests: [] }]) });
  const value = withInvariantGaps(() => ({ relatedFiles: [], selfCheck: [] }))({ workspace: root, files: ["src/wallet/x.ts"] });
  assert.deepEqual(Object.keys(value), ["relatedFiles", "selfCheck", "invariantGaps"]);
  assert.equal(value.invariantGaps[0].invariant, "wallet/a");
});
