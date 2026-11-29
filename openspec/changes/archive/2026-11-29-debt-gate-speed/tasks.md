# Tasks

> This is the sole implementation ledger.

- [x] **T001** scorecard คำนวณครั้งเดียว [key:memo] [kind:implementation] [paths:scripts/quality/test/scorecard.test.mjs,scripts/quality/test/repository-findings.test.mjs,CHANGELOG.md] [claims:scorecard-once-1,scorecard-once-2] — verify: `node --test scripts/quality/test/scorecard.test.mjs scripts/quality/test/repository-findings.test.mjs`
- [x] **T002** named_in ไม่ fork grep [key:in-shell] [paths:.claude/tests/run-all.sh,.claude/tests/harness/run-run-all-selection-tests.sh] [claims:in-shell-membership-run-all-sh-list-runs,in-shell-membership-named-in-checks-lint] — verify: `sh .claude/tests/harness/run-run-all-selection-tests.sh`
