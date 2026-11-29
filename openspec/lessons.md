# Lessons

**Audience:** agents and maintainers starting an investigation or change in
`claude-foundation`. Read this before `/investigate`. Repository-only; nothing
here ships to consumers.

Each lesson is a durable rule learned from an incident in
[incidents/](incidents/). Keep one line per lesson, newest first, and link its
incident. When a lesson becomes a shipped rule or a test, say where and keep
the line as history.

| Date | Lesson | Incident | Enforced by |
|---|---|---|---|
| 2026-11-29 | contract-invalid recurred in three changes because a draft passed intake and failed only after compile: free prose under design.md Decisions beside typed decisions, and an added requirement the canonical spec already declares. Catch a contract defect at draft intake, where the repair is one field. | AI review and Prove, codebase-layer-strength, allowlist-find-git | `.claude/harness/tests/draft-intake-contract.test.mjs` |
| 2026-11-29 | silent-pass: a check that did not run, read nothing, or could not read its input is an error or unmeasured, never met or zero (an uninstalled formatter, an empty gitleaks report, an unreadable lessons.md, a lane over no readable file). | AI review, static-layer-strength, feedback-layer-strength | `.claude/harness/tests/static-adapters.test.mjs`, `.claude/harness/tests/static-readiness.test.mjs`, `.claude/harness/tests/feedback-readiness.test.mjs`, `.claude/harness/tests/import-graph.test.mjs` |
| 2026-11-29 | A glob and the same path written literally must give one answer; a glob walker that skips hidden or build folders reports a present file missing. | AI review, verification-layer-strength | `.claude/harness/tests/verification-readiness.test.mjs` |
| 2026-11-29 | test-cannot-fail: assert the specific outcome (status met or unmet, the exact rule), never a property that holds either way. | AI review, verification-layer-strength, review-layer-strength | judgment: whether an assertion can fail depends on its intent; AI review reports it under code test-cannot-fail so a recurrence is counted |
| 2026-11-17 | A test that fails only under machine load is a timing defect: reproduce the stall and fix the order, never widen a sleep. | [2026-11-17-terminal-watcher-counted-before-read](incidents/2026-11-17-terminal-watcher-counted-before-read.md) | `.claude/tests/bench/tests/openspec-native-cost.test.mjs` (stalls the loop) |
| 2026-11-17 | A change whose only reader is a slow-tier suite needs that suite in the default gate for those files. | [2026-11-17-cli-output-escaped-default-gate](incidents/2026-11-17-cli-output-escaped-default-gate.md) | `.claude/tests/harness/run-run-all-control-tests.sh` (`PROMOTED` installer smoke) |
| 2026-11-09 | Never switch the target checkout's branch while a change is in Prove; use a separate worktree for other work. A completed review result is recorded, never aborted: recovery must bind the model that actually ran. | [2026-11-09-review-deadlock-after-target-branch-switch](incidents/2026-11-09-review-deadlock-after-target-branch-switch.md) | Recovery uses `dispatch.reviewer` and `authority abort` refuses a stranded result (`.claude/harness/tests/workflow-policy.test.mjs`, `.claude/harness/tests/authority-request-operation.test.mjs`); the branch-switch practice is not automated |
| 2026-11-09 | Run the full suite in the Build sandbox before Land; task verify commands alone miss other suites that construct the changed runtime. A new runtime factory dependency needs a safe default. | [2026-11-09-review-rules-callback-default](incidents/2026-11-09-review-rules-callback-default.md) | CI runs the complete suite on every push and pull request before merge (`.github/workflows/workflow-tests.yml`); every factory key the shipped callers must supply is checked (`.claude/tests/harness/run-wiring-tests.sh`); regression `.claude/harness/tests/receipt-validity.test.mjs` |
