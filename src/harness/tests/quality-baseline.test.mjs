// `quality baseline --write` inside a change records only results measured on
// that change's workspace. debt-test-duplication-2 wrote a duplication
// baseline from a result measured on main, so the baseline still held the
// blocks the change had removed.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import test from "node:test";
import { createQualityRuntime } from "../runtime/quality/quality-runtime.mjs";

delete process.env.FOUNDATION_CHANGE_ID;
const write = (path, value) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof value === "string" ? value : `${JSON.stringify(value, null, 2)}\n`);
};
const POLICY = JSON.parse(readFileSync(new URL("../../../quality/foundation-quality.json", import.meta.url), "utf8")).policy;

// A project whose change "a" works in its own sandbox; `head` is what gitHead
// reports there, so moving it changes the workspace's digest.
function project(t) {
  const root = mkdtempSync(join(tmpdir(), "quality-baseline-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const sandbox = join(root, ".foundation/sandboxes/a");
  for (const base of [root, sandbox]) {
    write(join(base, "openspec/config.yaml"), "schema: spec-driven\n");
    write(join(base, "quality/foundation-quality.json"), { version: 1, policy: POLICY, exceptions: [],
      repositories: [{ id: "root", profiles: [], include: ["**/*"], exclude: [], providers: {
        "file-size": { kind: "builtin", adapter: "generic-findings-json", isolation: "read-only",
          command: ["node", "-e", "console.log(JSON.stringify({findings:[]}))"], inputs: { report: "-" } } } }] });
  }
  const state = { head: "content-1" };
  const repository = { id: "root", path: root, relativePath: "." };
  const runtime = createQualityRuntime({
    root, repositoryCatalog: () => ({ repositories: [repository] }),
    selectedRepositories: () => [{ ...repository, workspacePath: sandbox }],
    canonicalChangedSurface: () => [], declaredSurfaceMatcher: () => () => true,
    loadRuntime: () => ({ id: "a", impact: "low", workspace: { path: sandbox } }),
    git: (args, cwd = root) => spawnSync("git", args, { cwd, encoding: "utf8" }), gitHead: () => state.head,
    readJson: (path) => JSON.parse(readFileSync(path, "utf8")), writeJson: write,
    pathInside: (parent, candidate) => !relative(resolve(parent), resolve(candidate)).startsWith(".."),
    fail: (message) => { throw new Error(message); }, log: () => {}
  });
  const baselineFile = join(sandbox, "quality/baselines/root/file-size-v1.json");
  const manifest = join(sandbox, "quality/baselines/manifest.json");
  return { root, runtime, state, baselineFile, manifest };
}
const write_ = { write: true, "decision-ref": "user:debt", reason: "lower it" };

test("a result measured on the change's current workspace is recorded", (t) => {
  const p = project(t);
  p.runtime.run({ change: "a", capability: "file-size", reportOnly: true });
  p.runtime.baseline({ change: "a", capability: "file-size", ...write_ });
  assert.ok(existsSync(p.baselineFile));
  assert.equal(JSON.parse(readFileSync(p.manifest, "utf8")).entries.length, 1);
});

test("a result from other content is refused, names the fix, and writes nothing", (t) => {
  const p = project(t);
  p.runtime.run({ change: "a", capability: "file-size", reportOnly: true });
  p.state.head = "content-2";
  assert.throws(() => p.runtime.baseline({ change: "a", capability: "file-size", ...write_ }),
    /root\/file-size was not measured on change 'a' as it is now; run cloop quality run --change a --capability file-size/);
  assert.equal(existsSync(p.baselineFile), false);
  assert.equal(existsSync(p.manifest), false);
});

test("a result without a workspace digest is refused inside a change", (t) => {
  const p = project(t);
  write(join(p.root, ".foundation/quality/results/root/file-size.json"), { findings: [] });
  assert.throws(() => p.runtime.baseline({ change: "a", capability: "file-size", ...write_ }), /was not measured on change 'a'/);
  assert.equal(existsSync(p.baselineFile), false);
});

test("outside a change the latest result is recorded as before", (t) => {
  const p = project(t);
  write(join(p.root, ".foundation/quality/results/root/file-size.json"), { findings: [] });
  p.runtime.baseline({ capability: "file-size", ...write_ });
  assert.ok(existsSync(join(p.root, "quality/baselines/root/file-size-v1.json")));
});
