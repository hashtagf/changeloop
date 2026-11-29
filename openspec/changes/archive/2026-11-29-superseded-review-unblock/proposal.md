# Change: review ที่ตัดสิน workspace เก่าไม่บล็อก review ใหม่

- **Change:** `superseded-review-unblock` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

AI review ที่ตัดสินโค้ดเวอร์ชันเก่าและบันทึกไม่ได้ไม่ทำให้ Prove ค้างอีก

## เหตุผล

[Data] proof-speed-preflight ค้าง: authority record ปฏิเสธเพราะ workspace เก่า ส่วน dispatch ปฏิเสธเพราะ response เก่ายังไม่มี receipt; สองกฎขัดกันจนไม่มีทางไปต่อ

## เกณฑ์ความสำเร็จ

- response ของ workspace เก่าไม่บล็อก dispatch
- response ของ workspace ปัจจุบันยังบล็อก

## ขอบเขต

- **อยู่ในขอบเขต (`review-recovery`):** unrecordedDeliveredAiResponse ข้าม attempt ที่ workspace ไม่ใช่ปัจจุบัน
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่บันทึก verdict ของ workspace เก่า

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

แก้: AI review ที่ตัดสินโค้ดเวอร์ชันเก่าและบันทึกไม่ได้ ไม่ทำให้ Prove ค้างอีก harness ขอ review ใหม่บนโค้ดปัจจุบัน

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/workflow/authority/authority-runtime.mjs`, `.claude/harness/tests/review-guard-reconciliation.test.mjs`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| superseded-response-unblocks | workspace เดิม | success | T001 | test: `.claude/harness/tests/review-guard-reconciliation.test.mjs` | — |
|  | workspace ถูกแก้หลัง review | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | superseded-response-unblocks |  |  |
| compatibility | covered | superseded-response-unblocks |  |  |
| non-goals | covered | superseded-response-unblocks |  |  |
| input-boundary | covered | superseded-response-unblocks |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (1); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for superseded-response-unblocks.

## Appendix: Amendment history

- Revision 1 (2026-11-29): The rule lives in authority-response.mjs beside attemptAwaitsRecordedReceipt so the tracked large authority-runtime.mjs does not grow.
- Revision 2 (2026-11-29): review-guard-reconciliation is a plain script, so a node run yields no test result and Prove marks it inconclusive; run it under node --test.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: If the current hash is null (a provider hash stub returning null, or a future provider that returns no hash), the check `attempt.workspaceHash !== currentWorkspaceHash` is true and the attempt is treated as superseded. That lets the guard pass without checking. Production `providerWorkspaceHash` always falls back to `relevantHash`, so this is unreachable today. Only `undefined` means 'not supplied'. The change also alters the abort path (`unrecordedRequestResult`), and no test covers the abort of a superseded request. (root/.claude/harness/runtime/workflow/authority/authority-response.mjs:65) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | D1: The out-of-scope line says edits outside authority-runtime.mjs, the test file and CHANGELOG.md are out of scope. It omits authority-response.mjs, which Revision 1 and T001 name as where the rule lives. Read literally, that file's edits are out of scope. (contract/proposal.md:49) | minor | ยังเปิดอยู่ | claude-opus |
| 2 | D2: The acceptance table row for the failure scenario 'workspace ถูกแก้หลัง review' has an empty Check cell. Case 8 in the test file covers it, but the table does not say so. The success-scenario row does cite the test. (contract/proposal.md:58) | minor | ยังเปิดอยู่ | claude-opus |
