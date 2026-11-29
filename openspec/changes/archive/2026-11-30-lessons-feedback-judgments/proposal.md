# Change: บันทึกใน lessons.md ว่าบทเรียนซ้ำที่เหลือแต่ละแบบบังคับด้วยอะไร: check ที่มีอยู่จริง หรือ judgment พร้อมเหตุผลสำหรับส่วนที่ตรวจด้วยเครื่องไม่ได้

- **Change:** `lessons-feedback-judgments` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

บันทึกการบังคับใช้ของบทเรียนซ้ำที่เหลือ

## เหตุผล

[Data] cloop lessons: open 5 แบบ (scope-drift 11, missing-failure-path 8, docs-drift 6, authority-required 4, data-integrity 4); ผู้ใช้เลือกสร้าง check + บันทึก judgment (e0164d85)

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ บทเรียนแต่ละแบบมีทางรับมือที่ระบุ เพื่อ ไม่ลืมและไม่นับซ้ำผิด Requirement: lessons-recorded.

## เกณฑ์ความสำเร็จ

- cloop lessons ไม่มีบทเรียน open

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** 5 แถวใน openspec/lessons.md
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่สร้าง check ใหม่ในงานนี้ (สร้างแยกแล้ว)

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ไม่มีผลกับผู้ใช้: บันทึกบทเรียนของ repo

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `openspec/lessons.md`, `scripts/quality/test/lessons-recorded.test.mjs`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| lessons-recorded | lessons | success | T001 | static-analysis: `scripts/quality/test/lessons-recorded.test.mjs` | — |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (1).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | lessons-recorded |  |  |
| non-goals | covered | lessons-recorded |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for lessons-recorded.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: The test never runs `cloop lessons` or reads its open/closed status. It asserts only enforcementKind() and file existence, so the scenario's THEN (none of the five codes is open) is inferred rather than checked. If `cloop lessons` judges 'open' by another rule, the test would still pass. (root/scripts/quality/test/lessons-recorded.test.mjs:16) | minor | ยังเปิดอยู่ | claude-opus |
