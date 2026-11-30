# Change: REPAIR ที่เกิดจากการเก็บหลักฐานล้ม (evidence collection failed) แนบ failureDigests ของ provider ที่ล้มเสมอ ไม่หายระหว่างทางเมื่อ error ไม่มี owner

- **Change:** `failure-digest-runtime-repair` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

REPAIR จากการเก็บหลักฐานล้มแนบ failure digest เสมอ

## เหตุผล

[Data] digest-based-test-reuse: REPAIR_PROVE_RUNTIME ได้ details null ทั้งที่ failureDigests() อ่าน log ของ static-analysis ได้ เพราะ die() ทิ้ง details และ caller ส่ง details เฉพาะเมื่อมี owner

## User story

- **P1** ในฐานะ agent ฉันต้องการ เห็นสาเหตุเมื่อการเก็บหลักฐานล้ม เพื่อ ไม่ต้องค้น log เอง Requirement: collection-digest.

## เกณฑ์ความสำเร็จ

- details ไม่หายเมื่อ error ไม่มี owner

## ขอบเขต

- **อยู่ในขอบเขต (`prove`):** die() เก็บ details; proof-execution-runtime ส่ง details เสมอ
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยนผลตัดสินของ gate

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

REPAIR จากการเก็บหลักฐานล้มแนบ failure digest เสมอ

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/composition/operation-state.mjs`, `.claude/harness/runtime/evidence/proof-execution-runtime.mjs`, `.claude/harness/tests/operation-state.test.mjs`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| collection-digest | die ส่ง details | success | T001 | test: `.claude/harness/tests/operation-state.test.mjs` | — |
|  | ไม่มี owner | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | collection-digest |  |  |
| failure-path | covered | collection-digest |  |  |
| non-goals | covered | collection-digest |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (1); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for collection-digest.

## Appendix: Amendment history

- Revision 1 (2026-11-30): The regression drives a real Prove collection failure through proof-advance.test.mjs's runtime fixture so the forwarding in the Prove catch block is covered.
- Revision 2 (2026-11-30): The regression drives a real Prove collection failure through proof-advance.test.mjs's runtime fixture so the forwarding in the Prove catch block is covered.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: `failureContext` is the code that fixes the no-owner case: it always passes `error.details` to `die()`. No test exercises it. The new test in operation-state.test.mjs calls `operation.die(..., { details })` directly and never reaches the Prove catch blocks (lines ~137 and ~181). The declared test provider in evidence.yaml runs only operation-state.test.mjs. If `failureContext` were reverted to the old `error.owner ? {...} : undefined`, every test would still pass. The existing failure-digest.test.mjs only asserts that `assertProofCollectionOutcomes` sets `error.details`, not that Prove forwards it. Needed: a regression that makes a Prove run fail collection with an ownerless error carrying `details.failureDigests`, and asserts that the thrown or trapped error keeps the same `details`. (root/.claude/harness/runtime/evidence/proof-execution-runtime.mjs:12) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 2 | F2: The declared `test` provider command is now only `node .claude/harness/tests/proof-advance.test.mjs`. It previously ran `operation-state.test.mjs`. The `collection-digest-trapfailures` claim (scenario 'die ส่ง details') is proven only by `operation-state.test.mjs:37-38`, which calls the real `createOperationState().trapFailures` and `die()`. `proof-advance.test.mjs` never imports `operation-state`, and its fixture replaces `die` with a fake that copies `context.details` onto the error, so it cannot catch a regression in the real `die()`. If the `die()` change in `operation-state.mjs` that forwards `details` were reverted, the declared provider would still pass, and the claim would have no deterministic proof. Fix: run both files in the provider command, for example `node .claude/harness/tests/operation-state.test.mjs && node .claude/harness/tests/proof-advance.test.mjs`. `tasks.md` T001 has the same single-file verify command. (contract/evidence.yaml:29) | major | ยืนยันการแก้ในรอบ 3 | claude-opus |
| 2 | F3: The fixture change puts the `visualReceipt` option spread on the same line as `markBlocked: () => {},`. The new test case also packs several statements onto single lines (lines 1263-1265). That is harder to read than the surrounding style. It does not affect behavior. (root/.claude/harness/tests/proof-advance.test.mjs:1125) | minor | แก้แล้วในรอบ 3 | claude-opus |
