// Every source file belongs to a feature in the project's feature map, so an
// agent asked to change a feature finds all of its code instead of guessing.
// Test files, fixtures, and the map's own `ignore` globs are outside the
// question; a source file no feature names is a `feature/unowned` finding.
import { CODE_EXTENSIONS } from "./code-health-findings.mjs";
import { FEATURE_MAP_FILE, isTestPath, pathIn, readFeatureMapFile } from "./data-domains.mjs";
import { sourceFiles } from "./source-scan.mjs";

const list = (value) => Array.isArray(value) ? value : [];

/** @param {string} root @param {Record<string, any>} [provider] @param {{ files?: string[], map?: any }} [options] */
export function featureOwnershipFindings(root, provider = {}, { files, map } = {}) {
  const featureMap = map === undefined ? readFeatureMapFile(root) : map;
  if (!featureMap) throw new Error(`${FEATURE_MAP_FILE} is missing; the onboard skill drafts it`);
  const owned = list(featureMap.features).flatMap((feature) => list(feature?.paths));
  const ignored = [...list(featureMap.ignore), ...list(provider.ignore)];
  const scanned = (files || sourceFiles(root, provider, CODE_EXTENSIONS)).filter((path) => !isTestPath(path));
  const findings = scanned.filter((path) => !pathIn(path, ignored) && !pathIn(path, owned)).map((path) => ({
    path, rule: "feature/unowned",
    message: `no feature in ${FEATURE_MAP_FILE} names this file; add it to the feature it implements, or to ignore` }));
  return Object.assign(findings, { measured: scanned.length });
}
