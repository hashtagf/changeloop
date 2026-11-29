# 0002. Land is the single hard gate, and it never commits

**Status:** Accepted

## Context

A loop that stops for confirmation at every phase is slow and teaches users
to approve without reading. A loop that never stops can apply unproven work
to the user's checkout. Git publication is a separate side effect that users
expect to control.

## Decision

Before Land the harness never blocks the user or the agent: it performs a
step itself or routes it to its owner, and only a real user decision
(spec approval, product meaning, a waiver, Land authority, budget) stops the
flow. Land is the one hard gate: it requires a still-valid spec approval, a
proven lifecycle, passing assurance, and proof bound to the current
workspace hash. Land applies the change but never commits, pushes, or opens
a pull request; those need `/deliver` or the user's direct instruction.

## Consequences

- Users answer few questions, and each one matters.
- Applying unproven or stale work is impossible without an explicit,
  recorded decision.
- Publishing is always a separate, deliberate step, so a landed change can
  still be reviewed as an uncommitted diff.

## Alternatives considered

- **Gates at every phase:** safer on paper, but approvals become reflexive
  and the loop slows.
- **Land commits automatically:** saves a step but takes Git authority the
  user did not give.
