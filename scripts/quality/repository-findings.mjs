#!/usr/bin/env node
// Change Loop's own findings in the consumer protocol, so this repository
// onboards through the same `quality/foundation-quality.json` path its users
// take instead of being scored by a side channel. Each capability reuses the
// repository's existing guard rather than a second, diverging checker: the
// lint ratchet (ESLint, tsc --checkJs, sizes, nesting, copies, stopgap
// comments over the harness) and the architecture check (domain and workflow
// layering). The codebase layer's lanes (file and function size, complexity,
// nesting, copies, cycles, dead code, feature ownership, and the data-domain
// declarations) come from repository-codebase.mjs over scripts and tests too.
// Repository-only; never shipped.
//
//   node scripts/quality/repository-findings.mjs <capability>
//
// Prints `{ "findings": [...] }` for the generic-findings-json adapter.
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_BASELINE, collect, compare, loadBaseline } from "../lint/ratchet.mjs";
import { CODEBASE, allCode, repositoryCodebaseFindings } from "./repository-codebase.mjs";
import { secretScanFindings } from "../../src/harness/runtime/quality/secret-scan.mjs";
import { repositoryCliFindings } from "./cli-compatibility.mjs";
import {
  dependencyFindings, reexportFindings, undeclaredDomains, workflowLayerFindings
} from "../../src/tests/harness/architecture-check.mjs";

const ROOT = resolve(fileURLToPath(new URL(".", import.meta.url)), "../..");
const RUNTIME = "src/harness/runtime";

// Which lint-ratchet rules belong to which consumer capability. Nesting and
// copies are the codebase layer's, measured over a wider scope.
const RULES = Object.freeze({
  lint: (rule) => !rule.startsWith("types/") && rule !== "complexity/nesting" && rule !== "duplication/block",
  "type-check": (rule) => rule.startsWith("types/"),
  "workaround-comments": (rule) => rule === "changeloop/no-workaround-comment"
});

function ratchetFindings(current, capability) {
  const owns = RULES[capability];
  return Object.entries(current.details).flatMap(([path, rules]) => Object.entries(rules)
    .filter(([rule]) => owns(rule))
    .flatMap(([rule, rows]) => rows.map((row) => ({ path, rule, line: row.line, message: row.message }))));
}

// The lint ratchet's own verdict against quality/baselines/lint-ratchet-v1.json:
// a tracked large file that grew, a lint or type count over its entry, or an
// entry that dropped and needs --tighten. The lanes above count raw findings
// against the consumer baseline and never saw these, so the ratchet failed
// only inside the test lane, minutes into Prove (13 of 32 failed Prove test
// lanes). Reported here, the preflight names them in seconds. A clean tree
// yields none, so the lane still counts what the scorecard counts.
export function ratchetVerdictFindings(current, baseline) {
  const { regressions, improvements } = compare(baseline, current);
  return [
    ...regressions.map((entry) => entry.kind === "size"
      ? { path: entry.path, rule: "lint-ratchet/size", value: entry.current,
        message: `${entry.current} lines (allowed ${entry.baseline ?? "untracked"}): ${entry.message}` }
      : { path: entry.path, rule: `lint-ratchet/${entry.rule}`, value: entry.current, line: entry.findings[0]?.line,
        message: `${entry.rule} ${entry.current} (baseline ${entry.baseline})${entry.findings[0] ? `: ${entry.findings[0].message}` : ""}` }),
    ...improvements.map((entry) => ({ path: entry.path, rule: "lint-ratchet/tighten",
      message: `${entry.rule || "lines"} ${entry.baseline} -> ${entry.current ?? "removed"}: run \`node scripts/lint/ratchet.mjs --tighten\` and keep the lowered baseline` }))
  ];
}

function architectureFindings() {
  const runtime = join(ROOT, RUNTIME);
  const at = (path) => `${RUNTIME}/${path}`;
  return [
    ...dependencyFindings(runtime).map((row) => ({ path: at(row.path), line: row.line,
      rule: `boundary/${row.sourceDomain}->${String(row.targetDomain || "other").replace(/\s+/g, "-")}`,
      message: row.message || `${row.sourceDomain} must not import ${row.targetDomain}` })),
    ...workflowLayerFindings(runtime).map((row) => ({ path: at(row.path), line: row.line,
      rule: "boundary/workflow-layer", message: row.message })),
    ...reexportFindings(runtime).map((row) => ({ path: at(row.path), line: row.line,
      rule: "boundary/reexport", message: row.message })),
    ...undeclaredDomains(runtime).map((name) => ({ path: `${RUNTIME}/${name}`, rule: "boundary/undeclared-domain",
      message: `runtime folder '${name}' is not a declared domain` }))
  ];
}

export async function repositoryFindings(capability) {
  if (capability === "module-boundaries") return architectureFindings();
  if (CODEBASE[capability]) return repositoryCodebaseFindings(capability, ROOT);
  // The shipped secret scan over every code file, scripts and tests included.
  if (capability === "secret-scan") return [...secretScanFindings(ROOT, {}, { files: allCode(ROOT) })];
  // The CLI's commands and flags against HEAD (the change's base in a sandbox).
  if (capability === "api-compatibility") return repositoryCliFindings(ROOT);
  if (!RULES[capability]) throw new Error(`unknown capability '${capability}'`);
  const current = await collect(ROOT);
  const verdict = capability === "lint" ? ratchetVerdictFindings(current, loadBaseline(join(ROOT, DEFAULT_BASELINE))) : [];
  return [...ratchetFindings(current, capability), ...verdict];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.stdout.write(`${JSON.stringify({ findings: await repositoryFindings(process.argv[2]) })}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 2;
  }
}
