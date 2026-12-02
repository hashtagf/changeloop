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

### Requirement: structured-lane-reuse-needs-touched

A lane judged by structured results (a built-in adapter or a `protocol` lane) SHALL be reused only when its status was recorded by a `--touched` run. Its digest SHALL also cover the adapter version, the lane baseline, the quality policy, and the files measured (the lane's `paths`, else the change's changed files).

#### Scenario: structured result without touched mark

- **WHEN** a structured lane passed in a full run without the touched mark
- **THEN** it runs again on the current workspace

### Requirement: unaffected-lane-skip

A lane that declares `paths` SHALL be skipped as `not-affected` when the change touches none of them, reporting the last status. An undeclared digest or unreadable file SHALL make the lane run, never be reported as passed.

#### Scenario: change touches no lane path

- **WHEN** no changed file matches the lane's `paths`
- **THEN** the lane is reported `pass` with assurance `not-affected` and the reason names the paths
