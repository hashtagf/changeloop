# Change: suite upgrade compatibility ได้เพดานเวลา 600 วินาทีเหมือน suite upgrade from 3.7.0 เพราะบน CI runner ของ release gate มันผ่านครบ 65/65 assertion แต่ถูกตัดที่ 300 วินาที

- **Change:** `upgrade-compat-timeout` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

release gate ไม่ล้มเพราะ upgrade compatibility หมดเวลาทั้งที่ผ่านครบ

## เหตุผล

[Data] release workflow run 46446417360: upgrade compatibility ผ่าน 65/65 แต่ถูกตัดที่ 300 วินาทีใน release gate (2/4) ทำให้ release v3.7.12 ไม่ถูกเผยแพร่

## User story

- **P1** ในฐานะ ผู้ดูแล ฉันต้องการ release gate ไม่ล้มเพราะ suite ที่ผ่านแต่ช้า เพื่อ ออก release ได้ Requirement: upgrade-compat-timeout.

## เกณฑ์ความสำเร็จ

- suite อื่นยังได้ 300 วินาที

## ขอบเขต

- **อยู่ในขอบเขต (`test-runner`):** เพิ่ม upgrade compatibility ในกลุ่ม 600 วินาที
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยนเพดานของ suite อื่น

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

release gate ไม่ล้มเพราะ upgrade compatibility หมดเวลาทั้งที่ผ่านครบ

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/tests/run-all.sh`, `.claude/harness/tests/run-all-timeout.test.mjs`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| upgrade-compat-timeout | upgrade compatibility | success | T001 | test: `.claude/tests/run-all.sh`, `.claude/harness/tests/run-all-timeout.test.mjs` | — |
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
| current-behavior | covered | upgrade-compat-timeout |  |  |
| failure-path | covered | upgrade-compat-timeout |  |  |
| non-goals | covered | upgrade-compat-timeout |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for upgrade-compat-timeout.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | ไม่มีข้อค้นพบ | — | — | claude-opus |
