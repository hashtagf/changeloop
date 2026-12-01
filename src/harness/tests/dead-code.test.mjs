// Files nothing imports and nothing runs, or a dead-code tool's report.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { deadCodeFindings, parseKnipJson, parseVultureText } from "../runtime/quality/dead-code.mjs";
import { FINDINGS_ADAPTERS } from "../runtime/quality/findings-ratchet.mjs";

function project(t, files) {
  const root = mkdtempSync(join(tmpdir(), "dead-code-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof text === "string" ? text : JSON.stringify(text));
  }
  return root;
}

test("a file no file imports and no entry names is dead", (t) => {
  const root = project(t, {
    "package.json": { main: "src/index.ts" },
    "src/index.ts": "import { used } from './used';\nused();\n",
    "src/used.ts": "export const used = () => 1;\n",
    "src/old.ts": "export const old = () => 2;\n"
  });
  const findings = deadCodeFindings(root, {}, { map: null });
  assert.deepEqual(findings.map((row) => [row.path, row.rule]), [["src/old.ts", "dead/file"]]);
});

test("a package.json bin, a test, a declared entry, and a Go main package are entry points", (t) => {
  const root = project(t, {
    "package.json": { bin: { tool: "./src/cli.ts" } },
    "src/cli.ts": "console.log(1);\n",
    "src/cli.test.ts": "import './cli';\n",
    "src/worker.ts": "export {};\n",
    "cmd/x/main.go": "package main\nfunc main() {}\n",
    "internal/job/run.go": "package main\n"
  });
  assert.deepEqual([...deadCodeFindings(root, { entries: ["src/worker.ts"] }, { map: null })], []);
});

test("an unused Go package is dead; one imported by another package is reached", (t) => {
  const root = project(t, {
    "go.mod": "module example.com/x\n",
    "app/main.go": "package main\nimport \"example.com/x/internal/used\"\n",
    "internal/used/used.go": "package used\n",
    "internal/gone/gone.go": "package gone\n"
  });
  assert.deepEqual(deadCodeFindings(root, {}, { map: null }).map((row) => row.path), ["internal/gone/gone.go"]);
});

test("a knip report's unused exports become findings", (t) => {
  const knip = JSON.stringify({ files: [], issues: [{ file: "src/a.ts",
    exports: [{ name: "unusedA", line: 3 }, { name: "unusedB", line: 9 }], dependencies: [] }] });
  const root = project(t, {});
  const result = FINDINGS_ADAPTERS["knip-json"].run({ repository: { id: "root", path: root },
    provider: { adapter: "knip-json" }, inputs: { report: knip } });
  assert.deepEqual(result.findings.map((row) => [row.path, row.rule, row.line]),
    [["src/a.ts", "dead/export/unusedA", 3], ["src/a.ts", "dead/export/unusedB", 9]]);
  assert.equal(parseKnipJson(JSON.stringify({ files: ["src/old.ts"] }))[0].rule, "dead/file");
});

test("a vulture report's unused names become findings", () => {
  const findings = parseVultureText("./app/a.py:12: unused function 'helper' (60% confidence)\napp/b.py:3: unused import 'os' (90% confidence)\n");
  assert.deepEqual(findings.map((row) => [row.path, row.rule, row.line]),
    [["app/a.py", "dead/function/helper", 12], ["app/b.py", "dead/import/os", 3]]);
});
