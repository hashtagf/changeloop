---
name: harness-html-report
description: "Use when asked for an HTML report or dashboard of a Change Loop project's changes, tasks, gates, quality lanes, budgets, outcomes, or evidence (สรุปงานเป็น HTML). Requires .foundation/ and openspec/. Skip status checks (changes) and anything changing state."
disable-model-invocation: true
---

# Harness HTML report

A read-only projection of `.foundation/` and `openspec/`; never mutate harness
state or create a parallel status store.

## Steps

1. Read `references/report.md` for the commands, records, derived figures,
   and section structure.
2. Read the harness's read-only projections first (`feedback`, `metrics`,
   `outcomes`, `package`, `quality report`); open raw records only for detail
   they omit. Never run a command that writes or advances state.
3. Treat missing, stale, or older-schema data as unknown, never as a pass or
   zero. Never total time, cost, or requests across hosts or source cohorts.
4. Render the sections in the report language with the source cohort, host,
   and evidence freshness shown.
5. Write the artifact where the request names; publish only with separate
   authority.

## Harness

Requires a Change Loop project; without `.foundation/` and `openspec/`, say so and stop.
The report explains state; it is not proof and grants no completion,
publication, or Land authority. Never edit receipts, proof, or journals.

## References

- `references/report.md` — read-only commands, records, derived figures,
  structure, render rules.
