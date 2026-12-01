// What a data domain promises in the feature map, checked against files:
// each business invariant ("balance never negative") names the tests that
// enforce it, and each domain with an API names the contract other code
// relies on (OpenAPI, proto, JSON Schema, GraphQL, or an exported types
// file). A rule kept only in prose is a rule an agent can break.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { FEATURE_MAP_FILE, domainsOf, pathIn, readFeatureMapFile } from "./data-domains.mjs";
import { CODE_EXTENSIONS } from "./code-health-findings.mjs";
import { sourceFiles } from "./source-scan.mjs";

// A literal test path must exist; a glob must match at least one file.
function testExists(root, test) {
  if (!/[*?]/.test(test)) return existsSync(join(root, test));
  try { return sourceFiles(root, { include: [test] }, [...CODE_EXTENSIONS, ".feature", ".robot"]).length > 0; }
  catch { return false; }
}

const list = (value) => Array.isArray(value) ? value : [];
const text = (value) => typeof value === "string" ? value.trim() : "";

// `domain/invariant-untested/<domain>/<id>` when an invariant names no test;
// `domain/invariant-missing-test/<domain>/<id>` when a named test is missing.
/** @param {string} root @param {Record<string, any>} [_provider] @param {{ files?: string[], map?: any }} [options] */
export function invariantFindings(root, _provider = {}, { map } = {}) {
  const featureMap = map === undefined ? readFeatureMapFile(root) : map;
  const findings = [];
  for (const domain of domainsOf(featureMap)) for (const invariant of list(domain.invariants)) {
    const id = `${domain.id}/${text(invariant?.id) || "unnamed"}`;
    const tests = list(invariant?.tests).map(text).filter(Boolean);
    if (!tests.length) {
      findings.push({ path: FEATURE_MAP_FILE, rule: `domain/invariant-untested/${id}`,
        message: `invariant ${id} (${text(invariant?.statement)}) names no test; add the test that fails when it is broken` });
      continue;
    }
    for (const test of tests) if (!testExists(root, test))
      findings.push({ path: FEATURE_MAP_FILE, rule: `domain/invariant-missing-test/${id}`,
        message: `invariant ${id} names ${test}, which ${/[*?]/.test(test) ? "matches no file" : "does not exist"}` });
  }
  return Object.assign(findings, { measured: domainsOf(featureMap).length });
}

// A domain with `api` needs `contract` paths that exist, inside the domain or
// under a contracts root (`contracts/` or the provider's `contractRoots`).
/** @param {string} root @param {Record<string, any>} [provider] @param {{ files?: string[], map?: any }} [options] */
export function contractFindings(root, provider = {}, { map } = {}) {
  const featureMap = map === undefined ? readFeatureMapFile(root) : map;
  const roots = list(provider.contractRoots).length ? provider.contractRoots : ["contracts"];
  const findings = [];
  for (const domain of domainsOf(featureMap)) {
    if (!list(domain.api).length) continue;
    const contracts = list(domain.contract).map(text).filter(Boolean);
    if (!contracts.length) {
      findings.push({ path: FEATURE_MAP_FILE, rule: `domain/no-contract/${domain.id}`,
        message: `domain '${domain.id}' exposes an API without a contract; name its OpenAPI, proto, JSON Schema, or exported types file` });
      continue;
    }
    for (const contract of contracts) {
      if (!existsSync(join(root, contract)))
        findings.push({ path: FEATURE_MAP_FILE, rule: `domain/missing-contract/${domain.id}`,
          message: `domain '${domain.id}' names contract ${contract}, which does not exist` });
      else if (!pathIn(contract, domain.paths) && !pathIn(contract, roots))
        findings.push({ path: FEATURE_MAP_FILE, rule: `domain/misplaced-contract/${domain.id}`,
          message: `contract ${contract} of domain '${domain.id}' lies outside the domain and ${roots.join(", ")}` });
    }
  }
  return Object.assign(findings, { measured: domainsOf(featureMap).length });
}
