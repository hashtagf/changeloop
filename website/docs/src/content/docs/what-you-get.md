---
title: What you get
description: What Change Loop gives you and your AI coding agent in plain terms — proven work, two decisions, a safe repository, an agent that knows the rules before it writes, no repeated work, quality that only goes up, and a record of whether it helps.
---

<!-- docs-audience: users -->
**Audience:** project users. Read this after [What is Change Loop?](/docs/) for what you get in practice. Each section names the behavior and links to the page with the exact rules.

You describe what you want; your AI coding agent does the work; Change Loop
makes sure the result is agreed, safe, and proven before it reaches your
project. In practice that gives you the following.

## 1. Done means proven, not claimed

An agent saying "done" is not evidence. Each behavior the change promises
becomes a claim, and a claim counts only when your project's own tools (tests,
linters, browser checks, scanners) ran on the current code and passed. A step
that could not be measured is reported as not measured, never as a pass.
See [principles](/docs/principles/) and [claims and capabilities](/docs/evidence/claims/).

## 2. You decide twice, then the work runs

Your decisions are the agreement before work starts and Land at the end.
Between them the agent and the harness carry the work: setup failures,
conflicts, and repairs go to them, not to you. A question reaches you only
when it is really yours, such as product meaning, a side effect, or budget.
See [your decisions](/docs/approval/).

## 3. Agreement before code

Before any code, the agent writes the change as an OpenSpec agreement and an
approval page you can read: what changes, what stays the same, who is
affected, how it fails and recovers, and how to undo it. Two kinds of advice
help you check it, and neither blocks:

- **Requirement completeness.** Read from the PRD and UX templates, the page
  lists what the change's own facts say it should state but the draft does
  not yet, such as who may do each action, the messages users see on errors,
  empty and loading screens, how a new screen looks and which screen sizes it
  supports, or a measurable goal.
- **Risk level L1–L5.** With a `## Risk levels` table in `REVIEW.md` (the
  installed template is L1 Minimal to L5 Critical), the page shows the
  change's level and which of that level's controls are present or missing.

See [the Change step](/docs/loop/change/).

## 4. Your project stays safe

The agent builds in a separate sandbox; your working tree does not change
until Land. Land applies the proven result as uncommitted changes, so you
review the diff in your own tools, and it can be undone while those changes
are still uncommitted. Change Loop never commits, pushes, publishes, or
deploys for you. See [the Land step](/docs/loop/land/) and
[files and ownership](/docs/artifacts/).

## 5. The agent knows the rules before it writes

Every task the agent receives says what its files must meet: the coverage and
complexity floors, the findings already recorded for those files, lessons
learned on those paths, review findings that keep recurring in that folder,
the architecture layer and what it may import, and the change's risk level.
The agent can also check its own files during Build before Prove runs. Fewer
problems wait to be found in Prove, so fewer rounds of repair follow. See
[the Build step](/docs/loop/build/).

## 6. No work is done twice

Evidence that still matches the code is reused instead of run again. When
your test lane declares an affected-tests command, Prove runs only the tests
the change can affect, and the whole suite runs once before Land, starting in
the background while you decide. An expensive check
such as mutation testing can run once before Land instead of every round, and
a coverage check can read the coverage the tests just produced instead of
running them again. See [consumer quality gates](/docs/consumer-quality/).

## 7. Quality only goes up

When you turn on quality gates, today's findings become a baseline: new code
must not add findings, and a function the change edits must meet the
coverage and complexity floors. Old code the change does not touch is listed
as debt to pay down later, not a reason to stop the change. Module
boundaries can follow hexagonal, clean, or layered architecture in every
language the project uses. See [consumer quality gates](/docs/consumer-quality/).

## 8. Mistakes become checks

A review finding or blocker that recurs across changes becomes a lesson:
`cloop lessons` drafts the check that would catch it (a lint rule, a test, or
an architecture rule) and the path to put it in. A closed incident names the regression test that keeps it from
coming back. The same mistake gets rarer instead of being caught by memory.

The project also remembers. When a repair touches a file, or fails in a way, that
`openspec/lessons.md` already covers, the agent is shown that lesson and what
fixed it last time: at most two, only when they fit. When a change was hard to
get right, Change Loop offers the agent a one-line lesson to record. The file is
in Git, so your whole team and every agent you use learn from it. A lesson that
did not help is hidden for the rest of that change, and one command retires a
wrong one.

## 9. You can see whether it helps

`cloop quality readiness` scores the project in six layers: the codebase,
automatic checks, tests, written guidance, review, and learning, with the
next step for the weakest one. `cloop outcomes` compares finished changes
before and after you set up the checks: first-try proof, repair rounds, your
decisions, time, cost, and defects that escaped. A high score that is not
making the work better is flagged, and `cloop quality doctor` names a check
that costs much and rarely catches anything.

## 10. Stopped work is not lost

State lives in files, not in a conversation. If a session ends, a tool
fails, or a Land is interrupted, the next run resumes from the recorded state
with one exact command, and an interrupted Land settles from its journal
instead of leaving the project half-changed.

## 11. It works with what you already have

Change Loop runs with Claude Code, Codex, Cursor, OpenCode, and Pi, uses your
test frameworks, linters, CI, and Git as they are, and can carry one change
across several repositories. It never installs a test framework or downloads
a browser to make evidence appear. See [install](/docs/install/) and
[multi-repository workflow](/docs/multi-repository/).

## What it does not do

| It does not | Because |
|---|---|
| Write the code | Your coding agent implements; Change Loop controls the lifecycle around it |
| Commit, push, publish, or deploy | Those need your separate authority |
| Turn a missing measurement into a pass | Unmeasured stays unmeasured |
| Decide product meaning, acceptance, or Land for you | Those decisions are yours |
| Replace your CI or code review | It runs alongside them and records what it proved |

Next: [one change, start to finish](/docs/journey/), then the
[quickstart](/docs/quickstart/).
