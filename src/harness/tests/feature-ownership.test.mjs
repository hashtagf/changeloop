// Every source file belongs to a feature in the feature map.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { featureOwnershipFindings } from "../runtime/quality/feature-ownership.mjs";
import { FINDINGS_ADAPTERS } from "../runtime/quality/findings-ratchet.mjs";

function project(t, files) {
  const root = mkdtempSync(join(tmpdir(), "feature-ownership-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof text === "string" ? text : JSON.stringify(text));
  }
  return root;
}

const map = { version: 1, features: [{ id: "a", name: "A", summary: "A", paths: ["src/a/**"] }] };

test("a source file no feature names is unowned", (t) => {
  const root = project(t, { "src/a/x.ts": "export {}\n", "src/b/x.ts": "export {}\n" });
  const findings = featureOwnershipFindings(root, {}, { map });
  assert.deepEqual(findings.map((row) => [row.path, row.rule]), [["src/b/x.ts", "feature/unowned"]]);
  assert.match(findings[0].message, /add it to the feature it implements/);
});

test("test files, fixtures, and ignored globs are not judged", (t) => {
  const root = project(t, { "src/a/x.test.ts": "", "test/y.ts": "", "src/fixtures/z.ts": "", "tools/gen.ts": "",
    "src/a/real.ts": "" });
  assert.deepEqual([...featureOwnershipFindings(root, {}, { map: { ...map, ignore: ["tools/**"] } })], []);
});

test("a literal directory in paths owns the files under it", (t) => {
  const root = project(t, { "src/c/deep/x.py": "" });
  const owned = { version: 1, features: [{ id: "c", name: "C", summary: "C", paths: ["src/c"] }] };
  assert.deepEqual([...featureOwnershipFindings(root, {}, { map: owned })], []);
});

test("the lane fails with the onboarding step when there is no feature map", (t) => {
  const root = project(t, { "src/a.ts": "" });
  assert.throws(() => FINDINGS_ADAPTERS["feature-ownership"].run({ repository: { id: "root", path: root }, provider: {} }),
    /openspec\/feature-map\.json is missing; the onboard skill drafts it/);
});
