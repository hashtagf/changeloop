# Tasks

> This is the sole implementation ledger.

- [x] **T001** exemption และร้อยละ [key:runtime] [kind:implementation] [paths:.claude/harness/runtime/composition/pyramid-readiness-command.mjs,.claude/harness/runtime/quality/pyramid-readiness.mjs,.claude/harness/tests/pyramid-readiness.test.mjs,.claude/harness/tests/readiness-truth.test.mjs,.claude/tests/run-all.sh,.claude/tests/README.md,CHANGELOG.md] [claims:declared-lane-applies-readiness,declared-lane-applies-readiness-2,exact-rate-readiness,exact-rate-readiness-2] — verify: `node --test .claude/harness/tests/pyramid-readiness.test.mjs .claude/harness/tests/readiness-truth.test.mjs`
- [x] **T002** scorecard ตรงกับ readiness [key:scorecard] [kind:implementation] [paths:scripts/quality/scorecard.mjs,scripts/quality/test/scorecard.test.mjs,.claude/harness/runtime/quality/quality-lanes.mjs,.claude/harness/README.md,.claude/tests/README.md,.claude/tests/run-all.sh,CHANGELOG.md] [claims:scorecard-matches-readiness-scorecard-readiness,scorecard-matches-readiness-scorecard-lessons] — verify: `node --test scripts/quality/test/scorecard.test.mjs`
