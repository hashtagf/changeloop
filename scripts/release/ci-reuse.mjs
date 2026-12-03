#!/usr/bin/env node
// Can a release reuse the CI that already ran on its exact commit?
//
// RELEASING.md requires a green full CI run (run-all --full in eight shards,
// coverage, minimum runtime) on the candidate before a release is dispatched.
// The release workflow used to run that same suite twice more on the same
// commit: its `ci` job (workflow-tests.yml again) and its `gate` job
// (run-all --release = --full plus the release-only rows). When a completed,
// successful workflow-tests run on main exists for the dispatched SHA and every
// one of its jobs passed, the release skips `ci` and its gate runs only the
// release-only rows. Anything else, including an API error, runs everything.
// Repository-only; used by .github/workflows/release.yml.
//
//   node scripts/release/ci-reuse.mjs --repo <owner/name> --sha <sha>
//     prints GitHub step outputs: ci_green, ci_run, gate_shards
import { spawnSync } from "node:child_process";

export const FULL_GATE_SHARDS = ["1", "2", "3", "4"];
export const RELEASE_ONLY_SHARDS = ["release-only"];
const DETERMINISTIC_SHARDS = 8;

/**
 * @param {{ sha: string, runs: any[], jobsOf: (runId: number) => any[] }} input
 * @returns {{ reuse: boolean, runId: number | null, reason: string }}
 */
export function ciReuseDecision({ sha, runs, jobsOf }) {
  const candidates = (runs || []).filter((run) => run.head_sha === sha && run.head_branch === "main" &&
    ["push", "workflow_dispatch"].includes(run.event) && run.status === "completed" && run.conclusion === "success");
  for (const run of candidates) {
    const jobs = jobsOf(run.id) || [];
    const failed = jobs.filter((job) => job.conclusion !== "success" && job.conclusion !== "skipped");
    const deterministic = jobs.filter((job) => /^deterministic \(\d+\/\d+\)$/.test(job.name) && job.conclusion === "success");
    const ran = (name) => jobs.some((job) => job.name.startsWith(name) && job.conclusion === "success");
    if (failed.length) continue;
    if (deterministic.length !== DETERMINISTIC_SHARDS) continue;
    if (!ran("coverage ratchet") || !ran("minimum-runtime")) continue;
    return { reuse: true, runId: run.id, reason: `workflow-tests run ${run.id} passed every job on ${sha.slice(0, 8)}` };
  }
  return { reuse: false, runId: null,
    reason: candidates.length ? "no green run on this commit passed every deterministic shard" : "no green workflow-tests run on main for this commit" };
}

export function stepOutputs(decision) {
  return [`ci_green=${decision.reuse}`, `ci_run=${decision.runId ?? ""}`,
    `gate_shards=${JSON.stringify(decision.reuse ? RELEASE_ONLY_SHARDS : FULL_GATE_SHARDS)}`].join("\n");
}

function gh(path) {
  const result = spawnSync("gh", ["api", path], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`gh api ${path}: ${String(result.stderr).trim()}`);
  return JSON.parse(result.stdout);
}

export function main(argv = process.argv.slice(2), out = console, api = gh) {
  const flag = (name) => { const index = argv.indexOf(name); return index >= 0 ? argv[index + 1] : null; };
  const [repo, sha] = [flag("--repo"), flag("--sha")];
  if (!repo || !/^[0-9a-f]{40}$/.test(sha || "")) { out.error("usage: ci-reuse.mjs --repo <owner/name> --sha <40-hex sha>"); return 2; }
  let decision;
  try {
    // Listed by branch and filtered here: the head_sha query filter has
    // returned no runs for a commit whose run existed.
    const runs = api(`repos/${repo}/actions/workflows/workflow-tests.yml/runs?branch=main&per_page=50`).workflow_runs;
    decision = ciReuseDecision({ sha, runs, jobsOf: (id) => api(`repos/${repo}/actions/runs/${id}/jobs?per_page=100`).jobs });
  } catch (error) {
    decision = { reuse: false, runId: null, reason: `could not read CI runs (${error.message}); running every check` };
  }
  out.error(`ci reuse: ${decision.reuse ? "reuse" : "run"}: ${decision.reason}`);
  out.log(stepOutputs(decision));
  return 0;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href)
  process.exitCode = main();
