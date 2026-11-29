# Change: คะแนน readiness ของ repo จาก scorecard ตรงกับ cloop quality readiness และไม่ปัดเศษจนดูเหมือนผ่าน

- **Change:** `readiness-truth` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

scorecard ของ repo ให้ตัวเลขเดียวกับ cloop quality readiness และอัตราที่ต่ำกว่าเป้าไม่ถูกปัดขึ้นเท่าเป้า

## เหตุผล

[Data] บน main db6e7da2: scorecard บอก static 88 / verification 100 / feedback 75 แต่ readiness บอก 86 / 80 / 50; first-proof 0.699 แสดง 70% (target 70%)

## เกณฑ์ความสำเร็จ

- ทุกแถวของ scorecard ตรงกับ readiness บนเครื่องที่มี store
- 69.9% ไม่แสดงเป็น 70%

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** exemptions ไม่ตัด lane ที่ประกาศไว้; ร้อยละทศนิยมหนึ่งตำแหน่ง; scorecard อ่านบทเรียน ประวัติ test lane และ lane coverage แบบเดียวกับ readiness
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เพิ่ม coverage lane ให้ repo (เป็นช่องว่างจริงที่ readiness รายงานอยู่แล้ว)
- ไม่เปลี่ยนเกณฑ์ใด ๆ

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แตะส่วนที่ฟีเจอร์อื่นใช้ร่วม จึงต้องตรวจส่วนนั้นด้วย

- **Impact:** low
- **Coupling:** coupled
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

cloop quality readiness นับ lane api-compatibility ที่โปรเจกต์ประกาศไว้แม้ไม่มี OpenAPI และไม่ปัดอัตราที่ต่ำกว่าเป้าขึ้นเท่าเป้า

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/composition/pyramid-readiness-command.mjs`, `.claude/harness/runtime/quality/pyramid-readiness.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/readiness-truth.test.mjs`, `CHANGELOG.md`, `scripts/quality/scorecard.mjs`, … +3 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| declared-lane-applies | ไม่มี OpenAPI แต่ประกาศ lane | success | T001 | test: `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/readiness-truth.test.mjs` | — |
|  | ไม่มี OpenAPI และไม่มี lane | boundary | T001 |  |  |
| exact-rate | ค่าลงตัว | success | T001 | test: `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/readiness-truth.test.mjs` | — |
|  | 69.9% | failure | T001 |  |  |
| scorecard-matches-readiness | ทุกแถวตรงกัน | success | T002 | test: `scripts/quality/test/scorecard.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | ไม่มี store | boundary | T002 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (6).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | scorecard-matches-readiness |  |  |
| compatibility | covered | declared-lane-applies |  |  |
| non-goals | covered | scorecard-matches-readiness |  |  |
| input-boundary | covered | exact-rate |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (1); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for declared-lane-applies, exact-rate, scorecard-matches-readiness.

## Appendix: Amendment history

- Revision 1 (2026-11-29): Exposing laneStatusRecord names the .foundation/quality state root in runtime code; the harness README's canonical state table gains its row, as the doc-consistency check requires.
- Revision 2 (2026-11-29): Review: nothing compares the scorecard with readiness on one store, and the coverage row change has no test; add that comparison test (scorecard task) and round exactPercent down from the raw value on both branches.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: exactPercent uses toFixed(1) and then strips a trailing ".0". A rate in [69.95%, 70%) rounds to "70.0" and is shown as "70%". 142/203 = 69.951% gives "70% first-proof pass (target 70%)" on an unmet row, so a failing rate looks like it meets the target again. Only 72/103 and 7/10 are tested. Fix by flooring toward the failing side, or by never rendering the target value for an unmet rate. Add a boundary test with a rate between 69.95% and 70%. (root/.claude/harness/runtime/quality/pyramid-readiness.mjs:281) | major | แก้แล้วในรอบ 3 | claude-opus |
| 1 | f2: The scenario "every row has the same status" has no test that compares scorecard rows with readiness rows. The new tests check repositoryLessons and testLaneFacts separately. The coverage-row change in scorecard.mjs (it drops the COVERAGE_BASELINE lane) has no test at all. If the scorecard and readiness diverge again, nothing fails. Add a test that builds a .foundation fixture, computes both with the same facts, and asserts equal status for lessons, tests-fast and coverage. (root/scripts/quality/test/scorecard.test.mjs:31) | major | แก้แล้วในรอบ 3 | claude-opus |
| 1 | f3: repositoryLessons builds the lessons runtime with a fail callback that throws. If .foundation/runtime exists but reading lessons fails, the whole scorecard throws. Readiness wraps the same read in attempt() and reports unmeasured. Return null on a failed read. Also, testLaneFacts falls back to status "pass" when there is no recorded run, whereas readiness would report no state. (root/scripts/quality/scorecard.mjs:127) | minor | แก้แล้วในรอบ 3 | claude-opus |
| 1 | f4: For the root readiness, declaredCapabilities(root, null) accepts an api-compatibility lane declared by any repository. A sibling repository's lane therefore removes the root's not-applicable status. The declared-lane test only checks notEqual "not-applicable" for a single repository. scorecard.mjs also now imports lessonFacts from the composition module, which is a heavier dependency than the quality layer. Consider moving lessonFacts to quality/. (root/.claude/harness/runtime/composition/pyramid-readiness-command.mjs:69) | minor | แก้แล้วในรอบ 3 | claude-opus |
| 3 | r2-f2: The scorecard-vs-readiness comparison is gated by `skip: !laneResults`. It depends on the maintainer's local `.foundation/quality/results/root/lint.status.json`, so it is skipped on CI, in fresh sandboxes and in this review sandbox, and can never fail there. The original finding asked for a fixture-based test that computes both sides from the same facts and asserts equal status for lessons, tests-fast and coverage. That test is not added. The remaining tests check `repositoryLessons`, `testLaneFacts` and a hard-coded coverage `no-lane` result against the repo's own config, none of which compares scorecard rows with readiness rows. Fix: build a temp project fixture with a `.foundation` store, lane results and a quality config. Compute `scorecard(fixture)` and the readiness value from it, and assert equal status for the lessons, tests-fast and coverage rows. Keep the live-repo comparison only as an extra. (root/scripts/quality/test/scorecard.test.mjs:65) | major | ยืนยันการแก้ในรอบ 4 | claude-opus |
| 3 | r2-m1: The coverage test asserts the repository's own scorecard row is unmet with `no-lane`. It encodes the current state of this repo's quality config rather than the behaviour that the scorecard ignores the COVERAGE_BASELINE lane. It will break if the repo later declares a coverage lane, and it does not detect a regression on any other project. Use a fixture that has the baseline file and no coverage lane. (root/scripts/quality/test/scorecard.test.mjs:75) | minor | แก้แล้วในรอบ 4 | claude-opus |
| 4 | m1: On the readiness side of the fixture comparison, `laneStates` is stubbed with the same `history` literal the fixture writes to disk. The production path that reads `test.status.json` (`quality-runtime.mjs` `laneStates`) is never run. The scorecard side reads the file through `laneStatusRecord`, which duplicates the path and `laneFile` logic in `quality-runtime.mjs` (`laneStatusPath`). If the two readers drift on file layout, this test would not catch it. This does not leave any claim unproven, because the statuses are compared on the same history. (root/scripts/quality/test/scorecard.test.mjs:99) | minor | ยังเปิดอยู่ | claude-opus |
