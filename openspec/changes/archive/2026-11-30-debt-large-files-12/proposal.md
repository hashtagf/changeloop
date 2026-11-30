# Change: แยก openspec-native-workloads.test.mjs (1368 บรรทัด) เป็นสองไฟล์ที่ขอบเขต statement จริง (parse ด้วย acorn) พร้อม fixture ร่วม โดยเทสต์เท่าเดิม

- **Change:** `debt-large-files-12` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

แยกไฟล์เทสต์ benchmark workload oracles

## เหตุผล

[Data] openspec-native-workloads.test.mjs 1368 บรรทัด; เทสต์ project-tracker ยาว 669 บรรทัด (612-1280); ผู้ใช้สั่ง "ทำหนี้ ที่ค้าง"

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ ไฟล์เทสต์ไม่เกินเพดาน เพื่อ อ่านง่าย Requirement: split-workloads.

## เกณฑ์ความสำเร็จ

- สองไฟล์ไม่เกิน 1000 บรรทัด
- เทสต์ผ่านเท่าเดิม

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** fixture ร่วม; ไฟล์ที่สอง; suite benchmark workload oracles รันสองไฟล์
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยนเนื้อเทสต์หรือ oracle

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ไม่มีผลกับผู้ใช้: แยกไฟล์เทสต์ benchmark

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/tests/bench/tests/openspec-native-workloads.test.mjs`, `.claude/tests/bench/tests/openspec-native-workloads-2.test.mjs`, `.claude/tests/bench/tests/fixtures/openspec-native-workloads-fixture.mjs`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `quality/baselines/root/file-size-v1.json`, … +3 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| split-workloads | เทสต์ครบ | success | T001 | test: `.claude/tests/bench/tests/openspec-native-workloads.test.mjs`, `.claude/tests/bench/tests/openspec-native-workloads-2.test.mjs`, `.claude/tests/bench/tests/fixtures/openspec-native-workloads-fixture.mjs`, `.claude/tests/run-all.sh` | — |
|  | ไม่เกินเพดาน | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | split-workloads |  |  |
| non-goals | covered | split-workloads |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for split-workloads.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: A new '### Changed' heading is added directly above an existing '### Changed' heading in the same release section, giving two consecutive headings with the same name. The entry should go under the existing one. (root/CHANGELOG.md:14) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | f2: The import block copies the original's imports (resolve, cpSync, mkdtempSync, readFileSync, rmSync, spawnSync, tmpdir, TASKS). The truncated hunk does not show that all of them are used, so some may be dead imports. (root/.claude/tests/bench/tests/openspec-native-workloads-2.test.mjs:4) | minor | ยังเปิดอยู่ | claude-opus |
