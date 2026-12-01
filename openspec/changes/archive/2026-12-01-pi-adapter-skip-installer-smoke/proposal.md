# Change: แก้ไฟล์ Pi adapter (pi-extension) แล้ว affected run เลือก Pi host adapter และ host capability matrix แต่ไม่ลาก installer smoke (~3.5 นาที) ที่ไม่ได้ทดสอบ Pi เลย; ไฟล์ติดตั้ง Pi (install-pi, install-support) ยังเลือก installer smoke เหมือนเดิม

- **Change:** `pi-adapter-skip-installer-smoke` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-12-01

## สรุป

แก้ Pi adapter แล้ว affected run ไม่รอ installer smoke ที่ไม่เกี่ยว

## เหตุผล

[Data] Prove ของ change affected-text-refs-pi-session-env ใช้ ~3.5 นาทีกับ installer smoke ที่ไม่มีกรณี Pi เลย

## User story

- **P1** ในฐานะ maintainer ฉันต้องการ Prove ของงาน Pi adapter ไม่รัน suite ที่ไม่ทดสอบ Pi เพื่อ รอบ Prove เร็วขึ้น ~3 นาที Requirement: pi-split.

## เกณฑ์ความสำเร็จ

- แก้ pi-extension.mjs แล้ว --affected --list ไม่มี installer smoke

## ขอบเขต

- **อยู่ในขอบเขต (`test-runner`):** แยก rule ของ pi-extension ออกจาก rule ไฟล์ติดตั้ง
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยน full gate หรือ CI ซึ่งยังรัน installer smoke

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

แก้ Pi adapter แล้ว affected run ไม่รอ installer smoke ที่ไม่เกี่ยว

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/tests/affected-suite-selector.mjs`, `.claude/tests/harness/affected-suite-selector.test.mjs`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| pi-split | แก้ adapter | success | T001 | test: `.claude/tests/affected-suite-selector.mjs`, `.claude/tests/harness/affected-suite-selector.test.mjs` | — |
|  | แก้ไฟล์ติดตั้ง | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | pi-split |  |  |
| failure-path | covered | pi-split |  |  |
| non-goals | covered | pi-split |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for pi-split.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | ไม่มีข้อค้นพบ | — | — | claude-opus |
