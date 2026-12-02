# 0007. Risk levels L1–L5 guide review and never gate

**Status:** Accepted

## Context

Teams already grade changes by risk (REVIEW.md: L1 Self Review to L5
Governance Review), and risky changes deserve different evidence and review
than safe ones. The harness had a coarse low/medium/high/critical route but
no way to say what a given level should have, and a hard gate per level would
break the principle that Change Loop never blocks the user except at Land.

## Decision

A change's level is the higher of the level REVIEW.md assigns to its paths
and the level its draft implies (`impact`, `riskSignals`); a draft `riskLevel`
can only raise it. Each level carries a checklist (tests, integration test,
security review, rollback plan, failure scenario, recovery plan, and so on)
shown as `present`, `missing`, or `unknown` in the approval package. The level
is advice: it adds no capability, approval role, lane, or Land gate. A project
without a `Risk levels` table sees no change in any fingerprint or output.

## Consequences

- Agents and reviewers see what a risky change should carry before approval.
- No new stop: a missing item is a note, and no draft is refused for it.
- A lane or approval rule per level stays possible later as an explicit
  opt-in without changing the default.

## Alternatives considered

- **Level as a gate or required approver:** adds waits and a role the
  workflow principles reject.
- **Path-only level:** ignores a risky draft that touches unmarked paths.
