# Change: ย้ายสคริปต์ fake claude และ fake codex ของ configured-reviewer.test.mjs (1057 บรรทัด) ไป fixture เพื่อให้ไฟล์ไม่เกิน 1000 บรรทัด โดย assertion เท่าเดิม

- **Change:** `debt-large-files-10` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

ย้ายสคริปต์ host ปลอมของเทสต์ configured reviewer ไป fixture

## เหตุผล

[Data] configured-reviewer.test.mjs 1057 บรรทัด; สคริปต์ fake claude/codex ราว 80 บรรทัด; ผู้ใช้สั่ง "ทำหนี้ ที่ค้าง"

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ ไฟล์เทสต์ไม่เกินเพดาน เพื่อ อ่านง่าย Requirement: reviewer-host-fixture.

## เกณฑ์ความสำเร็จ

- ไฟล์ไม่เกิน 1000 บรรทัด
- assertion และผลเท่าเดิม

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** fixtures/configured-reviewer-hosts.mjs
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยนพฤติกรรม host ปลอม

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ไม่มีผลกับผู้ใช้: แยก fixture ของเทสต์

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/tests/configured-reviewer.test.mjs`, `.claude/harness/tests/fixtures/configured-reviewer-hosts.mjs`, `quality/baselines/root/file-size-v1.json`, `quality/baselines/manifest.json`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| reviewer-host-fixture | ผ่านเท่าเดิม | success | T001 | test: `.claude/harness/tests/configured-reviewer.test.mjs`, `.claude/harness/tests/fixtures/configured-reviewer-hosts.mjs` | — |
|  | ไม่เกินเพดาน | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | reviewer-host-fixture |  |  |
| non-goals | covered | reviewer-host-fixture |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for reviewer-host-fixture.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F-CHANGELOG-DUP-HEADING: The entry is added under a new '### Changed' heading, right above the existing '### Changed' heading, so the section has two identical headings. Put the entry under the existing heading. (root/CHANGELOG.md:14) | minor | ยังเปิดอยู่ | claude-opus |
| 2 | F-CHANGELOG-DUP-HEADING: The new entry sits under a fresh '### Changed' heading, directly above the existing '### Changed' heading at line 18. The unreleased section therefore has two identical headings. Move the entry under the existing heading. (root/CHANGELOG.md:14) | minor | ยังเปิดอยู่ | claude-opus |
| 3 | F-CHANGELOG-DUP-HEADING: The new entry is under a fresh '### Changed' heading, directly above the existing '### Changed' heading at line 18. The unreleased section has two identical headings. Move the entry under the existing heading. (root/CHANGELOG.md:12) | minor | ยังเปิดอยู่ | claude-opus |
