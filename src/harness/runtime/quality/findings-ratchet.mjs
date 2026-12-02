// Findings ratchet for consumer projects: lint, type-check, file-size,
// module-boundary, stopgap-comment, duplication, and nesting findings are recorded
// per file and rule. Existing findings
// become a baseline that may only shrink; a new finding, a grown file, or a
// new boundary violation fails. The same rule Change Loop applies to its own
// harness, offered to the projects that install it.
import { readFileSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, join, posix, relative } from "node:path";
import { configDigest } from "./quality-protocol.mjs";
import { pathMatches } from "./quality-evaluator.mjs";
import { SOURCE_EXTENSIONS, lineCount, slash, sourceFiles } from "./source-scan.mjs";
import { CODE_EXTENSIONS, duplicationFindings, nestingDepthFindings, workaroundCommentFindings } from "./code-health-findings.mjs";
import { GRAPH_EXTENSIONS, TEST_PATH, importCycleFindings, importGraph, languageOf } from "./import-graph.mjs";
import { layerFindings, validateLayers } from "./architecture-layers.mjs";
import { cognitiveComplexityFindings, functionSizeFindings, parseEslintFunctionJson } from "./function-metrics.mjs";
import { dataDomainFindings } from "./data-domains.mjs";
import { contractFindings, invariantFindings } from "./domain-declarations.mjs";
import { featureOwnershipFindings } from "./feature-ownership.mjs";
import { deadCodeFindings, parseKnipJson, parseVultureText } from "./dead-code.mjs";
import { referenceFindings } from "./reference-implementations.mjs";
import { sharedSdkFindings } from "./shared-sdk.mjs";
import { parseGitleaksJson, secretScanFindings } from "./secret-scan.mjs";
import {
  parseBanditJson, parseFormatList, parseGosecJson, parseGovulncheckJson, parseNpmAuditJson, parseOasdiffJson,
  parseOsvJson, parsePipAuditJson, parseSemgrepJson
} from "./static-adapters.mjs";

export const FINDINGS_PROTOCOL = "foundation-findings-v1";
// The codebase layer's lanes, from data domains down to functions.
export const CODEBASE_CAPABILITIES = Object.freeze(["data-domains", "domain-invariants", "api-contracts",
  "import-cycles", "shared-sdk", "feature-ownership", "dead-code", "reference-implementations",
  "function-size", "cognitive-complexity"]);
// The static layer's lanes beyond lint and types.
export const STATIC_CAPABILITIES = Object.freeze(["formatting", "secret-scan", "dependency-vulnerabilities",
  "security-scan", "api-compatibility"]);
export const FINDINGS_CAPABILITIES = new Set(["lint", "type-check", "file-size", "module-boundaries",
  "workaround-comments", "duplication", "nesting-depth", ...CODEBASE_CAPABILITIES, ...STATIC_CAPABILITIES]);
export const FINDINGS_ADAPTER_VERSION = "1";
export const DEFAULT_FILE_SIZE_CEILING = 1000;

function tool(provider, adapter) {
  // Settings added after a lane's first release join the digest only when
  // set, so an existing baseline keeps comparing.
  const later = Object.fromEntries(["extensions", "window", "maxDepth", "aliases", "maxLines", "maxComplexity",
    "entries", "ignore", "contractRoots", "layers"]
    .filter((key) => provider[key] !== undefined).map((key) => [key, provider[key]]));
  return {
    name: provider.tool?.name || adapter,
    version: String(provider.tool?.version || "unknown"),
    adapterVersion: FINDINGS_ADAPTER_VERSION,
    configDigest: configDigest({ adapter, inputs: provider.inputs || null, include: provider.include || null,
      exclude: provider.exclude || null, ceiling: provider.ceiling || null, modules: provider.modules || null,
      allow: provider.allow || null, tool: provider.tool || null, ...later,
      // file-size once scanned only JavaScript and TypeScript; a baseline from
      // then no longer compares, so the lane asks for a new one instead of
      // failing on files it never measured.
      ...(adapter === "file-size" && provider.extensions === undefined ? { scope: "code-v2" } : {}),
      // Duplication once matched only identical lines (Type-1); renamed copies
      // (Type-2) add findings, so an older baseline asks to be recorded again.
      ...(adapter === "duplication" ? { clones: "type-2" } : {}),
      // A cycle once keyed on its members only; it now keys on its internal
      // imports too, so an older baseline asks to be recorded again.
      ...(adapter === "import-cycles" ? { cycles: "internal-imports" } : {}) })
  };
}

export function normalizeFindingsReport(report) {
  if (!report || typeof report !== "object" || !Array.isArray(report.findings))
    throw new Error(`${FINDINGS_PROTOCOL} requires a findings array`);
  const findings = report.findings.map((finding, index) => {
    const path = slash(finding?.path);
    const rule = String(finding?.rule || "").trim();
    if (!path || !rule) throw new Error(`finding ${index} requires path and rule`);
    const row = { path, rule };
    if (Number.isFinite(Number(finding.line)) && Number(finding.line) > 0) row.line = Number(finding.line);
    if (finding.message) row.message = String(finding.message).slice(0, 300);
    if (finding.value !== undefined) {
      if (!Number.isFinite(Number(finding.value))) throw new Error(`finding ${index} value must be numeric`);
      row.value = Number(finding.value);
    }
    return row;
  }).sort((left, right) => left.path.localeCompare(right.path) || left.rule.localeCompare(right.rule) ||
    (left.line || 0) - (right.line || 0));
  return {
    protocol: FINDINGS_PROTOCOL,
    repository: report.repository || null,
    repositoryCommit: report.repositoryCommit || null,
    workspaceDigest: report.workspaceDigest || null,
    language: report.language || "any",
    tool: report.tool || { name: "unknown", version: "unknown", adapterVersion: FINDINGS_ADAPTER_VERSION, configDigest: null },
    // How many files the lane could read; 0 means its languages are absent
    // and readiness shows the lane unmeasured, not clean.
    ...(Number.isInteger(report.scanned) ? { scanned: report.scanned } : {}),
    findings
  };
}

// A tool's absolute path as a repository path. Tools report the resolved
// path (macOS /tmp is /private/tmp), so the repository's real path counts too.
function repositoryRelative(repositoryPath, file) {
  const path = String(file || "");
  if (!isAbsolute(path)) return slash(path);
  let real = repositoryPath;
  try { real = realpathSync(repositoryPath); } catch (error) { if (error?.code !== "ENOENT") throw error; }
  const inside = [repositoryPath, real].map((base) => relative(base, path)).find((value) => !value.startsWith(".."));
  return slash(inside ?? relative(repositoryPath, path));
}

// ESLint `-f json`: [{ filePath, messages: [{ ruleId, line, message, severity }] }].
export function parseEslintJson(source, repositoryPath) {
  const files = JSON.parse(source);
  if (!Array.isArray(files)) throw new Error("ESLint JSON report must be an array");
  return files.flatMap((file) => (file.messages || []).map((message) => ({
    path: repositoryRelative(repositoryPath, file.filePath),
    rule: message.ruleId ? `eslint/${message.ruleId}` : (message.fatal ? "eslint/parse-error" : "eslint/unknown"),
    line: message.line,
    message: message.message
  })));
}

// `tsc --noEmit --pretty false`: path(line,col): error TSxxxx: message
export function parseTscText(source) {
  const findings = [];
  for (const line of String(source).split(/\r?\n/)) {
    const match = line.match(/^(.+?)\((\d+),\d+\): error (TS\d+): (.*)$/);
    if (match) findings.push({ path: slash(match[1]), rule: `types/${match[3]}`, line: Number(match[2]), message: match[4] });
  }
  return findings;
}

// Ruff `check --output-format json`: [{ filename, code, location: { row }, message }].
export function parseRuffJson(source, repositoryPath) {
  const rows = JSON.parse(source || "[]");
  if (!Array.isArray(rows)) throw new Error("Ruff JSON report must be an array");
  return rows.map((row) => ({
    path: repositoryRelative(repositoryPath, row.filename),
    rule: row.code ? `ruff/${row.code}` : "ruff/syntax-error",
    line: row.location?.row,
    message: row.message
  }));
}

// mypy text: path:line[:col]: error: message  [code]
export function parseMypyText(source) {
  const findings = [];
  for (const line of String(source).split(/\r?\n/)) {
    const match = line.match(/^(.+?):(\d+)(?::\d+)?: error: (.*?)(?:\s+\[([a-z0-9-]+)\])?$/);
    if (match) findings.push({ path: slash(match[1]), rule: `types/mypy-${match[4] || "error"}`,
      line: Number(match[2]), message: match[3] });
  }
  return findings;
}

// golangci-lint JSON (v1 `--out-format json`, v2 `--output.json.path stdout`):
// { Issues: [{ FromLinter, Text, Pos: { Filename, Line } }] }.
export function parseGolangciJson(source) {
  const text = String(source || "").trim();
  const report = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1) || "{}");
  return (report.Issues || []).map((issue) => ({
    path: slash(issue.Pos?.Filename), rule: `golangci/${issue.FromLinter || "unknown"}`,
    line: issue.Pos?.Line, message: issue.Text
  }));
}

// `go vet ./... 2>&1`: path.go:line:col: message, after `# package` headers.
export function parseGoVetText(source) {
  const findings = [];
  for (const line of String(source).split(/\r?\n/)) {
    const match = line.match(/^(?:vet: )?(.+?\.go):(\d+)(?::\d+)?: (.*)$/);
    if (match) findings.push({ path: slash(match[1]), rule: "types/go-vet", line: Number(match[2]), message: match[3] });
  }
  return findings;
}

// Files longer than the ceiling become `file-size` findings carrying their
// line count, so a tracked large file may shrink but never grow.
export function fileSizeFindings(root, provider, policyCeiling = DEFAULT_FILE_SIZE_CEILING) {
  const ceiling = Number(provider.ceiling || policyCeiling);
  if (!Number.isInteger(ceiling) || ceiling < 1) throw new Error("file-size ceiling must be a positive integer");
  return sourceFiles(root, provider, CODE_EXTENSIONS).flatMap((path) => {
    const lines = lineCount(readFileSync(join(root, path), "utf8"));
    return lines > ceiling ? [{ path, rule: "file-size", value: lines,
      message: `${lines} lines exceeds the ${ceiling}-line ceiling; split it into focused modules` }] : [];
  });
}

const IMPORT_PATTERNS = [
  /(?:^|[^\w$.])(?:import|export)\s+(?:[^'"`;]*?\s+from\s+)?["']([^"']+)["']/g,
  /\b(?:import|require)\s*\(\s*["']([^"']+)["']\s*\)/g
];

// `aliases` maps an import prefix to a repository path, as tsconfig `paths`
// or a bundler alias does: { "~/": "src/" } reads `~/api/x` as `src/api/x`.
// A key without a trailing slash is a workspace package name: `@acme/core`
// reads as that package's entry and `@acme/core/x` as a path inside it.
function aliasTarget(aliases, specifier) {
  for (const key of Object.keys(aliases).sort((left, right) => right.length - left.length)) {
    if (key.endsWith("/") ? specifier.startsWith(key) : specifier === key || specifier.startsWith(`${key}/`)) {
      const rest = specifier.slice(key.length).replace(/^\//, "");
      return posix.join(aliases[key], rest || (key.endsWith("/") ? "" : "index"));
    }
  }
  return null;
}

function resolveImport(root, from, specifier, aliases = {}) {
  const aliased = aliasTarget(aliases, specifier);
  if (!specifier.startsWith(".") && aliased === null) return null;
  const base = aliased !== null ? posix.normalize(aliased)
    : posix.normalize(posix.join(posix.dirname(from), specifier));
  if (base.startsWith("..")) return null;
  const candidates = [base, ...SOURCE_EXTENSIONS.map((ext) => `${base}${ext}`),
    ...SOURCE_EXTENSIONS.map((ext) => `${base}/index${ext}`)];
  for (const candidate of candidates) {
    try { if (statSync(join(root, candidate)).isFile()) return candidate; }
    catch (error) { if (error?.code !== "ENOENT" && error?.code !== "ENOTDIR") throw error; }
  }
  return base;
}

export function validateModuleBoundaries(provider) {
  const modules = provider.modules;
  if (provider.layers !== undefined) validateLayers(provider.layers);
  if (provider.layers === undefined && (!Array.isArray(modules) || !modules.length))
    throw new Error("module-boundaries requires modules: [{ name, paths: [glob] }] or layers");
  const names = new Set();
  for (const module of modules || []) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(module?.name || "")) throw new Error("module name must be kebab-case");
    if (names.has(module.name)) throw new Error(`duplicate module '${module.name}'`);
    names.add(module.name);
    if (!Array.isArray(module.paths) || !module.paths.length || module.paths.some((path) => typeof path !== "string" || !path))
      throw new Error(`module '${module.name}' requires paths`);
  }
  const allow = provider.allow || {};
  for (const [from, targets] of Object.entries(allow)) {
    if (!names.has(from)) throw new Error(`allow names unknown module '${from}'`);
    if (!Array.isArray(targets) || targets.some((target) => !names.has(target)))
      throw new Error(`allow.${from} must list declared modules`);
  }
  const aliases = provider.aliases || {};
  if (typeof aliases !== "object" || Array.isArray(aliases) || Object.entries(aliases)
    .some(([prefix, target]) => !prefix || typeof target !== "string" || target.startsWith("..") || target.startsWith("/")))
    throw new Error("module-boundaries aliases map an import prefix to a repository path");
  return { modules: modules || [], allow, aliases };
}

// Import rows { path, line, specifier, target } for the files the lane judges.
// JavaScript and TypeScript keep the relative/alias scan (an import of a file
// that does not exist still names a path); every other language the import
// graph reads (Go, Python, JVM, PHP, Ruby) resolves through it. Non-JS files
// are read only when the lane opts in with `layers` or non-JS `extensions`.
function boundaryImports(root, provider, aliases) {
  const wide = provider.layers !== undefined ? GRAPH_EXTENSIONS : SOURCE_EXTENSIONS;
  const judged = sourceFiles(root, provider, wide);
  const legacy = (path) => !languageOf(path) || languageOf(path) === "js";
  const edges = [];
  for (const path of judged.filter(legacy)) {
    const source = readFileSync(join(root, path), "utf8");
    for (const pattern of IMPORT_PATTERNS) for (const match of source.matchAll(pattern)) {
      // The pattern starts with the character before `import`; count from the keyword.
      const line = source.slice(0, match.index + match[0].search(/import|export|require/)).split("\n").length;
      edges.push({ path, line, specifier: match[1], target: resolveImport(root, path, match[1], aliases), legacy: true });
    }
  }
  const others = judged.filter((path) => !legacy(path) && !TEST_PATH.test(path));
  if (others.length) {
    // Resolve against every readable file, not only the judged ones.
    const everything = sourceFiles(root, { extensions: provider.extensions }, GRAPH_EXTENSIONS)
      .filter((path) => !TEST_PATH.test(path));
    const wanted = new Set(others);
    for (const row of importGraph(root, { aliases }, { files: everything }).imports)
      if (wanted.has(row.file)) edges.push({ path: row.file, line: row.line, specifier: row.specifier, target: row.target });
  }
  return edges;
}

// A relative import from one declared module into another that its `allow`
// list does not name is a `boundary/<from>-><to>` finding on the importing
// line. Files outside every module and imports that leave the repository are
// not judged. With `layers`, the layer rules of architecture-layers.mjs judge
// the same imports in every language the import graph reads.
export function moduleBoundaryFindings(root, provider) {
  const { modules, allow, aliases } = validateModuleBoundaries(provider);
  const moduleOf = (path) => modules.find((module) => pathMatches(path, module.paths))?.name || null;
  const edges = boundaryImports(root, provider, aliases);
  const findings = [];
  const seen = new Set();
  for (const edge of edges) {
    const from = moduleOf(edge.path);
    const target = edge.target;
    const to = from && target ? moduleOf(target) : null;
    if (!to || to === from || (allow[from] || []).includes(to)) continue;
    const key = `${edge.path}\0${edge.line}\0${edge.specifier}`;
    if (seen.has(key)) continue;
    seen.add(key);
    findings.push({ path: edge.path, rule: `boundary/${from}->${to}`, line: edge.line,
      message: `${from} must not import ${to} (${edge.specifier}); move the shared code into a module both may import or add ${to} to allow.${from}` });
  }
  if (provider.layers !== undefined) findings.push(...layerFindings(edges, provider.layers));
  return findings;
}

// The repository's built-in module-boundaries provider from the quality
// config at the repository or an enclosing control root, or null.
function boundaryLane(repository) {
  for (let directory = repository.path, depth = 0; depth < 4; directory = join(directory, ".."), depth += 1) {
    let config;
    try { config = JSON.parse(readFileSync(join(directory, "quality", "foundation-quality.json"), "utf8")); }
    catch { continue; }
    const providers = (config.repositories || []).find((row) => row.id === repository.id)?.providers || {};
    const lane = Object.entries(providers).find(([key, value]) => (key === "module-boundaries" ||
      key.startsWith("module-boundaries:")) && value?.adapter === "module-boundaries" && (Array.isArray(value.modules) || value.layers))?.[1];
    return lane || null;
  }
  return null;
}

function report(adapter, provider, findings, identity) {
  const { repository, repositoryCommit = null, workspaceDigest = null } = identity;
  return normalizeFindingsReport({ repository: repository.id, repositoryCommit, workspaceDigest,
    tool: tool(provider, adapter), findings,
    ...(Number.isInteger(findings.measured) ? { scanned: findings.measured } : {}) });
}

// A built-in lane that scans the repository itself: no input, no tool.
const scan = (capability, find) => ({ capability, inputs: [],
  run: ({ repository, provider, ...identity }) =>
    report(capability, provider, find(repository.path, provider), { repository, ...identity }) });

// A lane that reads a tool's report from a file or the command's stdout.
const parsed = (adapter, capability, parse) => ({ capability, inputs: ["report"],
  run: ({ repository, provider, inputs, ...identity }) =>
    report(adapter, provider, parse(inputs.report, repository.path), { repository, ...identity }) });

export const FINDINGS_ADAPTERS = Object.freeze({
  "eslint-json": { capability: "lint", inputs: ["report"],
    run: ({ repository, provider, inputs, ...identity }) =>
      report("eslint-json", provider, parseEslintJson(inputs.report, repository.path), { repository, ...identity }) },
  "tsc-text": { capability: "type-check", inputs: ["report"],
    run: ({ repository, provider, inputs, ...identity }) =>
      report("tsc-text", provider, parseTscText(inputs.report), { repository, ...identity }) },
  "ruff-json": { capability: "lint", inputs: ["report"],
    run: ({ repository, provider, inputs, ...identity }) =>
      report("ruff-json", provider, parseRuffJson(inputs.report, repository.path), { repository, ...identity }) },
  "golangci-json": { capability: "lint", inputs: ["report"],
    run: ({ repository, provider, inputs, ...identity }) =>
      report("golangci-json", provider, parseGolangciJson(inputs.report), { repository, ...identity }) },
  "mypy-text": { capability: "type-check", inputs: ["report"],
    run: ({ repository, provider, inputs, ...identity }) =>
      report("mypy-text", provider, parseMypyText(inputs.report), { repository, ...identity }) },
  "go-vet-text": { capability: "type-check", inputs: ["report"],
    run: ({ repository, provider, inputs, ...identity }) =>
      report("go-vet-text", provider, parseGoVetText(inputs.report), { repository, ...identity }) },
  "generic-findings-json": { capability: null, inputs: ["report"],
    run: ({ repository, provider, inputs, ...identity }) =>
      report("generic-findings-json", provider, JSON.parse(inputs.report).findings || [], { repository, ...identity }) },
  "file-size": { capability: "file-size", inputs: [],
    run: ({ repository, provider, policy, ...identity }) =>
      report("file-size", provider, fileSizeFindings(repository.path, provider,
        policy?.findings?.fileSizeCeiling), { repository, ...identity }) },
  "module-boundaries": { capability: "module-boundaries", inputs: [],
    run: ({ repository, provider, ...identity }) =>
      report("module-boundaries", provider, moduleBoundaryFindings(repository.path, provider), { repository, ...identity }) },
  "workaround-comments": { capability: "workaround-comments", inputs: [],
    run: ({ repository, provider, ...identity }) =>
      report("workaround-comments", provider, workaroundCommentFindings(repository.path, provider), { repository, ...identity }) },
  "duplication": { capability: "duplication", inputs: [],
    run: ({ repository, provider, ...identity }) =>
      report("duplication", provider, duplicationFindings(repository.path, provider), { repository, ...identity }) },
  "nesting-depth": { capability: "nesting-depth", inputs: [],
    run: ({ repository, provider, ...identity }) =>
      report("nesting-depth", provider, nestingDepthFindings(repository.path, provider), { repository, ...identity }) },
  "data-domains": scan("data-domains", dataDomainFindings),
  "domain-invariants": scan("domain-invariants", invariantFindings),
  "api-contracts": scan("api-contracts", contractFindings),
  "import-cycles": scan("import-cycles", importCycleFindings),
  "shared-sdk": scan("shared-sdk", sharedSdkFindings),
  "feature-ownership": scan("feature-ownership", featureOwnershipFindings),
  "dead-code": scan("dead-code", deadCodeFindings),
  // A reference must also respect the module boundaries: the lane's own
  // `modules`, else the repository's built-in module-boundaries lane.
  "reference-implementations": { capability: "reference-implementations", inputs: [],
    run: ({ repository, provider, ...identity }) => {
      const boundaries = provider.modules ? provider : boundaryLane(repository);
      return report("reference-implementations", provider, referenceFindings(repository.path, provider,
        { boundaries: boundaries ? moduleBoundaryFindings(repository.path, boundaries) : [] }), { repository, ...identity });
    } },
  "function-size": scan("function-size", functionSizeFindings),
  "cognitive-complexity": scan("cognitive-complexity", cognitiveComplexityFindings),
  "knip-json": parsed("knip-json", "dead-code", (source) => parseKnipJson(source)),
  "vulture-text": parsed("vulture-text", "dead-code", (source) => parseVultureText(source)),
  "eslint-complexity-json": parsed("eslint-complexity-json", "cognitive-complexity",
    (source, path) => parseEslintFunctionJson(source, (file) => repositoryRelative(path, file))),
  "secret-scan": scan("secret-scan", secretScanFindings),
  "gitleaks-json": parsed("gitleaks-json", "secret-scan", (source) => parseGitleaksJson(source)),
  "npm-audit-json": parsed("npm-audit-json", "dependency-vulnerabilities", (source) => parseNpmAuditJson(source)),
  "osv-json": parsed("osv-json", "dependency-vulnerabilities", (source) => parseOsvJson(source)),
  "govulncheck-json": parsed("govulncheck-json", "dependency-vulnerabilities", (source) => parseGovulncheckJson(source)),
  "pip-audit-json": parsed("pip-audit-json", "dependency-vulnerabilities", (source) => parsePipAuditJson(source)),
  "semgrep-json": parsed("semgrep-json", "security-scan", (source) => parseSemgrepJson(source)),
  "gosec-json": parsed("gosec-json", "security-scan", (source) => parseGosecJson(source)),
  "bandit-json": parsed("bandit-json", "security-scan", (source) => parseBanditJson(source)),
  "format-list": parsed("format-list", "formatting", (source) => parseFormatList(source)),
  "oasdiff-json": parsed("oasdiff-json", "api-compatibility", (source) => parseOasdiffJson(source))
});

function counts(findings) {
  const result = new Map();
  for (const finding of findings) {
    const key = `${finding.path}\0${finding.rule}`;
    const row = result.get(key) || { path: finding.path, rule: finding.rule, count: 0, value: null, lines: [] };
    row.count += 1;
    if (finding.value !== undefined) row.value = Math.max(row.value ?? 0, finding.value);
    if (finding.line) row.lines.push(finding.line);
    result.set(key, row);
  }
  return result;
}

function compatible(current, baseline) {
  return baseline?.repository === current.repository &&
    baseline?.tool?.name === current.tool?.name &&
    baseline?.tool?.adapterVersion === current.tool?.adapterVersion &&
    baseline?.tool?.configDigest === current.tool?.configDigest;
}

// Growth fails; shrinkage is reported so `quality baseline --write` can lower
// the baseline. Without a compatible baseline the lane passes with reduced
// assurance and says how to start the ratchet: adopting a ratchet must not
// fail every existing finding at once.
export function evaluateFindingsRatchet({ current, baseline = null }) {
  const currentCounts = counts(current.findings);
  if (!baseline || !compatible(current, baseline)) return {
    status: "pass",
    assurance: "reduced",
    baselineAvailable: Boolean(baseline),
    baselineCompatible: false,
    reason: baseline
      ? "findings baseline tool or configuration changed; rerun and update it with 'cloop quality baseline --write'"
      : "no findings baseline yet; record one with 'cloop quality baseline --write' to start the ratchet",
    regressions: [], improvements: [],
    summary: { findings: current.findings.length, regressions: 0, improvements: 0 }
  };
  const baseCounts = counts(baseline.findings || []);
  const regressions = [];
  const improvements = [];
  for (const [key, row] of currentCounts) {
    const base = baseCounts.get(key);
    if (row.value !== null) {
      if (!base || row.value > (base.value ?? 0))
        regressions.push({ path: row.path, rule: row.rule, baseline: base?.value ?? null, current: row.value,
          message: base ? `grew from ${base.value} to ${row.value}` : `new: ${row.value}` });
      else if (row.value < base.value) improvements.push({ path: row.path, rule: row.rule, baseline: base.value, current: row.value });
    } else if (!base || row.count > base.count) {
      regressions.push({ path: row.path, rule: row.rule, baseline: base?.count || 0, current: row.count, lines: row.lines });
    } else if (row.count < base.count) {
      improvements.push({ path: row.path, rule: row.rule, baseline: base.count, current: row.count });
    }
  }
  for (const [key, base] of baseCounts)
    if (!currentCounts.has(key)) improvements.push({ path: base.path, rule: base.rule,
      baseline: base.value ?? base.count, current: base.value === null ? 0 : null });
  return {
    status: regressions.length ? "fail" : "pass",
    assurance: "full",
    baselineAvailable: true,
    baselineCompatible: true,
    reason: regressions.length ? "new findings over the baseline; fix them rather than raising the baseline" : null,
    regressions, improvements,
    summary: { findings: current.findings.length, regressions: regressions.length, improvements: improvements.length }
  };
}
