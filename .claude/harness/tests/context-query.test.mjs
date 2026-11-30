// `cloop context <change>` answers one read-only question from the change's
// workspace: a symbol's declaration, a path's dependents or covering tests,
// or the change's tasks and scenarios covering a path.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { contextValue, createContextQueryCommand } from "../runtime/quality/context-query.mjs";

function workspace(t) {
  const root = mkdtempSync(join(tmpdir(), "context-query-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const files = {
    "src/a.mjs": "// helper\n\nexport function createThing() { return 1; }\n",
    "src/b.mjs": "import { createThing } from \"./a.mjs\";\nexport const b = createThing;\n",
    "src/c.mjs": "export const c = 1;\n",
    "src/many.mjs": Array.from({ length: 10 }, (_, index) => `export const s${index} = ${index};`).join("\n") +
      "\nfunction hidden() { return 0; }\n",
    "test/a.test.mjs": "import { createThing } from \"../src/a.mjs\";\n",
    "openspec/changes/c/tasks.md": "# Tasks\n\n- [x] **T001** make things [key:make] [kind:implementation] [paths:src/a.mjs,test/a.test.mjs] [claims:make-1] — verify: `x`\n- [ ] **T002** other [key:other] [kind:implementation] [paths:docs/**] [claims:] — verify: `y`\n",
    "openspec/changes/c/evidence.yaml": JSON.stringify({ version: 2, claims: [{ id: "make-1", requirementKey: "make", scenario: "makes one" }] })
  };
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return { root, packetDir: join(root, "openspec", "changes", "c") };
}

test("a symbol's declaration is its path and line", (t) => {
  const { root, packetDir } = workspace(t);
  const value = contextValue({ workspace: root, packetDir, query: "symbol", value: "createThing" });
  assert.deepEqual(value.matches, [{ path: "src/a.mjs", line: 3 }]);
  assert.equal(contextValue({ workspace: root, packetDir, query: "symbol", value: "missing" }).reason, "no-declaration");
  assert.deepEqual(contextValue({ workspace: root, packetDir, query: "symbol", value: "s9" }).matches,
    [{ path: "src/many.mjs", line: 10 }], "the ninth and later exports are found");
  assert.deepEqual(contextValue({ workspace: root, packetDir, query: "symbol", value: "hidden" }).matches,
    [{ path: "src/many.mjs", line: 11 }], "a top-level declaration that is not exported is found");
});

test("dependents list every importer and tests-for only tests", (t) => {
  const { root, packetDir } = workspace(t);
  assert.deepEqual(contextValue({ workspace: root, packetDir, query: "dependents", value: "src/a.mjs" })
    .matches.map((row) => row.path).sort(), ["src/b.mjs", "test/a.test.mjs"]);
  assert.deepEqual(contextValue({ workspace: root, packetDir, query: "tests-for", value: "./src/a.mjs" })
    .matches.map((row) => row.path), ["test/a.test.mjs"]);
  const none = contextValue({ workspace: root, packetDir, query: "tests-for", value: "src/c.mjs" });
  assert.deepEqual(none.matches, []);
  assert.equal(none.reason, "no-covering-test");
});

test("rules-for names the covering task with its requirement and scenario", (t) => {
  const { root, packetDir } = workspace(t);
  const value = contextValue({ workspace: root, packetDir, query: "rules-for", value: "src/a.mjs" });
  assert.deepEqual(value.matches, [{ task: "T001", outcome: "make things", done: true,
    claims: [{ id: "make-1", requirementKey: "make", scenario: "makes one" }] }]);
  assert.equal(contextValue({ workspace: root, packetDir, query: "rules-for", value: "docs/x.md" }).matches[0].task, "T002");
  assert.equal(contextValue({ workspace: root, packetDir, query: "rules-for", value: "lib/z.js" }).reason, "no-task-covers-path");
});

test("the command reads the change's sandbox, needs exactly one query, and writes nothing", (t) => {
  const { root, packetDir } = workspace(t);
  const printed = [];
  const parse = (values) => {
    const flags = {}; const rest = [];
    for (let index = 0; index < values.length; index += 1)
      if (values[index].startsWith("--")) flags[values[index].slice(2)] = values[++index];
      else rest.push(values[index]);
    return { flags, rest };
  };
  const { showContext } = createContextQueryCommand({
    root: "/nowhere", loadRuntime: () => ({ workspace: { path: root } }), activeChangePath: () => packetDir,
    fail: (message) => { throw new Error(message); }, output: (line) => printed.push(line)
  });
  showContext(["c", "--tests-for", "src/a.mjs"], parse);
  assert.equal(JSON.parse(printed[0]).matches[0].path, "test/a.test.mjs");
  assert.throws(() => showContext(["c"], parse), /exactly one of --symbol/);
  assert.throws(() => showContext(["c", "--symbol", "a", "--dependents", "b"], parse), /exactly one/);
});
