// Links from a requirement to the design files that show it. The compiled
// delta writes them relative to where the requirement lives after Land,
// openspec/specs/<capability>/spec.md, pointing at the change folder; Land
// rewrites the folder to its archive name once `openspec archive` has moved it,
// so the durable spec keeps a working link to the approved picture.

const text = (value) => typeof value === "string" ? value.trim() : "";

export function designHref(changeId, file) {
  return `../../changes/${changeId}/${file}`;
}

/**
 * requirement key -> ["[label](href)", ...] from a prototype binding record.
 * @param {any} binding the record materializePrototype wrote, or null
 * @param {string} changeId
 */
export function designLinksByRequirement(binding, changeId) {
  const links = new Map();
  if (!binding || !changeId) return links;
  const files = Array.isArray(binding.files) && binding.files.length ? binding.files
    : text(binding.file) ? [{ file: binding.file, requirements: binding.requirements }] : [];
  for (const row of files) {
    if (!text(row?.file)) continue;
    const label = text(row.name) || row.file.split("/").pop();
    const link = `[${label.replace(/[[\]]/g, "")}](${designHref(changeId, row.file)})`;
    for (const key of Array.isArray(row.requirements) ? row.requirements : []) {
      const list = links.get(key) || [];
      if (!list.includes(link)) list.push(link);
      links.set(key, list);
    }
  }
  return links;
}

const IN_FLIGHT_LINK = /\]\(\.\.\/\.\.\/changes\/(?!archive\/)([^/()\s]+)\/prototype\//g;

/**
 * Points design links at the archived change folder. `archivedPathOf(id)`
 * returns "openspec/changes/archive/<name>" or null; links to a change that is
 * not archived stay as written, so the rewrite is idempotent.
 */
export function relinkArchivedDesign(markdown, archivedPathOf) {
  if (typeof markdown !== "string" || !markdown.includes("/prototype/")) return markdown;
  return markdown.replace(IN_FLIGHT_LINK, (match, id) => {
    const archived = text(archivedPathOf(id));
    const name = archived.startsWith("openspec/changes/archive/") ? archived.slice("openspec/changes/archive/".length) : "";
    return name && !name.includes("/") ? `](../../changes/archive/${name}/prototype/` : match;
  });
}
