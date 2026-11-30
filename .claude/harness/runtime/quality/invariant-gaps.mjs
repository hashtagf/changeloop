// Business rules the task's code must keep that no property-based test
// checks yet: the domain invariants of openspec/feature-map.json whose domain
// paths match a file an EDIT or REPAIR hands the agent, at most three, with
// the property library of the workspace's ecosystem. Advisory and read-only:
// it never writes a test, widens scope, or stops the work.
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
import { pathMatches } from "./quality-evaluator.mjs";
import { propertyFacts } from "./verification-readiness.mjs";

export const MAX_INVARIANT_GAPS = 3;

const list = (value) => Array.isArray(value) ? value : [];
const text = (value) => typeof value === "string" ? value.trim() : "";
const slash = (path) => path.split(sep).join("/");
const FEATURE_MAP = "openspec/feature-map.json";

function featureMap(root) {
  const path = join(root, FEATURE_MAP);
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
}

// First ecosystem found wins; `uses` reads the manifest for the library.
const ECOSYSTEMS = Object.freeze([
  { name: "fast-check", manifests: ["package.json"], uses: /"fast-check"\s*:/ },
  { name: "hypothesis", manifests: ["pyproject.toml", "requirements-dev.txt", "requirements.txt", "setup.cfg"],
    // A requirements line, a pyproject array item, or a setup.cfg value; not hypothesis-jsonschema.
    uses: /(?:^|["'\s,=[])hypothesis(?![\w-])/m },
  { name: "pgregory.net/rapid", manifests: ["go.mod"], uses: /pgregory\.net\/rapid|github\.com\/leanovate\/gopter/ },
  { name: "proptest", manifests: ["Cargo.toml"], uses: /^\s*proptest\s*=/m },
  { name: "jqwik", manifests: ["pom.xml", "build.gradle", "build.gradle.kts"], uses: /jqwik/ }
]);

/** @returns {{ name: string, installed: boolean } | null} */
export function propertyLibrary(root) {
  for (const ecosystem of ECOSYSTEMS) {
    const present = ecosystem.manifests.filter((name) => existsSync(join(root, name)));
    if (!present.length) continue;
    const installed = present.some((name) => {
      try { return ecosystem.uses.test(readFileSync(join(root, name), "utf8")); } catch { return false; }
    });
    return { name: ecosystem.name, installed };
  }
  return null;
}

/**
 * @param {{ workspace?: string | null, files?: string[] }} input
 * @returns {{ invariantGaps: any[], invariantGapsStatus?: string }}
 */
export function invariantGaps({ workspace = null, files = [] } = {}) {
  if (!workspace) return { invariantGaps: [] };
  const targets = files.map((file) => slash(isAbsolute(file) ? relative(workspace, file) : file))
    .filter((path) => path && !path.startsWith(".."));
  if (!targets.length) return { invariantGaps: [] };
  try {
    const map = featureMap(workspace);
    const domains = list(map?.domains).filter((domain) => list(domain?.invariants).length &&
      targets.some((path) => pathMatches(path, list(domain?.paths).map(text).filter(Boolean))));
    if (!domains.length) return { invariantGaps: [] };
    const missing = new Set(propertyFacts(workspace, { domains })?.missing || []);
    if (!missing.size) return { invariantGaps: [] };
    const library = propertyLibrary(workspace);
    const gaps = domains.flatMap((domain) => list(domain.invariants).map((invariant) => ({
      invariant: `${domain.id}/${text(invariant?.id) || "unnamed"}`,
      statement: text(invariant?.statement) || null,
      tests: list(invariant?.tests).map(text).filter(Boolean),
      library
    }))).filter((gap) => missing.has(gap.invariant));
    return { invariantGaps: gaps.slice(0, MAX_INVARIANT_GAPS) };
  } catch (error) {
    return { invariantGaps: [], invariantGapsStatus: `unavailable: ${error.message}` };
  }
}

// The envelope's injected context builder with invariant gaps added beside
// whatever `related` returns (relatedFiles, priorFailures, selfCheck).
export function withInvariantGaps(related) {
  return (input) => ({ ...related(input), ...invariantGaps(input) });
}
