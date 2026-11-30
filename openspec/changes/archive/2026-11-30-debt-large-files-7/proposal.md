# Change: แยก openspec-native-runner.test.mjs ที่เกิน 1000 บรรทัด เป็นสองไฟล์พร้อม fixture ร่วม โดยเทสต์เท่าเดิม

- **Change:** `debt-large-files-7` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

แยกไฟล์เทสต์ openspec native runner

## เหตุผล

[Data] openspec-native-runner.test.mjs 1587 บรรทัด 59 เทสต์; ผู้ใช้สั่ง "ทำหนี้ ที่ค้าง"

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ ไฟล์เทสต์ไม่เกินเพดาน เพื่อ อ่านง่าย Requirement: split-native-runner.

## เกณฑ์ความสำเร็จ

- สองไฟล์ไม่เกิน 1000 บรรทัด
- 59 เทสต์ผ่าน

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** fixture ร่วม; ไฟล์ที่สองใน suite เดิม
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยน run.mjs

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

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/tests/bench/tests/openspec-native-runner.test.mjs`, `.claude/tests/bench/tests/openspec-native-runner-2.test.mjs`, `.claude/tests/bench/tests/fixtures/openspec-native-runner-fixture.mjs`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `quality/baselines/root/file-size-v1.json`, … +2 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| split-native-runner | เทสต์ครบ | success | T001 | test: `.claude/tests/bench/tests/openspec-native-runner.test.mjs`, `.claude/tests/bench/tests/openspec-native-runner-2.test.mjs`, `.claude/tests/bench/tests/fixtures/openspec-native-runner-fixture.mjs`, `.claude/tests/run-all.sh` | — |
|  | ไม่เกินเพดาน | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | split-native-runner |  |  |
| non-goals | covered | split-native-runner |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for split-native-runner.

## Appendix: Amendment history

- Revision 1 (2026-11-30): The split moves duplicate blocks into the new file at the same total (414); the duplication baseline is re-recorded

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: `writeFileSync` is still imported from node:fs, but the file no longer calls it. It was only needed by the `write()` helper that moved to the fixture. The two remaining mentions (lines 68 and 76) are inside string literals that build host scripts, so the import is dead and can be removed. (root/.claude/tests/bench/tests/openspec-native-runner.test.mjs:3) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | F2: The new entry is added under its own `### Changed` heading directly above the existing `### Changed` heading in the same unreleased section. The section now has two identical subsection headings. Add the bullet under the existing heading instead. (root/CHANGELOG.md:17) | minor | ยังเปิดอยู่ | claude-opus |
