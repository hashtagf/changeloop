# Change: test ที่รันจาก session ของ Pi ไม่นำ telemetry จาก session จริงของผู้รันเข้า fixture: run-all.sh และ test library ล้าง PI_SESSION_FILE เหมือนตัวแปร host อื่น และ oracle ของ lane shop-ops-modules นับ test ที่ส่งมาด้วยพฤติกรรม ไม่ใช่จำนวนไฟล์

- **Change:** `pi-session-test-isolation` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

test ที่รันจาก Pi ไม่นำ telemetry ของ session จริงเข้า fixture

## เหตุผล

[Data] default gate จาก Pi session ล้ม 4 ข้อใน evidence telemetry (expected 162 got 2383) เพราะ PI_SESSION_FILE ไม่ถูกล้าง และ lab shop-ops-modules ล้ม CASE_TESTS_EXIST ทุก arm เพราะ oracle นับไฟล์แทนพฤติกรรม

## User story

- **P1** ในฐานะ ผู้ดูแลที่ใช้ Pi ฉันต้องการ default gate ให้ผลเหมือนกันไม่ว่ากำลังพิมพ์อยู่หรือไม่ เพื่อ ไม่ได้ผลล้มปลอม Requirement: runner-pi-isolation, shop-ops-tests-oracle.

## เกณฑ์ความสำเร็จ

- ตัวแปรของ Pi ไม่เข้า suite
- oracle ตัดสินจากพฤติกรรม

## ขอบเขต

- **อยู่ในขอบเขต (`test-runner`):** ล้าง PI_SESSION_FILE ใน run-all.sh และ assert.sh; CASE_TESTS_EXIST: suite ที่ส่งมาผ่านบนโค้ดใหม่และล้มบน src ของ seed
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยนการอ่าน PI_SESSION_FILE ของ runtime

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

test ที่รันจาก Pi ไม่นำ telemetry ของ session จริงเข้า fixture

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/tests/run-all.sh`, `.claude/tests/lib/assert.sh`, `.claude/tests/harness/run-run-all-control-tests.sh`, `.claude/tests/bench/tasks/48-shop-ops-modules/oracle/check.mjs`, `.claude/tests/bench/tests/openspec-native-shop-ops.test.mjs`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| runner-pi-isolation | run-all | success | T001 | test: `.claude/tests/run-all.sh`, `.claude/tests/lib/assert.sh`, `.claude/tests/harness/run-run-all-control-tests.sh`, `.claude/tests/bench/tasks/48-shop-ops-modules/oracle/check.mjs`, `.claude/tests/bench/tests/openspec-native-shop-ops.test.mjs` | — |
|  | test library | failure | T001 |  |  |
| shop-ops-tests-oracle | test ในไฟล์เดิม | success | T001 | test: `.claude/tests/run-all.sh`, `.claude/tests/lib/assert.sh`, `.claude/tests/harness/run-run-all-control-tests.sh`, `.claude/tests/bench/tasks/48-shop-ops-modules/oracle/check.mjs`, `.claude/tests/bench/tests/openspec-native-shop-ops.test.mjs` | — |
|  | test ที่ไม่ทดสอบของใหม่ | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (4).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | runner-pi-isolation |  |  |
| failure-path | covered | shop-ops-tests-oracle |  |  |
| non-goals | covered | runner-pi-isolation |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (2); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for runner-pi-isolation, shop-ops-tests-oracle.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: In `CASE_TESTS_EXIST`, `node(["--test"], base) !== 0` also counts a spawn error or timeout (`status` is `null`) as the seed run failing, which passes the case. An infrastructure failure on the seed side could therefore be reported as the delivered tests proving the new behavior. Checking for a numeric non-zero status would close this. (root/.claude/tests/bench/tasks/48-shop-ops-modules/oracle/check.mjs:66) | minor | แก้แล้วในรอบ 2 | claude-opus |
