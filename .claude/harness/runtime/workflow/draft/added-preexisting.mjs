// An added requirement whose name the canonical spec already declares
// passed intake and failed the compiled spec delta (the recurring
// contract-invalid lesson); report it while it is a one-field draft repair.
// A revision rewrites this change's own added requirement, so it is skipped.
import { parseSpecDocument } from "../../contracts/change-artifacts.mjs";
import { stringList } from "./semantic-draft-text.mjs";

// The claim IDs of the requirements acceptance names, reporting unknown ones
// (requirement reference checks share this module).
export function acceptanceRequirementClaims(acceptance, requirements, issues) {
  return stringList(acceptance.requirements).flatMap((key) => {
    const row = requirements.find((requirement) => requirement.key === key);
    if (!row) issues.push(`semantic draft acceptance references unknown requirement '${key}'`);
    return row?.claimIds || [];
  });
}

const named = (value) => String(value || "").trim().toLowerCase();

// The canonical requirement names of a capability, or an issue when its
// spec exists but cannot be parsed (never a silent skip).
function canonicalNames(loadCanonicalSpec, capability, cache) {
  if (!cache.has(capability)) {
    const spec = loadCanonicalSpec(capability);
    try { cache.set(capability, { names: new Set(spec ? parseSpecDocument(spec).map((row) => named(row.name)) : []) }); }
    catch (error) { cache.set(capability, { names: new Set(), issue: `openspec/specs/${capability}/spec.md cannot be parsed: ${error.message}` }); }
  }
  return cache.get(capability);
}

/** @param {Array<any> | undefined} sourceRequirements @param {Array<any>} requirements @param {((capability: string) => string | null) | null | undefined} loadCanonicalSpec */
export function addedPreexistingIssues(sourceRequirements, requirements, loadCanonicalSpec) {
  if (!loadCanonicalSpec) return [];
  const sources = Array.isArray(sourceRequirements) ? sourceRequirements : [];
  const cache = new Map();
  const issues = requirements.flatMap((row) => {
    const index = sources.findIndex((source) => named(source?.key) === named(row.key));
    const { name: capability, operation, requirement } = row.spec || {};
    if (operation !== "added" || !capability || !requirement || sources[index]?._revision) return [];
    return canonicalNames(loadCanonicalSpec, capability, cache).names.has(named(requirement))
      ? [`semantic draft requirements[${index}] adds '${requirement}', which openspec/specs/${capability} already declares; ` +
        "set operation 'modified' (with requirement set to that name) or give the new requirement a different key"]
      : [];
  });
  return [...issues, ...[...cache.values()].map((entry) => entry.issue).filter(Boolean)];
}
