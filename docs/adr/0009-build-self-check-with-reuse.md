# 0009. Build self-check whose passes Prove reuses

**Status:** Accepted

## Context

Agents learned about a failing check at Prove, after Build, and Prove then
repeated checks Build had already run on the same content. Both cost time:
late feedback and duplicate runs.

## Decision

`quality run --change <id> --touched` runs the lanes whose cost scales with
the edit (findings lanes, CRAP, a test lane's `affected` command) and records
their statuses with a digest of the inputs: measured files, command, lane
configuration, and for structured lanes the adapter version, baseline, and
policy. Inside the same change and outside `--full`, a lane whose last pass is
full-assurance, by this change, with the same digest is reported `reused`
instead of run. Failures, other changes' results, and the run before Land are
never reused. The self-check is report-only and never replaces the summary.

## Consequences

- Feedback arrives while the agent can still fix cheaply; Prove skips repeats.
- A reused result is the same verdict on the same inputs, not a weaker check.
- Projects that never run `--touched` keep their current lane results.

## Alternatives considered

- **Always rerun at Prove:** repeats identical work.
- **Time-based cache:** a time says nothing about whether the content changed.
