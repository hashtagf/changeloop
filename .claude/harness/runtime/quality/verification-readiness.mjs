// Facts for the verification layer read from project files: the critical
// user journeys the feature map declares and whether each has an end-to-end
// test that exists, a way to start a reproducible test environment, and
// whether every domain invariant is tested with a property-based library
// (many generated inputs, not one example).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathMatches } from "./quality-evaluator.mjs";

const SKIP = new Set([".git", "node_modules", ".foundation"]);

// Every file a glob matches, any extension and any folder but dependencies
// and VCS state, so a glob and the same path written literally agree.
export function globFiles(root, pattern, limit = 20000) {
  const found = [];
  let seen = 0;
  const walk = (directory, relative) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (++seen > limit) return;
      const path = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) { if (!SKIP.has(entry.name)) walk(join(directory, entry.name), path); }
      else if (entry.isFile() && pathMatches(path, [pattern])) found.push(path);
    }
  };
  try { walk(root, ""); } catch { return found; }
  return found;
}

const list = (value) => Array.isArray(value) ? value : [];
const text = (value) => typeof value === "string" ? value.trim() : "";

function pathsExist(root, paths) {
  const named = list(paths).map(text).filter(Boolean);
  if (!named.length) return false;
  return named.every((path) => /[*?]/.test(path) ? globFiles(root, path).length > 0 : existsSync(join(root, path)));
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
  "docker-compose.e2e.yml", "docker-compose.ci.yml", ".devcontainer/devcontainer.json", ".devcontainer.json"];

// A named dev container lives at .devcontainer/<name>/devcontainer.json.
function namedDevcontainer(root) {
  try {
    return readdirSync(join(root, ".devcontainer"), { withFileTypes: true }).find((entry) =>
      entry.isDirectory() && existsSync(join(root, ".devcontainer", entry.name, "devcontainer.json")))?.name || null;
  } catch { return null; }
}
const ENVIRONMENT_DEPENDENCY = /\b(?:testcontainers|@testcontainers\/[\w-]+|org\.testcontainers|github\.com\/testcontainers)\b/;
const ENVIRONMENT_SCRIPTS = /^(?:test:env|test:up|env:test|db:test|test:db|services:up|e2e:up)$/;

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
