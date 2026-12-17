---
description: Create or complete an OpenSpec change and evidence contract.
argument-hint: <intent|existing-change> [--prototype-selection <path>]
---

Create or update **$ARGUMENTS**. Shared rules: `.claude/harness/AGENT.md`.

1. Read only behavior-settling sources (code, tests, specs).
   Low risk, one task, no `riskSignals`: skip step 2, run `cloop change start --intent
   "<outcome>" --paths <files,tests> --verify "<cmd>"` with step 3's flags.
2. Write the draft folder with the Write tool, not shell, to
   `.foundation/drafts/<id>/`: `change.json` with `version: 5`, `intent`,
   `workType`, `requirements[{description with SHALL, scenarios[{when, then}]}]`,
   `tasks[{outcome, verify, paths}]`; `proposal.md` `## Why`. `verify` fails
   on wrong behavior. Prose: request's language.
   `impact` medium/high also needs `scratch{get,asIs,toBe,ifFail}`.
3. Run `cloop change start .foundation/drafts/<id>`; if the
   request approved the spec, append `--approve-spec --decision-ref <ref>`
   (`/dev`: `--through proven` too).
   - `EDIT`: fix every named field via Edit, rerun.
   - `ASK_USER`: ask, record answers, rerun.
   - `DONE`: packet and tasks print; do not reopen them.

Read `.claude/skills/change/references/workflow.md` completely only for a
draft declaring `impact` medium/high, `riskSignals`, `integrations`, external
operations, several repositories; lane `standard`; or a revision or
amendment (a keyword like billing only adds review). It owns
agreement-detail and document-language rules.

Never abandon a change: `change revise <id> <draft>` before Build,
`change amend <id> <amendment>` after. No product code in Change.

## Gate: spec approval

Unless approved, link the packet; explain scope, behavior, criteria, and
open questions in ordinary words. Ask through the host's structured question
tool: approve, edit, details, reject. Record it with
`cloop advance <id> --approve-spec --decision-ref <ref>` or step
3's flags. Change stops here. Report in the user's language.
