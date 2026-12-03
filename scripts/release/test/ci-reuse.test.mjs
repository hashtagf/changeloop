// A release reuses the CI of its exact commit only when that run passed every
// job; anything else, an API error included, runs every check again.
import assert from "node:assert/strict";
import test from "node:test";
import { ciReuseDecision, main, stepOutputs } from "../ci-reuse.mjs";

const SHA = "a".repeat(40);
const run = (extra = {}) => ({ id: 7, head_sha: SHA, head_branch: "main", event: "push",
  status: "completed", conclusion: "success", ...extra });
const jobs = (overrides = {}) => [
  { name: "minimum-runtime", conclusion: "success" },
  ...Array.from({ length: 8 }, (_, index) => ({ name: `deterministic (${index + 1}/8)`, conclusion: "success" })),
  ...Array.from({ length: 4 }, (_, index) => ({ name: `coverage part (${index + 1}/4)`, conclusion: "success" })),
  { name: "coverage ratchet (merged)", conclusion: "success" }
].map((job) => ({ ...job, conclusion: overrides[job.name] ?? job.conclusion }));

test("a green push run on main that passed every job is reused", () => {
  const decision = ciReuseDecision({ sha: SHA, runs: [run()], jobsOf: () => jobs() });
  assert.deepEqual([decision.reuse, decision.runId], [true, 7]);
  assert.equal(stepOutputs(decision), 'ci_green=true\nci_run=7\ngate_shards=["release-only"]');
});

test("another commit, branch, a failed or running run, or a missing shard is not reused", () => {
  const no = (runs, jobsOf = () => jobs()) => ciReuseDecision({ sha: SHA, runs, jobsOf }).reuse;
  assert.equal(no([run({ head_sha: "b".repeat(40) })]), false);
  assert.equal(no([run({ head_branch: "feature" })]), false);
  assert.equal(no([run({ event: "pull_request" })]), false);
  assert.equal(no([run({ conclusion: "failure" })]), false);
  assert.equal(no([run({ status: "in_progress", conclusion: null })]), false);
  assert.equal(no([run()], () => jobs({ "deterministic (3/8)": "skipped" })), false);
  assert.equal(no([run()], () => jobs({ "coverage ratchet (merged)": "cancelled" })), false);
  assert.equal(no([run()], () => jobs().filter((job) => job.name !== "minimum-runtime")), false);
  assert.equal(stepOutputs(ciReuseDecision({ sha: SHA, runs: [], jobsOf: () => [] })),
    'ci_green=false\nci_run=\ngate_shards=["1","2","3","4"]');
});

test("an unreadable API runs every check rather than passing", () => {
  const lines = [];
  const out = { log: (line) => lines.push(line), error() {} };
  assert.equal(main(["--repo", "o/r", "--sha", SHA], out, () => { throw new Error("HTTP 502"); }), 0);
  assert.match(lines.join("\n"), /^ci_green=false$/m);
  assert.equal(main(["--repo", "o/r", "--sha", "short"], { log() {}, error() {} }), 2);
});

test("the CLI reads runs by branch and the run's jobs", () => {
  const calls = [];
  const lines = [];
  const api = (path) => {
    calls.push(path);
    return path.includes("/jobs") ? { jobs: jobs() } : { workflow_runs: [run()] };
  };
  main(["--repo", "o/r", "--sha", SHA], { log: (line) => lines.push(line), error() {} }, api);
  assert.deepEqual(calls, ["repos/o/r/actions/workflows/workflow-tests.yml/runs?branch=main&per_page=50",
    "repos/o/r/actions/runs/7/jobs?per_page=100"]);
  assert.match(lines.join("\n"), /^ci_green=true$/m);
});
