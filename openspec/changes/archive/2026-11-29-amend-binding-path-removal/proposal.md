# Change: amendment ที่เอา test path ออกจาก task ต้องเอา path นั้นออกจาก scenario binding ด้วย

- **Change:** `amend-binding-path-removal` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

amendment ที่เอา test path ออกจาก task ต้องเอาออกจาก binding ด้วย

## เหตุผล

[Data] ci-shard-balance ต้อง abandon เพราะ binding ยังเก็บ .claude/tests/lib/suite-order.awk หลัง amend เอาออก (การ์ด 649b8bf9)

## User story

- **P1** ในฐานะ coding agent ฉันต้องการ เอาไฟล์เทสต์ออกจาก task ได้ เพื่อ ไม่ต้องทิ้งงานแล้วเริ่มใหม่ Requirement: binding-drops-removed-paths.

## เกณฑ์ความสำเร็จ

- path ที่ถูกเอาออกหายจาก binding
- path จาก testMap และ path ที่ยังอยู่คงเดิม

## ขอบเขต

- **อยู่ในขอบเขต (`change-lifecycle`):** amendedScenarioTestBinding รับ task เดิม
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยน binding ตอน change start

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

แก้รายการไฟล์ของ task ระหว่าง Build แล้ว Prove จะไม่หาไฟล์เทสต์ที่เอาออกไปแล้วอีก

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/workflow/validation/scenario-test-binding.mjs`, `.claude/harness/runtime/workflow/change/change-amendment.mjs`, `.claude/harness/tests/scenario-test-binding.test.mjs`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| binding-drops-removed-paths | เอาเทสต์ออก | success | T001 | test: `.claude/harness/tests/scenario-test-binding.test.mjs` | — |
|  | testMap คงอยู่ | boundary | T001 |  |  |
|  | ไม่มี task เดิม | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (3).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | binding-drops-removed-paths |  |  |
| failure-path | covered | binding-drops-removed-paths |  |  |
| non-goals | covered | binding-drops-removed-paths |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for binding-drops-removed-paths.

## Appendix: Amendment history

- Revision 1 (2026-11-29): Review asked for a test through the real amend path; it lives with the existing amendment tests in change-revise-folder.test.mjs

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: No test covers the wiring that makes the fix take effect. The only new test calls `amendedScenarioTestBinding` directly and passes `priorTasks` by hand. A search of the tests directory finds `scenarioTestBinding` only in scenario-test-binding.test.mjs and the two test-discrimination tests, so no test applies a real amendment and checks `state.scenarioTestBinding`. The original defect was that the apply path never supplied the pre-amendment ledger. If `priorTasks: taskBlocks(tasksContent).map(taskMetadata)` is removed, or `tasksContent` is shadowed or read after the install, every test still passes and amendments again keep deleted test paths in the binding. The review rules ask for a regression at the lowest boundary that would have caught the defect, and the unit boundary cannot catch this one. Add an amend-apply test that removes a test path from a task's `paths` and asserts the persisted binding row no longer lists it. (root/.claude/harness/runtime/workflow/change/change-amendment.mjs:437) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | f2: `dropped` is computed from task paths alone and then applied to every file in the row, including files that came from a testMap row. Suppose a testMap row names b.test.mjs for claim c, and a task also declared b.test.mjs for c before the amendment and no longer does. The path is removed even though the spec says testMap files stay. Row files carry no record of where each path came from. The test only covers an m.test.mjs that no task ever declared, so this overlap is untested. (root/.claude/harness/runtime/workflow/validation/scenario-test-binding.mjs:118) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f3: Two properties are packed onto one line (`ledgerTasks` and `priorTasks`). That line is about 150 characters, while the neighbouring properties sit one per line. (root/.claude/harness/runtime/workflow/change/change-amendment.mjs:437) | minor | แก้แล้วในรอบ 2 | claude-opus |
