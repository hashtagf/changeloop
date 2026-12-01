// Source files nothing imports and nothing runs: code an agent reads, copies,
// and keeps alive although no path reaches it. A file counts as reached when
// another scanned file imports it (a Go package when any file imports it) or
// when it is an entry point: package.json main/bin/exports/scripts, tests,
// root-level and config files, framework convention folders, a declared
// domain API, the provider's or feature map's `entries`, and files that start
// a program themselves. Projects with knip or vulture feed their report
// through the `knip-json` and `vulture-text` adapters instead.
import { existsSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { GRAPH_EXTENSIONS, graphNode, importGraph, languageOf } from "./import-graph.mjs";
import { domainsOf, isTestPath, pathIn, readFeatureMapFile } from "./data-domains.mjs";

const list = (value) => Array.isArray(value) ? value : [];

const CONVENTIONS = Object.freeze(["**/*.config.*", "**/bin/**", "**/cmd/**", "**/scripts/**", "**/migrations/**",
  "**/pages/**", "**/routes/**", "**/app/**/page.*", "**/app/**/layout.*", "**/app/**/route.*",
  "**/main.*", "**/__main__.py", "**/__init__.py", "**/manage.py", "**/wsgi.py", "**/asgi.py", "**/conftest.py",
  "**/*.d.ts", "**/setup.py"]);
// Folders Nuxt imports by name, without an import statement.
const NUXT = Object.freeze(["**/components/**", "**/composables/**", "**/layouts/**", "**/plugins/**",
  "**/middleware/**", "**/server/**", "**/utils/**", "**/stores/**"]);
const STARTS_ITSELF = /^package main\b|static\s+void\s+main\s*\(|\bfun\s+main\s*\(|if\s+__name__\s*==\s*["']__main__["']|@(RestController|Controller|Component|Service|Configuration|Repository|Entity|SpringBootApplication)\b/m;

function packageEntries(root) {
  let manifest;
  try { manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8")); } catch { return []; }
  const strings = [];
  const collect = (value) => {
    if (typeof value === "string") strings.push(value);
    else if (value && typeof value === "object") Object.values(value).forEach(collect);
  };
  collect([manifest.main, manifest.module, manifest.browser, manifest.types, manifest.bin, manifest.exports]);
  for (const script of Object.values(manifest.scripts || {}))
    strings.push(...String(script).split(/\s+/).filter((token) => /\.[cm]?[jt]sx?$/.test(token)));
  return strings.map((path) => posix.normalize(path.replace(/^\.\//, "")));
}

/** @param {string} root @param {Record<string, any>} [provider] @param {{ files?: string[], map?: any }} [options] */
export function deadCodeFindings(root, provider = {}, { files, map } = {}) {
  const featureMap = map === undefined ? readFeatureMapFile(root) : map;
  const graph = importGraph(root, provider, { files });
  const reached = new Set();
  for (const row of graph.imports) if (row.target && row.target !== row.file) reached.add(graphNode(row.target));
  const entries = [...CONVENTIONS, ...list(provider.entries), ...list(featureMap?.entries),
    ...list(featureMap?.features).flatMap((feature) => list(feature?.entries)),
    ...domainsOf(featureMap).flatMap((domain) => list(domain.api)),
    ...(["nuxt.config.ts", "nuxt.config.js"].some((name) => existsSync(join(root, name))) ? NUXT : [])];
  const manifest = new Set(packageEntries(root));
  const entry = (path) => !path.includes("/") || isTestPath(path) || manifest.has(path) || pathIn(path, entries);
  const findings = [];
  for (const path of graph.files) {
    if (reached.has(graphNode(path)) || entry(path)) continue;
    let text = "";
    try { text = readFileSync(join(root, path), "utf8"); } catch { continue; }
    if (STARTS_ITSELF.test(text)) continue;
    findings.push({ path, rule: "dead/file",
      message: "no file imports this and it is not an entry point; delete it, or list it in entries if a tool loads it" });
  }
  return Object.assign(findings, { measured: graph.files.filter((path) => languageOf(path)).length });
}

export const DEAD_CODE_EXTENSIONS = GRAPH_EXTENSIONS;

// `knip --reporter json`: { files: [...], issues: [{ file, exports: [{ name, line }], types, dependencies, ... }] }.
export function parseKnipJson(source) {
  const report = JSON.parse(source || "{}");
  const findings = list(report.files).map((path) => ({ path, rule: "dead/file", message: "unused file (knip)" }));
  const kinds = { exports: "export", nsExports: "export", types: "type", nsTypes: "type", dependencies: "dependency",
    devDependencies: "dependency", optionalPeerDependencies: "dependency", unlisted: "unlisted", binaries: "binary",
    duplicates: "duplicate" };
  for (const issue of list(report.issues)) for (const [key, kind] of Object.entries(kinds))
    for (const item of list(issue[key])) {
      const name = item?.name || (Array.isArray(item) ? item.map((row) => row?.name).join("|") : "unknown");
      findings.push({ path: issue.file, rule: `dead/${kind}/${name}`, ...(item?.line ? { line: item.line } : {}),
        message: `unused ${kind} ${name} (knip)` });
    }
  return findings;
}

// `vulture .`: path.py:12: unused function 'name' (60% confidence)
export function parseVultureText(source) {
  const findings = [];
  for (const line of String(source || "").split(/\r?\n/)) {
    const match = line.match(/^(.+?\.py):(\d+): (unused [\w ]+?|unreachable code)(?: '([^']+)')?(?: \(\d+% confidence[^)]*\))?$/);
    if (match) findings.push({ path: match[1].replace(/^\.\//, ""), line: Number(match[2]),
      rule: `dead/${match[3].replace(/^unused /, "").replace(/\s+/g, "-")}${match[4] ? `/${match[4]}` : ""}`,
      message: `${match[3]}${match[4] ? ` '${match[4]}'` : ""} (vulture)` });
  }
  return findings;
}
