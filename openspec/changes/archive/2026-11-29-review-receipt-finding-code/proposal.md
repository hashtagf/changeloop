# Change: review ที่มี finding พร้อมรหัสหมวดบันทึกเป็น receipt ได้

- **Change:** `review-receipt-finding-code` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

AI review ที่ส่ง finding พร้อมรหัสหมวดบันทึกเป็น receipt ได้อีกครั้ง

## เหตุผล

[Data] quality-small-fixes ถูกปฏิเสธซ้ำสองรอบด้วย review evidence does not match: attempt เก็บ code ที่ lesson-loop-closure เพิ่ม แต่ normalizedReviewFinding ของ receipt ไม่เก็บ ทำให้ digest ของ findings ไม่ตรง

## เกณฑ์ความสำเร็จ

- review ที่มี finding พร้อมรหัสได้ receipt
- finding ไม่มีรหัสได้ row เดิม

## ขอบเขต

- **อยู่ในขอบเขต (`lesson-loop`):** receipt finding row เก็บ code ด้วยกฎเดียวกับ attempt
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยน reviewProtocol

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected
- **Fixes:** lesson-loop-closure

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

แก้: AI review ที่ส่ง finding พร้อมรหัสหมวดถูกปฏิเสธว่า review evidence does not match ทำให้ Prove ค้าง

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/contracts/review-finding-codes.mjs`, `.claude/harness/runtime/evidence/review-attempt-values.mjs`, `.claude/harness/runtime/evidence/review-closure-receipts.mjs`, `.claude/harness/tests/review-finding-codes.test.mjs`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| receipt-finding-code | finding มีรหัสในรายการ | success | T001 | test: `.claude/harness/tests/review-finding-codes.test.mjs` | — |
|  | finding ไม่มีรหัส | boundary | T001 |  |  |
|  | รหัสนอกรายการ | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (3).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | receipt-finding-code |  |  |
| compatibility | covered | receipt-finding-code |  |  |
| non-goals | covered | receipt-finding-code |  |  |
| input-boundary | covered | receipt-finding-code |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (1); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for receipt-finding-code.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | ไม่มีข้อค้นพบ | — | — | claude-opus |
