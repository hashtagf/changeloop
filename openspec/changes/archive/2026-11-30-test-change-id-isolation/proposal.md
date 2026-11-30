# Change: checks-outside-the-change.test.mjs ไม่ส่ง FOUNDATION_CHANGE_ID ของผู้เรียกให้ quality-run ลูก จึงผ่านเมื่อรันภายใน Prove

- **Change:** `test-change-id-isolation` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

เทสต์ checks-outside-the-change ไม่รับ change id ของผู้เรียก

## เหตุผล

[Data] FOUNDATION_CHANGE_ID=x ทำให้เทสต์ล้ม ENOENT; Prove ของ coverage-baseline-raise ล้มจากจุดนี้

## User story

- **P1** ในฐานะ agent ฉันต้องการ coverage ratchet ผ่านใน Prove เพื่อ ไม่ติดเพราะเทสต์รั่ว env Requirement: child-env-isolated.

## เกณฑ์ความสำเร็จ

- เทสต์ผ่านเมื่อตั้ง FOUNDATION_CHANGE_ID

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** ลบ FOUNDATION_CHANGE_ID ใน env ของลูก
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยน quality-run

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ไม่มีผลกับผู้ใช้: แยกเทสต์ออกจาก change id ของผู้เรียก

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/tests/checks-outside-the-change.test.mjs`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| child-env-isolated | ผู้เรียกอยู่ใน change | success | T001 | test: `.claude/harness/tests/checks-outside-the-change.test.mjs` | — |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (1).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | child-env-isolated |  |  |
| non-goals | covered | child-env-isolated |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for child-env-isolated.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: The scenario's GIVEN is FOUNDATION_CHANGE_ID=x, but no test sets that variable in the parent and shows the child ignores it. The scrub is only exercised when the caller already has the variable, for example inside Prove. A plain run would pass with or without the delete, so a regression of this line would not be caught by a deterministic test. Consider setting process.env.FOUNDATION_CHANGE_ID='x' in the test before spawning, then restoring it afterwards. (root/.claude/harness/tests/checks-outside-the-change.test.mjs:48) | minor | ยังเปิดอยู่ | claude-opus |
