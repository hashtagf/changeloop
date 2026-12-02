// Recurring review finding `performance` (7 changes): work on the advance and
// Prove hot paths that grows with archive or repository size (repair-memory read
// every archived review, laneInputDigest hashed every file per lane, the related
// files graph ran before its budget was checked). Each case builds a synthetic
// large store and fails when the path crosses a ceiling set ~10x above its
// measured cost, so a change that makes it scan or hash without bound fails here.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { laneInputDigest } from "../../../src/harness/runtime/quality/lane-reuse.mjs";
import { relatedFiles } from "../../../src/harness/runtime/quality/related-files.mjs";
import { priorFailures } from "../../../src/harness/runtime/observability/repair-memory.mjs";

const put = (path, body) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof body === "string" ? body : JSON.stringify(body));
};
const scratch = (t) => {
  const root = mkdtempSync(join(tmpdir(), "hot-path-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
};
const elapsed = (work) => { const start = performance.now(); const value = work(); return { value, ms: performance.now() - start }; };

test("priorFailures over 400 archived changes stays under its ceiling and still finds the match", (t) => {
  const root = scratch(t);
  const runtimeDir = join(root, "runtime");
  const evidenceDir = join(root, "evidence");
  const workspace = join(root, "ws");
  put(join(workspace, "src/a.mjs"), "export const a = 1;\n");
  for (let index = 0; index < 400; index += 1) {
    const id = `change-${index}`;
    put(join(runtimeDir, `${id}.json`), { id, status: "archived", archivedAt: "2026-01-01T00:00:00Z" });
    put(join(evidenceDir, id, "review-attempts/0001-aaaa.json"), { resultStatus: "fail", findings: [
      { severity: "major", path: index === 399 ? "root/src/a.mjs" : `root/src/other-${index}.mjs`, code: "x", message: "m" }] });
  }
  const { value, ms } = elapsed(() => priorFailures({ runtimeDir, evidenceDir },
    { workspace, files: [join(workspace, "src/a.mjs")] }));
  assert.equal(value.priorFailures.length, 1);
  assert.equal(value.priorFailures[0].change, "change-399");
  assert.ok(ms < 3000, `priorFailures took ${Math.round(ms)}ms over 400 archived changes`);
});

test("laneInputDigest hashes only the lane's paths: 3000 files of which 20 match", (t) => {
  const root = scratch(t);
  const files = [];
  for (let index = 0; index < 3000; index += 1) {
    const name = index < 20 ? `lane/f${index}.txt` : `other/f${index}.txt`;
    put(join(root, name), `content ${index}\n`);
    files.push(name);
  }
  const provider = { command: ["x"], paths: ["lane/**"] };
  let reads = 0;
  const { value, ms } = elapsed(() => laneInputDigest({ path: root, key: "k", provider,
    listFiles: () => { reads += 1; return files; } }));
  assert.match(value, /^[0-9a-f]{64}$/);
  assert.equal(reads, 1, "the file list is read once per digest");
  assert.ok(ms < 3000, `laneInputDigest took ${Math.round(ms)}ms`);
  // A change outside the lane's paths must not change its digest.
  put(join(root, "other/f100.txt"), "edited\n");
  assert.equal(laneInputDigest({ path: root, key: "k", provider, listFiles: () => files }), value);
});

test("relatedFiles discards a graph that overran its budget without reading symbols", (t) => {
  const root = scratch(t);
  put(join(root, "src/a.mjs"), "export const a = 1;\n");
  let symbolReads = 0;
  let now = 0;
  const result = relatedFiles({ workspace: root, files: [join(root, "src/a.mjs")], budgetMs: 100,
    clock: () => now,
    graph: () => { now += 5000; symbolReads += 1; return { imports: [{ from: "src/b.mjs", to: "src/a.mjs" }] }; } });
  assert.deepEqual(result, { relatedFiles: [], relatedFilesStatus: "skipped-budget" });
  assert.equal(symbolReads, 1, "the graph is built at most once per call");
});
