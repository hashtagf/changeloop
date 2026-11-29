# Change: ชั้น Review วัดระดับความเสี่ยงและนโยบายอนุมัติ

- **Change:** `review-layer-strength` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-28

## สรุป

ชั้น Review ของ quality readiness จะวัดว่าโปรเจกต์ประกาศระดับความเสี่ยงของพื้นที่ในโค้ด นโยบายอนุมัติของแต่ละระดับ และผู้อนุมัติพร้อมแผน rollback สำหรับพื้นที่ critical ตาม Engineering Playbook

## เหตุผล

[Data] ชั้น Review ตอนนี้วัดแค่ incident, การผ่าน proof รอบแรก และ bug ที่หลุด; Change Loop มี AI review แยก tier อยู่แล้วแต่โปรเจกต์ไม่มีที่ประกาศนโยบายของคน review ผู้ใช้สั่งให้ยกระดับทุกชั้นจนเสร็จ

## User story

- **P1** ในฐานะ Tech Lead ฉันต้องการ ประกาศว่าพื้นที่ใดของโค้ดเสี่ยงระดับไหน และระดับนั้นต้องผ่านการอนุมัติแบบใด เพื่อ คนใช้เวลาตรวจเฉพาะงานเสี่ยง Requirement: risk-levels, review-policy.
- **P1** ในฐานะ ผู้รับผิดชอบระบบ ฉันต้องการ พื้นที่ critical มีผู้อนุมัติที่ระบุชื่อและแผน rollback เพื่อ ไม่มีงาน critical ที่ไม่มีเจ้าของ Requirement: critical-approval.
- **P3** ในฐานะ ผู้ดูแล Change Loop ฉันต้องการ guide-map นับบรรทัดถูกและไม่ผ่าน guide ที่ใหญ่เกินอ่าน เพื่อ คะแนนชั้น Prose ตรง Requirement: guide-map-accuracy.

## เกณฑ์ความสำเร็จ

- แต่ละแถวมีเทสต์ทั้งกรณีผ่านและไม่ผ่าน
- REVIEW.md ของ repo นี้มีระดับ นโยบาย และผู้อนุมัติ critical จนแถวใหม่ผ่าน

## ขอบเขต

- **อยู่ในขอบเขต (`review-quality`):** readiness ชั้น review เพิ่ม 3 แถวที่อ่านจาก REVIEW.md; guide-map นับบรรทัดถูกและไม่ผ่านไฟล์ที่ใหญ่เกินอ่าน; REVIEW.md ของ repo นี้ประกาศระดับความเสี่ยง
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่บังคับการอนุมัติในตัว Land (Land ยังเป็นด่านเดียวที่ผู้ใช้อนุมัติ)
- ไม่เปลี่ยน AI review tier ภายใน Change Loop

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ชั้น Review ของ quality readiness เพิ่มแถว risk-levels, review-policy และ critical-approval จาก REVIEW.md; แก้การนับบรรทัดของ guide-map

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/quality/review-readiness.mjs`, `.claude/harness/runtime/quality/prose-readiness.mjs`, `.claude/harness/runtime/quality/pyramid-readiness.mjs`, `.claude/harness/runtime/composition/pyramid-readiness-command.mjs`, `.claude/harness/tests/review-readiness.test.mjs`, `.claude/harness/tests/prose-readiness.test.mjs`, … +20 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| risk-levels | มีระดับ high และ path ตรงไฟล์ | success | T001, T002 | test: `.claude/harness/tests/review-readiness.test.mjs`, `.claude/harness/tests/prose-readiness.test.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs`, `.claude/harness/tests/fixtures/temp-project.mjs`, `scripts/quality/test/scorecard.test.mjs`, `.claude/tests/run-all.sh`, `.claude/tests/harness/test-registration.test.mjs`, `.claude/tests/harness/test-readme-coverage.test.mjs` | — |
|  | path ไม่ตรงไฟล์ใด | failure | T001, T002 |  |  |
|  | ไม่มีตาราง | failure | T001, T002 |  |  |
| review-policy | ทุกระดับมี approval | success | T001 | test: `.claude/harness/tests/review-readiness.test.mjs`, `.claude/harness/tests/prose-readiness.test.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs`, `.claude/harness/tests/fixtures/temp-project.mjs` | — |
|  | ระดับไม่มี approval | failure | T001 |  |  |
| critical-approval | มีผู้อนุมัติและ rollback | success | T001, T002 | test: `.claude/harness/tests/review-readiness.test.mjs`, `.claude/harness/tests/prose-readiness.test.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs`, `.claude/harness/tests/fixtures/temp-project.mjs`, `scripts/quality/test/scorecard.test.mjs`, `.claude/tests/run-all.sh`, `.claude/tests/harness/test-registration.test.mjs`, `.claude/tests/harness/test-readme-coverage.test.mjs` | — |
|  | ไม่มีระดับ critical | boundary | T001, T002 |  |  |
|  | ไม่มี rollback | failure | T001, T002 |  |  |
| guide-map-accuracy | 200 บรรทัดพอดี | boundary | T001 | test: `.claude/harness/tests/review-readiness.test.mjs`, `.claude/harness/tests/prose-readiness.test.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs`, `.claude/harness/tests/fixtures/temp-project.mjs` | — |
|  | ไฟล์ใหญ่เกินอ่าน | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (10).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | risk-levels |  |  |
| compatibility | covered | risk-levels |  |  |
| non-goals | covered | risk-levels |  |  |
| input-boundary | not-applicable |  |  | reads project files only |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (5); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for risk-levels, review-policy, critical-approval, guide-map-accuracy.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: The rollback check is a bare substring regex (`rollback\|roll back\|revert\|undo`). An approval such as "no rollback plan" or "cannot undo" passes `critical-approval`. The owner check `@[\w.-]+` also matches the `@` in an email address. Both let the critical row go `met` on text that states the opposite. (root/.claude/harness/runtime/quality/review-readiness.mjs:62) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f2: A missing REVIEW.md reports differently across the new rows. The command passes `reviewPolicy: null`. `risk-levels` treats null as unread, but `review-policy` reports 'no risk levels declared' and `critical-approval` reports 'not-applicable: no critical risk level'. The `critical-approval` result is misleading when the file is absent. `review-policy` and `critical-approval` only guard `=== undefined`, so null is never treated as unread. (root/.claude/harness/runtime/quality/pyramid-readiness.mjs:266) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f3: A high or critical row with an empty Paths cell contributes no unmatched paths. `risk-levels` can then report `met` without any real path matching a file, which the spec requires for the high or critical level. No test covers this partition. (root/.claude/harness/runtime/quality/review-readiness.mjs:59) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | m1: The 'changes cannot be undone' case passes for the wrong reason. ROLLBACK uses `\bundo\b`, which does not match 'undone', so `statesRollback` is false before NEGATED is consulted. The test does not exercise the 'cannot' branch of NEGATED. Use 'cannot undo' to cover it. (root/.claude/harness/tests/review-readiness.test.mjs:62) | minor | ยังเปิดอยู่ | claude-opus |
| 2 | m2: NEGATED looks for a negation word within 20 characters before the rollback word, and the match ignores clause meaning. An approval such as '@alice; not required to page, rollback by flag' therefore reads as a denied rollback. This is a false negative that errs on the strict side. The check is heuristic and does not affect the scoped scenarios. (root/.claude/harness/runtime/quality/review-readiness.mjs:44) | minor | ยังเปิดอยู่ | claude-opus |
