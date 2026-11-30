# Change: quality lane ที่ล้มบน workspace เดียวกับที่ lane นั้นเคยผ่าน ถูกรันซ้ำหนึ่งครั้งทันที ถ้ารอบซ้ำผ่าน lane เป็น pass ที่มีป้าย flaky พร้อมผลทั้งสองรอบและบันทึกลง flaky log ถ้าล้มอีกเป็น fail พร้อมหมายเหตุว่าเคยผ่านบนโค้ดเดียวกัน

- **Change:** `flaky-test-classification` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

quality lane ที่ล้มบนโค้ดเดียวกับที่เคยผ่าน รันซ้ำหนึ่งครั้งและติดป้าย flaky แทนการส่งซ่อมโค้ด

## เหตุผล

[Plan] docs/reports/agent-speed-accuracy-plan-2026-11-30.md change 6: ไม่มีการแยก test ที่ล้มแบบสุ่มออกจาก defect จริง agent เสียรอบซ่อมกับโค้ดที่ไม่ผิด หรือรันซ้ำเองโดยไม่มีหลักฐาน

## User story

- **P1** ในฐานะ agent ที่ซ่อมงาน ฉันต้องการ ไม่ถูกส่งไปแก้โค้ดเพราะ test ล้มแบบสุ่ม เพื่อ ไม่เสียรอบซ่อมและไม่แก้โค้ดที่ถูก Requirement: flaky-rerun, flaky-record.

## เกณฑ์ความสำเร็จ

- รันซ้ำเฉพาะเมื่อ workspaceDigest ตรงกับรอบที่เคยผ่าน
- รันซ้ำไม่เกินหนึ่งครั้ง
- ผลทั้งสองรอบถูกเก็บ

## ขอบเขต

- **อยู่ในขอบเขต (`quality-tooling`):** โมดูลใหม่ quality/flaky-lanes.mjs; quality run รันซ้ำ lane ที่ล้มบน workspace ที่เคยผ่าน; .foundation/quality/flaky.jsonl บันทึก lane ที่ไม่เสถียร
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่ quarantine test อัตโนมัติ
- ไม่รันซ้ำระดับ test เดี่ยวภายใน lane
- ไม่รันซ้ำ lane ที่ล้มบนโค้ดที่ยังไม่เคยผ่าน

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

quality lane ที่ล้มบนโค้ดเดียวกับที่เคยผ่าน รันซ้ำหนึ่งครั้งและติดป้าย flaky แทนการส่งซ่อมโค้ด

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/quality/flaky-lanes.mjs`, `.claude/harness/runtime/quality/quality-runtime.mjs`, `.claude/harness/tests/flaky-lanes.test.mjs`, `.claude/harness/CONSUMER-QUALITY.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, … +1 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| flaky-rerun | ล้มแล้วผ่าน | success | T001 | test: `.claude/harness/tests/flaky-lanes.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | โค้ดใหม่ | boundary | T001 |  |  |
|  | ล้มสองครั้ง | failure | T001 |  |  |
| flaky-record | บันทึก | success | T001 | test: `.claude/harness/tests/flaky-lanes.test.mjs`, `.claude/tests/run-all.sh` | — |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (4).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | flaky-rerun |  |  |
| failure-path | covered | flaky-rerun |  |  |
| non-goals | covered | flaky-record |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for flaky-rerun, flaky-record.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1-history-hides-flaky: A flaky lane is written to the lane status history as a plain `pass`. The failed first run is never recorded, and the entry carries no flaky mark. The readiness check `tests-stable` (pyramid-readiness.mjs:440-449) detects flakiness only when the same `workspaceDigest` has both `pass` and `fail` in that history. After this change a test that fails and then passes on rerun leaves only a `pass` row, so `tests-stable` reports the lane as stable. The new `flaky.jsonl` is read by nothing. The change therefore weakens existing readiness assurance for the flakiness it newly classifies. Fix by recording the flaky mark and the first result in the history entry, or by having readiness count `flaky.jsonl` rows or flaky-marked entries. Add a test that a flaky lane still makes `tests-stable` unmet. (root/.claude/harness/runtime/quality/quality-runtime.mjs:534) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | f2-flaky-log-write-uncaught: `mkdirSync` and `appendFileSync` for `flaky.jsonl` are unguarded. If the log cannot be written (permissions, disk full), the whole `quality run` throws after the lane has already run twice. The lane verdict and the status history are lost. No test covers this path. (root/.claude/harness/runtime/quality/flaky-lanes.mjs:53) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f3-rerun-nonpass-message: `second.status !== "pass"` includes statuses such as `unavailable` or an error. The attached reason still says "failed twice on a workspace this lane passed on", which is inaccurate for those. `laneHistory` also now rethrows read errors other than ENOENT or SyntaxError (EACCES, EISDIR). The old code swallowed all of them, so a status path that cannot be read can now crash the run. (root/.claude/harness/runtime/quality/flaky-lanes.mjs:47) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f4-record-test-weak: The flaky-record test checks only that one row exists and that `lane` is `test`. The requirement also names `repository`, `change`, `workspaceDigest` and the time, and none of these is asserted. The `lane.durationMs` and history duration now include both runs, and nothing tests or documents that. (root/.claude/harness/tests/flaky-lanes.test.mjs:78) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | f5-no-readiness-assertion: The regression asserts the history statuses `[pass, fail, pass]` and `history[1].flaky`. It never runs the `tests-stable` readiness evaluation. A later change to the history shape or to the readiness filter could break the link between flaky lanes and `tests-stable` without failing this test. Non-blocking: the history shape it asserts is exactly what readiness reads. (root/.claude/harness/tests/flaky-lanes.test.mjs:71) | minor | ยังเปิดอยู่ | claude-opus |
