# build-self-check Specification

## Purpose
The Build self-check: `quality run --change <id> --touched` runs the lanes whose cost scales with the edit and records statuses that Prove reuses when the inputs match, so the same content is not measured twice.
## Requirements
### Requirement: touched-self-check-scope

`quality run --change <id> --touched` SHALL run only the findings lanes, the CRAP lane, and a test lane that declares `affected`. It SHALL require `--change`, SHALL be report-only, and SHALL NOT replace the full quality summary.

#### Scenario: touched without a change

- **WHEN** `quality run --touched` is invoked without `--change`
- **THEN** the command fails with a message that `--change <id>` is required

#### Scenario: summary is not replaced

- **WHEN** a touched self-check completes
- **THEN** the full `summary.json` is not rewritten and each recorded lane status is marked `touched`

### Requirement: lane-reuse-by-input-digest

Inside a change and outside `--full`, a lane that declares `paths` SHALL NOT run again when its last recorded status is a full-assurance pass by the same change and its input digest is unchanged. The digest SHALL cover every matching repository file with its content plus the lane key, command, affected command, cwd, paths, and the quality configuration. A failure, a reduced-assurance pass, a result of another change, a result from outside a change, a missing digest, or `reuse: false` SHALL cause the lane to run.

#### Scenario: unchanged inputs are reused

- **WHEN** a lane passed in this change and no file it measures, nor its command or configuration, changed
- **THEN** the lane is reported with assurance `reused` and `durationMs` 0 without executing

#### Scenario: failure never reused

- **WHEN** the last recorded status of the lane is a failure
- **THEN** the lane runs

#### Scenario: full run always measures

- **WHEN** the run is `--full`
- **THEN** no lane is reused or skipped

### Requirement: structured-lane-reuse

A lane judged by structured results (a built-in adapter or a `protocol` lane) SHALL be reused only on a digest that also covers the adapter version, the lane baseline, and the quality policy. When the status was recorded by a `--touched` run, the digest covers the files measured (the lane's `paths`, else the change's changed files). Otherwise the lane SHALL declare `paths`, and the digest SHALL also cover the policy exceptions, the change's base commit, and its changed files. A `dependency-vulnerabilities` lane SHALL be reused only from a `--touched` run.

#### Scenario: structured result with unchanged inputs

- **WHEN** a structured lane that declares `paths` passed in this change and nothing its digest covers changed
- **THEN** the lane is reported with assurance `reused` without executing

#### Scenario: baseline, policy, or base commit moved

- **WHEN** the lane's baseline, the quality policy, or the change's base commit changed since that pass
- **THEN** the lane runs

#### Scenario: structured lane without paths

- **WHEN** a structured lane without `paths` passed in a full run without the touched mark
- **THEN** it runs again on the current workspace

### Requirement: light-lanes-first

Inside a change, a quality run SHALL run light lanes before heavy ones. A lane is heavy when its recorded runs average 60 seconds or more and it is not a test lane, or when it reads a heavy lane's output through `after`. When an enforced run of the whole change already has a failing required lane or scope issue, each heavy lane that is not reused or skipped SHALL be reported `unavailable` with assurance `postponed` and SHALL NOT be reported as passed. Report mode, `--full`, a single lane, a shard, the Land gate, and a run without a change SHALL run every lane.

#### Scenario: a light lane fails

- **WHEN** a light lane fails in an enforced run of the change
- **THEN** heavy lanes are not executed, the run fails, and its message names them as not run

#### Scenario: the light lanes pass

- **WHEN** every light lane passes
- **THEN** the heavy lanes run in the same run

### Requirement: quality-round-record

Each run of every lane of a change SHALL append one row to `.foundation/logs/<change>/quality-rounds.jsonl` with its cause, the files changed since the round before, how that round ended, and each lane's status and time. The record SHALL NOT change a verdict, and a record that cannot be read or written SHALL NOT fail the run.

#### Scenario: same content

- **WHEN** a round runs on the same base, configuration, and files as the round before
- **THEN** its cause is `same-content`

### Requirement: unaffected-lane-skip

A lane that declares `paths` SHALL be skipped as `not-affected` when the change touches none of them, reporting the last status. An undeclared digest or unreadable file SHALL make the lane run, never be reported as passed.

#### Scenario: change touches no lane path

- **WHEN** no changed file matches the lane's `paths`
- **THEN** the lane is reported `pass` with assurance `not-affected` and the reason names the paths
