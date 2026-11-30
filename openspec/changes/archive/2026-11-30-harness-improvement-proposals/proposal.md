# Change: cloop outcomes เสนอจุดที่ควรปรับ harness จากข้อมูลจริงของ change ที่ archived ด้วยกติกาที่ตายตัว แต่ละข้อมีหลักฐาน (metric, จำนวน change, ค่ากลาง, เกณฑ์), คำแนะนำ และจุดตั้งต้นของ draft และรายงาน insufficient-data เมื่อมีข้อมูลน้อยกว่า 5 change โดยไม่แก้ harness เอง

- **Change:** `harness-improvement-proposals` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

cloop outcomes เสนอจุดปรับ harness จากหลักฐานของ change ที่ archived

## เหตุผล

[Plan] docs/reports/agent-speed-accuracy-plan-2026-11-30.md change 12: มีข้อมูล outcomes, TTVO และ tier แล้ว แต่ไม่มีขั้นที่สรุปว่าควรปรับ harness ตรงไหนพร้อมหลักฐาน ผู้ดูแลต้องอ่านตัวเลขเองทั้งหมด

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ ได้ข้อเสนอการปรับ harness ที่มีหลักฐาน เพื่อ ลงทุนกับจุดที่ลดเวลาได้มากที่สุดก่อน Requirement: improvement-proposals.

## เกณฑ์ความสำเร็จ

- ไม่เสนอเมื่อข้อมูลน้อยกว่า 5 change
- ทุกข้อเสนอมีหลักฐานเป็นตัวเลข
- ไม่แก้ harness เอง

## ขอบเขต

- **อยู่ในขอบเขต (`runtime-observability`):** โมดูลใหม่ observability/improvement-proposals.mjs; outcomes ต่อ change มี ttvoShares และผลรวมมี proposals
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่ใช้ LLM ตัดสิน
- ไม่เปลี่ยนกฎหรือ config อัตโนมัติ
- draftSeed ไม่ใช่ draft ที่ start ได้ทันที

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

cloop outcomes เสนอจุดปรับ harness จากหลักฐานของ change ที่ archived

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/observability/improvement-proposals.mjs`, `.claude/harness/runtime/observability/outcomes-runtime.mjs`, `.claude/harness/tests/improvement-proposals.test.mjs`, `.claude/harness/README.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, … +1 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| improvement-proposals | prove กินเวลา | success | T001 | test: `.claude/harness/tests/improvement-proposals.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | ต่ำกว่าเกณฑ์ | boundary | T001 |  |  |
|  | ข้อมูลไม่พอ | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (3).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | improvement-proposals |  |  |
| failure-path | covered | improvement-proposals |  |  |
| non-goals | covered | improvement-proposals |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (1); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for improvement-proposals.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: `ttvoShares` calls `ttvoBreakdown` without `humanWaitSpans`, although `metrics-runtime.mjs:301` passes them. Time the user spends waiting or deciding is therefore counted as `between-commands`. That inflates the agent-time share, so the agent-time proposal can fire on user wait and blame the agent. It also leaves the `user-wait` category out of `ttvoShares`. The per-change shares in `outcomes` can then disagree with `metrics ttvo` for the same change. (root/.claude/harness/runtime/observability/outcomes-runtime.mjs:193) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | f2: The test is named "…fire on their thresholds, ordered by changes", but it sorts the area list and asserts only set membership, so the ordering is never checked. No test exercises the agent-time rule (`between-commands` over 0.6), although the README and tests README list it. No test covers a rule sitting exactly at its threshold (for example a repair mean of exactly 1). (root/.claude/harness/tests/improvement-proposals.test.mjs:36) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | f3: The intent asks for evidence with a central value (`ค่ากลาง`). Share rules report `median`, but `rateRule` reports `mean`, so evidence fields differ by rule. `rateRule` and `routingRule` run over all changes rather than the measured ones, so their evidence counts can include changes without a measured TTVO. The agreement does not say which population they use. (root/.claude/harness/runtime/observability/improvement-proposals.mjs:21) | minor | ยังเปิดอยู่ | claude-opus |
