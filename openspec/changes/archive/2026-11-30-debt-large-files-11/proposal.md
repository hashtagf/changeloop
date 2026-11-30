# Change: แยกส่วน host adapter และ allowlist upgrade ของ run-installer-tests.sh (1315 บรรทัด) เป็น run-installer-host-tests.sh ที่รันเดี่ยวได้ โดย assertion เท่าเดิม

- **Change:** `debt-large-files-11` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

แยกเทสต์ installer ส่วน host adapter และ allowlist upgrade

## เหตุผล

[Data] run-installer-tests.sh 1315 บรรทัด; ตั้งแต่บรรทัด 969 ไม่ใช้ $TARGET ใช้แค่ SHIPPED_ALLOW/DENY; ผู้ใช้สั่ง "ทำหนี้ ที่ค้าง"

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ ไฟล์เทสต์ไม่เกินเพดาน เพื่อ อ่านง่าย Requirement: split-installer-tests.

## เกณฑ์ความสำเร็จ

- สองไฟล์ไม่เกิน 1000 บรรทัด
- assertion รวมเท่าเดิม

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** run-installer-host-tests.sh; suite installer smoke รันสองไฟล์
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยน assertion

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ไม่มีผลกับผู้ใช้: แยกไฟล์เทสต์ installer

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/tests/harness/run-installer-tests.sh`, `.claude/tests/harness/run-installer-host-tests.sh`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `scripts/quality/test/installer-split.test.mjs`, `quality/baselines/root/file-size-v1.json`, … +2 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| split-installer-tests | assertion เท่าเดิม | success | T001 | test: `.claude/tests/harness/run-installer-tests.sh`, `.claude/tests/harness/run-installer-host-tests.sh`, `.claude/tests/run-all.sh`, `scripts/quality/test/installer-split.test.mjs` | — |
|  | ไม่เกินเพดาน | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | split-installer-tests |  |  |
| non-goals | covered | split-installer-tests |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for split-installer-tests.

## Appendix: Amendment history

- Revision 1 (2026-11-30): Three existing duplicate blocks move with the host half into the new file; total stays 414, so the duplication baseline is re-recorded

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: The row for harness/run-installer-tests.sh still lists 'and Cursor adapter' among what it covers. The Cursor, OpenCode and Codex adapter cases and the allowlist-upgrade cases moved to run-installer-host-tests.sh (new row at line 233), so this row now describes something the file no longer does. (root/.claude/tests/README.md:232) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | F2: The test pins the combined PASS count to the constant 436. Part of that count comes from a loop in run-installer-host-tests.sh:288-291 that runs one assertion per entry in .claude/settings.json permissions.deny. Changing the shipped deny list, or adding or removing any installer assertion, will fail this split test even though nothing was lost in the split. That makes it a maintenance tripwire rather than a pure split-preservation check. (root/scripts/quality/test/installer-split.test.mjs:30) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | F3: The quality-tooling test runs both full installer suites again (timeout 900 s), duplicating the work of the 'installer smoke' row in run-all.sh every time the quality tests run. (root/scripts/quality/test/installer-split.test.mjs:20) | minor | ยังเปิดอยู่ | claude-opus |
