# Change: envelope EDIT มี selfCheck ไม่เกิน 3 ข้อให้ agent ตรวจงานตัวเองก่อน resume ไป Prove เลือกจากรหัส finding ระดับ blocker หรือ major ที่ AI review ของ change ที่ archived ในโปรเจกต์ตีกลับบ่อยที่สุด และใช้ชุดมาตรฐานเมื่อยังไม่มีประวัติ เพื่อเพิ่มอัตราผ่าน Prove รอบแรก

- **Change:** `review-self-check` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

EDIT มี selfCheck จากข้อผิดพลาดที่ review ของโปรเจกต์จับได้บ่อยที่สุด

## เหตุผล

[Data] cloop outcomes ที่ 06b37396: Prove ผ่านรอบแรก 0.667 ใน 144 change; 39 จาก 55 change ที่ไม่ผ่านรอบแรกเพราะ AI review ตีกลับ รหัสที่พบบ่อยคือ test-cannot-fail (10), silent-pass (10), data-integrity (6), missing-failure-path (4)

## User story

- **P1** ในฐานะ ผู้ดูแล ฉันต้องการ agent ตรวจข้อผิดพลาดที่ review มักจับได้ก่อนส่ง Prove เพื่อ Prove ผ่านรอบแรกมากขึ้น Requirement: self-check.

## เกณฑ์ความสำเร็จ

- ไม่เกิน 3 ข้อ
- ใช้ข้อมูลของโปรเจกต์เมื่อมี

## ขอบเขต

- **อยู่ในขอบเขต (`build`):** repair-memory.mjs คำนวณ selfCheck; withPriorFailures แนบ selfCheck ใน EDIT
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่บังคับหรือตรวจคำตอบของ agent
- ไม่เพิ่มการหยุดหรือคำถาม

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

EDIT มี selfCheck จากข้อผิดพลาดที่ review ของโปรเจกต์จับได้บ่อยที่สุด

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/observability/repair-memory.mjs`, `.claude/harness/tests/repair-memory.test.mjs`, `.claude/harness/lifecycle/change.md`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| self-check | จากประวัติ | success | T001 | test: `.claude/harness/tests/repair-memory.test.mjs` | — |
|  | ไม่มีประวัติ | boundary | T001 |  |  |
|  | change ที่ยังไม่จบ | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (3).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | self-check |  |  |
| failure-path | covered | self-check |  |  |
| non-goals | covered | self-check |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (1); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for self-check.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: When `archivedReviewFindings` throws, the catch discards the error (`void error`) and returns the default self-check with `seen: 0`. An unreadable history is then indistinguishable from an empty one, and no test covers this path. Falling back to the defaults is reasonable, but the output should signal that history was unavailable, or a test should pin the behavior. (root/.claude/harness/runtime/observability/repair-memory.mjs:82) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | f2: The changelog states '39 of 55 first proofs that failed were review rejections'. Nothing in the diff derives or backs that figure, and it will go stale. It is also not part of the agreed claims. (root/CHANGELOG.md:16) | minor | ยังเปิดอยู่ | claude-opus |
