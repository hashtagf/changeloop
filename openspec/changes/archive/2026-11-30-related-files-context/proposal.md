# Change: envelope EDIT และ REPAIR บอกไฟล์ที่เกี่ยวข้องกับไฟล์ของ task ทางโค้ดสูงสุด 12 ไฟล์ พร้อมเหตุผล (test ที่ครอบ, ไฟล์ที่ import, ไฟล์ที่ถูก import) และ symbol ระดับบน เพื่อให้ agent เปิดไฟล์ที่ใช่ก่อนค้นเอง โดยไม่ทำให้ advance ช้า

- **Change:** `related-files-context` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

envelope EDIT/REPAIR บอกไฟล์ที่เกี่ยวข้องทางโค้ดพร้อมเหตุผล

## เหตุผล

[Plan] docs/reports/agent-speed-accuracy-plan-2026-11-30.md change 7: envelope ให้แค่ packet และไฟล์ที่ task ประกาศ agent ต้องค้นผู้เรียกและ test เองทุกรอบ ทั้งที่ harness มี import graph อยู่แล้ว (สร้างทั้ง repo นี้ได้ใน ~120ms)

## User story

- **P1** ในฐานะ agent ใน Build ฉันต้องการ รู้ว่า test และไฟล์ไหนเกี่ยวกับไฟล์ที่ต้องแก้ เพื่อ อ่านน้อยลงและไม่พลาดผู้เรียก Requirement: related-files.

## เกณฑ์ความสำเร็จ

- ไม่เกิน 12 ไฟล์
- test ที่ครอบมาก่อน
- envelope ไม่ล้มเมื่อสร้างไม่ได้

## ขอบเขต

- **อยู่ในขอบเขต (`build`):** โมดูลใหม่ quality/symbol-index.mjs ดึง symbol ระดับบนด้วย regex; โมดูลใหม่ workflow/advance/related-files.mjs จัดอันดับไฟล์จาก import graph; envelopeContextFiles คืน relatedFiles และ relatedFilesStatus
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่ใช้ vector search หรือ LSP
- ไม่ส่งเนื้อหาไฟล์ ส่งแค่ path, เหตุผล และชื่อ symbol
- ไม่เพิ่มไฟล์เหล่านี้ใน allowedPaths

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

envelope EDIT/REPAIR บอกไฟล์ที่เกี่ยวข้องทางโค้ดพร้อมเหตุผล

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/quality/symbol-index.mjs`, `.claude/harness/runtime/workflow/advance/related-files.mjs`, `.claude/harness/runtime/workflow/advance/advance-envelope.mjs`, `.claude/harness/tests/related-files.test.mjs`, `.claude/harness/lifecycle/build.md`, `.claude/tests/run-all.sh`, … +2 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| related-files | test ครอบ | success | T001 | test: `.claude/harness/tests/related-files.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | เกิน 12 | boundary | T001 |  |  |
|  | ไม่มีไฟล์ task ที่มีอยู่ | boundary | T001 |  |  |
|  | เกินงบเวลา | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (4).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | related-files |  |  |
| failure-path | covered | related-files |  |  |
| non-goals | covered | related-files |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (1); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for related-files.

## Appendix: Amendment history

- Revision 1 (2026-11-29): The envelope fields are documented where contextFiles already are: lifecycle/change.md and the agent contract in AGENT.md; lifecycle/build.md does not describe envelope fields.
- Revision 2 (2026-11-29): workflow may not import quality: the related-files builder lives in quality and the composition root injects it into the advance runtime and envelope.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: `symbolsOf` rethrows every read error except ENOENT and EISDIR (for example EACCES, EMFILE, EIO). It is called in the final `.map` outside the try/catch that produces `unavailable: …`. A throw therefore escapes `relatedFiles` and `envelopeContextFiles`. `withContext` in advance-runtime.mjs:127 catches it and returns the bare EDIT/REPAIR value, so the envelope loses `contextFiles`, `newFiles` and `contextScope`. The header comment says any error gives an empty list with its status and the envelope is never refused. That is false for this path. No test covers a symbol-read or ranking failure. Wrap the post-graph work so any error becomes `unavailable: <message>`, or have `symbolsOf` return [] on any read error. (root/.claude/harness/runtime/quality/related-files.mjs:31) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | f2: The budget is checked only after `graph(workspace)` has fully run synchronously. It discards a late result but does not bound the time spent, so on a large repository every advance EDIT/REPAIR still pays the full graph build. The intent was not to make advance slow. The header comment ('never slower') overstates this. The graph is also rebuilt on every envelope with no caching. (root/.claude/harness/runtime/quality/related-files.mjs:55) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f3: `receiptsDir: RECEIPTS` for `createOutcomesRuntime` is the TTVO/outcomes feature, not related-files. The same applies to the run-all.sh additions (failure-digest, ttvo-breakdown, flaky-lanes, pi-telemetry, openspec-native-ab), the matching README rows, and the CHANGELOG entries for flaky lanes, failure digests, A/B, Pi telemetry and ttvo. None trace to the related-files agreement. (root/.claude/harness/runtime/composition/delivery-wiring.mjs:273) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f4: Related files are computed against `repositoryWorkspace(state, null)` (the shared workspace) only. Existing task files inside another repository's sandbox are dropped by `workspaceRelative`, so a multi-repository task reports `no-existing-files` even though files exist. Directory entries in `existing` (the code accepts directories) never match a graph file, so they silently yield `built` with an empty list. The REPAIR path through `withContext` and the advance-level EDIT path are not tested; the tests call `envelopeContextFiles` directly. (root/.claude/harness/runtime/workflow/advance/advance-envelope.mjs:177) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 3 | m1: (outside the dispatched review scope: widen the task's paths with change amend before repairing it) The 2-second budget is checked only after `graph(workspace)` has returned. The graph build is synchronous and uncapped, so a large repository still blocks advance for the whole scan on every EDIT/REPAIR envelope. `skipped-budget` then throws away the finished work, and the next envelope pays the same cost again. The header comment says the envelope is 'never slower'. That is false, and the intent was to avoid slowing advance. The spec scenario only asks for the empty result plus the status, so this is minor. Cap the scan (file count, or `files` passed to `importGraph`) or cache the graph. Otherwise soften the comment. (root/.claude/harness/runtime/quality/related-files.mjs:59) | minor | ยังเปิดอยู่ | claude-opus |
| 3 | m2: `related` is called with `repositoryWorkspace(state, null)`, which is the shared workspace, but `existing` holds files resolved per task repository (`root(repository)`). For a task in an isolated repository sandbox, `workspaceRelative` returns null or a wrong relative path, so the list is silently empty with status `no-existing-files`. That is misleading, because the task does have existing files. `existing` can also contain directories (`statSync(...).isDirectory()`). A directory target matches no import row, so the result is `built` with an empty list. Neither partition is handled or tested. (root/.claude/harness/runtime/workflow/advance/advance-envelope.mjs:177) | minor | ยังเปิดอยู่ | claude-opus |
| 3 | m3: (outside the dispatched review scope: widen the task's paths with change amend before repairing it) The scenarios are stated as 'advance ส่ง EDIT', but the only integration test calls `envelopeContextFiles` with `related` injected by the test. Nothing exercises `createAdvanceRuntime` passing `related: relatedFiles` (`advance-runtime.mjs:124`) or the `delivery-wiring.mjs` injection. If either were dropped, every test here would still pass. Add an advance-runtime EDIT or REPAIR case, or a wiring assertion. (root/.claude/harness/tests/related-files.test.mjs:69) | minor | ยังเปิดอยู่ | claude-opus |
| 3 | m4: `receiptsDir: RECEIPTS` passed to `createOutcomesRuntime` is the TTVO outcomes feature, not related files. The CHANGELOG entries (flaky lanes, failure digests, A/B lab, Pi telemetry, TTVO), the `tests/README.md` rows and the `run-all.sh` suite additions for those features also do not trace to this agreement. Keep them in the changes that own them. (root/.claude/harness/runtime/composition/delivery-wiring.mjs:273) | minor | ยังเปิดอยู่ | claude-opus |
| 3 | m5: The doc lists the `relatedFilesStatus` values as `built`, `no-existing-files`, `skipped-budget` and `unavailable: <error>`. The code also returns `no-workspace`, which is not documented. This is in a file that carries a hash-pinned contract. (root/.claude/harness/lifecycle/change.md:385) | minor | ยังเปิดอยู่ | claude-opus |
| 3 | m6: The header says 'top-level symbol names', but the `rb`, `jvm` and `php` patterns start with `^\s*`. They also match indented members (Ruby `def` inside a class, PHP/Kotlin methods), so the 8-symbol cap fills with nested names. The `js` pattern ignores `export { a, b }` and `export default function () {}`. The tests cover only Python and Go. (root/.claude/harness/runtime/quality/symbol-index.mjs:9) | minor | ยังเปิดอยู่ | claude-opus |
