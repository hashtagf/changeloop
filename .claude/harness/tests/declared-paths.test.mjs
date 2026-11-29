// A finished task's literal [paths:] the change never touched is a scope
// failure: the agreement must not claim work that is not in the diff.
// debt-test-duplication-1 declared quality/baselines/lint-ratchet-v1.json,
// which it never changed; AI review kept finding this as docs-drift.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import test from "node:test";
import { untouchedDeclaredPaths } from "../runtime/quality/declared-paths.mjs";
import { createQualityRuntime } from "../runtime/quality/quality-runtime.mjs";

delete process.env.FOUNDATION_CHANGE_ID;
const tasks = (...rows) => `# Tasks\n\n${rows.join("\n")}\n`;
const changed = (...paths) => paths.map((path) => ({ repositoryId: "root", path }));

test("a finished task's literal path the change did not touch is reported", () => {
  const md = tasks("- [x] **T001** Split [paths:src/a.mjs,quality/x.json,CHANGELOG.md]");
  assert.deepEqual(untouchedDeclaredPaths(md, changed("src/a.mjs", "CHANGELOG.md")),
    [{ repository: "root", path: "quality/x.json", task: "T001" }]);
  assert.deepEqual(untouchedDeclaredPaths(md, changed("src/a.mjs", "quality/x.json", "CHANGELOG.md")), []);
});

test("globs, unfinished tasks, and another repository's paths are judged apart", () => {
  const md = tasks(
    "- [x] **T001** Area [paths:src/**,docs/*.md]",
    "- [ ] **T002** Later [paths:later.mjs]",
    "- [x] **T003** Api [repo:api] [paths:server.mjs]");
  assert.deepEqual(untouchedDeclaredPaths(md, []), [{ repository: "api", path: "server.mjs", task: "T003" }]);
  assert.deepEqual(untouchedDeclaredPaths(md, [{ repositoryId: "api", path: "server.mjs" }]), []);
  assert.deepEqual(untouchedDeclaredPaths(md, [{ repositoryId: "root", path: "server.mjs" }]).length, 1,
    "the same path in another repository does not count");
});

// workspace-surface.mjs reads a glob-free entry as a file or a directory prefix.
test("a declared directory counts as touched when a file inside it changed", () => {
  const md = tasks("- [x] **T001** Lib [paths:src/lib,docs/guide/]");
  assert.deepEqual(untouchedDeclaredPaths(md, changed("src/lib/a.mjs", "docs/guide/b.md")), []);
  assert.deepEqual(untouchedDeclaredPaths(md, changed("src/library.mjs", "docs/guide.md")).map((row) => row.path),
    ["src/lib", "docs/guide"], "a sibling that only shares the prefix does not count");
});

test("a path two tasks declare is reported once", () => {
  const md = tasks("- [x] **T001** A [paths:x.json]", "- [x] **T002** B [paths:./x.json]");
  assert.equal(untouchedDeclaredPaths(md, []).length, 1);
});

const write = (path, value) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof value === "string" ? value : `${JSON.stringify(value, null, 2)}\n`);
};
const POLICY = JSON.parse(readFileSync(new URL("../../../quality/foundation-quality.json", import.meta.url), "utf8")).policy;

// Through the quality runtime, as Prove runs it: the change's tasks.md lives in its sandbox.
test("quality run inside a change fails scope with the amend route for an untouched declared path", (t) => {
  const root = mkdtempSync(join(tmpdir(), "declared-paths-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const sandbox = join(root, ".foundation/sandboxes/a");
  for (const base of [root, sandbox]) {
    write(join(base, "openspec/config.yaml"), "schema: spec-driven\n");
    write(join(base, "quality/foundation-quality.json"), { version: 1, policy: POLICY, exceptions: [],
      repositories: [{ id: "root", profiles: [], include: ["**/*"], exclude: [], providers: {} }] });
  }
  write(join(sandbox, "openspec/changes/a/tasks.md"), tasks("- [x] **T001** Split [paths:src/a.mjs,quality/x.json]"));
  const repository = { id: "root", path: root, relativePath: "." };
  const runtime = createQualityRuntime({
    root, repositoryCatalog: () => ({ repositories: [repository] }),
    selectedRepositories: () => [{ ...repository, workspacePath: sandbox }],
    canonicalChangedSurface: () => changed("src/a.mjs"), declaredSurfaceMatcher: () => () => true,
    loadRuntime: () => ({ id: "a", impact: "low", workspace: { path: sandbox } }),
    git: (args, cwd = root) => spawnSync("git", args, { cwd, encoding: "utf8" }), gitHead: () => "abc",
    readJson: (path) => JSON.parse(readFileSync(path, "utf8")), writeJson: write,
    pathInside: (parent, candidate) => !relative(resolve(parent), resolve(candidate)).startsWith(".."),
    fail: (message) => { throw new Error(message); }, log: () => {}
  });
  const scope = runtime.run({ change: "a", reportOnly: true }).lanes.filter((lane) => lane.capability === "scope");
  assert.equal(scope.length, 1);
  assert.equal(scope[0].status, "fail");
  assert.equal(scope[0].path, "quality/x.json");
  assert.match(scope[0].reason, /T001 declares quality\/x\.json but the change does not touch it; .*cloop change amend a/);
});
