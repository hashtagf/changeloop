# Change: แยก change-atomic-start.test.mjs และ openspec-native-workloads.test.mjs ที่เกิน 1000 บรรทัด เป็นสองไฟล์พร้อม fixture ร่วม โดยเทสต์เท่าเดิม

- **Change:** `debt-large-files-4` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

แยกไฟล์เทสต์ atomic change start และ benchmark workload oracles

## เหตุผล

[Data] file-size baseline 10 ไฟล์; change-atomic-start 1825 บรรทัด, openspec-native-workloads 1368 บรรทัด; ผู้ใช้สั่ง "ทำหนี้ ที่ค้าง"

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ ไฟล์เทสต์ไม่เกินเพดาน เพื่อ อ่านง่าย Requirement: split-atomic-workloads.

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

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/tests/change-atomic-start.test.mjs`, `.claude/harness/tests/change-atomic-start-2.test.mjs`, `.claude/harness/tests/fixtures/change-atomic-start-fixture.mjs`, `.claude/tests/bench/tests/openspec-native-workloads.test.mjs`, `.claude/tests/bench/tests/openspec-native-workloads-2.test.mjs`, `.claude/tests/bench/tests/fixtures/openspec-native-workloads-fixture.mjs`, … +6 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| split-atomic-workloads | เทสต์ครบ | success | T001 | test: `.claude/harness/tests/change-atomic-start.test.mjs`, `.claude/harness/tests/change-atomic-start-2.test.mjs`, `.claude/harness/tests/fixtures/change-atomic-start-fixture.mjs`, `.claude/tests/bench/tests/openspec-native-workloads.test.mjs`, `.claude/tests/bench/tests/openspec-native-workloads-2.test.mjs`, `.claude/tests/bench/tests/fixtures/openspec-native-workloads-fixture.mjs`, `.claude/tests/run-all.sh` | — |
|  | ไม่เกินเพดาน | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | split-atomic-workloads |  |  |
| non-goals | covered | split-atomic-workloads |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for split-atomic-workloads.

## Appendix: Amendment history

- Revision 1 (2026-11-30): openspec-native-workloads embeds whole test files in template strings; splitting it needs its own change. This change splits change-atomic-start only.
- Revision 2 (2026-11-30): openspec-native-workloads embeds whole test files in template strings and needs its own change; this change splits change-atomic-start only

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: The agreement and intent require two splits, change-atomic-start and openspec-native-workloads, with the second also sharing a fixture. The changed surface contains only the atomic-start files. openspec-native-workloads.test.mjs is not split, there is no fixture or -2 file for it, and run-all.sh does not run it as a pair. The scenario 'ไม่มี finding ของไฟล์ทั้งหก' and the 'รันทั้งสองคู่' scenario therefore do not hold. The CHANGELOG records only 'ten to nine', which is one file, so that second file is likely still over the ceiling. (root/.claude/harness/tests/change-atomic-start-2.test.mjs:1) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | f2: The README row for change-atomic-start.test.mjs still says '70 cases', but about half of the tests moved to the -2 file. The new -2 row gives no case count, so the documented counts no longer add up to the pre-split total. (root/.claude/tests/README.md:338) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f3: The entry adds a second '### Changed' heading directly above the existing one, so the section is duplicated. The entry should be merged into the existing Changed list. (root/CHANGELOG.md:14) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f4: This hunk adds a stray blank line between the REPOSITORY and OPENSPEC_CLI constants. It is an unrelated edit and does not trace to the split. (root/.claude/harness/tests/change-atomic-start.test.mjs:442) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | f5: The proposal body disagrees with the narrowed spec and the Revision 1/2 amendment notes. The title and intent still name both files. Success criteria say no file of the six exceeds 1000 lines. The file-scope and check-table rows (lines 53 and 61) still list the openspec-native-workloads files and the openspec-native-workloads-2 and fixture paths, none of which exist. The spec says three files while the proposal says six. The prose should be aligned with the atomic-only scope. This does not leave a scoped claim false. (contract/proposal.md:20) | minor | ยังเปิดอยู่ | claude-opus |
