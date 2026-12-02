#!/usr/bin/env node
// The CRAP lane for this repository: foundation-crap-v1 over src/harness/runtime.
// Cyclomatic complexity per function (ESLint `complexity`) joined with branch
// coverage of the fast test tier (c8), scored with the classic CRAP formula
// (scripts/quality/calculate-crap.mjs). A function with no coverage mapping is
// reported "unmapped" with a null score; it is never counted as zero or pass.
// Repository-only; never shipped.
//
//   node scripts/quality/crap-report.mjs [--coverage <dir with coverage-final.json>] [--output <file>]
//
// Without --coverage the script measures it: c8 over `scripts/quality/test-fast.mjs`.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { buildCrapReport } from "./calculate-crap.mjs";
import { collectComplexity } from "./collect-complexity.mjs";
import { ROOT, readJson } from "./lib.mjs";

export const CRAP_SCOPE = "src/harness/runtime/";
const ADAPTER_VERSION = "1";

function option(name, argv) {
  const index = argv.indexOf(name);
  return index === -1 ? null : argv[index + 1] || null;
}

// The measured shape → the consumer protocol's rows.
export function protocolFunctions(report) {
  return report.functions.map((fn) => {
    const kind = fn.coverageStatus === "mapped" ? "branch"
      : fn.coverageStatus === "unmapped" || fn.coverageStatus === "missing-file-coverage" ? "unavailable"
        : fn.coverageStatus.includes("statement") ? "statement" : "function";
    const mapping = fn.coverageStatus === "mapped" ? "exact"
      : fn.coverageStatus.startsWith("mapped-range") ? "range"
        : fn.coverageStatus === "mapped-function-fallback" ? "function-fallback"
          : fn.coverageStatus.startsWith("synthetic-zero") ? "synthetic-zero" : "unmapped";
    return { id: `${fn.path}#${fn.name}@${fn.line}:${fn.column}`, path: fn.path, line: fn.line,
      endLine: Math.max(fn.line, fn.endLine || fn.line), complexity: Math.max(1, fn.cyclomatic),
      coverageKind: kind, coverageClass: "unit", coveragePercent: fn.coveragePercent,
      crap: fn.crap === null ? null : Math.max(1, fn.crap), mapping };
  });
}

export async function createCrapReport({ root = ROOT, coverageDir }) {
  const policy = readJson(join(root, "quality/policy.json"));
  const complexity = await collectComplexity({ root });
  const inScope = { ...complexity, functions: complexity.functions.filter((fn) => fn.path.startsWith(CRAP_SCOPE)) };
  const coverage = readJson(join(coverageDir, "coverage-final.json"));
  const measured = buildCrapReport({ complexity: inScope, coverageReports: [coverage], policy, root });
  const commit = spawnSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" });
  const digest = createHash("sha256");
  for (const path of [...new Set(inScope.functions.map((fn) => fn.path))].sort())
    digest.update(path).update("\0").update(readFileSync(join(root, path))).update("\0");
  const config = createHash("sha256").update(JSON.stringify({ policy: policy.complexity, scope: CRAP_SCOPE, adapter: ADAPTER_VERSION }));
  return {
    protocol: "foundation-crap-v1", repository: "root",
    repositoryCommit: commit.status === 0 ? commit.stdout.trim() : null,
    workspaceDigest: `sha256:${digest.digest("hex")}`, language: "javascript",
    tool: { name: "c8+eslint-complexity", version: readJson(join(root, "node_modules/c8/package.json")).version,
      adapterVersion: ADAPTER_VERSION, configDigest: `sha256:${config.digest("hex")}` },
    functions: protocolFunctions(measured)
  };
}

function measureCoverage(root) {
  const dir = join(root, "test-results/quality/coverage-crap");
  rmSync(dir, { recursive: true, force: true });
  const run = spawnSync(join(root, "node_modules/.bin/c8"), ["--include", `${CRAP_SCOPE}**`, "--reporter=json",
    `--report-dir=${dir}`, process.execPath, join(root, "scripts/quality/test-fast.mjs")], { cwd: root, stdio: "inherit" });
  if (run.status !== 0 || !existsSync(join(dir, "coverage-final.json")))
    throw new Error("the fast test tier failed under coverage; the CRAP lane has nothing to measure");
  return dir;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const argv = process.argv.slice(2);
  const coverageDir = option("--coverage", argv) ? resolve(option("--coverage", argv)) : measureCoverage(ROOT);
  const output = resolve(option("--output", argv) || join(ROOT, "test-results/quality/crap.json"));
  const report = await createCrapReport({ coverageDir });
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`);
  const scored = report.functions.filter((row) => Number.isFinite(row.crap));
  console.log(JSON.stringify({ functions: report.functions.length, unmapped: report.functions.length - scored.length,
    maxCrap: scored.length ? Math.max(...scored.map((row) => row.crap)) : null }));
}
