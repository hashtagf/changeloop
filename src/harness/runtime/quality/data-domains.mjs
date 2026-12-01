// Data domains declared in the project's feature map (openspec/feature-map.json
// `domains`): each owns its data (tables, collections, files) and its code,
// and other code reaches it only through its API. The lane reports an import
// of a domain's internals from outside it (`domain/private-import`) and code
// outside a domain that names data the domain owns (`domain/foreign-data`).
// The quality domain reads the map's JSON itself; the workflow validator owns
// its schema issues (duplicate owners, unknown fields).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathMatches } from "./quality-evaluator.mjs";
import { CODE_EXTENSIONS } from "./code-health-findings.mjs";
import { TEST_PATH, importGraph } from "./import-graph.mjs";
import { sourceFiles } from "./source-scan.mjs";

export const FEATURE_MAP_FILE = "openspec/feature-map.json";

const list = (value) => Array.isArray(value) ? value : [];

export function readFeatureMapFile(root) {
  const path = join(root, FEATURE_MAP_FILE);
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8"));
}

// A literal directory entry ("src/orders") covers what is under it.
export function pathIn(path, patterns) {
  return list(patterns).some((pattern) => typeof pattern === "string" && pattern &&
    (pathMatches(path, [pattern]) || (!/[*?]/.test(pattern) && path.startsWith(`${pattern.replace(/\/$/, "")}/`))));
}

export function domainsOf(map) {
  return list(map?.domains).filter((domain) => domain && typeof domain.id === "string");
}

export const isTestPath = (path) => TEST_PATH.test(path);

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// A data name is used where it appears inside a string literal (SQL, a
// collection or table name) or as a property (`db.orders`); `match` overrides
// it with the project's own regular expression.
function dataPattern(entry) {
  const row = typeof entry === "string" ? { name: entry } : entry || {};
  if (row.match) return { name: row.name || row.match, pattern: new RegExp(row.match) };
  if (!row.name) return null;
  const name = escapeRegex(row.name);
  return { name: row.name,
    pattern: new RegExp(`(["'\`])[^"'\`\\n]*\\b${name}\\b[^"'\`\\n]*\\1|\\.\\s*${name}\\b`) };
}

// Import lines name modules, not data: `import x from '../orders'` is wiring.
const WIRING = /^\s*(?:import\b|export\s[^;]*\bfrom\s+["']|from\s+\S+\s+import\b|package\s|use\s|#include\b)|\b(?:require(?:_relative)?|import)\s*\(\s*["'][^"']*["']\s*\)/;

/** @param {string} root @param {Record<string, any>} [provider] @param {{ files?: string[], map?: any }} [options] */
export function dataDomainFindings(root, provider = {}, { files, map } = {}) {
  const featureMap = map === undefined ? readFeatureMapFile(root) : map;
  const domains = domainsOf(featureMap);
  const scanned = files || sourceFiles(root, provider, CODE_EXTENSIONS);
  const graph = importGraph(root, provider, { files: scanned });
  const findings = [];
  const ownerOf = (path) => domains.find((domain) => pathIn(path, domain.paths)) || null;
  for (const row of graph.imports) {
    if (!row.target || isTestPath(row.file)) continue;
    const target = ownerOf(row.target);
    if (!target || !list(target.api).length || pathIn(row.file, target.paths) || pathIn(row.target, target.api)) continue;
    findings.push({ path: row.file, rule: "domain/private-import", line: row.line,
      message: `imports ${row.target}, inside domain '${target.id}'; go through its API (${list(target.api).join(", ")})` });
  }
  const owned = domains.flatMap((domain) => list(domain.data).map(dataPattern).filter(Boolean)
    .map((data) => ({ domain, ...data })));
  if (owned.length) for (const path of scanned) {
    if (isTestPath(path)) continue;
    let text;
    try { text = readFileSync(join(root, path), "utf8"); } catch { continue; }
    for (const { domain, name, pattern } of owned) {
      if (pathIn(path, domain.paths)) continue;
      const index = text.split("\n").findIndex((line) => !WIRING.test(line) && pattern.test(line));
      if (index >= 0) findings.push({ path, rule: "domain/foreign-data", line: index + 1,
        message: `uses '${name}', data owned by domain '${domain.id}'; call its API instead of reading or writing it here` });
    }
  }
  return Object.assign(findings, { measured: graph.measured });
}
