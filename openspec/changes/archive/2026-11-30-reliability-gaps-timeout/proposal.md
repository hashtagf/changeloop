# Change: suite harness reliability gaps ได้เพดาน 600 วินาทีเท่ากับ suite apply conflict เพราะมันรัน run-apply-conflict-tests.mjs ชุดเดียวกันภายใน และถูกตัดที่ 300 วินาทีใน release gate

- **Change:** `reliability-gaps-timeout` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

release gate ไม่ตัด harness reliability gaps ก่อนชุด apply conflict ข้างในจะจบ

## เหตุผล

[Data] release run 46449555187 ล้มเพราะ harness reliability gaps หมดเวลาที่ 300 วินาทีขณะรัน run-apply-conflict-tests.mjs ซึ่ง suite apply conflict ที่รันไฟล์เดียวกันได้ 600 วินาที

## User story

- **P1** ในฐานะ ผู้ดูแล ฉันต้องการ release gate ใช้เพดานเดียวกันกับชุด test เดียวกัน เพื่อ release ไม่ล้มเพราะหมดเวลา Requirement: reliability-timeout.

## เกณฑ์ความสำเร็จ

- suite ทั่วไปยัง 300

## ขอบเขต

- **อยู่ในขอบเขต (`test-runner`):** เพิ่ม harness reliability gaps ในกลุ่ม 600 วินาที
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยนการแบ่ง shard

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

release gate ไม่ตัด harness reliability gaps ก่อนชุด apply conflict ข้างในจะจบ

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/tests/run-all.sh`, `.claude/harness/tests/run-all-timeout.test.mjs`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| reliability-timeout | reliability gaps | success | T001 | test: `.claude/tests/run-all.sh`, `.claude/harness/tests/run-all-timeout.test.mjs` | — |
|  | suite ทั่วไป | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | reliability-timeout |  |  |
| failure-path | covered | reliability-timeout |  |  |
| non-goals | covered | reliability-timeout |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for reliability-timeout.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | ไม่มีข้อค้นพบ | — | — | claude-opus |
