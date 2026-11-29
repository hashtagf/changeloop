# Change: แก้จุดซ้อนลึกเกิน 5 ชั้นทั้ง 3 จุดโดยพฤติกรรมไม่เปลี่ยน และลด baseline nesting-depth เป็น 0

- **Change:** `debt-nesting-1` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

แก้จุดซ้อนลึก 3 จุด

## เหตุผล

[Data] nesting-depth baseline 3 finding; ผู้ใช้เลือกทำหนี้ทั้ง 4 การ์ด (b76c6543)

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ โค้ดไม่ซ้อนลึก เพื่อ อ่านง่าย Requirement: no-deep-nesting.

## เกณฑ์ความสำเร็จ

- nesting-depth finding เป็น 0
- เทสต์ของไฟล์ที่แตะผ่านเท่าเดิม

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** แยก block ซ้อนใน 3 ไฟล์
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยนพฤติกรรม

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ไม่มีผลกับผู้ใช้: ลดการซ้อนลึกในโค้ด benchmark และเทสต์

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/tests/bench/openspec-native/run.mjs`, `.claude/tests/docs/skill-helper-tests.py`, `scripts/quality/run-shipping-semantic-mutation.mjs`, `quality/baselines/root/nesting-depth-v1.json`, `quality/baselines/manifest.json`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| no-deep-nesting | ไม่มี finding | success | T001 | test: `.claude/tests/bench/openspec-native/run.mjs` | — |
|  | พฤติกรรมเดิม | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | no-deep-nesting |  |  |
| non-goals | covered | no-deep-nesting |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for no-deep-nesting.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | ไม่มีข้อค้นพบ | — | — | claude-opus |
