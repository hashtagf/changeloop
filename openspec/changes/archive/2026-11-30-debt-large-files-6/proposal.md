# Change: แยก semantic-draft.test.mjs (3660 บรรทัด) เป็นสี่ไฟล์ไม่เกิน 1000 บรรทัดพร้อม fixture ร่วม โดยเทสต์เท่าเดิม

- **Change:** `debt-large-files-6` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

แยกไฟล์เทสต์ semantic draft เป็นสี่ไฟล์

## เหตุผล

[Data] semantic-draft.test.mjs 3660 บรรทัด 131 เทสต์ ไฟล์ใหญ่ที่สุดใน baseline file-size; ผู้ใช้สั่ง "ทำหนี้ ที่ค้าง"

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ ไฟล์เทสต์ไม่เกินเพดาน เพื่อ อ่านง่าย Requirement: split-semantic-draft.

## เกณฑ์ความสำเร็จ

- สี่ไฟล์ไม่เกิน 1000 บรรทัด
- 131 เทสต์ผ่าน

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** fixture ร่วม; ไฟล์ใหม่ใน suite เดิม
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

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/tests/semantic-draft.test.mjs`, `.claude/harness/tests/semantic-draft-2.test.mjs`, `.claude/harness/tests/semantic-draft-3.test.mjs`, `.claude/harness/tests/semantic-draft-4.test.mjs`, `.claude/harness/tests/fixtures/semantic-draft-fixture.mjs`, `.claude/tests/run-all.sh`, … +4 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| split-semantic-draft | เทสต์ครบ | success | T001 | test: `.claude/harness/tests/semantic-draft.test.mjs`, `.claude/harness/tests/semantic-draft-2.test.mjs`, `.claude/harness/tests/semantic-draft-3.test.mjs`, `.claude/harness/tests/semantic-draft-4.test.mjs`, `.claude/harness/tests/fixtures/semantic-draft-fixture.mjs`, `.claude/tests/run-all.sh` | — |
|  | ไม่เกินเพดาน | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | split-semantic-draft |  |  |
| non-goals | covered | split-semantic-draft |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for split-semantic-draft.

## Appendix: Amendment history

- Revision 1 (2026-11-30): The original file holds 132 tests (131 was a miscount); split duplicates move into the new files, so the duplication baseline is re-recorded at the same total

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 2 | fixture-unused-test-import: The shared fixture imports `test` from node:test, but no export uses it (the only other `test` matches are string literals). It is a dead import left from copying the original test file's header. Loading a non-test module through node:test is also unnecessary and could trip an unused-import lint rule. Remove the import. (root/.claude/harness/tests/fixtures/semantic-draft-fixture.mjs:2) | minor | ยังเปิดอยู่ | claude-opus |
