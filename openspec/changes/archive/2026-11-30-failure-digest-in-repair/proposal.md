# Change: เมื่อ Prove ส่ง REPAIR เพราะหลักฐานที่รันได้ล้ม envelope แนบสรุปความล้มเหลวที่อ่านแล้วแก้ได้ทันที: ชื่อ test ที่ล้ม, ตำแหน่ง file:line, บรรทัด error ที่เกี่ยวข้อง และ path ของ log เต็ม แทนข้อความว่า provider is fail

- **Change:** `failure-digest-in-repair` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

REPAIR จาก Prove แนบชื่อ test ที่ล้ม ตำแหน่ง และบรรทัด error พร้อม path ของ log เต็ม

## เหตุผล

[Plan] docs/reports/agent-speed-accuracy-plan-2026-11-30.md change 4: ใน change ก่อนหน้า REPAIR บอกแค่ "static-analysis is fail" agent ต้องค้น log 8000+ บรรทัดเองทุกรอบ เสียทั้ง token และรอบซ่อม

## User story

- **P1** ในฐานะ agent ที่ซ่อมงาน ฉันต้องการ เห็นว่า test ไหนล้มที่ไหนจาก envelope เพื่อ ไม่ต้องอ่าน log ทั้งไฟล์และไม่เสียรอบซ่อม Requirement: failure-digest-content, failure-digest-envelope.

## เกณฑ์ความสำเร็จ

- digest ไม่เกิน 6000 ตัวอักษรต่อ provider
- secret ใน log ไม่ปรากฏใน digest
- gate ตัดสินเหมือนเดิม

## ขอบเขต

- **อยู่ในขอบเขต (`prove`):** โมดูลใหม่ evidence/failure-digest.mjs; REPAIR_PROOF_RESULT และ REPAIR_PROVE_RUNTIME แนบ failureDigests
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่สรุปด้วย LLM
- ไม่เปลี่ยนผลตัดสินของ gate หรือ receipt

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

REPAIR จาก Prove แนบชื่อ test ที่ล้ม ตำแหน่ง และบรรทัด error พร้อม path ของ log เต็ม

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/evidence/failure-digest.mjs`, `.claude/harness/runtime/evidence/proof-execution/repair-stops.mjs`, `.claude/harness/runtime/evidence/proof-execution-steps.mjs`, `.claude/harness/runtime/evidence/proof-execution-runtime.mjs`, `.claude/harness/runtime/workflow/advance/advance-actions.mjs`, `.claude/harness/tests/failure-digest.test.mjs`, … +5 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| failure-digest-content | node test ล้ม | success | T001 | test: `.claude/harness/tests/failure-digest.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | stderr ใน JSON | success | T001 |  |  |
|  | รูปแบบที่ไม่รู้จัก | boundary | T001 |  |  |
|  | log ใหญ่ | boundary | T001 |  |  |
|  | secret | failure | T001 |  |  |
| failure-digest-envelope | provider ล้ม | success | T001 | test: `.claude/harness/tests/failure-digest.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | ไม่มี log | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (7).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | failure-digest-envelope |  |  |
| failure-path | covered | failure-digest-content |  |  |
| non-goals | covered | failure-digest-envelope |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for failure-digest-content, failure-digest-envelope.

## Appendix: Amendment history

- Revision 1 (2026-11-29): proof-execution-runtime.mjs kept its line count, so the lint-ratchet baseline is unchanged and leaves the task's paths.
- Revision 2 (2026-11-29): evidence may not import quality; the secret line rules move to core/secret-lines.mjs, used by both the quality secret scan and the failure digest.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: The wiring `failureDigests: failureDigests(visualReceipt, id, failures)` in writeConvergentRepairStop is never exercised by any test. The REPAIR test passes a hand-built `failureDigests` array into `proofOperationAction`, which only checks that the field is passed through. The receipt test calls `receiptFailureDigest` directly with a fake reader. Nothing shows that a failed provider receipt turns into a REPAIR envelope with `failureDigests[provider=test].logPath` (the claim's scenario) or that a receipt without a command-log artifact leaves its provider out (claim `-2`). If the wiring or the `visualReceipt` receipt lookup broke, every test would still pass. Add a test that drives the Prove REPAIR path with a real receipt, or at least calls writeEvidenceRepairStop. (root/.claude/harness/runtime/evidence/proof-execution/repair-stops.mjs:84) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | f2: The digests attached as `error.details.failureDigests` in assertProofCollectionOutcomes (and the digestsFor callback wired in proof-execution-runtime.mjs:106) never reach output. The catch at proof-execution-runtime.mjs:135 passes `details` to `die` only when `error.owner` is set. `die()` in operation-state.mjs copies only decision, boundary, owner and code. The open-merge branch also overwrites `details`. The `failure-digest.test.mjs` assertion only checks the assert function, not the surfaced result. The README row ('ride on evidence-collection errors') overstates it, and the code is dead relative to the REPAIR envelope the claims describe. Remove it or make it surface. (root/.claude/harness/runtime/evidence/proof-execution-steps.mjs:197) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f3: Digests are documented as advisory and never changing the gate's verdict, but failureDigests and receiptFailureDigest rethrow every error other than SyntaxError, ENOENT or EACCES (for example EISDIR, EMFILE, or ERR_STRING_TOO_LONG from `readFileSync` on a very large log). That exception propagates out of writeConvergentRepairStop and aborts the repair envelope. The whole log is also read into memory with no size cap. A digest failure should degrade to omitting that digest. (root/.claude/harness/runtime/evidence/failure-digest.mjs:148) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f4: The redaction reuses the source-scan rules unchanged. A log line that contains `secret-scan: allow` (for example an echoed fixture line) returns null and prints a real token unredacted. ASSIGNMENT needs a quoted literal, so unquoted `TOKEN=...` environment output is not redacted. Only the BEGIN line of a private key matches, so the key body lines can appear in a tail excerpt. Lines over 2000 characters skip the assignment rule. For a log shown to an agent these gaps are wider than for the committed-source scan. (root/.claude/harness/runtime/core/secret-lines.mjs:33) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f5: In `bounded()`, the first line longer than DIGEST_MAX_CHARS stops the loop, so a log whose first chosen line is a single huge or minified line yields an empty excerpt with `truncated: 1`. The line should be clipped, not dropped. No test covers this. (root/.claude/harness/runtime/evidence/failure-digest.mjs:82) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f6: The diff reflows unrelated lines (the `rebindProofCollectionReceipts` arguments, `requests, repairBatch,` in repair-stops, and the `recoveryType`/`alternatives` line in advance-actions) that do not trace to the agreement. Separately, `receiptFailureDigest` falls back to `receipt.log` when the receipt has no command-log artifact, which is outside the stated scenario ('no command-log artifact means no entry'). (root/.claude/harness/runtime/evidence/proof-execution-runtime.mjs:87) | minor | แก้แล้วในรอบ 2 | claude-opus |
