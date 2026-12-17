// The prompts and authority text the benchmark gives each arm's host.
// Split from run.mjs (file-size ceiling).

export function required(value, field) {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${field} is required`);
  return value.trim();
}

// Shared task hint: both arms receive the same partition guidance; only the
// lifecycle phrase in front of it differs.
export const PARTITION_HINT = "cover zero, negative, fractional, finite oversized, non-finite, non-numeric/coercible, production-entry, no-collateral, and return-shape partitions when they apply to this task.";

export function changeLoopAuthority({ selfReviewAuthorized = false, landAuthorized = false,
  oracleConfigured = false } = {}) {
  return [
    BENCHMARK_VERIFY_AUTHORITY,
    "Draft the change as the installed /change command directs (change start --intent for a low-risk change, else change start --template as the draft schema contract); do not inspect managed .claude/harness files or openspec schema/templates. Keep tasks, claims, and critical cases to the smallest set that proves this scenario, let the backend derive mechanical IDs and unambiguous bindings, and apply any returned repair plan as one batch.",
    `Before Prove, ${PARTITION_HINT}`,
    selfReviewAuthorized
      ? "This disposable benchmark explicitly authorizes main-session self-review; record the waiver and continue without asking." : "",
    // The no-harness arms have no approval gate. Without an explicit approval
    // the host either stops at the spec question or approves on its own
    // reading of /dev, so the same lane measured different work per run.
    selfReviewAuthorized
      ? "This disposable benchmark approves the compiled spec (decision ref benchmark:spec-approval); record that approval and continue without asking." : "",
    benchmarkLandAuthority({ landAuthorized, oracleConfigured })
  ].filter(Boolean).join(" ");
}

// The baseline receives the scenario's task text and the same acceptance hint,
// minus every Change Loop instruction: a leading slash command such as `/dev`
// is the harness entry point and is dropped, and no lifecycle, review, or Land
// line is added.
export function baselinePrompt({ prompt, projectCommand, review = false }) {
  const task = required(prompt, "--prompt").replace(/^\/[A-Za-z][\w:-]*\s+/, "").trim();
  const command = required(projectCommand, "baseline projectCommand");
  return [
    task,
    [
      `The canonical project test command is \`${command}\`; use it as the sole test command and do not probe alternate runner paths, globs, or reporters.`,
      "Implement the change directly in this repository, with tests, and run that command until it passes.",
      `Before finishing, ${PARTITION_HINT}`,
      // The reviewed baseline adds the one thing Change Loop always spends on:
      // a review of the finished diff with its findings repaired before the
      // run ends. Same session, same model; no harness.
      review ? BASELINE_REVIEW_HINT : "",
      "Do not ask clarifying questions; make reasonable assumptions and continue.",
      "Leave your changes uncommitted: do not commit, push, or open a pull request."
    ].filter(Boolean).join(" ")
  ].join("\n\n");
}

export const BASELINE_REVIEW_HINT = "After the test command passes, review the complete diff (`git diff`) once as an independent reviewer would: correctness against the task, security and data-loss risks, missing or non-discriminating tests, and unrequested scope. Write every finding with a severity (blocker, major, minor) to REVIEW.md at the repository root, then fix every blocker and major finding, rerun the test command until it passes, and mark those findings resolved in REVIEW.md.";

// A baseline has no lifecycle: the host's exit, its own green project command,
// and the hidden oracle are the whole terminal truth.
export function baselineOutcome({
  envelope = {}, exitCode, timedOut, budgetExhausted = null, oracle = null,
  projectCheck = null
}) {
  const oracleRequired = oracle?.configured === true;
  const oracleUnavailable = oracleRequired && oracle?.measurement !== "measured";
  const oracleFailed = oracleRequired && oracle?.verdict !== "pass";
  const projectPassed = projectCheck ? projectCheck.status === "pass" : null;
  const failureClass = budgetExhausted ? `budget-exhausted-${budgetExhausted.kind}`
    : timedOut ? "host-timeout"
      : exitCode !== 0 ? `host-exit-${exitCode}`
        : envelope?.is_error === true ? "host-result-error"
          : oracleUnavailable ? "task-oracle-unavailable"
            : oracleFailed ? "task-oracle-failed"
              : projectPassed !== true ? "project-command-failed" : null;
  return {
    status: budgetExhausted ? "needs-user-decision"
      : timedOut ? "timeout" : failureClass ? "failed" : "completed",
    failureClass,
    changeId: null, workflowStatus: null, pendingTasks: null,
    requiredEvidencePassed: projectPassed,
    proofStatus: null, landStatus: null
  };
}

// Raw test runners are deliberately not pre-allowed in consumers, so the
// initial and repair routes verify only through harness commands the seeded
// rules cover; projectCommand is the draft's `verify` value, not a shell step.
export const BENCHMARK_VERIFY_AUTHORITY = "Use .foundation-benchmark.json projectCommand " +
  "as each draft task's verify value; do not probe alternate runner paths, globs, or " +
  "reporters. Run verification only through each Build task's returned checkCommand " +
  "(cloop exec ...) and cloop advance, never a raw test runner " +
  "(npm test, node --test, pytest), which is not pre-allowed.";

// With a task oracle the backend owns the pre-Land oracle and Land, so the
// host gets no Land authority and stops at `proven`. Granting it Land made the
// host run one `advance --through archived` straight past the oracle while the
// runner stopped it at `proven` and landed concurrently.
export function benchmarkLandAuthority({ landAuthorized = false, oracleConfigured = false } = {}) {
  if (!landAuthorized) return "";
  return oracleConfigured
    ? "This disposable benchmark does not grant Land authority to this session: the " +
      "backend runs a pre-Land oracle and then lands. Carry the change to proven with " +
      "cloop advance <change> --through proven and stop there; do not Land."
    : "This disposable benchmark explicitly authorizes Land; continue until the change is landed and archived.";
}

export function oracleRepairPrompt(changeId, failedCases) {
  const cases = failedCases.join(", ");
  return `Resume existing change ${changeId}. The deterministic pre-Land oracle failed: ` +
    `${cases}. This failure is a real product defect the harness cannot see: ` +
    `cloop advance ${changeId} --through build will report its target reached ` +
    "and hand you no task, because every task's own verify passed. Do not stop there. " +
    `Read the change's specs and the code paths behind ${cases}, find the root cause in the ` +
    "Build workspace (the sandbox, or the repository sandbox owning that behavior), fix it " +
    "there, and add a test that fails on the old code for that case and its adjacent " +
    "partitions. Verify only through cloop exec " +
    `${changeId} --task <task> -- <verify> (or --repo <repository> -- <verify>), then run ` +
    `cloop advance ${changeId} --through proven so the harness re-proves the ` +
    "edited workspace. Finish with code changed, not a report that nothing was required. " +
    "Never run a test runner (npm test, node --test, pytest) directly; it is not pre-allowed. " +
    "If that advance returns the review-exhausted decision (every AI review wave is delivered " +
    "and the request still needs a verdict), the user reporting this defect grants exactly one " +
    `more AI wave: run cloop authority extend-review ${changeId} ` +
    "--decision-ref user-prompt:oracle-repair-review-wave and rerun the same advance. Never " +
    "record a human verdict yourself. " +
    "Do not Land; the backend owns the oracle and Land boundary.";
}
