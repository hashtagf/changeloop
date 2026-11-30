# Change: แยก pull-request-runtime.test.mjs และ advance-runtime.test.mjs ที่เกิน 1000 บรรทัด เป็นสองไฟล์พร้อม fixture ร่วม โดยเทสต์เท่าเดิม

- **Change:** `debt-large-files-3` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

แยกไฟล์เทสต์ pull request runtime และ advance runtime

## เหตุผล

[Data] file-size baseline 12 ไฟล์; pull-request-runtime 1190 บรรทัด, advance-runtime 1481 บรรทัด; ผู้ใช้สั่ง "ทำหนี้ ที่ค้าง"

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ ไฟล์เทสต์ไม่เกินเพดาน เพื่อ อ่านง่าย Requirement: split-two-more-tests.

## เกณฑ์ความสำเร็จ

- ไม่มีไฟล์ใดในหกไฟล์เกิน 1000 บรรทัด
- จำนวนเทสต์รวมเท่าเดิม

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** fixture ร่วม; ไฟล์ที่สองลงทะเบียนใน suite เดิม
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

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/tests/pull-request-runtime.test.mjs`, `.claude/harness/tests/pull-request-runtime-2.test.mjs`, `.claude/harness/tests/fixtures/pull-request-runtime-fixture.mjs`, `.claude/harness/tests/advance-runtime.test.mjs`, `.claude/harness/tests/advance-runtime-2.test.mjs`, `.claude/harness/tests/fixtures/advance-runtime-fixture.mjs`, … +6 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| split-two-more-tests | เทสต์ครบ | success | T001 | test: `.claude/harness/tests/pull-request-runtime.test.mjs`, `.claude/harness/tests/pull-request-runtime-2.test.mjs`, `.claude/harness/tests/fixtures/pull-request-runtime-fixture.mjs`, `.claude/harness/tests/advance-runtime.test.mjs`, `.claude/harness/tests/advance-runtime-2.test.mjs`, `.claude/harness/tests/fixtures/advance-runtime-fixture.mjs`, `.claude/tests/run-all.sh` | — |
|  | ไม่เกินเพดาน | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | split-two-more-tests |  |  |
| non-goals | covered | split-two-more-tests |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for split-two-more-tests.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: Two stray blank lines after the header comment (lines 2-3), left over from removing the imports. Formatting only, not a functional issue. (root/.claude/harness/tests/fixtures/advance-runtime-fixture.mjs:2) | minor | ยังเปิดอยู่ | claude-opus |
