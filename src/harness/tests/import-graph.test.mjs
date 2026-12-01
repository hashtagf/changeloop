// Import cycles across languages, and readiness for an undirected boundary
// lane or a repository whose languages the scan cannot read.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { importCycleFindings, importGraph, stronglyConnected } from "../runtime/quality/import-graph.mjs";
import { FINDINGS_ADAPTERS, evaluateFindingsRatchet, normalizeFindingsReport } from "../runtime/quality/findings-ratchet.mjs";
import { configDigest } from "../runtime/quality/quality-protocol.mjs";
import { pyramidReadiness } from "../runtime/quality/pyramid-readiness.mjs";

function project(t, files) {
  const root = mkdtempSync(join(tmpdir(), "import-graph-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

test("two modules importing each other are one cycle finding", (t) => {
  const root = project(t, {
    "src/a/one.js": "import { two } from '../b/two.js';\nexport const one = 1;\n",
    "src/b/two.js": "import { one } from '../a/one.js';\nexport const two = 2;\n",
    "src/c/three.js": "import { one } from '../a/one.js';\n"
  });
  const modules = [{ name: "a", paths: ["src/a/**"] }, { name: "b", paths: ["src/b/**"] }, { name: "c", paths: ["src/c/**"] }];
  const findings = importCycleFindings(root, { modules });
  assert.equal(findings.length, 1);
  assert.match(findings[0].rule, /^import-cycle\/2-[0-9a-f]{12}$/);
  assert.match(findings[0].message, /a <-> b/);
  assert.equal(importCycleFindings(root, {}).length, 1, "without modules the files themselves form the cycle");
});

test("a Python cycle through from-imports and plain imports is found", (t) => {
  const root = project(t, {
    "pkg/__init__.py": "",
    "pkg/a.py": "from pkg.b import x\n",
    "pkg/b.py": "import pkg.a\nx = 1\n",
    "pkg/c.py": "from . import a\n"
  });
  const findings = importCycleFindings(root, {});
  assert.equal(findings.length, 1);
  assert.match(findings[0].message, /pkg\/a\.py <-> pkg\/b\.py/);
});

test("Go packages, Java classes, and PHP namespaces resolve to project files", (t) => {
  const root = project(t, {
    "go.mod": "module example.com/shop\n\ngo 1.22\n",
    "internal/orders/orders.go": "package orders\n\nimport (\n\t\"fmt\"\n\t\"example.com/shop/internal/billing\"\n)\n",
    "internal/billing/billing.go": "package billing\n\nimport \"example.com/shop/internal/orders\"\n",
    "src/main/java/com/acme/A.java": "package com.acme;\nimport com.acme.B;\n",
    "src/main/java/com/acme/B.java": "package com.acme;\nimport com.acme.A;\n",
    "app/Orders/Repo.php": "<?php\nuse App\\Billing\\Ledger;\n",
    "app/Billing/Ledger.php": "<?php\nuse App\\Orders\\Repo;\n"
  });
  const messages = importCycleFindings(root, {}).map((row) => row.message).sort();
  assert.equal(messages.length, 3, messages.join("\n"));
  assert.match(messages.join("\n"), /internal\/billing <-> internal\/orders/);
  assert.match(messages.join("\n"), /A\.java <-> .*B\.java/);
  assert.match(messages.join("\n"), /Ledger\.php <-> .*Repo\.php/);
  const graph = importGraph(root, {});
  assert.equal(graph.imports.find((row) => row.specifier === "fmt").target, null, "the standard library is not a project file");
});

test("a new cycle that joins an existing group changes the rule the ratchet keys on", (t) => {
  const files = { "src/a.js": "import './b.js';\n", "src/b.js": "import './a.js';\n", "src/c.js": "export {};\n" };
  const before = importCycleFindings(project(t, files), {});
  const after = importCycleFindings(project(t, { ...files, "src/a.js": "import './b.js';\nimport './c.js';\n",
    "src/c.js": "import './a.js';\n" }), {});
  assert.equal(before.length, 1);
  assert.equal(after.length, 1);
  assert.notEqual(after[0].rule, before[0].rule);
});

// Between modules the members stay the same when another file closes a new
// cycle inside the group, so the imports between members key the finding too.
const modules = [{ name: "billing", paths: ["src/billing/**"] }, { name: "orders", paths: ["src/orders/**"] }];
const cycleFiles = { "src/billing/a.js": "import '../orders/x.js';\n", "src/orders/x.js": "import '../billing/a.js';\n",
  "src/orders/y.js": "export {};\n" };
const ratchet = (findings, baseline) => evaluateFindingsRatchet({
  current: normalizeFindingsReport({ repository: "root", tool: TOOL, findings }),
  baseline: normalizeFindingsReport({ repository: "root", tool: TOOL, findings: baseline }) });
const TOOL = { name: "import-cycles", version: "1", adapterVersion: "1", configDigest: "d" };

test("a new import closing a cycle inside an existing module group is a ratchet regression", (t) => {
  const before = importCycleFindings(project(t, cycleFiles), { modules });
  const after = importCycleFindings(project(t, { ...cycleFiles, "src/orders/y.js": "import '../billing/a.js';\n" }), { modules });
  assert.deepEqual(after[0].members, before[0].members);
  assert.notEqual(after[0].rule, before[0].rule);
  assert.equal(ratchet(after, before).status, "fail");
});

test("an unchanged cycle keeps its rule and passes the ratchet", (t) => {
  const first = importCycleFindings(project(t, cycleFiles), { modules });
  const again = importCycleFindings(project(t, cycleFiles), { modules });
  assert.equal(again[0].rule, first[0].rule);
  assert.equal(ratchet(again, first).status, "pass");
});

test("an import-cycles baseline recorded before internal imports keyed the rule asks to be recorded again", (t) => {
  const root = project(t, cycleFiles);
  const run = FINDINGS_ADAPTERS["import-cycles"].run({ repository: { id: "root", path: root }, provider: { modules } });
  const fields = { adapter: "import-cycles", inputs: null, include: null, exclude: null,
    ceiling: null, modules, allow: null, tool: null };
  const legacy = configDigest(fields);
  assert.equal(run.tool.configDigest, configDigest({ ...fields, cycles: "internal-imports" }));
  assert.notEqual(run.tool.configDigest, legacy);
  const value = evaluateFindingsRatchet({ current: run, baseline: { ...run, tool: { ...run.tool, configDigest: legacy } } });
  assert.equal(value.status, "pass");
  assert.equal(value.assurance, "reduced");
  assert.match(value.reason, /baseline --write/);
});

test("tsconfig paths resolve aliased imports, so used files are not dead and aliased cycles are found", (t) => {
  const root = project(t, {
    "tsconfig.json": "{\n  // Next.js style\n  \"compilerOptions\": { \"baseUrl\": \".\", \"paths\": { \"@/*\": [\"src/*\"] } },\n}\n",
    "src/lib/x.ts": "import { y } from '@/lib/y';\nexport const x = y;\n",
    "src/lib/y.ts": "import { x } from '@/lib/x';\nexport const y = 1;\n"
  });
  assert.equal(importCycleFindings(root, {}).length, 1);
  assert.ok(importGraph(root, {}).imports.every((row) => row.target));
});

test("Next.js root aliases, extended configs, comments, SvelteKit $lib, and Nuxt ~ all resolve", (t) => {
  const resolved = (files) => importGraph(project(t, files), {}).imports.map((row) => row.target);
  assert.deepEqual(resolved({
    "tsconfig.json": "{ \"compilerOptions\": { \"paths\": { \"@/*\": [\"./*\"] } } }\n",
    "lib/x.ts": "import { y } from '@/lib/y';\n", "lib/y.ts": "export const y = 1;\n" }), ["lib/y.ts"]);
  assert.deepEqual(resolved({
    "tsconfig.json": "{ \"extends\": \"./tsconfig.base.json\" }\n",
    "tsconfig.base.json": "{\n  \"compilerOptions\": {\n    \"paths\": { \"@/*\": [\"src/*\"] }, /* Bundler mode */\n    \"strict\": true\n  }\n}\n",
    "src/x.ts": "import '@/y';\n", "src/y.ts": "export {};\n" }), ["src/y.ts"]);
  assert.deepEqual(resolved({ "svelte.config.js": "export default {};\n",
    "src/routes/page.ts": "import { a } from '$lib/a';\n", "src/lib/a.ts": "export const a = 1;\n" }), ["src/lib/a.ts"]);
  assert.deepEqual(resolved({ "nuxt.config.ts": "export default {};\n",
    "pages/index.ts": "import { u } from '~/utils/u';\n", "utils/u.ts": "export const u = 1;\n" }), ["utils/u.ts"]);
});

test("strongly connected groups ignore chains without a way back", () => {
  assert.deepEqual(stronglyConnected(["a", "b", "c"], [{ from: "a", to: "b" }, { from: "b", to: "c" }]), []);
  assert.deepEqual(stronglyConnected(["a", "b", "c"], [{ from: "a", to: "b" }, { from: "b", to: "c" }, { from: "c", to: "a" }]),
    [["a", "b", "c"]]);
});

test("a lane over files in no readable language reports zero scanned", (t) => {
  const root = project(t, { "lib/app.ex": "defmodule App do\nend\n" });
  const result = FINDINGS_ADAPTERS["import-cycles"].run({ repository: { id: "root", path: root }, provider: {} });
  assert.equal(result.scanned, 0);
  const value = pyramidReadiness({ configured: true, lanes: { "import-cycles": "ratcheting" }, findings: { "import-cycles": 0 },
    unscanned: { "import-cycles": true } });
  assert.equal(value.criteria.find((row) => row.id === "import-cycles").status, "unmeasured");
  assert.equal(value.criteria.find((row) => row.id === "import-cycles-clear").status, "unmeasured");
});

test("a boundary lane that allows every direction is unmet", () => {
  const value = pyramidReadiness({ configured: true, lanes: { "module-boundaries": "ratcheting" },
    settings: { "module-boundaries": "undirected" } });
  const row = value.criteria.find((criterion) => criterion.id === "module-boundaries");
  assert.equal(row.status, "unmet");
  assert.match(row.next, /only the directions the architecture intends/);
});
