# Change: รอบ review ที่ถูกรอบใหม่ทับแล้วไม่บล็อกการขอรอบเพิ่ม

- **Change:** `stranded-review-dispatch` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-28

## สรุป

การขอรอบ AI review เพิ่มจะไม่ถูกบล็อกโดยรอบเก่าที่ถูกรอบใหม่ทับไปแล้ว

## เหตุผล

[Data] ใน change codebase-layer-strength รอบ review ที่ถูกปฏิเสธค้างสถานะ dispatched หลังมีรอบใหม่ต่อท้าย ทำให้ extend-review ที่ผู้ใช้อนุมัติถูกปฏิเสธทุกครั้ง และ abort ปิดไม่ได้ ผู้ใช้จึงไม่มีทางไปต่อนอกจากให้คนตรวจ

## ขอบเขต

- **อยู่ในขอบเขต (`review-closure`):** attempt ที่ถูก attempt ใหม่ทับไม่บล็อก extend-review, reset-infra และ base-move reset
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยนการ dispatch ที่ทำให้ attempt ถูกทับตั้งแต่แรก
- ไม่แก้ไฟล์ประวัติ review ที่มีอยู่

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/evidence/review-attempt-store.mjs`, `.claude/harness/tests/review-guard-reconciliation.test.mjs`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| superseded-dispatch-not-live | attempt ถูกทับแล้วขอรอบเพิ่ม | success | T001 | test: `.claude/harness/tests/review-guard-reconciliation.test.mjs` | — |
|  | reset-infra ข้าม attempt ที่ถูกทับ | boundary | T001 |  |  |
|  | attempt หัวสายยังรันอยู่ | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (3).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: acceptance scenarios above pass.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | superseded-dispatch-not-live |  |  |
| compatibility | covered | superseded-dispatch-not-live |  |  |
| non-goals | covered | superseded-dispatch-not-live |  |  |
| input-boundary | not-applicable |  |  | no external input; attempt records are harness-owned |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (1); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for superseded-dispatch-not-live.

## Appendix: Amendment history

- Revision 2 (2026-11-28): Prove's gate: review-attempt-store.mjs is a tracked large file that may not grow, so the chain-head rule moves into review-attempt-values.mjs; base-move-attempt-reset.test.mjs unit-tests assertNoLiveBaseMoveReview, whose live rule now needs the history. No behavior change.
- Revision 3 (2026-11-28): Moving the chain-head rule out of review-attempt-store.mjs shrinks it below its lint-ratchet size baseline; the ratchet requires lowering the baseline in the same change.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: The extra-wave assertion is `grant.maxAiAttempts > 2`, but the scenario requires an increase of exactly one. An off-by-N increase would still pass. (root/.claude/harness/tests/review-guard-reconciliation.test.mjs:365) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f2: The reset-infra check is a try/catch inside `doesNotThrow` that swallows every error except 'still dispatched', so it can pass vacuously. The head also ends as `fail`, not `error` as the scenario's given requires, so the case where infrastructure retries are consumed is never exercised. (root/.claude/harness/tests/review-guard-reconciliation.test.mjs:368) | minor | แก้แล้วในรอบ 2 | claude-opus |
