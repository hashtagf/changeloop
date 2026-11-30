# Change: ชี้ detector ของ lifecycle safety mutation, agent eval และ rule enforcement ไปยังไฟล์เทสต์ทุกชิ้นหลังแยก เพื่อให้ CI เขียวอีกครั้ง

- **Change:** `split-test-references` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

อ้างไฟล์เทสต์ที่แยกแล้วให้ครบใน mutation, eval และ rule enforcement

## เหตุผล

[Data] CI 46375918509: lifecycle safety mutation 22/23, agent evals 2 failed หลังแยกไฟล์เทสต์

## User story

- **P1** ในฐานะ ผู้ดูแล ฉันต้องการ CI เขียว เพื่อ ส่งงานต่อได้ Requirement: split-references.

## เกณฑ์ความสำเร็จ

- lifecycle safety mutation 23/23
- agent evals ผ่าน

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** detector ใน run-lifecycle-safety-mutation.mjs; คำสั่งใน eval cases; rule-enforcement.json
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยนเนื้อเทสต์

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ไม่มีผลกับผู้ใช้: แก้การอ้างไฟล์เทสต์ใน CI

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/tests/harness/run-lifecycle-safety-mutation.mjs`, `.claude/tests/evals/cases/hotfix-requires-incident-regression.json`, `.claude/tests/evals/cases/lessons-ground-intake.json`, `quality/rule-enforcement.json`, `scripts/quality/test/split-test-references.test.mjs`, `.claude/tests/README.md`, … +1 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| split-references | อ้างครบ | success | T001 | test: `.claude/tests/harness/run-lifecycle-safety-mutation.mjs`, `.claude/tests/evals/cases/hotfix-requires-incident-regression.json`, `.claude/tests/evals/cases/lessons-ground-intake.json`, `scripts/quality/test/split-test-references.test.mjs` | — |
|  | ขาดไฟล์คู่ | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | split-references |  |  |
| failure-path | covered | split-references |  |  |
| non-goals | covered | split-references |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for split-references.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: The spec requires every command, entry or reference that names a split file to name all of its parts. `missingSiblings` instead collects every `*.test.mjs` string in the whole source file into one Set and checks siblings against that Set. A single command or registry entry can therefore drop its siblings and still pass, as long as any other place in the same file names them. Concrete case: `quality/rule-enforcement.json` has three separate `enforcedBy` lists naming `semantic-draft.test.mjs` (lines 202-204, 218-221, 293-296). If one list is reverted to only the first file, the other two keep `semantic-draft-2/3/4` in the Set and the test stays green. `run-lifecycle-safety-mutation.mjs` has the same exposure, because any other detector line that mentions the siblings would hide a truncated `SEMANTIC_DETECTOR`. The test only fails when every reference in a file is wrong. The failure mode it was written for, a command that runs only the first file, is therefore only partly guarded. The second test checks the helper with a single flat string and never exercises this multi-reference case. (root/scripts/quality/test/split-test-references.test.mjs:28) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | F2: The diff adds an `### Changed` block about `openspec-native-runner.test.mjs` (lines 19-22). An identical block already exists (lines 24-27), so the entry appears twice under [Unreleased]. The result is duplicate entries and repeated `### Changed` headings. The new `### Fixed` block is fine. (root/CHANGELOG.md:19) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F3: The negative test only checks the strings returned by `missingSiblings`. It does not check that the failing assertion in the real-repo test names the referring source ("ที่อ้าง"). That source prefix is added only in the first test's `flatMap`, which the negative case never exercises. The negative case also uses a fake `exists`, so the real `existsSync` path against actual split files is covered only by the all-green first test. (root/scripts/quality/test/split-test-references.test.mjs:40) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | F4: `dirname` is imported from node:path but never used. This is dead code. Remove it from the import. (root/scripts/quality/test/split-test-references.test.mjs:8) | minor | ยังเปิดอยู่ | claude-opus |
| 2 | F5: The spec scenario "ขาดไฟล์คู่" requires the failure to name the file and the place that references it. The source prefix is added only in the real-repo test's map. No test checks it, so the prefix could be removed and every test would still pass. The negative tests also use a fake `exists`, so the real `existsSync` path is exercised only by the all-green real-repo test. Neither point leaves the claim false. (root/scripts/quality/test/split-test-references.test.mjs:49) | minor | ยังเปิดอยู่ | claude-opus |
