# Change: แยก intakeIssues (cognitive complexity 203) ใน investigation-intake.mjs เป็นฟังก์ชันตรวจทีละส่วนที่สั้นและไม่ซับซ้อน โดยข้อความ issue และลำดับเท่าเดิม

- **Change:** `debt-complexity-intake` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

แยก intakeIssues เป็น checker ต่อส่วน

## เหตุผล

[Data] cognitive-complexity 480 finding; intakeIssues complexity 203 (ฟังก์ชันในอันดับต้นที่ไม่ใช่ factory); coverage บรรทัด 100% สาขา 79%; ผู้ใช้สั่ง "ทำหนี้ ที่ค้าง"

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ ฟังก์ชันตรวจอ่านง่าย เพื่อ แก้ส่วนเดียวได้ Requirement: intake-checks-split.

## เกณฑ์ความสำเร็จ

- intakeIssues ไม่อยู่ในรายการ complexity/size
- ข้อความและลำดับ issue เท่าเดิม

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** checker ต่อส่วน
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยนกฎการตรวจ

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ไม่มีผลกับผู้ใช้: ลดความซับซ้อนของการตรวจ investigation intake

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/workflow/validation/investigation-intake.mjs`, `.claude/harness/tests/investigation-intake-equivalence.test.mjs`, `.claude/harness/tests/fixtures/investigation-intake-cases.json`, `quality/baselines/root/cognitive-complexity-v1.json`, `quality/baselines/root/function-size-v1.json`, `quality/baselines/manifest.json`, … +3 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| intake-checks-split | ผลเท่าเดิม | success | T001 | test: `.claude/harness/tests/investigation-intake-equivalence.test.mjs`, `.claude/harness/tests/fixtures/investigation-intake-cases.json`, `.claude/tests/run-all.sh` | — |
|  | ไม่ซับซ้อน | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | intake-checks-split |  |  |
| non-goals | covered | intake-checks-split |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for intake-checks-split.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 2 | ไม่มีข้อค้นพบ | — | — | claude-opus |
