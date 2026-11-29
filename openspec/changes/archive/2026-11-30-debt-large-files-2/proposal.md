# Change: แยก advance-recovery.test.mjs และ sandbox-create-phases.test.mjs ที่เกิน 1000 บรรทัด เป็นสองไฟล์พร้อม fixture ร่วม โดยเทสต์เท่าเดิม

- **Change:** `debt-large-files-2` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

แยกไฟล์เทสต์ advance recovery และ sandbox create phases

## เหตุผล

[Data] file-size baseline 14 ไฟล์; advance-recovery 1165 บรรทัด 51 เทสต์, sandbox-create-phases 1319 บรรทัด 50 เทสต์; ผู้ใช้สั่ง "ทำหนี้ ที่ค้าง"

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ ไฟล์เทสต์ไม่เกินเพดาน เพื่อ อ่านง่าย Requirement: split-two-tests.

## เกณฑ์ความสำเร็จ

- ไม่มีไฟล์ใดในสี่ไฟล์เกิน 1000 บรรทัด
- จำนวนเทสต์รวมเท่าเดิม

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** fixture ร่วม; ไฟล์เทสต์ที่สองลงทะเบียนใน suite เดิม
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยน runtime หรือเนื้อเทสต์

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ไม่มีผลกับผู้ใช้: แยกไฟล์เทสต์

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/tests/advance-recovery.test.mjs`, `.claude/harness/tests/advance-recovery-2.test.mjs`, `.claude/harness/tests/fixtures/advance-recovery-fixture.mjs`, `.claude/harness/tests/sandbox-create-phases.test.mjs`, `.claude/harness/tests/sandbox-create-phases-2.test.mjs`, `.claude/harness/tests/fixtures/sandbox-create-phases-fixture.mjs`, … +5 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| split-two-tests | เทสต์ครบ | success | T001 | test: `.claude/harness/tests/advance-recovery.test.mjs`, `.claude/harness/tests/advance-recovery-2.test.mjs`, `.claude/harness/tests/fixtures/advance-recovery-fixture.mjs`, `.claude/harness/tests/sandbox-create-phases.test.mjs`, `.claude/harness/tests/sandbox-create-phases-2.test.mjs`, `.claude/harness/tests/fixtures/sandbox-create-phases-fixture.mjs`, `.claude/tests/run-all.sh` | — |
|  | ไม่เกินเพดาน | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | split-two-tests |  |  |
| non-goals | covered | split-two-tests |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for split-two-tests.

## Appendix: Amendment history

- Revision 1 (2026-11-29): A duplicate block moved with the split was extracted; the lowered duplication baseline is part of this change

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: README row for sandbox-create-phases.test.mjs still says '(50 cases)' but the file now holds 29 tests; the other 21 are in sandbox-create-phases-2.test.mjs. Line 262 also still credits advance-recovery.test.mjs with 'actionable v6 guidance', which moved to advance-recovery-2.test.mjs (actionableGuidance test near line 89). (root/.claude/tests/README.md:460) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F2: New assertRepaired/repairContext helpers merge repeated prepareBuild contexts, and the duplication baseline was regenerated (CHANGELOG: 418 -> 415). This goes beyond the agreed 'split into two files with a shared fixture'. It looks behaviour-preserving, but the original test bodies could not be compared under diff-only review. (root/.claude/harness/tests/sandbox-create-phases-2.test.mjs:79) | minor | แก้แล้วในรอบ 2 | claude-opus |
