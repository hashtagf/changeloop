# 0001. The compiled OpenSpec packet is the agreement

**Status:** Accepted

## Context

An AI coding agent needs a fixed statement of what to build and what will
count as done. Free chat drifts, and a harness-private format would lock
users into Change Loop and leave reviewers without a standard artifact.

## Decision

The agent states semantics once in a typed draft (`change.json` plus authored
prose), and `change start` compiles it into an OpenSpec change packet with
stable links, derived sections, and conditional artifacts. That compiled
packet is the source of truth for Build, Prove, and Land; the draft and
`.foundation` state are inputs and records, not the agreement. The agreement
changes only through a new draft or a semantic amendment, never by
hand-editing the packet.

## Consequences

- Every phase reads one artifact, so review and proof bind to the same claims.
- Users keep a standard OpenSpec history that outlives Change Loop.
- The compiler must reject a draft that would compile into an invalid
  packet; intake checks catch the known causes before compile.

## Alternatives considered

- **Harness-private agreement format:** simpler to evolve, but not portable
  and not reviewable with existing tools.
- **Hand-written OpenSpec packets:** the agent rewrites generated sections
  inconsistently, and task IDs and checkboxes drift from the evidence.
