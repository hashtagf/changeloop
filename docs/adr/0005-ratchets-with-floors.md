# 0005. Quality is enforced by ratchets with floors

**Status:** Accepted

## Context

Brownfield projects already carry lint findings, large files, complex
functions, and copied code. A fixed threshold either fails every change on
day one or is set so loosely it measures nothing, and a readiness score that
can be bought with a lax setting is not trustworthy.

## Decision

Each quality lane records a baseline of existing findings and fails only on
new ones (a ratchet); improvements lower the baseline. Codebase lanes have
floors (files 1000 lines, functions 80 lines, cognitive complexity 15,
nesting 5, a copy window of 8 lines, no cycles): a lane set looser than its
floor still ratchets, but its readiness row is unmet. Anything not measured
is reported as unmeasured, never as zero or a pass.

## Consequences

- Old debt never blocks unrelated work; new debt is stopped at the change
  that adds it.
- Scores move only when the code or the checks really change.
- Agents sometimes refactor to stay under a ratchet instead of growing a
  file, which costs time in the change but keeps the codebase from decaying.

## Alternatives considered

- **Fixed thresholds:** blocks adoption or measures nothing.
- **Report-only metrics:** easy to adopt, but nothing stops regressions.
