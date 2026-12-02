# 0010. Requirement completeness from the PRD and UX templates

**Status:** Accepted

## Context

Review and the final oracle kept finding requirements that were never written:
a permission rule, an error message, a screen state, a measurable target.
Product handoff enforced completeness only for projects that already had a PRD
or UX document, which most users do not.

## Decision

The PRD (18 sections) and UX/UI templates are read as a catalog of fifteen
items a change's requirements may owe. Which items apply comes only from typed
draft data (work type, risk signals, impact, task paths, the advisory risk
level), never from prose. Optional draft fields (`kpi`, `businessRules`,
`stateModel`, `permissions`, `microcopy`, `flows`, richer `nfr`, `dataModel`,
`failureMatrix`, `uiStates`, `openQuestions`) express them and each points at
the scenario that proves it. `change start` prints a `requirement completeness`
note with the missing items and a copyable JSON example; the approval package
shows the same section. It never refuses a draft.

## Consequences

- OpenSpec is more complete from the first draft, without a PRD in the project.
- The check is advisory: no new gate, and drafts that use none of the fields
  compile as before.
- An item whose condition needs an unknown level is `undetermined`, not met.

## Alternatives considered

- **Require the fields:** blocks drafts and adds waits.
- **Read prose for cues:** not deterministic.
