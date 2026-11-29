// Reference implementations: the files an agent should copy for a domain or
// a pattern ("create an order", "a repository adapter"), declared in the
// feature map as `references: [{ pattern, path, summary, domain? }]` (top
// level or inside a domain). A reference must exist and be clean under every
// codebase check at the floor, or the agent copies its debt. Each domain also
// needs at least one reference. Several references of one pattern are all
// checked; agents take the first in declared order (stable, no tie).
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { CODE_EXTENSIONS, duplicatesIn, markerCommentsIn, nestingIn } from "./code-health-findings.mjs";
import { dataDomainFindings, domainsOf, readFeatureMapFile } from "./data-domains.mjs";
import { CODEBASE_FLOORS } from "./quality-policy.mjs";
import { functionsIn } from "./function-metrics.mjs";
import { sharedSdkFindings } from "./shared-sdk.mjs";
import { importCycleFindings } from "./import-graph.mjs";
import { deadCodeFindings } from "./dead-code.mjs";
import { featureOwnershipFindings } from "./feature-ownership.mjs";
import { lineCount, sourceFiles } from "./source-scan.mjs";

const list = (value) => Array.isArray(value) ? value : [];

export function referencesOf(map) {
  const top = list(map?.references).map((row) => ({ ...row }));
  const nested = domainsOf(map).flatMap((domain) => list(domain.references).map((row) => ({ ...row, domain: domain.id })));
  return [...top, ...nested].filter((row) => row && typeof row.path === "string" && row.path);
}

// The codebase findings one reference file carries, at the floors.
function fileFindings(root, path, text) {
  const rules = [];
  if (lineCount(text) > CODEBASE_FLOORS["file-size"].limit) rules.push("file-size");
  rules.push(...nestingIn(path, text, CODEBASE_FLOORS["nesting-depth"].limit).map((row) => row.rule));
  rules.push(...markerCommentsIn(path, text).map((row) => row.rule));
  for (const row of functionsIn(path, text)) {
    if (row.lines > CODEBASE_FLOORS["function-size"].limit) rules.push(`function/size/${row.name}`);
    if (row.complexity > CODEBASE_FLOORS["cognitive-complexity"].limit) rules.push(`function/cognitive/${row.name}`);
  }
  return rules;
}

// `boundaries` are the module-boundary findings of the project's boundary
// lane, passed by the adapter (the ratchet owns that check).
/** @param {string} root @param {Record<string, any>} [provider] @param {{ files?: string[], map?: any, boundaries?: Array<{ path: string, rule: string }> }} [options] */
export function referenceFindings(root, provider = {}, { files, map, boundaries = [] } = {}) {
  const featureMap = map === undefined ? readFeatureMapFile(root) : map;
  const references = referencesOf(featureMap);
  const findings = [];
  const domains = domainsOf(featureMap);
  for (const domain of domains)
    if (!references.some((row) => row.domain === domain.id))
      findings.push({ path: "openspec/feature-map.json", rule: `reference/none/${domain.id}`,
        message: `domain '${domain.id}' has no reference implementation for agents to follow` });
  if (!references.length) return Object.assign(findings, { measured: domains.length });
  const scanned = files || sourceFiles(root, provider, CODE_EXTENSIONS);
  const present = references.filter((row) => existsSync(join(root, row.path)));
  const shared = present.length ? [
    ...duplicatesIn(scanned.map((path) => ({ path, text: readFileSync(join(root, path), "utf8") })),
      CODEBASE_FLOORS.duplication.limit),
    ...dataDomainFindings(root, provider, { files: scanned, map: featureMap }),
    ...sharedSdkFindings(root, provider, { files: scanned, map: featureMap }),
    ...importCycleFindings(root, provider, { files: scanned }),
    ...deadCodeFindings(root, provider, { files: scanned, map: featureMap }),
    ...(Array.isArray(featureMap?.features) ? featureOwnershipFindings(root, provider, { files: scanned, map: featureMap }) : []),
    ...boundaries
  ] : [];
  for (const row of references) {
    if (!present.includes(row)) {
      findings.push({ path: row.path, rule: "reference/missing",
        message: `reference '${row.pattern || row.path}' points at a file that does not exist` });
      continue;
    }
    // A cycle sits on one file but every member is in it (Go members are packages).
    const inCycle = (finding) => Array.isArray(finding.members) &&
      (finding.members.includes(row.path) || finding.members.includes(dirname(row.path)));
    const rules = [...fileFindings(root, row.path, readFileSync(join(root, row.path), "utf8")),
      ...shared.filter((finding) => finding.path === row.path || inCycle(finding)).map((finding) => finding.rule)];
    if (rules.length) findings.push({ path: row.path, rule: "reference/unclean",
      message: `reference '${row.pattern || row.path}' carries ${[...new Set(rules)].join(", ")}; clean it before agents copy it` });
  }
  return Object.assign(findings, { measured: references.length });
}
