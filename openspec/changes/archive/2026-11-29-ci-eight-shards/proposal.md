# Change: CI รัน deterministic gate เป็น 8 shard แทน 4 และรีเฟรชเวลา suite จาก CI ล่าสุด

- **Change:** `ci-eight-shards` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

CI รันเป็น 8 shard

## เหตุผล

[Data] CI df8edb08: wall 354s, job 255-352s, suite-seconds ต่อ shard 920-1246; repo PUBLIC

## User story

- **P1** ในฐานะ ผู้ดูแล ฉันต้องการ CI เร็วขึ้น เพื่อ รู้ผลเร็ว Requirement: eight-shards.

## เกณฑ์ความสำเร็จ

- workflow รัน 8 shard
- union ของ 8 shard เท่า --full

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** matrix 8 shard; durations รีเฟรช; เทสต์ selection ตรวจ 8 shard
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่ตัด suite

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ไม่มีผลกับผู้ใช้: CI ของ repo รันเป็น 8 กอง

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.github/workflows/workflow-tests.yml`, `.claude/tests/suite-durations.tsv`, `.claude/tests/harness/run-run-all-selection-tests.sh`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| eight-shards | union 8 | success | T001 | test: `.claude/tests/suite-durations.tsv`, `.claude/tests/harness/run-run-all-selection-tests.sh` | — |
|  | workflow | success | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | eight-shards |  |  |
| non-goals | covered | eight-shards |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for eight-shards.

## Appendix: Amendment history

- Revision 1 (2026-11-29): Discovery needs a counted test result; the selection shell suite prints none, so run the counted durations test with it

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 2 | ไม่มีข้อค้นพบ | — | — | claude-opus |
