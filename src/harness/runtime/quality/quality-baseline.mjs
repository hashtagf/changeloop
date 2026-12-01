// `quality baseline`: copies each ratcheted lane's latest result into the
// versioned baseline and records why in the manifest. Inside a change the
// result must have been measured on that change's workspace: a result from
// the main checkout or from earlier content would record a baseline that no
// longer describes the code being landed, and the ratchet would then miss the
// findings it was meant to keep out.
import { join, relative } from "node:path";
import { existsSync } from "node:fs";
import { FINDINGS_CAPABILITIES } from "./findings-ratchet.mjs";
import { laneFile, lanesOf } from "./quality-lanes.mjs";

/** @param {{ root: string, sourceFor: (change: string|null) => string, configured: (source: string) => any,
 *   repositoriesFor: (change: string|null, only: Set<string>|null) => any[], readJson: (path: string) => any,
 *   writeJson: (path: string, value: any) => void, fail: (message: string) => never, log: (line: string) => void,
 *   resultPath: (root: string, repository: string, file: string) => string,
 *   baselinePath: (source: string, repository: string, file: string) => string, readResult: (path: string) => any }} deps */
export function createBaselineWriter({ root, sourceFor, configured, repositoriesFor, readJson, writeJson, fail, log,
  resultPath, baselinePath, readResult }) {
  // Each ratcheted lane with a stored result, as { repository, capability, source, target, value }.
  const collect = (qualitySource, options) => configured(qualitySource).repositories
    .filter((repository) => !options.repository || repository.id === options.repository)
    .flatMap((repository) => lanesOf(repository)
      .filter(({ capability }) => RATCHETED.has(capability) && (!options.capability || capability === options.capability))
      .map(({ key, capability }) => ({ repository: repository.id, capability,
        source: resultPath(root, repository.id, laneFile(key)),
        target: baselinePath(qualitySource, repository.id, laneFile(key)) })))
    .filter((row) => existsSync(row.source))
    .map((row) => ({ ...row, source: relative(root, row.source), target: relative(qualitySource, row.target),
      value: readResult(row.source) }));

  const record = (qualitySource, changes, options) => {
    if (!options["decision-ref"] || !options.reason)
      fail("quality baseline --write requires --decision-ref and --reason");
    for (const row of changes) writeJson(join(qualitySource, row.target), row.value);
    const manifestPath = join(qualitySource, "quality", "baselines", "manifest.json");
    const manifest = existsSync(manifestPath) ? readJson(manifestPath)
      : { protocol: "foundation-quality-baseline-manifest-v1", entries: [] };
    manifest.entries.push(manifestEntry(changes, options));
    writeJson(manifestPath, manifest);
    log(`quality baseline written: ${changes.length} report(s)`);
  };

  return function baseline(options = {}) {
    const change = options.change || process.env.FOUNDATION_CHANGE_ID || null;
    // A change's baselines are written into its sandbox and land with it.
    const qualitySource = sourceFor(change);
    const changes = collect(qualitySource, options);
    if (!changes.length) fail("no quality reports are available to baseline");
    if (change) refuseForeignResults(change, changes, repositoriesFor, fail);
    if (options.write) record(qualitySource, changes, options);
    else {
      log(JSON.stringify(changes.map(({ value: _value, ...row }) => row), null, 2));
      log("preview only; pass --write to update versioned baselines");
    }
    return changes;
  };
}

const RATCHETED = new Set(["crap", "automated-mutation", ...FINDINGS_CAPABILITIES]);

function manifestEntry(changes, options) {
  return {
    updatedAt: new Date().toISOString(), decisionRef: options["decision-ref"], reason: options.reason,
    reports: changes.map(({ repository, capability, target, value }) => ({
      repository, capability, target, tool: value.tool || null, repositoryCommit: value.repositoryCommit || null
    }))
  };
}

// Every result must carry the digest of the change's current workspace for
// its repository; anything else is refused before a file is written.
function refuseForeignResults(change, changes, repositoriesFor, fail) {
  const ids = new Set(changes.map((row) => row.repository));
  const digests = new Map(repositoriesFor(change, ids).map((repository) => [repository.id, repository.workspaceDigest]));
  const foreign = changes.filter((row) => !row.value?.workspaceDigest || row.value.workspaceDigest !== digests.get(row.repository));
  if (!foreign.length) return;
  fail(`quality baseline: ${foreign.map((row) => `${row.repository}/${row.capability}`).join(", ")} ` +
    `was not measured on change '${change}' as it is now; run ` +
    foreign.map((row) => `cloop quality run --change ${change} --capability ${row.capability}`).join(" and ") +
    ", then record the baseline again");
}
