# Change: คำสั่งอ่านอย่างเดียว cloop context ตามด้วย change id ตอบ agent ได้ว่า symbol ประกาศอยู่ที่ไหน ไฟล์ไหน import ไฟล์หนึ่ง test ไหนครอบไฟล์หนึ่ง และ task กับ scenario ไหนของ change ผูกกับไฟล์หนึ่ง โดยอ่านจาก workspace ของ change และไม่เขียน state

- **Change:** `cloop-context-query` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

คำสั่ง cloop context ตอบตำแหน่ง symbol ผู้ใช้ไฟล์ test ที่ครอบ และ scenario ที่ผูกกับไฟล์

## เหตุผล

[Plan] docs/reports/agent-speed-accuracy-plan-2026-11-30.md change 8: เมื่อ agent ต้องการมากกว่า relatedFiles ใน envelope ต้อง grep ทั้ง repo ทั้งที่ harness มี import graph และ task binding อยู่แล้ว

## User story

- **P1** ในฐานะ agent ฉันต้องการ ถามคำถามเรื่องโค้ดแบบเจาะจง เพื่อ อ่านไฟล์น้อยลงและรู้ว่าไฟล์ผูกกับ scenario ไหน Requirement: context-query.

## เกณฑ์ความสำเร็จ

- ไม่เขียน state
- อ่าน workspace ของ change ไม่ใช่ root เมื่อมี sandbox

## ขอบเขต

- **อยู่ในขอบเขต (`build`):** โมดูลใหม่ quality/context-query.mjs; คำสั่ง context ใน registry, router และ composition; อยู่ในรายการคำสั่งอ่านอย่างเดียว
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่มี MCP server แยก
- ไม่ค้นแบบ fuzzy หรือ vector

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

คำสั่ง cloop context ตอบตำแหน่ง symbol ผู้ใช้ไฟล์ test ที่ครอบ และ scenario ที่ผูกกับไฟล์

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/quality/context-query.mjs`, `.claude/harness/runtime/core/cli-router.mjs`, `.claude/harness/runtime/composition/delivery-wiring.mjs`, `.claude/harness/runtime/composition/lifecycle-wiring.mjs`, `.claude/harness/foundation.mjs`, `.claude/harness/commands.json`, … +5 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| context-query | symbol | success | T001 | test: `.claude/harness/tests/context-query.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | dependents และ tests | success | T001 |  |  |
|  | rules | success | T001 |  |  |
|  | ไม่มี test | failure | T001 |  |  |
|  | query ไม่ครบ | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (5).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | context-query |  |  |
| failure-path | covered | context-query |  |  |
| non-goals | covered | context-query |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (2); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for context-query.

## Appendix: Amendment history

- Revision 1 (2026-11-29): A new public read command updates the frozen public command golden fixture and its count assertion.
- Revision 2 (2026-11-29): A new public read command also needs its cli.sh route and a feature-map owner (Build in a sandbox), besides the frozen public command golden fixture.
- Revision 3 (2026-11-29): A new public read command also needs its cli.sh route and a feature-map owner (Build in a sandbox), besides the frozen public command golden fixture.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: `symbolMatches` filters files with `topLevelSymbols(path, text).includes(name)`. `topLevelSymbols` in `symbol-index.mjs:21` truncates to `MAX_SYMBOLS` (8), because it was written to summarise related files. A file with more than eight exported symbols therefore never matches its ninth and later symbols. `cloop context c --symbol <ninth export>` answers `matches: [], reason: "no-declaration"` for a symbol that is declared, which is wrong, not just empty. The JS pattern also requires `^export`, so a non-exported top-level `function`/`const` is never found, although `commands.json` and the README describe the query as finding a "top-level symbol". No test uses a file with more than eight symbols or a non-exported symbol. The fix is to scan with the declaration pattern directly or use an uncapped symbol list. (root/.claude/harness/runtime/quality/context-query.mjs:29) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | F2: The user-supplied name goes into `new RegExp(...)` with only `$` escaped. `--symbol "foo("` or `--symbol "[x"` throws an uncaught SyntaxError instead of an empty answer with a reason. The regex is built before the file loop, so this happens whatever the files contain. Names containing `.` or `*` compile but match the wrong text. Separately, when the declaration regex does not match a line, `findIndex` returns -1 and the code reports `line: 0`. This happens for Ruby `def self.name`, and for a name ending in `$` because of the trailing `\b`. A comment or string earlier in the file that matches the declaration regex gives a wrong line. Escape all metacharacters, and drop the match or say the line is unknown when no line is found. (root/.claude/harness/runtime/quality/context-query.mjs:28) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F3: `rulesFor` turns an unreadable packet into an ordinary answer. A missing `tasks.md` becomes an empty string, so the result is `no-task-covers-path`. A malformed `evidence.yaml` is swallowed (`SyntaxError`), so every claim returns `requirementKey: null, scenario: null` with no signal. The evidence file is parsed as JSON only, so a YAML-formatted file takes the same silent path. An agent cannot tell "no task covers this path" from "the packet could not be read". No test covers a missing or invalid packet. Path patterns are split on `,`, which breaks a brace glob such as `{a,b}`. (root/.claude/harness/runtime/quality/context-query.mjs:50) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F4: The test title says the command "writes nothing", but nothing asserts it: no check of the file tree or of state before and after. The usage scenario runs through a hand-written `parse` and a stub `loadRuntime`, not `parseStrictCommandFlags` or the router. The non-zero exit is only the stub `fail` throwing. The test never runs `foundation.mjs context ...`, so the router and wiring behind the scenario's "exit non-zero" are unproven. The golden test checks only the command registry. (root/.claude/harness/tests/context-query.test.mjs:56) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F5: Several in-scope hunks do not trace to the context-query agreement; they look like other uncommitted work carried into this change. - `delivery-wiring.mjs`: `relatedFiles` is passed to `createAdvanceRuntime`, the `relatedFiles` import is added, and `receiptsDir: RECEIPTS` is added to the outcomes runtime. - `cli-router.mjs`: the `features` handler is reflowed. - `commands.json`: the two telemetry descriptions are rewritten for Pi. - `README.md`: the `metrics` (ttvo), `outcomes` (timeToProvenMs) and telemetry-Pi text is changed. - `.claude/tests/README.md`: rows are added for openspec-native-ab, related-files, failure-digest, flaky-lanes and ttvo-breakdown.  The design's file map and the T001 paths do not cover this behaviour. `symbol-index.mjs`, which `context-query.mjs` imports, is also outside the declared paths. Keep only the context-query hunks, or declare the rest. (root/.claude/harness/runtime/composition/delivery-wiring.mjs:158) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | D1: `rulesFor` still hides an unreadable packet. A missing `tasks.md` becomes an empty string, so the answer is `no-task-covers-path`. A malformed `evidence.yaml` (SyntaxError) or a YAML-formatted one is swallowed, so every claim comes back with `requirementKey: null, scenario: null`. An agent cannot tell "no task covers this path" from "the packet could not be read". Splitting `[paths:...]` on `,` also breaks a brace glob such as `{a,b}`. No test covers any of this. This is carried over from F3, which was not in the closure set. (root/.claude/harness/runtime/quality/context-query.mjs:50) | minor | แก้แล้วในรอบ 3 | claude-opus |
| 2 | D2: The test title says the command "writes nothing", but nothing asserts it: there is no check of the file tree or state before and after. The usage failure goes through a hand-written `parse` and a stub `fail`, not `parseStrictCommandFlags` or the router. This is carried over from F4. (root/.claude/harness/tests/context-query.test.mjs:69) | minor | แก้แล้วในรอบ 3 | claude-opus |
| 2 | D3: The declaration regex has false negatives and false positives. `\b` after the name fails when the name ends in a non-word character such as `$`, so that symbol is never found. Modifiers such as `export abstract class`, `export declare ...`, `export const enum` and `pub(crate) fn` are not matched. A line inside a multi-line template or comment that starts with `function name` gives a false match. No test covers any of these. They return a wrong empty answer or a stray match, and they do not crash. (root/.claude/harness/runtime/quality/context-query.mjs:29) | minor | แก้แล้วในรอบ 3 | claude-opus |
| 3 | R1: Hunks unrelated to `cloop context` are in this change. `relatedFiles` is imported and passed to `createAdvanceRuntime`. `receiptsDir: RECEIPTS` is passed to `createOutcomesRuntime`. The `createProjectFeaturesCommand` call is reformatted. None of this traces to the context-query agreement; it belongs to the related-files and TTVO work. It widens the diff and the proof surface of this change. Drop these lines, or move them to the change that owns them. (root/.claude/harness/runtime/composition/delivery-wiring.mjs:158) | minor | ยังเปิดอยู่ | claude-opus |
| 3 | R2: This change registers suites for other features: `failure-digest`, `ttvo-breakdown`, `related-files`, `pi-telemetry`, `flaky-lanes` and `openspec-native-ab`. Only `context-query.test.mjs` traces to the agreement. The related rows in `.claude/tests/README.md` and the CHANGELOG entries (relatedFiles, flaky lanes, failure digests) are also unrelated. If any of those suites fails or is missing, this change's `run-all` proof fails for a reason outside its claims. The tests README row for `context-query.test.mjs` is the only one that belongs here. (root/.claude/tests/run-all.sh:230) | minor | ยังเปิดอยู่ | claude-opus |
| 3 | R3: The `telemetry sync` and `telemetry import` descriptions now mention Pi (`PI_SESSION_FILE`, `--format pi`). The matching `.claude/harness/README.md` text on Pi telemetry and on `metrics` `ttvo`/`outcomes` `timeToProvenMs` is also unrelated. These edits change the frozen command-contract hash in `public-command-contract-v1.json` for a reason outside the context-query claims. Only the `context` row, its list entry and the count belong here. (root/.claude/harness/commands.json:690) | minor | ยังเปิดอยู่ | claude-opus |
| 3 | R4: The `features` handler is reflowed onto one line, which is an unrelated edit. `showFeatures, showContext,` is also put on one destructuring line. Neither traces to the agreement. Only the `"context"` route line is needed. (root/.claude/harness/runtime/core/cli-router.mjs:447) | minor | ยังเปิดอยู่ | claude-opus |
| 3 | R5: The `query ไม่ครบ` claim (non-zero exit with usage when no query or two queries are given) is only tested through a hand-written parser and a stub `fail`, in `context-query.test.mjs`. This diff adds only registry-level checks: the count is 75 and `context` is read and idempotent. Nothing runs `cli.sh` or `routeRuntimeCommand` for `context`, so a break in `parseStrictCommandFlags` handling of the `symbol`, `dependents`, `tests-for` or `rules-for` value flags would not be caught. The error message is also not the usage line the scenario names. (root/.claude/harness/tests/public-command-golden.test.mjs:40) | minor | ยังเปิดอยู่ | claude-opus |
