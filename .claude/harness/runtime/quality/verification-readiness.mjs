// Facts for the verification layer read from project files: the critical
// user journeys the feature map declares and whether each has an end-to-end
// test that exists, a way to start a reproducible test environment, and
// whether every domain invariant is tested with a property-based library
// (many generated inputs, not one example).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathMatches } from "./quality-evaluator.mjs";

const SKIP = new Set([".git", "node_modules", ".foundation"]);

export const GLOB_SCAN_LIMIT = "glob-scan-limit";

function fixedFolder(pattern) {
  const segments = String(pattern).split("/");
  return segments.slice(0, Math.max(0, segments.findIndex((part) => /[*?[{]/.test(part)))).join("/");
}

function scanLimitError(limit, pattern) {
  return Object.assign(new Error(`scan stopped after ${limit} entries before '${pattern}' was answered`), { code: GLOB_SCAN_LIMIT });
}

function entriesOf(directory) {
  try { return readdirSync(directory, { withFileTypes: true }); } catch { return []; }
}

// Every file a glob matches, any extension and any folder but dependencies
// and VCS state, so a glob and the same path written literally agree. The
// walk starts at the pattern's fixed folder; `first` stops at one match.
// Passing the entry limit throws (code glob-scan-limit) instead of returning
// a partial list a caller would read as "no such file".
export function globFiles(root, pattern, { limit = 20000, first = false } = {}) {
  const fixed = fixedFolder(pattern);
  const scan = { pattern, limit, first, seen: 0, found: [] };
  walkGlob(scan, fixed ? join(root, fixed) : root, fixed);
  return scan.found;
}

function walkGlob(scan, directory, relative) {
  for (const entry of entriesOf(directory)) {
    if (scan.first && scan.found.length) return;
    if (++scan.seen > scan.limit) throw scanLimitError(scan.limit, scan.pattern);
    const path = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory() && !SKIP.has(entry.name)) walkGlob(scan, join(directory, entry.name), path);
    else if (entry.isFile() && pathMatches(path, [scan.pattern])) scan.found.push(path);
  }
}

const list = (value) => Array.isArray(value) ? value : [];
const text = (value) => typeof value === "string" ? value.trim() : "";

function pathsExist(root, paths) {
  const named = list(paths).map(text).filter(Boolean);
  if (!named.length) return false;
  return named.every((path) => /[*?]/.test(path) ? globFiles(root, path, { first: true }).length > 0 : existsSync(join(root, path)));
}

// { critical, gaps: [{ id, missing: ["e2e"|"outcomes"] }] } or null without a map.
export function journeyFacts(root, map) {
  if (!map || !Array.isArray(map.features)) return null;
  const critical = map.features.filter((feature) => feature?.journey && feature.journey.critical === true);
  const gaps = critical.map((feature) => ({ id: feature.id,
    missing: [...(list(feature.journey.outcomes).length ? [] : ["outcomes"]),
      ...(pathsExist(root, feature.journey.e2e) ? [] : ["e2e"])] }))
    .filter((row) => row.missing.length);
  return { critical: critical.length, gaps };
}

const ENVIRONMENT_FILES = ["docker-compose.test.yml", "docker-compose.test.yaml", "compose.test.yml", "compose.test.yaml",
  "docker-compose.e2e.yml", "docker-compose.ci.yml", ".devcontainer/devcontainer.json", ".devcontainer.json",
  "supabase/config.toml"];

// A named dev container lives at .devcontainer/<name>/devcontainer.json.
function namedDevcontainer(root) {
  try {
    return readdirSync(join(root, ".devcontainer"), { withFileTypes: true }).find((entry) =>
      entry.isDirectory() && existsSync(join(root, ".devcontainer", entry.name, "devcontainer.json")))?.name || null;
  } catch { return null; }
}
const ENVIRONMENT_DEPENDENCY = /\b(?:testcontainers|@testcontainers\/[\w-]+|org\.testcontainers|github\.com\/testcontainers)\b/;
// A trailing :up or :start names the same script (test:env:up, db:test:start).
const ENVIRONMENT_SCRIPTS = /^(?:test:env|test:up|env:test|db:test|test:db|services:up|e2e:up)(?::(?:up|start))?$/;

// The first way the project starts a reproducible test environment, or null.
export function testEnvironment(root) {
  const file = ENVIRONMENT_FILES.find((name) => existsSync(join(root, name)));
  if (file) return { source: file, kind: "file" };
  const named = namedDevcontainer(root);
  if (named) return { source: `.devcontainer/${named}/devcontainer.json`, kind: "file" };
  let manifest = null;
  try { manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8")); } catch { manifest = null; }
  const script = Object.keys(manifest?.scripts || {}).find((name) => ENVIRONMENT_SCRIPTS.test(name));
  if (script) return { source: `npm run ${script}`, kind: "script" };
  for (const name of ["package.json", "go.mod", "pyproject.toml", "requirements-dev.txt", "pom.xml", "build.gradle", "build.gradle.kts"]) {
    let content = "";
    try { content = readFileSync(join(root, name), "utf8"); } catch { continue; }
    if (ENVIRONMENT_DEPENDENCY.test(content)) return { source: `testcontainers in ${name}`, kind: "dependency" };
  }
  const make = existsSync(join(root, "Makefile")) ? readFileSync(join(root, "Makefile"), "utf8") : "";
  if (/^(?:test-env|test-up|env-test|e2e-up):/m.test(make)) return { source: "Makefile", kind: "make" };
  return null;
}

// Property-based testing libraries across languages.
// Decorators (@given, @Property) start with @, which a leading \b never precedes.
const PROPERTY_LIBRARY = /\b(?:fast-check|fc\.(?:assert|property)|from hypothesis|import hypothesis|pgregory\.net\/rapid|testing\/quick|gopter|jqwik|proptest|quickcheck|PropCheck|StreamData|jsverify|testcheck)\b|@given\(|@Property\b/;

// { invariants, missing: ["domain/id", ...] } or null without invariants.
export function propertyFacts(root, map) {
  const invariants = list(map?.domains).flatMap((domain) => list(domain?.invariants)
    .map((invariant) => ({ id: `${domain.id}/${text(invariant?.id) || "unnamed"}`, tests: invariant?.tests })));
  if (!invariants.length) return null;
  const usesProperties = (path) => {
    const files = /[*?]/.test(path) ? globFiles(root, path) : [path];
    return files.some((file) => {
      try { return PROPERTY_LIBRARY.test(readFileSync(join(root, file), "utf8")); } catch { return false; }
    });
  };
  const missing = invariants.filter((row) => !Array.isArray(row.tests) || !row.tests.map(text).filter(Boolean).some(usesProperties))
    .map((row) => row.id);
  return { invariants: invariants.length, missing };
}
