# Change: test ที่อ่านไฟล์ source เป็นข้อความถูกเลือกใน affected run เมื่อไฟล์นั้นเปลี่ยน และ bash ของ Pi adapter ส่ง PI_SESSION_FILE ให้คำสั่ง เพื่อให้ telemetry ของ Pi (token, ค่าใช้จ่าย, เวลารอผู้ใช้) ถูก import ได้

- **Change:** `affected-text-refs-pi-session-env` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

affected run เลือก test ที่อ่านไฟล์ที่เปลี่ยนเป็นข้อความ และ Pi bash ส่ง PI_SESSION_FILE ให้ telemetry

## เหตุผล

[Data] change invariant-property-gaps ล้มที่ full gate ก่อน Land เพราะ affected run ไม่เลือก test ที่อ่าน delivery-wiring.mjs เป็นข้อความ เสียเวลา ~15 นาที และ TTVO ของ change ใน Pi ไม่มีเวลารอผู้ใช้เพราะ bash ไม่ได้ PI_SESSION_FILE

## User story

- **P1** ในฐานะ ผู้ใช้ Change Loop ฉันต้องการ Prove จับ test ที่พังก่อนถึง Land และเวลารอคำตอบของผมถูกนับแยก เพื่อ งานเล็กไม่ช้าเพราะตรวจซ้ำ และตัวเลข TTVO เชื่อได้ Requirement: text-refs, pi-session-env.

## เกณฑ์ความสำเร็จ

- แก้ delivery-wiring.mjs แล้ว affected เลือก advance lifecycle outcomes

## ขอบเขต

- **อยู่ในขอบเขต:** selector อ่าน test ของแต่ละ suite หา path ของไฟล์ที่เปลี่ยนนอกบรรทัด import; Pi adapter ส่ง ctx ให้ bash และใส่ PI_SESSION_FILE ใน env ของ ! ด้วย
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยน rule เดิมของ selector
- ไม่ import telemetry ย้อนหลังให้ change เก่า

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

affected run เลือก test ที่อ่านไฟล์ที่เปลี่ยนเป็นข้อความ และ Pi bash ส่ง PI_SESSION_FILE ให้ telemetry

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/tests/affected-suite-selector.mjs`, `.claude/tests/harness/affected-suite-selector.test.mjs`, `CHANGELOG.md`, `.claude/harness/adapters/pi-extension.mjs`, `.claude/harness/tests/pi-extension.test.mjs`

## Capability ที่เปลี่ยน

| Capability | Requirements | Tasks |
|---|---|---|
| test-runner | text-refs | T001 |
| pi-host-adapter | pi-session-env | T002 |

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| text-refs | อ่านเป็นข้อความ | success | T001 | test: `.claude/tests/affected-suite-selector.mjs`, `.claude/tests/harness/affected-suite-selector.test.mjs` | — |
|  | import อย่างเดียว | boundary | T001 |  |  |
|  | อ่าน runner ไม่ได้ | failure | T001 |  |  |
| pi-session-env | มีไฟล์ session | success | T002 | test: `.claude/harness/tests/pi-extension.test.mjs` | — |
|  | ephemeral | boundary | T002 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (5).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | text-refs, pi-session-env |  |  |
| failure-path | covered | text-refs, pi-session-env |  |  |
| non-goals | covered | text-refs |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (1); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for text-refs, pi-session-env.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: The user_bash export filter now allows PI_SESSION_FILE, but no changed test exercises the `!` command path. Reverting that filter edit would leave every changed test passing, though the requirement covers `!` commands. (root/.claude/harness/adapters/pi-extension.mjs:414) | minor | ยังเปิดอยู่ | claude-opus |
