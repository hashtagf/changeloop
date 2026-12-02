# review-finding-checks Specification

## Purpose
Review finding checks: a review finding code that recurs across distinct changes becomes an advisory proposal for a permanent check, made through the normal change route, so the same repair is not paid repeatedly.
## Requirements
### Requirement: finding-category-maps-to-check

`suggestedCheck(code, "review")` SHALL map review finding categories to the strongest check that can catch them (boundary-violation to dependency-rule, contract-drift to contract-compatibility-check, docs-drift and test-cannot-fail to lint-rule, security to authorization-test, missing-failure-path, data-integrity and performance to failure-path-test, silent-pass to silent-pass-test, concurrency to idempotency-test). An unmapped code SHALL be `investigate`.

#### Scenario: silent pass

- **WHEN** the review finding code is `silent-pass`
- **THEN** the suggested check is `silent-pass-test` and its enforcement says to assert unmeasured or failed, never met, clean, or zero

### Requirement: draft-check-is-a-starting-point

For a check with architecture, lint, type, or test enforcement the system SHALL produce a draft check (kind, path, outline) and an adoption draft (`change.json` with `enforces`, one failing scenario per recorded change and one passing scenario) and SHALL NOT apply any rule. An `investigate` check SHALL have no draft.

#### Scenario: investigate has no adoption draft

- **WHEN** a code maps to `investigate`
- **THEN** no adoption draft is produced

### Requirement: recurring-findings-by-folder

`recurringReviewFindings(root, folder)` SHALL return at most three `{ code, summary, changes }` entries for review finding codes seen in at least two distinct changes under the folder, ordered by change count then code, ignoring the code `other` and malformed codes. An unreadable or empty store SHALL return an empty list, never a guess.

#### Scenario: below the minimum

- **WHEN** a code appears in only one change under the folder
- **THEN** it is not returned

#### Scenario: other folder

- **WHEN** the findings' paths are outside the folder
- **THEN** they are not counted
