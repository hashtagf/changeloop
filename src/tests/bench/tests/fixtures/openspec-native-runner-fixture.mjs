// Shared fixture for openspec-native-runner.test.mjs and openspec-native-runner-2.test.mjs.
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

export const schema = JSON.parse(readFileSync(new URL(
  "../../config/openspec-native-scorecard.schema.json", import.meta.url), "utf8"));
export const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
export const validate = ajv.compile(schema);

export function write(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof value === "string" ? value : `${JSON.stringify(value, null, 2)}\n`);
}

export function projectFixture() {
  const project = mkdtempSync(join(tmpdir(), "foundation-native-bench-"));
  write(join(project, ".foundation-benchmark.json"), { disposable: true });
  write(join(project, ".claude/harness/foundation.mjs"), `#!/usr/bin/env node
if (process.argv[2] === "metrics") process.stdout.write(JSON.stringify({
  requests: 3,
  cost: 1.25,
  usageAvailability: { classification: "measured" },
  activeTimeMs: 20,
  phases: { change: { operations: 2 } }
}));
`);
  write(join(project, ".foundation/runtime/todo.json"), {
    id: "todo", status: "archived"
  });
  write(join(project, "openspec/changes/todo/tasks.md"), [
    "# Tasks", "", "- [x] T1 implementation", "- [x] T2 tests", ""
  ].join("\n"));
  write(join(project, ".foundation/receipts/todo/proof.json"), {
    version: 2, status: "pass"
  });
  write(join(project, ".foundation/logs/todo/operations.jsonl"), [
    JSON.stringify({ operation: "change-validate", status: "completed" }),
    JSON.stringify({ operation: "proof-run", status: "completed" }), ""
  ].join("\n"));
  write(join(project, ".foundation/test-results/quality/crap.json"), {
    summary: { functions: 1, pass: 1, warn: 0, fail: 0, unmapped: 0 },
    functions: [{ path: "app.py", coveragePercent: 100, crap: 1, status: "pass" }]
  });
  return project;
}

// The benchmark runner CLI, run synchronously with the given arguments.
export const RUNNER = new URL("../../openspec-native/run.mjs", import.meta.url).pathname;
export function runRunner(args) {
  return spawnSync(process.execPath, [RUNNER, ...args], { encoding: "utf8" });
}

// An executable host stub.
export function stubHost(path, script) {
  write(path, script);
  chmodSync(path, 0o755);
}

// A scratch directory holding the scorecard rows file.
export function outputScratch(prefix) {
  const outputDir = mkdtempSync(join(tmpdir(), prefix));
  return { outputDir, output: join(outputDir, "rows.jsonl") };
}

export function removeAll(...paths) {
  for (const path of paths) rmSync(path, { recursive: true, force: true });
}

// A proven fixture whose sandbox starts with no measured quality report.
export function crapSandbox() {
  const project = projectFixture();
  write(join(project, ".foundation/runtime/todo.json"), { id: "todo", status: "proven" });
  rmSync(join(project, ".foundation/test-results/quality"), { recursive: true, force: true });
  return { project, sandbox: join(project, ".foundation/sandboxes/todo") };
}

// A fake host that writes each runtime status in turn, a second apart, then idles.
export function statusHost(project, name, statuses) {
  const runtime = join(project, ".foundation/runtime/todo.json");
  const path = join(project, name);
  stubHost(path, ["#!/bin/sh", ...statuses.flatMap((status) => ["sleep 1",
    `printf '%s\\n' '{"id":"todo","status":"${status}"}' > ${JSON.stringify(runtime)}`]), "sleep 30"].join("\n"));
  return path;
}
