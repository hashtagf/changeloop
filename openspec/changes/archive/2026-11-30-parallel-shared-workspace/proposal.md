# Change: เมื่อเปิด execution.parallelSharedWorkspace task ใน repository เดียวกันที่ประกาศ paths เจาะจงและไม่ทับกัน ถูกจัดให้ทำพร้อมกันได้ (spawn-group) ถือ lease พร้อมกันได้ และการคืน lease นับไฟล์ที่อยู่ในขอบเขตของ task อื่นที่ยังถือ lease เป็นงานของ task นั้น ค่าเริ่มต้นปิดและพฤติกรรมเดิมไม่เปลี่ยน

- **Change:** `parallel-shared-workspace` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

opt-in execution.parallelSharedWorkspace ให้ task ที่ paths ไม่ทับกันใน repo เดียวทำพร้อมกันได้

## เหตุผล

[Data] buildParallelism ใน cloop outcomes: 63 จาก 144 change มีรอบ Build ที่ task พร้อมทำ 2 ตัวขึ้นไปแต่ทำทีละตัว เพราะ planner, lease acquire และ lease release ถือ workspace ของ repo เป็นทรัพยากรเดียว ผู้ใช้สั่งให้ทำ จึงเปิดเป็น opt-in เพื่อวัดผลก่อนพิจารณาเป็นค่าเริ่มต้น

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ ให้ task อิสระใน repo เดียวทำพร้อมกัน เพื่อ Build ของ change หลาย task สั้นลง Requirement: parallel-plan, parallel-lease.

## เกณฑ์ความสำเร็จ

- ค่าเริ่มต้นไม่เปลี่ยนพฤติกรรม
- task ที่ paths ทับกันยังทำทีละตัว
- Prove ตรวจทั้ง workspace เหมือนเดิม

## ขอบเขต

- **อยู่ในขอบเขต (`build`):** policy execution.parallelSharedWorkspace (boolean, ค่าเริ่มต้น false); planner ไม่ใส่ workspace resource ให้ task ที่ path-scoped เมื่อเปิด; acquire ไม่ใช้ lease-workspace key และไม่ถือว่า workspace ถูกยึดสำหรับ task เช่นนั้น; release นับไฟล์ในขอบเขตของ lease อื่นที่ยังถืออยู่ให้ lease นั้น
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปิดเป็นค่าเริ่มต้น จนกว่าจะวัดผลใน lab
- ไม่แยก worktree ต่อ task

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

opt-in execution.parallelSharedWorkspace ให้ task ที่ paths ไม่ทับกันใน repo เดียวทำพร้อมกันได้

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/core/runtime-environment.mjs`, `.claude/harness/runtime/workflow/authority/agent-planning.mjs`, `.claude/harness/runtime/workflow/authority/lease-runtime.mjs`, `.claude/harness/tests/parallel-shared-workspace.test.mjs`, `.claude/harness/README.md`, `.claude/tests/run-all.sh`, … +2 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| parallel-plan | เปิดใช้ | success | T001 | test: `.claude/harness/tests/parallel-shared-workspace.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | ค่าเริ่มต้น | boundary | T001 |  |  |
|  | paths ทับกัน | failure | T001 |  |  |
| parallel-lease | lease พร้อมกัน | success | T001 | test: `.claude/harness/tests/parallel-shared-workspace.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | release ข้างเคียง | success | T001 |  |  |
|  | workspace ทั้งก้อน | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (6).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | parallel-plan |  |  |
| failure-path | covered | parallel-lease |  |  |
| non-goals | covered | parallel-plan |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for parallel-plan, parallel-lease.

## Appendix: Amendment history

- Revision 1 (2026-11-30): foundation.json options are documented on the website configuration page (EN/TH), not in the harness README.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: The plan scenarios (parallel-plan-agents-plan, -2, -3) never run through `agents plan`. The test calls `enrichAgentTasks` and `groupAgentTasks` directly and passes a hand-copied `conflict` predicate. The real predicate is `taskResourcesConflict` in `createAgentPlanner` (agent-planning.mjs:587), which is a closure and not exported. If that function or the `planValue` wiring changes, for example by ignoring `selectedPolicy` or comparing `resources` differently, every plan test still passes. The wiring from `policy()` to `enrichAgentTasks` to `groupAgentTasks` to `taskResourcesConflict` is unproven. (root/.claude/harness/tests/parallel-shared-workspace.test.mjs:13) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | F2: The 'lease พร้อมกัน' scenario says both T001 and T002 acquire. The test acquires only T002, against a hand-built T001 lease object. It overrides the context with `keys: []`, so `leaseResourceConflicts` runs on an empty key set with empty descriptors and cannot conflict. The real `request.keys` from `leaseAcquisitionRequest` (path and contract keys) are never checked against the descriptors a first real acquire would write. Two real acquisitions with disjoint path keys do not appear in the test. Overlapping path keys under sharing are not tested at acquire either. (root/.claude/harness/tests/parallel-shared-workspace.test.mjs:58) | major | ยืนยันการแก้ในรอบ 3 | claude-opus |
| 1 | F3: `executionFlagIssue` evaluates `execution[name] ?? false`, so `null` or `undefined` now passes the boolean check. `mergePolicy` is a shallow spread, so `"budgetWatchdog": null` in foundation.json used to fail with 'must be boolean' and is now silently accepted. The new field only needed the same `typeof` check, and this refactor weakens existing validation as a side effect. (root/.claude/harness/runtime/core/runtime-environment.mjs:7) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F4: (outside the dispatched review scope: widen the task's paths with change amend before repairing it) No test covers the new `parallelSharedWorkspace` policy field. There is no check for a default of false, for an opt-in of true, or for non-boolean rejection with the 'must be boolean' message. The existing policy tests cover only `budgetWatchdog`. (root/.claude/tests/harness/run-runtime-environment-policy-tests.mjs:131) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | F2: This repeats the F2 defect. The test builds `request` with the real `leaseAcquisitionRequest`, then discards `request.keys` by calling `acquireLeaseUnderLock({ ...acquireContext(enriched[1], [pathLease], []), keys: [] })`. `acquireContext` also sets `resourceDescriptors: () => []`. So `leaseResourceConflicts` loops over an empty key set against empty descriptors and can never conflict. The spec scenario says both T001 and T002 acquire. The test acquires only T002, against a hand-written T001 lease object from `workspaceLeases`. T001 is never acquired, and no descriptor T001 would have written exists. Neither of these would fail the test: (a) the path keys of disjoint tasks wrongly conflicting at acquire, or (b) overlapping path keys under sharing not being refused at acquire. To close it, run two real acquisitions with real `request.keys`. Use a temp `leases` directory and a real `leasePath` and `resourceDescriptors`, so T001's descriptors are on disk when T002 acquires. Then assert that T002 with overlapping paths is refused. (root/.claude/harness/tests/parallel-shared-workspace.test.mjs:101) | major | ยืนยันการแก้ในรอบ 3 | claude-opus |
| 2 | F5: `agent-planning.mjs` is imported twice, on lines 6 and 14 (`enrichAgentTasks, groupAgentTasks` and then `createAgentPlanner`). Merge them into one import. The `node:fs`, `node:os` and `node:path` imports are also split from the rest, which makes the import block untidy. (root/.claude/harness/tests/parallel-shared-workspace.test.mjs:14) | minor | แก้แล้วในรอบ 3 | claude-opus |
