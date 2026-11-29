# Change: ชั้นที่ 6 Feedback loop แยกจาก Prose และ Review

- **Change:** `feedback-layer-strength` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-28

## สรุป

quality readiness จะมีชั้นที่ 6 Feedback loop ที่วัดว่าความผิดพลาดแต่ละครั้งกลายเป็นตัวตรวจ และความผิดพลาดเดิมเกิดซ้ำน้อยลง ตาม Engineering Playbook

## เหตุผล

[Data] ตอนนี้บทเรียนอยู่ในชั้น Prose และ incident อยู่ในชั้น Review จึงไม่มีที่ดูภาพรวมว่าระบบเรียนรู้จากความผิดพลาดหรือไม่ ผู้ใช้เลือกให้เป็นชั้นที่ 6 แยก และสั่งให้ทำทุกชั้นจนเสร็จ

## User story

- **P1** ในฐานะ Tech Lead ฉันต้องการ เห็นว่าความผิดพลาดแต่ละครั้งกลายเป็นตัวตรวจหรือยัง และความผิดพลาดเดิมเกิดซ้ำน้อยลงไหม เพื่อ ระบบแข็งแรงขึ้นทุกครั้งที่พลาด Requirement: feedback-layer, lesson-enforcement, repeat-mistakes.

## เกณฑ์ความสำเร็จ

- ชั้นที่ 6 แสดงใน readiness, doctor และ scorecard ของ repo นี้
- แต่ละแถวใหม่มีเทสต์ทั้งกรณีผ่านและไม่ผ่าน

## ขอบเขต

- **อยู่ในขอบเขต (`feedback-quality`):** LAYERS มี feedback เป็นชั้นที่ 6; lessons และ incident-regressions ย้ายมาชั้น feedback; แถวใหม่ lesson-enforcement และ repeat-mistakes
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยนวิธีคำนวณ lessons ใน cloop lessons
- ไม่เปลี่ยน protocol ของ readiness (ชื่อ layer เพิ่มได้ตาม value ที่ client อ่านเป็นรายการ)

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

quality readiness มีชั้นที่ 6 Feedback loop: ย้ายแถว lessons และ incident-regressions มา และเพิ่ม lesson-enforcement กับ repeat-mistakes

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/quality/feedback-readiness.mjs`, `.claude/harness/runtime/quality/pyramid-readiness.mjs`, `.claude/harness/runtime/composition/pyramid-readiness-command.mjs`, `.claude/harness/tests/feedback-readiness.test.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs`, … +16 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| feedback-layer | ชั้นที่ 6 | success | T001, T002 | test: `.claude/harness/tests/feedback-readiness.test.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs`, `.claude/harness/tests/codebase-golden.test.mjs`, `.claude/harness/tests/fixtures/temp-project.mjs`, `scripts/quality/test/scorecard.test.mjs`, `.claude/tests/run-all.sh`, `.claude/tests/harness/test-registration.test.mjs`, `.claude/tests/harness/test-readme-coverage.test.mjs` | — |
|  | ข้อความ pretty | success | T001, T002 |  |  |
| lesson-enforcement | ทุกบทเรียนชี้ไฟล์ที่มี | success | T001 | test: `.claude/harness/tests/feedback-readiness.test.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs`, `.claude/harness/tests/codebase-golden.test.mjs`, `.claude/harness/tests/fixtures/temp-project.mjs` | — |
|  | ไม่มี lessons.md | boundary | T001 |  |  |
|  | บทเรียนไม่มีตัวบังคับ | failure | T001 |  |  |
| repeat-mistakes | ลดลง | success | T001 | test: `.claude/harness/tests/feedback-readiness.test.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs`, `.claude/harness/tests/codebase-golden.test.mjs`, `.claude/harness/tests/fixtures/temp-project.mjs` | — |
|  | งานน้อย | boundary | T001 |  |  |
|  | เพิ่มขึ้น | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (8).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | feedback-layer |  |  |
| compatibility | covered | feedback-layer |  |  |
| non-goals | covered | feedback-layer |  |  |
| input-boundary | not-applicable |  |  | reads harness state and project files only |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (2); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for feedback-layer, lesson-enforcement, repeat-mistakes.

## Appendix: Amendment history

- Revision 2 (2026-11-28): The architecture check refuses quality importing observability; enforcementKind moves into the shared lesson-enforcement contract, which both domains may import.
- Revision 3 (2026-11-28): The architecture check refuses quality importing observability; enforcementKind moves into the shared lesson-enforcement contract, which both domains may import. Its callers import it from the contract (the repository forbids re-exports).

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: `lessonRows` keeps only rows with at least 4 cells after `split("\|").slice(1, -1)`. GitHub-flavoured markdown accepts a row with fewer cells than the header and reads the missing ones as empty. A lesson written as `\| 2026-01-02 \| Never Y \| i \|` has an empty "Enforced by" cell, but here it has 3 cells and is dropped instead of counted. A row written without leading or trailing pipes (`2026-01-02 \| Never Y \| i \| x`) also loses a cell to `slice(1, -1)` and is dropped. Failure case: a lessons.md with one enforced row and one such short row reports `{ lessons: 1, unenforced: 0 }`, so lesson-enforcement shows met. That breaks the requirement that every row names an existing file or a judgment, and the scenario that a row with an empty "Enforced by" is unmet and counted. Fix: treat every non-header, non-separator data row of the lessons table as a lesson, and read a missing last cell as empty. Add a test for a row with the cell omitted. (root/.claude/harness/runtime/quality/feedback-readiness.mjs:12) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | F2: When `enforcementKind` moved to the contract, its doc comment and `@param` JSDoc stayed behind in lessons-runtime with no function under them. That leftover text is dead code. Delete it, or move it next to the function in `contracts/lesson-enforcement.mjs`. (root/.claude/harness/runtime/observability/lessons-runtime.mjs:54) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F3: `attempt(() => lessonEnforcementFacts(root)) ?? null` turns an error while reading lessons.md into `null`. The row then says "no openspec/lessons.md lessons", and the criterion's own `undefined` → "lessons not read" branch can never run. `lessonEnforcementFacts` also returns null for a file over 512 KB, which gives the same wrong "no lessons" detail. Pass `undefined` through for a failed read. (root/.claude/harness/runtime/composition/pyramid-readiness-command.mjs:199) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F4: `REPEAT_TARGET = 3` repeats the `REPEAT_MINIMUM_PER_HALF` value exported from feedback-readiness.mjs. Nothing imports the exported constant, so changing one leaves the unmeasured detail (`need 6 archived changes`) out of step with the real threshold. Import the exported constant instead. (root/.claude/harness/runtime/quality/pyramid-readiness.mjs:292) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F5: The readiness paragraph still says the **prose** layer checks that recurring lessons have real checks, and the **review** layer checks that every closed incident names a regression test. Those rows now belong to the **feedback** layer, which the same paragraph also describes, so the page lists them twice in conflicting places. The Thai page (th/consumer-quality.md:90) has the same problem. (root/website/docs/src/content/docs/consumer-quality.md:94) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | N1: `lessonRows` takes `cells[width - 1]` as the "Enforced by" cell and stops reading at the end of the first table. Two cases break this. First, if a project adds a column after "Enforced by" (for example `\| Date \| Lesson \| Incident \| Enforced by \| Notes \|`), every lesson reads its Notes cell instead. Second, if a project splits lessons.md into several tables under headings, lessons in the later tables are never counted, and those could be unenforced while the row shows met. The shipped template has one table with "Enforced by" as the last column, so neither happens today. A fix: find the column whose header matches /enforced by/i, and keep scanning for more tables with the same header. (root/.claude/harness/runtime/quality/feedback-readiness.mjs:21) | minor | ยังเปิดอยู่ | claude-opus |
