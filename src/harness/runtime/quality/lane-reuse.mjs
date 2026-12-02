// Reusing a lane's passing result inside one change.
//
// A lane that declares `paths` measures only those files (the same contract
// that lets a change touching none of them skip the lane). Inside a change,
// outside --full, such a lane is not run again when its last recorded result
// is a pass by this same change and its input digest is unchanged: every
// repository file matching `paths` with its content, plus the lane key,
// command, affected command, cwd, and the repository's quality configuration.
// Only a full-assurance pass of a lane judged by its exit code (no structured
// `protocol` result) is reused: a reduced pass stays reduced by running again,
// and a structured result feeds baselines and ratchets that must be measured
// on the current workspace, unless a `quality run --touched` self-check
// recorded it (`touched`): then its digest also covers the adapter version,
// the lane's baseline, the quality policy, and the files it measured (the
// lane's `paths`, else the change's changed files), so the same inputs give
// the same verdict. A failure is never reused, a result from another
// change or from outside a change is never reused, and --full (the run before
// Land) always runs. When the digest cannot be computed the lane runs.
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathMatches } from "./quality-evaluator.mjs";

// Tracked and untracked (not ignored) files of a repository, or null.
export function repositoryFiles(path) {
  const result = spawnSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], {
    cwd: path, encoding: "utf8", maxBuffer: 64 * 1024 * 1024
  });
  return result.status === 0 ? result.stdout.split("\0").filter(Boolean).sort() : null;
}

/**
 * The lane's input digest, or null when it cannot be computed.
 * `extra` (adapterVersion, baselineDigest, policyDigest) and `changedFiles` opt a lane into the
 * touched digest: without `paths` it then measures the changed files.
 * @param {{ path: string, key: string, provider: Record<string, any>, configDigest?: string | null,
 *   listFiles?: (path: string) => string[] | null, extra?: Record<string, string | null> | null,
 *   changedFiles?: string[] | null }} input
 */
export function laneInputDigest({ path, key, provider, configDigest = null, listFiles = repositoryFiles,
  extra = null, changedFiles = null }) {
  const declared = Array.isArray(provider?.paths) && provider.paths.length;
  if (!declared && !(extra && changedFiles)) return null;
  const files = declared ? listFiles(path) : [...changedFiles].sort();
  if (!files) return null;
  const hash = createHash("sha256");
  hash.update(JSON.stringify({ key, command: provider.command || null, affected: provider.affected || null,
    cwd: provider.cwd || null, paths: provider.paths || null, configDigest, ...(extra ? { extra } : {}) }));
  try {
    for (const file of declared ? files.filter((name) => pathMatches(name, provider.paths)) : files) {
      hash.update(`\0${file}\0`);
      try { hash.update(readFileSync(join(path, file))); }
      catch (error) { if (declared || error?.code !== "ENOENT") throw error; hash.update("\0deleted"); }
    }
  } catch (error) {
    if (["ENOENT", "EACCES", "EISDIR"].includes(error?.code)) return null;
    throw error;
  }
  return hash.digest("hex");
}

// A command lane judged by its exit code alone. Built-in adapters and
// protocol lanes produce structured results that feed ratchets and baselines.
export function exitCodeLane(provider) {
  return (provider?.kind || "command") === "command" && !provider?.protocol;
}

// A lane's recorded status, or null when it has none or it is unreadable.
export function laneStatus(path) {
  try { return JSON.parse(readFileSync(path, "utf8")); }
  catch (error) {
    if (error?.code === "ENOENT" || error instanceof SyntaxError) return null;
    throw error;
  }
}

/**
 * The reused lane, or null when the lane must run.
 * @param {{ status: Record<string, any> | null, change: string | null, full?: boolean, enabled?: boolean,
 *   provider?: Record<string, any>, inputDigest: string | null, repository: string, capability: string }} input
 */
export function reusedLane({ status, change, full = false, enabled = true, provider = {}, inputDigest, repository, capability }) {
  if (!change || full || !enabled || !inputDigest || !status) return null;
  // A structured result is reused only from a touched self-check.
  if (!exitCodeLane(provider) && status.touched !== true) return null;
  if (status.status !== "pass" || status.assurance !== "full") return null;
  if (status.change !== change || status.inputDigest !== inputDigest) return null;
  return {
    repository, capability, status: "pass", assurance: "reused", required: true,
    durationMs: 0, reusedFrom: status.at || null,
    reason: `passed at ${status.at || "an earlier run"} in this change with the same files, command, and configuration`
  };
}
