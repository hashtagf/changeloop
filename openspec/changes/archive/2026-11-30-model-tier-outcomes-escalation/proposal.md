# Change: cloop outcomes แสดงผลลัพธ์แยกตาม model tier ที่ใช้จริง (fast, standard, deep, unknown) และ REPAIR ที่ harness ตัดสินว่าไม่คืบหน้าแนะนำ tier ที่สูงขึ้นหนึ่งขั้นพร้อมเหตุผล โดยไม่หยุดถามผู้ใช้

- **Change:** `model-tier-outcomes-escalation` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

outcomes แยกผลตาม model tier และ REPAIR ที่ไม่คืบหน้าแนะนำ tier ที่สูงขึ้น

## เหตุผล

[Plan] docs/reports/agent-speed-accuracy-plan-2026-11-30.md change 9: มี tier fast/standard/deep และบันทึก actualModel แล้ว แต่ไม่มีการเทียบผลต่อ tier และไม่มีการยกระดับเมื่อ tier ต่ำซ่อมไม่สำเร็จ

## User story

- **P1** ในฐานะ ผู้ดูแล ฉันต้องการ เห็นผลลัพธ์ต่อ model tier และให้ agent ยกระดับ model เมื่อซ่อมไม่คืบ เพื่อ ใช้ model ถูกกับงานโดยไม่เสียรอบซ่อม Requirement: tier-outcomes, tier-escalation.

## เกณฑ์ความสำเร็จ

- change ที่ไม่รู้ model นับใน unknown
- ไม่มีการหยุดถามผู้ใช้เพิ่ม

## ขอบเขต

- **อยู่ในขอบเขต (`runtime-observability`):** โมดูลใหม่ observability/model-tiers.mjs; outcomes มี tier ต่อ change และ byTier; REPAIR ที่ noProgress มี modelEscalation
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- harness ไม่เรียก model เอง host เป็นผู้เลือก
- ไม่เพิ่ม endpoint ใดใน config เริ่มต้น

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

outcomes แยกผลตาม model tier และ REPAIR ที่ไม่คืบหน้าแนะนำ tier ที่สูงขึ้น

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/observability/model-tiers.mjs`, `.claude/harness/runtime/observability/outcomes-runtime.mjs`, `.claude/harness/runtime/workflow/advance/advance-actions.mjs`, `.claude/harness/runtime/composition/delivery-wiring.mjs`, `.claude/harness/runtime/composition/lifecycle-wiring.mjs`, `.claude/harness/tests/model-tiers.test.mjs`, … +4 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| tier-outcomes | แยก tier | success | T001 | test: `.claude/harness/tests/model-tiers.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | ไม่รู้ model | failure | T001 |  |  |
| tier-escalation | ไม่คืบหน้า | success | T001 | test: `.claude/harness/tests/model-tiers.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | ยังคืบหน้า | boundary | T001 |  |  |
|  | deep แล้ว | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (5).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | tier-outcomes |  |  |
| failure-path | covered | tier-escalation |  |  |
| non-goals | covered | tier-escalation |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (1); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for tier-outcomes, tier-escalation.

## Appendix: Amendment history

- Revision 1 (2026-11-29): The tier helpers are used by both observability (outcomes) and workflow (the REPAIR envelope), so they live in core/model-tiers.mjs.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: The tests do not cover the real chain behind the REPAIR scenarios. The no-progress case calls `proofOperationAction` with a hand-built `{noProgress:{reason:'same'}}`, so nothing shows that `writeConvergentRepairStop` output reaches the envelope with `noProgress` set. The progressing case simply omits the field. The outcomes test also fixes `modelPolicy` to an injected `MODELS`, so the `foundationPolicy().models` wiring in `delivery-wiring.mjs` is untested. `byTier` assertions check only `changes` and `meanTimeToArchivedMs`. `firstProofPassRate` and `meanReviewRepairRounds` are never asserted. (root/.claude/harness/tests/model-tiers.test.mjs:47) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | f2: `PHASE_TIER` copies the table in `recommendedPhaseModelTier` (`observability/telemetry-runtime.mjs:201`). The two tables can drift apart. Separately, the escalation `reason` says the findings returned 'on the fast tier'. That tier is the phase recommendation, not the tier the repair actually ran on, so the text can be false when the host used another model. (root/.claude/harness/runtime/core/model-tiers.mjs:8) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | f3: `outcomes` is documented as read-only. It now calls `foundationPolicy()` on every run. That function calls `fail()` on an invalid `foundation.json` (for example, a version other than 1). A broken policy file therefore aborts `outcomes`, which did not depend on it before. No test covers this path. (root/.claude/harness/runtime/composition/delivery-wiring.mjs:274) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | f4: The README documents the new `tier` field and `byTier`. It does not document the new per-change `model` field that `changeTier` spreads into every outcomes row. `modelEscalation` already exists with a different meaning on review attempts (`EVIDENCE.md:654`, `review-attempt-values.mjs:161`). The new REPAIR-envelope field is documented only in `CHANGELOG.md`. `OUTCOMES_SCHEMA_VERSION` stays at 1 despite the wire-visible additions. (root/.claude/harness/README.md:409) | minor | ยังเปิดอยู่ | claude-opus |
