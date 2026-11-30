# Change: envelope EDIT และ REPAIR บอก priorFailures: ข้อผิดพลาดระดับ blocker หรือ major ที่ AI review เคยพบในไฟล์เดียวกันหรือโฟลเดอร์เดียวกันกับไฟล์ของ task ใน change ที่ archived แล้ว สูงสุด 3 รายการ เพื่อให้ agent ไม่ทำผิดซ้ำในบริเวณเดิม

- **Change:** `area-repair-memory` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

envelope EDIT/REPAIR บอกข้อผิดพลาดที่ review เคยพบในบริเวณเดียวกันของ change ก่อนหน้า

## เหตุผล

[Plan] docs/reports/agent-speed-accuracy-plan-2026-11-30.md change 11: review attempt ที่ fail เก็บ path, line และ code ของ finding ไว้แล้ว แต่ agent ตัวถัดไปที่แตะไฟล์เดียวกันไม่เห็น จึงทำผิดซ้ำได้

## User story

- **P2** ในฐานะ agent ใน Build ฉันต้องการ รู้ว่าไฟล์ที่จะแก้เคยพังด้วยเหตุอะไร เพื่อ ไม่ทำผิดซ้ำ Requirement: prior-failures.

## เกณฑ์ความสำเร็จ

- ไม่เกิน 3 รายการ
- เฉพาะ change ที่ archived
- ไฟล์ที่ถูกลบแล้วไม่แสดง

## ขอบเขต

- **อยู่ในขอบเขต (`build`):** โมดูลใหม่ observability/repair-memory.mjs; composition ส่ง priorFailures ไปกับ relatedFiles
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่ใช้ vector memory
- ไม่ยกเป็นกฎเอง; การยกเป็นกฎยังผ่าน lessons

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

envelope EDIT/REPAIR บอกข้อผิดพลาดที่ review เคยพบในบริเวณเดียวกันของ change ก่อนหน้า

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/observability/repair-memory.mjs`, `.claude/harness/runtime/composition/delivery-wiring.mjs`, `.claude/harness/tests/repair-memory.test.mjs`, `.claude/harness/lifecycle/change.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, … +1 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| prior-failures | ไฟล์เดียวกัน | success | T001 | test: `.claude/harness/tests/repair-memory.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | ไฟล์ถูกลบ | boundary | T001 |  |  |
|  | เกิน 3 | boundary | T001 |  |  |
|  | ยังไม่ archived | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (4).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | prior-failures |  |  |
| failure-path | covered | prior-failures |  |  |
| non-goals | covered | prior-failures |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (1); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for prior-failures.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: The wiring that puts `priorFailures` into EDIT and REPAIR envelopes has no test. The new `repair-memory.test.mjs` calls `priorFailures()` directly with hand-built stores. No test drives `advance` or `envelopeContextFiles` with the composed `relatedFiles` wrapper, and grep finds `priorFailures` only in that one test file. Scenarios 2, 3 and 4 name "advance ส่ง EDIT" as the WHEN. Nothing proves the key reaches the envelope, that REPAIR carries it, or that the real `RUNTIME` and `EVIDENCE_VAULT` layouts match what `archivedReviewFindings` reads. A wrong store path or an overridden spread key would pass every test. `advance-runtime.test.mjs` and `related-files.test.mjs` are not extended to check the envelope. (root/.claude/harness/runtime/composition/delivery-wiring.mjs:159) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | F2: The 'same file first, then newest, at most three' test builds 4 matching findings, not the 5 the scenario names. It asserts only the length and that row [0] is the same-file row. It never asserts that the folder rows are newest first or that the cap drops the oldest. The `at` sort could be removed and the test would still pass. The deleted-file and unarchived cases share one `deepEqual([])` test, so a failure does not say which filter broke. (root/.claude/harness/tests/repair-memory.test.mjs:47) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F3: `envelopeContextFiles` passes the `existing` list, which includes directories declared in `allowedPaths` (it accepts `statSync().isDirectory()`). `priorFailures` treats each entry as a file. For a directory task path such as `src/pay`, `dirname` gives `src`, so the folder match is wrong. It matches siblings of `src/pay` and misses findings inside `src/pay`. The same-file match never fires for it. No test covers a directory target. (root/.claude/harness/runtime/observability/repair-memory.mjs:59) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F4: `failedAttempts` keeps every attempt whose result is `fail` and never checks `reviewerType`. Human-review failures are included. `change.md`, `CHANGELOG.md` and the agreed intent all say "failed AI reviews". Either filter to `reviewerType === "ai"` or reword the docs. (root/.claude/harness/runtime/observability/repair-memory.mjs:36) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F5: The header says unreadable history gives an empty list, but `json()` rethrows everything except `SyntaxError` and `ENOENT`. A single unreadable attempt or state file (`EACCES`, `EISDIR`) aborts the whole scan. The list then comes back empty with `priorFailuresStatus: unavailable`, and valid findings from other changes are lost. `directory()` already tolerates `EACCES`, but `json()` does not, so the two are inconsistent. No test covers a corrupt or unreadable file. (root/.claude/harness/runtime/observability/repair-memory.mjs:18) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F6: Every EDIT/REPAIR advance synchronously reads and parses every runtime state file, then every review-attempt file of each archived change. This is unbounded and grows with archive size, and it repeats even when the task has no matching folder. There is no budget like the 2-second `relatedFiles` one, no cache, and no early exit once 3 same-file findings are found. (root/.claude/harness/runtime/observability/repair-memory.mjs:23) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | F7: The only proof that the composed builder reaches the advance runtime is a regex over the source text of `delivery-wiring.mjs`. It would still pass if that line were dead code, shadowed, or moved behind a different guard. It would fail on a harmless reformat, such as a line break or reordered keys. No test builds `createAdvanceRuntime` with a `relatedFiles` option and checks that an EDIT or REPAIR envelope carries `priorFailures`. `advance-runtime.test.mjs` and its fixture already do this for `relatedFiles`, so that would be the more robust place for the check. The same test also mixes the envelope behaviour and the source-text check, and `readFileSync` is imported on a second line. (root/.claude/harness/tests/repair-memory.test.mjs:77) | minor | ยังเปิดอยู่ | claude-opus |
