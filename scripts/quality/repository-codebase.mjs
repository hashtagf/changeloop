// Change Loop's own codebase-layer findings, computed by the same functions
// installed projects run, over this repository's files. The consumer source
// scan skips `.claude/` (an installed project's tooling), so this module names
// the files instead:
//   - shipped code: the harness, its runtime, adapters, and hooks;
//   - all code: shipped code plus scripts/ and the test suites (fixtures and
//     vendored files excluded), for file size, nesting, and copies.
// Thresholds are the codebase floors. Repository-only; never shipped.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CODE_EXTENSIONS, duplicatesIn, nestingIn } from "../../.claude/harness/runtime/quality/code-health-findings.mjs";
import { CODEBASE_FLOORS } from "../../.claude/harness/runtime/quality/quality-policy.mjs";
import { lineCount } from "../../.claude/harness/runtime/quality/source-scan.mjs";
import { importCycleFindings } from "../../.claude/harness/runtime/quality/import-graph.mjs";
import { cognitiveComplexityFindings, functionSizeFindings } from "../../.claude/harness/runtime/quality/function-metrics.mjs";
import { dataDomainFindings, isTestPath } from "../../.claude/harness/runtime/quality/data-domains.mjs";
import { contractFindings, invariantFindings } from "../../.claude/harness/runtime/quality/domain-declarations.mjs";
import { featureOwnershipFindings } from "../../.claude/harness/runtime/quality/feature-ownership.mjs";
import { deadCodeFindings } from "../../.claude/harness/runtime/quality/dead-code.mjs";
import { referenceFindings } from "../../.claude/harness/runtime/quality/reference-implementations.mjs";
import { sharedSdkFindings } from "../../.claude/harness/runtime/quality/shared-sdk.mjs";

export const ROOT = resolve(fileURLToPath(new URL(".", import.meta.url)), "../..");
const SKIP = new Set(["node_modules", "vendor", "fixtures", "results", "dist", "build", ".git"]);

function walk(root, directory, recursive) {
  const absolute = join(root, directory);
  if (!existsSync(absolute)) return [];
  return readdirSync(absolute, { withFileTypes: true }).flatMap((entry) => {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) return recursive && !SKIP.has(entry.name) ? walk(root, path, true) : [];
    return entry.isFile() && CODE_EXTENSIONS.includes(extname(entry.name)) ? [path] : [];
  });
}

export function shippedCode(root = ROOT) {
  return [[".claude/harness", false], [".claude/harness/runtime", true], [".claude/harness/adapters", false],
    [".claude/hooks", false]].flatMap(([directory, recursive]) => walk(root, directory, recursive)).sort();
}

export function allCode(root = ROOT) {
  return [...new Set([...shippedCode(root), ...walk(root, "scripts", true), ...walk(root, ".claude/harness/tests", true),
    ...walk(root, ".claude/tests", true)])].sort();
}

// Shipped code and scripts without their tests: where functions and imports are judged.
const productCode = (root) => [...shippedCode(root), ...walk(root, "scripts", true)].filter((path) => !isTestPath(path)).sort();

// The harness loads these by path at run time, not through an import: the
// composition root, host adapters, hooks, and what cli.sh executes directly.
const ENTRIES = [".claude/harness/foundation.mjs", ".claude/harness/adapters/**", ".claude/hooks/**",
  ".claude/harness/*.mjs", "scripts/**", ".claude/harness/runtime/core/host-agent-contract.mjs"];

const text = (root, path) => readFileSync(join(root, path), "utf8");

export const CODEBASE = Object.freeze({
  "file-size": (root) => allCode(root).flatMap((path) => {
    const lines = lineCount(text(root, path));
    return lines > CODEBASE_FLOORS["file-size"].limit ? [{ path, rule: "file-size", value: lines,
      message: `${lines} lines exceeds the ${CODEBASE_FLOORS["file-size"].limit}-line ceiling; split it into focused modules` }] : [];
  }),
  "nesting-depth": (root) => allCode(root).flatMap((path) => nestingIn(path, text(root, path), CODEBASE_FLOORS["nesting-depth"].limit)),
  duplication: (root) => duplicatesIn(allCode(root).map((path) => ({ path, text: text(root, path) })), CODEBASE_FLOORS.duplication.limit),
  "function-size": (root) => functionSizeFindings(root, {}, { files: productCode(root) }),
  "cognitive-complexity": (root) => cognitiveComplexityFindings(root, {}, { files: productCode(root) }),
  "import-cycles": (root) => importCycleFindings(root, {}, { files: productCode(root) }),
  "dead-code": (root) => deadCodeFindings(root, { entries: ENTRIES }, { files: productCode(root) }),
  "feature-ownership": (root) => featureOwnershipFindings(root, {}, { files: shippedCode(root) }),
  "data-domains": (root) => dataDomainFindings(root, {}, { files: productCode(root) }),
  "domain-invariants": (root) => invariantFindings(root, {}),
  "api-contracts": (root) => contractFindings(root, {}),
  "shared-sdk": (root) => sharedSdkFindings(root, {}, { files: productCode(root) }),
  "reference-implementations": (root) => referenceFindings(root, {}, { files: productCode(root) })
});

export function repositoryCodebaseFindings(capability, root = ROOT) {
  const find = CODEBASE[capability];
  if (!find) throw new Error(`unknown codebase capability '${capability}'`);
  return [...find(root)];
}
