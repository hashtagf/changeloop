# observability Specification

## Purpose
TBD - created by archiving change optimize-graph-execution-and-lifecycle-latency. Update Purpose after archive.
## Requirements
### Requirement: observable-lifecycle-latency

The system SHALL Versioned telemetry attributes non-overlapping substage duration, queueing, reuse, executed nodes, and peak concurrency without double-counting parent duration.

#### Scenario: A lifecycle invocation performs Change, Build, or Prove preparation and execution

- **WHEN** A lifecycle invocation performs Change, Build, or Prove preparation and execution
- **THEN** Versioned telemetry attributes non-overlapping substage duration, queueing, reuse, executed nodes, and peak concurrency without double-counting parent duration


### Requirement: pending-decisions-digest

`changes --decisions` SHALL list, from durable state only, every decision waiting on the user (owed spec approval lanes, ready-to-land changes, open investigation questions) with the route that resumes each.

#### Scenario: Decisions across changes in one reply

- **GIVEN** one change owes spec approval, one is ready to land, and one investigation asks a question
- **WHEN** the agent runs changes --decisions
- **THEN** the digest lists all three with their routes and makes no provider call or write
