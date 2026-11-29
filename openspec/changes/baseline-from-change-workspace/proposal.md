# Change: quality baseline --write ภายใน change ใช้เฉพาะผลวัดที่วัดจาก workspace ของ change นั้น ผลวัดที่มาจากที่อื่นหรือเนื้อหาเก่าถูกปฏิเสธพร้อมคำสั่งวัดใหม่

- **Change:** `baseline-from-change-workspace` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

baseline ใน change บันทึกจากผลวัดของ workspace ของ change เท่านั้น

## เหตุผล

[Data] debt-test-duplication-2: baseline ถูกเขียนจากผลวัดบน main (426) ทั้งที่ workspace มี 418; data-integrity เกิดใน 4 changes

## User story

- **P1** ในฐานะ ผู้ดูแล ฉันต้องการ baseline ตรงกับโค้ดที่ Land เพื่อ ratchet จับของเดิมที่กลับมาได้ Requirement: baseline-current-workspace.

## เกณฑ์ความสำเร็จ

- ผลวัดเก่าถูกปฏิเสธ
- ไม่มีไฟล์ baseline หรือ manifest ถูกเขียนเมื่อปฏิเสธ

## ขอบเขต

- **อยู่ในขอบเขต (`quality-tooling`):** แยก baseline() ออกเป็น quality-baseline.mjs; ตรวจ workspaceDigest
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยนการบันทึก baseline นอก change

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

การบันทึก quality baseline ใน change ปฏิเสธผลวัดที่ไม่ได้วัดจากโค้ดของ change นั้น

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/quality/quality-runtime.mjs`, `.claude/harness/runtime/quality/quality-baseline.mjs`, `.claude/harness/tests/quality-baseline.test.mjs`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `.claude/harness/CONSUMER-QUALITY.md`, … +1 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| baseline-current-workspace | ผลวัดปัจจุบัน | success | T001 | test: `.claude/harness/tests/quality-baseline.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | นอก change | boundary | T001 |  |  |
|  | ผลวัดเก่า | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (3).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | baseline-current-workspace |  |  |
| failure-path | covered | baseline-current-workspace |  |  |
| non-goals | covered | baseline-current-workspace |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for baseline-current-workspace.
