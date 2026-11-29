# Change: ตัวตรวจคุณภาพไม่รายงานผิดเพราะสแกนไม่ครบ, วงจร import ใหม่ในกลุ่มเดิม, ชื่อลิงก์ที่ขึ้นต้นด้วยจุด หรือ spec ที่ไม่ตรงกับตัวตรวจ runbook

- **Change:** `quality-small-fixes` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

quality readiness เลิกรายงานผิดในสี่กรณีขอบที่เจอระหว่างยกระดับชั้นคุณภาพ: สแกนไฟล์ไม่ครบ, วงจร import ใหม่ในกลุ่มเดิม, ชื่อลิงก์ที่ขึ้นต้นด้วยจุด และ spec runbooks ที่ไม่ตรงกับตัวตรวจ

## เหตุผล

[Data] ข้อค้างจาก review ของ codebase-layer-strength, verification-layer-strength และ prose-layer-strength; คะแนนที่ผิดทำให้ agent แก้สิ่งที่ไม่ใช่ปัญหาหรือพลาดปัญหาจริง

## เกณฑ์ความสำเร็จ

- ไม่มีแถว readiness ที่ unmet เพราะสแกนไม่ครบ
- import ใหม่ที่ปิดวงจรในกลุ่มเดิมเป็น regression
- spec runbooks ตรงกับโค้ด

## ขอบเขต

- **อยู่ในขอบเขต:** globFiles เริ่มจาก prefix คงที่และแจ้งเมื่อเกินขีด; import cycle นับ edge ภายในกลุ่ม; brokenLinks ถือเฉพาะ ../ ว่าออกนอก repo; runbooks spec และ charts/ ตรงกัน
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เพิ่มขีดสแกน 20,000
- ไม่เปลี่ยน FINDINGS_ADAPTER_VERSION ของ lane อื่น

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

quality readiness ไม่รายงานผิดเมื่อ repo ใหญ่เกินขีดสแกน, จับวงจร import ใหม่ที่เกิดในกลุ่มเดิม, ไม่บอกว่าลิงก์ไปไฟล์ที่ชื่อขึ้นต้นด้วยจุดเสีย และ spec runbooks ตรงกับสิ่งที่ตรวจ

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/quality/verification-readiness.mjs`, `.claude/harness/runtime/quality/review-readiness.mjs`, `.claude/harness/runtime/composition/pyramid-readiness-command.mjs`, `.claude/harness/tests/verification-readiness.test.mjs`, `.claude/harness/tests/review-readiness.test.mjs`, `.claude/harness/runtime/quality/import-graph.mjs`, … +6 more

## Capability ที่เปลี่ยน

| Capability | Requirements | Tasks |
|---|---|---|
| verification-quality | glob-scan-limit | T001 |
| codebase-quality | cycle-internal-edges | T002 |
| prose-quality | dotted-link-names, runbooks | T003 |

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| glob-scan-limit | repo ปกติ | success | T001 | test: `.claude/harness/tests/verification-readiness.test.mjs`, `.claude/harness/tests/review-readiness.test.mjs` | — |
|  | ไฟล์อยู่ลึกหลังขีด | boundary | T001 |  |  |
|  | เกินขีดและยังไม่เจอ | failure | T001 |  |  |
| cycle-internal-edges | ไม่เปลี่ยน | success | T002 | test: `.claude/harness/tests/import-graph.test.mjs`, `.claude/harness/tests/findings-ratchet.test.mjs` | — |
|  | baseline รูปแบบเก่า | boundary | T002 |  |  |
|  | import ใหม่ในกลุ่มเดิม | failure | T002 |  |  |
| dotted-link-names | ชื่อขึ้นต้นด้วยจุด | boundary | T003 | test: `.claude/harness/tests/prose-readiness.test.mjs` | — |
|  | ออกนอก repo | failure | T003 |  |  |
| runbooks | deploy และมี runbook | success | T003 | test: `.claude/harness/tests/prose-readiness.test.mjs` | — |
|  | release ด้วย RELEASING.md | success | T003 |  |  |
|  | ไม่ deploy | boundary | T003 |  |  |
|  | charts ที่ไม่ใช่ helm | boundary | T003 |  |  |
|  | deploy แต่ไม่มี runbook | failure | T003 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (13).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | glob-scan-limit, cycle-internal-edges, dotted-link-names, runbooks |  |  |
| compatibility | covered | cycle-internal-edges |  |  |
| non-goals | covered | glob-scan-limit |  |  |
| input-boundary | covered | glob-scan-limit, dotted-link-names |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (4); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for glob-scan-limit, cycle-internal-edges, dotted-link-names, runbooks.

## Appendix: Amendment history

- Revision 1 (2026-11-29): Scan-limit unmeasured is applied where criteria are evaluated (pyramid-readiness.mjs), and the cycle-edge tests use the ratchet from import-graph.test.mjs.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: Only the critical-journeys scan-limit path is tested end to end. The invariant-properties and risk-levels wiring through attempt()/scanLimited in pyramid-readiness-command.mjs has no test. A regression there would turn those rows back into unmet on a partial scan. (root/.claude/harness/tests/verification-readiness.test.mjs:88) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f2: A scan-limit throw in reviewPolicyFacts marks risk-levels, review-policy and critical-approval as unmeasured. The spec names only risk-levels for REVIEW.md paths. This is defensible, since the fact becomes null, but it goes beyond the stated scope. (root/.claude/harness/runtime/composition/pyramid-readiness-command.mjs:125) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | F1: The cycle rule digest now hashes every `file:from->to` import inside the group. Any change to that set changes the rule, not only an added import. Failure scenario: a baseline group billing<->orders is closed by `orders/x.js` and `orders/y.js`. A developer removes the import from `orders/y.js`, which shrinks the cycle. The old rule disappears and a new rule appears, so the ratchet reports a regression. Renaming or moving a file inside an existing cycle does the same. The agreement asks for keying on members and imports, but this misreport runs against the intent that the checker should not misreport. (root/.claude/harness/runtime/quality/import-graph.mjs:348) | minor | ยังเปิดอยู่ | claude-opus |
| 2 | F2: The requirement says the scan-limit rule applies to critical-journeys, invariant-properties and risk-levels (paths in REVIEW.md). Only critical-journeys has a test for going unmeasured past the scan limit (`verification-readiness.test.mjs:85`). The wiring for invariant-properties (line 134) and for risk-levels, review-policy and critical-approval (line 124) is exercised by no test, so a wrong id string there would leave those rows unmet or null without any test failing. (root/.claude/harness/runtime/composition/pyramid-readiness-command.mjs:124) | minor | ยังเปิดอยู่ | claude-opus |
| 2 | F3: The walk now starts at `join(root, fixedFolder(pattern))`. A glob that starts with `../` (for example a REVIEW.md path `../other/**` or a feature-map e2e glob) therefore reads directories outside the repository and can report a match there. Before this change the walk always started at `root`, so such a pattern could not match. Only the walk start moved, so the fixed folder should be required to stay inside `root`. (root/.claude/harness/runtime/quality/verification-readiness.mjs:34) | minor | ยังเปิดอยู่ | claude-opus |
| 2 | F4: I can't confirm from the diff alone that the runbooks scenario 'repo has a Dockerfile and no runbook → unmet' is tested. The visible context shows only the Dockerfile plus `docs/runbooks` case and the deploy-workflow case. Coverage is marked unsure. (root/.claude/harness/tests/prose-readiness.test.mjs:70) | minor | ยังเปิดอยู่ | claude-opus |
| 2 | F5: I can't confirm from the diff alone that the small-repo scenario 'readiness evaluates → met as before' is tested at the readiness level. The new tests check `globFiles` with `first: true` directly but never take a small repo through the readiness command to a met row. Coverage is marked unsure. (root/.claude/harness/tests/verification-readiness.test.mjs:77) | minor | ยังเปิดอยู่ | claude-opus |
| 2 | F6: The non-Helm charts scenario says the readiness row should be not-applicable. The test only checks `runbookFacts(...).applicable === false` and never maps the result through `row(..., "runbooks")`. The release test in the same file (line 82) does check the row status. (root/.claude/harness/tests/prose-readiness.test.mjs:75) | minor | ยังเปิดอยู่ | claude-opus |
