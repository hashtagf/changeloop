// EDIT/REPAIR envelopes name files related in code to the task's files:
// covering tests first, then importers, then imports, at most twelve, and an
// empty list with a status when the graph is unavailable or too slow.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { MAX_RELATED_FILES, relatedFiles } from "../runtime/quality/related-files.mjs";
import { envelopeContextFiles } from "../runtime/workflow/advance/advance-envelope.mjs";
import { topLevelSymbols } from "../runtime/quality/symbol-index.mjs";

function workspace(t, files) {
  const root = mkdtempSync(join(tmpdir(), "related-files-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

const BASE = {
  "src/a.mjs": "import { c } from \"./c.mjs\";\nexport function a() { return c(); }\n",
  "src/b.mjs": "import { a } from \"./a.mjs\";\nexport const b = () => a();\n",
  "src/c.mjs": "export function c() { return 1; }\nexport class Cache {}\n",
  "test/a.test.mjs": "import { a } from \"../src/a.mjs\";\n",
  "src/unrelated.mjs": "export const z = 1;\n"
};

test("covering tests come first, then importers, then imports, with symbols", (t) => {
  const root = workspace(t, BASE);
  const value = relatedFiles({ workspace: root, files: [join(root, "src/a.mjs")] });
  assert.equal(value.relatedFilesStatus, "built");
  assert.deepEqual(value.relatedFiles.map((row) => [row.path, row.reason]), [
    [join(root, "test/a.test.mjs"), "covering-test"],
    [join(root, "src/b.mjs"), "imports-target"],
    [join(root, "src/c.mjs"), "imported-by-target"]
  ]);
  assert.deepEqual(value.relatedFiles[2].symbols, ["c", "Cache"]);
  assert.equal(value.relatedFiles[0].via, "src/a.mjs");
});

test("at most twelve related files", (t) => {
  const files = { "src/a.mjs": "export const a = 1;\n" };
  for (let index = 0; index < 20; index += 1)
    files[`src/user${String(index).padStart(2, "0")}.mjs`] = "import { a } from \"./a.mjs\";\n";
  const root = workspace(t, files);
  assert.equal(relatedFiles({ workspace: root, files: [join(root, "src/a.mjs")] }).relatedFiles.length, MAX_RELATED_FILES);
});

test("a slow or failing graph, or no existing file, gives an empty list with its status", (t) => {
  const root = workspace(t, BASE);
  let now = 0;
  const slow = relatedFiles({ workspace: root, files: [join(root, "src/a.mjs")], budgetMs: 10,
    clock: () => (now += 50) });
  assert.deepEqual(slow, { relatedFiles: [], relatedFilesStatus: "skipped-budget" });
  const failing = relatedFiles({ workspace: root, files: [join(root, "src/a.mjs")],
    graph: () => { throw new Error("broken"); } });
  assert.equal(failing.relatedFilesStatus, "unavailable: broken");
  const unreadable = relatedFiles({ workspace: root, files: [join(root, "src/a.mjs")],
    graph: () => ({ imports: [{ file: "src/missing.mjs", target: "src/a.mjs" }] }) });
  assert.equal(unreadable.relatedFiles.length, 0);
  assert.match(unreadable.relatedFilesStatus, /^unavailable: ENOENT/);
  assert.equal(relatedFiles({ workspace: root, files: [] }).relatedFilesStatus, "no-existing-files");
  assert.equal(relatedFiles({ files: [] }).relatedFilesStatus, "no-workspace");
});

test("the EDIT context carries related files and leaves the read set unchanged", (t) => {
  const root = workspace(t, { ...BASE, "openspec/changes/c/proposal.md": "# c\n" });
  const value = envelopeContextFiles({
    packetDir: join(root, "openspec", "changes", "c"),
    state: { workspace: { path: root, mode: "copy" } },
    tasks: [{ id: "T001", allowedPaths: ["src/a.mjs"] }], related: relatedFiles
  });
  assert.ok(value.contextFiles.includes(join(root, "src/a.mjs")));
  assert.equal(value.contextFiles.includes(join(root, "src/b.mjs")), false);
  assert.equal(value.relatedFiles[0].reason, "covering-test");
  assert.equal("relatedFiles" in envelopeContextFiles({ packetDir: join(root, "openspec", "changes", "c") }), false,
    "without the injected builder the envelope is unchanged");
});

test("symbols come from the file's language", () => {
  assert.deepEqual(topLevelSymbols("a.py", "def run():\n  pass\nclass Job:\n  pass\n"), ["run", "Job"]);
  assert.deepEqual(topLevelSymbols("a.go", "func Run() {}\nfunc helper() {}\n"), ["Run"]);
  assert.deepEqual(topLevelSymbols("a.txt", "export const x = 1"), []);
});
