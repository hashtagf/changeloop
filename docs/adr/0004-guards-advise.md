# 0004. Live guards advise rather than refuse

**Status:** Accepted

## Context

Host guards see one tool call at a time and partial context. Early versions
refused shell shapes, edits, and Git calls they could not prove safe; agents
then spent turns working around refusals, and users met blocks for actions
they had authorized in words the guard could not see.

## Decision

Live guards run the call and attach a warning that names the rule and the
preferred route; where a write belongs in the workspace, the call is
redirected there. Secret redaction is the exception and stays enforced.
`FOUNDATION_GUARDRAIL_MODE=block` restores refusals for teams that want them.
Hard safety lives in the deterministic parts the harness owns (Land's gate,
proof binding, apply journals), not in guessing at shell intent.

## Consequences

- Agents keep moving, and the warning tells them the right route.
- An unsafe call can run; the gates after it (Prove, Land) catch its effect.
- Guard coverage is partial by nature and is documented as such.

## Alternatives considered

- **Refuse by default:** blocks real work on false positives and teaches
  agents to evade the guard.
- **No live guards:** loses the cheap, early correction that warnings give.
