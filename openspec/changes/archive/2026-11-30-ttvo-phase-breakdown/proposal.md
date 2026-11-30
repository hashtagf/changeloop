# Change: cloop metrics และ cloop outcomes แสดง Time to Verified Outcome ของแต่ละ change (เวลาจนถึง proven และ archived) และแยกเวลาเป็นหมวดว่าหายไปกับอะไร

- **Change:** `ttvo-phase-breakdown` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

metrics และ outcomes แสดงเวลาจนงานพิสูจน์แล้ว (Time to Verified Outcome) และแยกว่าเวลาหายไปกับอะไร

## เหตุผล

[Plan] docs/reports/agent-speed-accuracy-plan-2026-11-30.md change 1: ก่อนเร่งความเร็วต้องรู้ว่าเวลาหายไปไหน ตอนนี้ metrics มีแค่ wall/active time รวม ไม่มีเวลาถึง proven และไม่แยกหมวด

## User story

- **P1** ในฐานะ ผู้ดูแล ฉันต้องการ เห็นเวลาจนถึง proven และ archived แยกเป็นหมวด เพื่อ เลือกปรับจุดที่กินเวลามากที่สุดจากข้อมูลจริง Requirement: ttvo-breakdown, ttvo-outcomes.

## เกณฑ์ความสำเร็จ

- ช่วงเวลาที่ซ้อนกันนับครั้งเดียว
- ค่าที่วัดไม่ได้เป็น null
- ผลรวมหมวดเท่ากับช่วงเวลาทั้งหมด

## ขอบเขต

- **อยู่ในขอบเขต (`runtime-observability`):** โมดูลใหม่ ttvo-breakdown.mjs คำนวณจาก operations.jsonl, ช่วงรอผู้ใช้, proof.json และ state; metrics มีฟิลด์ ttvo; outcomes มี timeToProvenMs และ timeToArchivedMs ต่อ change และค่าเฉลี่ยต่อ cohort
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่แยกเวลาภายใน agent (อ่าน คิด แก้) ซึ่งต้องใช้ telemetry ของ host
- ไม่เพิ่มการบันทึกใหม่ใน hot path ของ advance

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

cloop metrics และ cloop outcomes แสดงเวลาจนงานพิสูจน์แล้วและแยกว่าเวลาหายไปกับอะไร

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/observability/ttvo-breakdown.mjs`, `.claude/harness/runtime/observability/metrics-runtime.mjs`, `.claude/harness/runtime/observability/outcomes-runtime.mjs`, `.claude/harness/tests/ttvo-breakdown.test.mjs`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, … +2 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| ttvo-breakdown | archived | success | T001 | test: `.claude/harness/tests/ttvo-breakdown.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | ช่วงซ้อนกัน | boundary | T001 |  |  |
|  | ยังไม่ proven | failure | T001 |  |  |
|  | ไม่มี log | failure | T001 |  |  |
| ttvo-outcomes | cohort mean | success | T001 | test: `.claude/harness/tests/ttvo-breakdown.test.mjs`, `.claude/tests/run-all.sh` | — |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (5).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | ttvo-breakdown |  |  |
| failure-path | covered | ttvo-breakdown |  |  |
| non-goals | covered | ttvo-outcomes |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for ttvo-breakdown, ttvo-outcomes.

## Appendix: Amendment history

- Revision 1 (2026-11-29): outcomes needs the receipt store to read the passing proof time; the composition root passes RECEIPTS to createOutcomesRuntime.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: slowestProviders uses Number(row?.durationMs). A provider whose receipt has durationMs null (unmeasured; metrics-runtime.mjs:508 stores `receipt.durationMs ?? null`) becomes 0, passes the `>= 0` filter, and is listed as a 0 ms provider when fewer than three providers were measured. The spec says unmeasurable values are null, never zero. The test at ttvo-breakdown.test.mjs:~66 includes a null provider but supplies four measured ones, so the null entry is cut off by slice(0,3) and the test cannot fail on this bug. (root/.claude/harness/runtime/observability/ttvo-breakdown.mjs:64) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f2: No test goes through createMetricsRuntime/`metrics`. The `ttvo` wiring (changeTtvo, passingProofAt(receipts, id), state.archivedAt, the operations/humanWaitSpans/providers variables) is only checked through direct ttvoBreakdown calls. The 'archived' scenario's proof.json → timeToProvenMs path is exercised only through the outcomes runtime. A wrong argument in the metrics wiring would not be caught. (root/.claude/harness/tests/ttvo-breakdown.test.mjs) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f3: An empty (0-byte) .foundation-advance.json is added to the change. It traces to no requirement and looks like a stray harness artifact. Remove it from the change surface. (root/.foundation-advance.json) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f4: The evidence-reuse block is extracted into an exported evidenceReuseSummary. It is behavior-preserving, but nothing in the agreement asks for it and nothing outside this file uses the export. elapsedMs in outcomes-runtime.mjs also duplicates elapsed in ttvo-breakdown.mjs and the existing leadTimeHours logic. (root/.claude/harness/runtime/observability/metrics-runtime.mjs:264) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f5: Math.min(...intervals.map(...)) and Math.max(...) spread every interval as call arguments, which can throw RangeError on a very large operations log. sweep() is O(points × intervals) because it re-filters all intervals for each elementary segment. A long-lived change with many logged operations makes `cloop metrics` slow or crash. (root/.claude/harness/runtime/observability/ttvo-breakdown.mjs:104) | minor | แก้แล้วในรอบ 2 | claude-opus |
