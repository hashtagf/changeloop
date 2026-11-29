# 0006. Six quality layers, ending in a feedback loop

**Status:** Accepted

## Context

A project's readiness for agent work depends on more than tests: whether
the code is structured so an agent can find the right place, whether static
tools catch whole classes of mistakes, whether guides explain decisions, and
whether review knows what is risky. Mistakes that recur across changes need
to become checks, or the same review repair is paid again and again.

## Decision

`cloop quality readiness` scores six layers, strongest first: codebase
(domain, architecture, code architecture, code), static, verification, prose,
review, and feedback. Each criterion says why it helps the work and what to
do next. The feedback layer counts recurring blocker and review-finding codes
(`cloop lessons`), requires every lesson in `openspec/lessons.md` to name an
existing check, and tracks whether review repairs get rarer over time.

## Consequences

- The next step is always the cheapest gap in the most important layer.
- Recurring mistakes are visible by code and turn into checks.
- Readiness shows that checks exist, not that work improved; `cloop
  outcomes` measures that separately, with comparable before/after rates.

## Alternatives considered

- **Tests-only readiness:** misses the structure and review gaps that cause
  most agent rework.
- **One combined score:** hides which layer to fix next.
