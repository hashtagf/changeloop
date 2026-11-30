# Tasks

> This is the sole implementation ledger.

- [x] **T001** แยกไฟล์ [key:split] [kind:implementation] [paths:.claude/harness/tests/change-atomic-start.test.mjs,.claude/harness/tests/change-atomic-start-2.test.mjs,.claude/harness/tests/fixtures/change-atomic-start-fixture.mjs,.claude/tests/run-all.sh,.claude/tests/README.md,quality/baselines/root/file-size-v1.json,quality/baselines/root/duplication-v1.json,quality/baselines/manifest.json,CHANGELOG.md] [claims:split-atomic-workloads-1,split-atomic-workloads-file-size] — verify: `node --test .claude/harness/tests/change-atomic-start.test.mjs .claude/harness/tests/change-atomic-start-2.test.mjs`
- [x] **T002** ยืนยันการแยก change-atomic-start ตามข้อตกลงใหม่ [key:atomic-only] [paths:.claude/harness/tests/change-atomic-start.test.mjs,.claude/harness/tests/change-atomic-start-2.test.mjs,.claude/harness/tests/fixtures/change-atomic-start-fixture.mjs] [claims:split-atomic-workloads-1,split-atomic-workloads-file-size] — verify: `node --test .claude/harness/tests/change-atomic-start.test.mjs .claude/harness/tests/change-atomic-start-2.test.mjs`
