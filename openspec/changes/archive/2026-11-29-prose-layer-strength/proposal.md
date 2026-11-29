# Change: ชั้น Prose วัด guide-map, ภาษาโดเมน, ADR, security, runbook

- **Change:** `prose-layer-strength` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-28

## สรุป

ชั้น Prose ของ quality readiness จะวัดว่า agent guide เป็นแผนที่ที่ลิงก์ถูก มีภาษาโดเมน เหตุผลของการตัดสินใจ แนวทางความปลอดภัย และ runbook สำหรับระบบที่ deploy ตาม Engineering Playbook

## เหตุผล

[Data] ชั้น Prose ตอนนี้มีแค่บทเรียนที่เกิดซ้ำ, ทะเบียนกฎของ guide และ DESIGN.md; ขนาด guide และ script ที่ล้าสมัยเป็นแค่แถวใน doctor ไม่ได้อยู่ใน readiness ผู้ใช้สั่งให้ยกระดับทุกชั้นจนเสร็จ

## User story

- **P1** ในฐานะ coding agent ตัวใหม่ ฉันต้องการ guide สั้นที่ลิงก์ไปเอกสารที่มีอยู่จริง, ภาษาโดเมน และเหตุผลของการตัดสินใจ เพื่อ เข้าใจโปรเจกต์ได้โดยไม่ต้องมีคนสอน Requirement: guide-map, domain-language, decision-records.
- **P2** ในฐานะ ผู้ดูแลระบบ ฉันต้องการ SECURITY.md และ runbook สำหรับระบบที่ deploy เพื่อ agent และคนแก้ปัญหาตามขั้นตอนเดียวกัน Requirement: security-guide, runbooks.

## เกณฑ์ความสำเร็จ

- แต่ละแถวมีเทสต์ทั้งกรณีผ่านและไม่ผ่าน
- scorecard ของ repo นี้แสดงแถวใหม่ทั้งหมดจากไฟล์จริง

## ขอบเขต

- **อยู่ในขอบเขต (`prose-quality`):** readiness ชั้น prose เพิ่ม 5 แถว; scorecard repo อ่านแถวใหม่
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่ตรวจคำสั่งที่ขัดกันในเชิงความหมาย (ต้องใช้วิจารณญาณ ยังเป็น judgment)
- ไม่สร้างเอกสารให้อัตโนมัติ onboard ร่างให้ผู้ใช้ยืนยัน

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ชั้น Prose ของ quality readiness เพิ่มแถว guide-map, domain-language, decision-records, security-guide และ runbooks

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/quality/prose-readiness.mjs`, `.claude/harness/runtime/quality/pyramid-readiness.mjs`, `.claude/harness/runtime/composition/pyramid-readiness-command.mjs`, `.claude/harness/tests/prose-readiness.test.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs`, … +14 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| guide-map | guide สั้นและลิงก์ถูก | success | T001, T002 | test: `.claude/harness/tests/prose-readiness.test.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs`, `scripts/quality/test/scorecard.test.mjs`, `.claude/tests/run-all.sh`, `.claude/tests/harness/test-registration.test.mjs`, `.claude/tests/harness/test-readme-coverage.test.mjs` | — |
|  | ไม่มี guide | boundary | T001, T002 |  |  |
|  | ลิงก์เสีย | failure | T001, T002 |  |  |
|  | guide ยาวเกิน | failure | T001, T002 |  |  |
| domain-language | ทุก domain มีคำอธิบาย | success | T001 | test: `.claude/harness/tests/prose-readiness.test.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs` | — |
|  | ไม่มี domain | boundary | T001 |  |  |
|  | domain ไม่มี summary | failure | T001 |  |  |
| decision-records | มี ADR | success | T001 | test: `.claude/harness/tests/prose-readiness.test.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs` | — |
|  | มี rationale ใน spec | success | T001 |  |  |
|  | ไม่มีเลย | failure | T001 |  |  |
| security-guide | มี SECURITY.md | success | T001 | test: `.claude/harness/tests/prose-readiness.test.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs` | — |
|  | มีแต่หัวข้อ | failure | T001 |  |  |
| runbooks | deploy และมี runbook | success | T001 | test: `.claude/harness/tests/prose-readiness.test.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs` | — |
|  | ไม่ deploy | boundary | T001 |  |  |
|  | deploy แต่ไม่มี runbook | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (15).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | guide-map |  |  |
| compatibility | covered | guide-map |  |  |
| non-goals | covered | guide-map |  |  |
| input-boundary | not-applicable |  |  | reads project files only; no external input |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (6); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for guide-map, domain-language, decision-records, security-guide, runbooks.

## Appendix: Amendment history

- Revision 2 (2026-11-28): The duplication ratchet flags the temporary-project helper copied into the new test; it moves to a shared fixture module.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: content.split("\n").length counts the trailing newline as an extra line. A guide of exactly 200 lines ending in a newline measures 201 and is reported over the limit, although the spec allows up to 200. The test encodes the off-by-one ("x\n" x 250 reported as 251). (root/.claude/harness/runtime/quality/prose-readiness.mjs:33) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | f2: A guide over 512KB makes read() return null, which becomes "". It then measures 1 line with no broken links and passes the guide-map length check. An oversized guide is treated as met instead of unmet. (root/.claude/harness/runtime/quality/prose-readiness.mjs:32) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | f3: Runbook and deploy detection goes beyond the spec lists. Extra runbook sources are RELEASING.md and OPERATIONS.md; extra deploy triggers are release and cd workflow names and the infra/ and deploy/ directories. This can make runbooks applicable or met where the spec says not-applicable or unmet. It is speculative scope. (root/.claude/harness/runtime/quality/prose-readiness.mjs:93) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | f4: The hunk includes changes that do not trace to the prose-quality agreement: laneSettings, boundaryDirection, apiContractPresent, the verification facts and the floor logic. This is unrequested scope for this change. (root/.claude/harness/runtime/composition/pyramid-readiness-command.mjs:18) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | f5: path.startsWith("..") also rejects valid in-repo names such as "..foo/x.md". It is a rare false positive. (root/.claude/harness/runtime/quality/prose-readiness.mjs:28) | minor | ยังเปิดอยู่ | claude-opus |
