# risk-levels Specification

## Purpose
Advisory L1–L5 risk levels: a change's level comes from REVIEW.md paths and the draft, and guides the evidence and review an agent and the user should expect. A level never blocks, adds an approval role, a lane, or a Land gate.
## Requirements
### Requirement: risk-table-parse

The system SHALL parse the first table under a `Risk levels` heading of REVIEW.md in both shapes: the L1–L5 shape (`Level | ระดับ | นิยาม | Paths | Approval | Controls`) and the legacy shape (low, medium, high, critical, displayed as L1, L2, L4, L5). A missing heading SHALL yield no table, and a table without a Level and a Paths column SHALL yield no rows.

#### Scenario: both table shapes parse

- **WHEN** REVIEW.md carries an L1–L5 table or a legacy low/medium/high/critical table
- **THEN** each row yields its level id, definition, paths, approval, and controls, and a legacy row keeps its legacy name

#### Scenario: no table

- **WHEN** REVIEW.md has no `Risk levels` heading
- **THEN** parsing returns null and the path level is not measured

### Requirement: risk-level-is-max-of-path-and-draft

`classifyChangeRisk({ paths, draft, table })` SHALL return the higher of the path level (REVIEW.md paths covering any changed path) and the draft level (Critical→L5, High→L4, Medium→L3, Low→L1 from `impact` and `riskSignals`) with its source (`path` or `draft`) and reasons. A draft `riskLevel` SHALL only raise the level; a lower or malformed value SHALL be ignored with a NOTE in the reasons.

#### Scenario: path outranks draft

- **WHEN** a changed path is covered by an L4 row and the draft alone gives L3
- **THEN** the level is L4 with source `path`

#### Scenario: declared level below the computed level

- **WHEN** the draft declares `riskLevel: "L2"` and the computed level is L4
- **THEN** the level stays L4 and the reasons carry a NOTE that the declared level was ignored

### Requirement: risk-checklist-is-advisory

The system SHALL attach to a level a checklist of items (tests, functional test, integration test at L3, security review, full regression, rollback plan at L4, failure scenario, business impact, recovery plan, rollout plan at L5), each `present`, `missing`, or `unknown`. Without a draft every item SHALL be `unknown`, never `missing`. The level, label (for example `L4 High Risk — Expert Review`), and checklist SHALL appear in the approval package as advisory data and SHALL NOT add a capability, approval role, lane, or Land gate.

#### Scenario: no draft is not missing

- **WHEN** a checklist is requested for a level without a draft
- **THEN** every item is `unknown`

#### Scenario: no level policy keeps fingerprints

- **WHEN** a project has no `Risk levels` table and uses no new draft field
- **THEN** its contract fingerprint, review policy fingerprint, approval package, and proposal.md are byte-identical to the behavior before risk levels
