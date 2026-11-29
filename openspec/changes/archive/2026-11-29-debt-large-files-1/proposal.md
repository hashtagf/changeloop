# Change: แยก change-revise.test.mjs ที่ยาวเกิน 1000 บรรทัด เป็น fixture ร่วมและไฟล์เทสต์ folder/task-amendment โดยเทสต์เท่าเดิม

- **Change:** `debt-large-files-1` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

แยกไฟล์เทสต์ change revise ที่เกินเพดาน

## เหตุผล

[Data] file-size baseline 15 ไฟล์; ผู้ใช้เลือกทำหนี้ทั้ง 4 การ์ด (b76c6543)

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ ไฟล์เทสต์ไม่เกินเพดาน เพื่อ อ่านง่าย Requirement: split-change-revise-tests.

## เกณฑ์ความสำเร็จ

- change-revise.test.mjs ไม่เกิน 1000 บรรทัด
- จำนวนเทสต์รวมเท่าเดิม

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** fixture ร่วม; ไฟล์เทสต์ใหม่ลงทะเบียนในชุด pre-build change revision
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยน runtime

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ไม่มีผลกับผู้ใช้: แยกไฟล์เทสต์ change revise

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/tests/change-revise.test.mjs`, `.claude/harness/tests/change-revise-folder.test.mjs`, `.claude/harness/tests/fixtures/change-revise-fixture.mjs`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `quality/baselines/root/file-size-v1.json`, … +2 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| split-change-revise-tests | เทสต์ครบ | success | T001 | test: `.claude/harness/tests/change-revise.test.mjs`, `.claude/harness/tests/change-revise-folder.test.mjs`, `.claude/harness/tests/fixtures/change-revise-fixture.mjs`, `.claude/tests/run-all.sh` | — |
|  | ไม่เกินเพดาน | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | split-change-revise-tests |  |  |
| non-goals | covered | split-change-revise-tests |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for split-change-revise-tests.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: Unused imports left behind after the fixture moved out. The file no longer uses mkdirSync, mkdtempSync, dirname, relative, tmpdir (lines 3-7), createChangeLifecycle (line 10) or APPROVER_SCRATCH (line 15). Only the moved fixture code used them. Remove them so the remaining file imports only what it uses. (root/.claude/harness/tests/change-revise.test.mjs:3) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F2: Regenerating the baseline also lowers two entries this change does not touch: openspec-native-runner.test.mjs goes from 1661 to 1587 lines and evidence-proof.sh from 1344 to 1197 (lines 77-78 and 89-90). These numbers tighten the baseline and likely reflect earlier commits, but they don't trace to this agreement, and the CHANGELOG entry and the manifest reason only mention change-revise. (root/quality/baselines/root/file-size-v1.json:77) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F3: 'no test file of the suite exceeds 1000 lines' can be read as covering the whole test suite. That reading is false: the same baseline still lists other test files over 1000 lines, such as openspec-native-runner.test.mjs (1587) and configured-reviewer.test.mjs. Say 'no change revise test file' instead. (root/CHANGELOG.md:16) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | D1: The manifest gains a nesting-depth entry (reason "flatten the last three deep blocks", target quality/baselines/root/nesting-depth-v1.json) that the change-revise split does not trace to. The changed-file list shows no nesting-depth-v1.json edit in this change, so the entry records a baseline update this change does not make. Drop it from this change, or confirm it comes from a separate landed change. (root/quality/baselines/manifest.json:451) | minor | แก้แล้วในรอบ 3 | claude-opus |
