# Change: EDIT แบบ parallel บอก agent ให้เริ่ม worker ทุกตัวในเทิร์นเดียวก่อนรอ (ระบุเครื่องมือของ host หลักเป็นตัวอย่าง) และห้ามแก้ไฟล์ของ task ในกลุ่มเอง เพื่อให้ task ที่ planner จัดให้ทำพร้อมกันได้ทำพร้อมกันจริง และเอกสาร build-dispatch ตรงกับ parallelSharedWorkspace

- **Change:** `parallel-dispatch-instruction` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

EDIT แบบ parallel สั่งให้เริ่ม worker ทุกตัวพร้อมกันและห้าม parent ทำ task เอง

## เหตุผล

[Data] lab shop-ops-modules-parallel: agent ได้ EXECUTE_TASK_GROUP สอง worker แต่ทำทั้งสอง task เองตามลำดับ จึงช้ากว่าฝั่งไม่ขนาน (86 วินาที เทียบ 77)

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ task ที่จัดให้ทำพร้อมกันทำพร้อมกันจริง เพื่อ วัดผล parallelSharedWorkspace ได้ Requirement: group-instructions.

## เกณฑ์ความสำเร็จ

- คำสั่งอยู่ใน envelope ไม่ต้องอ่านเอกสารเพิ่ม

## ขอบเขต

- **อยู่ในขอบเขต (`build`):** instructions ของ group EDIT; build-dispatch.md อธิบาย parallelSharedWorkspace
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่บังคับด้วย runtime ว่า parent ไม่ได้แก้ไฟล์

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

EDIT แบบ parallel สั่งให้เริ่ม worker ทุกตัวพร้อมกันและห้าม parent ทำ task เอง

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/workflow/authority/session-lease.mjs`, `.claude/harness/tests/session-lease.test.mjs`, `.claude/commands/references/build-dispatch.md`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| group-instructions | group | success | T001 | test: `.claude/harness/tests/session-lease.test.mjs` | — |
|  | session | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | group-instructions |  |  |
| failure-path | covered | group-instructions |  |  |
| non-goals | covered | group-instructions |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for group-instructions.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: The hunk adds a new entry under `### Fixed` and then a second `### Fixed` heading directly after it. The result is two consecutive identical headings in the same release section. Remove the extra heading so the new entry and the existing entries share one list. (root/CHANGELOG.md:19) | minor | ยังเปิดอยู่ | claude-opus |
