// Which lane a run inside a change need not execute: one the change does not
// touch, or one that already passed in this change on the same inputs (see
// lane-reuse.mjs). Returns the input digest the run records either way.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { QUALITY_ADAPTER_VERSION } from "./adapter-registry.mjs";
import { FINDINGS_ADAPTER_VERSION } from "./findings-ratchet.mjs";
import { exitCodeLane, laneInputDigest, laneStatus, reusedLane } from "./lane-reuse.mjs";
import { configDigest } from "./quality-protocol.mjs";
import { pathMatches } from "./quality-evaluator.mjs";

const readJsonFile = (path) => JSON.parse(readFileSync(path, "utf8"));

// The lane a change skips because it touches none of the lane's paths, or null.
function notAffectedLane(repository, capability, provider, changed, statusPath) {
  if (!provider.paths || [...(changed || [])].some((path) => pathMatches(path, provider.paths))) return null;
  let lastStatus = null;
  try { lastStatus = existsSync(statusPath) ? readJsonFile(statusPath).status || null : null; } catch { lastStatus = null; }
  return { repository, capability, status: "pass", assurance: "not-affected", required: false, lastStatus,
    reason: `the change touches none of this lane's paths (${provider.paths.join(", ")})` };
}

// What a ratchet's verdict is computed from besides the measured files.
const verdictInputs = (baselineFile, policy) => ({
  adapterVersion: `${QUALITY_ADAPTER_VERSION}/${FINDINGS_ADAPTER_VERSION}`,
  baselineDigest: baselineFile && existsSync(baselineFile)
    ? createHash("sha256").update(readFileSync(baselineFile)).digest("hex") : null,
  policyDigest: configDigest(policy || null) });

// The lane this run need not execute inside a change (not --full): one the
// change does not touch, or one that already passed in this change on the same
// inputs. Returns the input digest the run records either way.
export function laneSkip({ activeChange, full, repository, repositoryConfig, key, capability, provider, changed, statusPath,
  touched = false, baselineFile = null, policy = null, exceptions = [] }) {
  if (!activeChange || full) return { skipped: null, inputDigest: null };
  const notAffected = notAffectedLane(repository.id, capability, provider, changed.get(repository.id), statusPath);
  if (notAffected) return { skipped: notAffected, inputDigest: null };
  const status = laneStatus(statusPath);
  const changedFiles = [...(changed.get(repository.id) || [])].sort();
  const digest = (inputs = {}) => laneInputDigest({ path: repository.path, key, provider,
    configDigest: configDigest(repositoryConfig), ...inputs });
  const reuse = (inputDigest) => ({ inputDigest, skipped: reusedLane({ status, change: activeChange, inputDigest,
    enabled: repositoryConfig.reuse !== false, repository: repository.id, capability }) });
  // A touched self-check (this run, or the one that recorded the status) digests the adapter,
  // baseline, policy and measured files, so a structured lane without paths can be reused.
  if (touched || status?.touched === true) {
    const self = reuse(digest({ changedFiles, extra: verdictInputs(baselineFile, policy) }));
    if (touched || self.skipped) return self;
  }
  if (exitCodeLane(provider)) return reuse(digest());
  // CRAP and mutation judge the changed lines, so the base and the changed list count too.
  return reuse(provider.paths?.length ? digest({ extra: { ...verdictInputs(baselineFile, policy), changedFiles,
    baseHead: repository.baseHead || null, exceptionsDigest: configDigest(exceptions) } }) : null);
}
