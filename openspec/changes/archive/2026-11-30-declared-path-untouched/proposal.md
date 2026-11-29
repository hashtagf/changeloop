# Change: quality run ภายใน change รายงาน path ที่ task ประกาศแบบระบุไฟล์ แต่ change ไม่ได้แตะเลย เป็น scope finding พร้อมทางแก้

- **Change:** `declared-path-untouched` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

Prove แจ้ง path ที่ task ประกาศแต่ไม่ได้แตะ

## เหตุผล

[Data] docs-drift 6 changes, scope-drift 11 changes; ตัวอย่าง debt-test-duplication-1 ประกาศ quality/baselines/lint-ratchet-v1.json ที่ไม่ได้แตะ; ผู้ใช้เลือกสร้าง check + บันทึก judgment (e0164d85)

## User story

- **P1** ในฐานะ ผู้ review ฉันต้องการ รายการไฟล์ในข้อตกลงตรงกับ diff เพื่อ อ่านข้อตกลงแล้วเชื่อได้ Requirement: untouched-declared-path.

## เกณฑ์ความสำเร็จ

- path ระบุไฟล์ที่ไม่ได้แตะเป็น scope fail
- glob และ task ที่ยังไม่เสร็จไม่ถูกตรวจ

## ขอบเขต

- **อยู่ในขอบเขต (`quality-tooling`):** untouchedDeclaredPaths; scopeIssues อ่าน tasks.md ของ change
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่ตรวจความหมายว่าการแก้อยู่ในขอบเขตไหม (judgment)

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

Prove แจ้งไฟล์ที่ task ประกาศว่าจะแก้แต่ไม่ได้แก้ เพื่อให้ข้อตกลงตรงกับงานจริง

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/quality/quality-runtime.mjs`, `.claude/harness/runtime/quality/declared-paths.mjs`, `.claude/harness/tests/declared-paths.test.mjs`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `.claude/harness/CONSUMER-QUALITY.md`, … +1 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| untouched-declared-path | แตะแล้ว | success | T001 | test: `.claude/harness/tests/declared-paths.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | glob และยังไม่เสร็จ | boundary | T001 |  |  |
|  | ไม่ได้แตะ | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (3).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | untouched-declared-path |  |  |
| failure-path | covered | untouched-declared-path |  |  |
| non-goals | covered | untouched-declared-path |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for untouched-declared-path.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: `untouchedDeclaredPaths` treats every glob-free `[paths:]` entry as a literal file and requires an exact match against changed-surface file paths. The repo's own `declaredPathMatcher` (`.claude/harness/runtime/core/workspace-surface.mjs:54-67`) also accepts a glob-free entry as a directory prefix: it strips a trailing `/` and matches `rel === prefix \|\| rel.startsWith(prefix + '/')`. So a finished task with `[paths:src/lib]` or `[paths:src/lib/]` is valid and its files are in scope. The surface then contains `src/lib/a.mjs`, never `src/lib`, so the new check reports a false 'declares src/lib but the change does not touch it' scope fail. The trailing-slash form is not normalised either; only a leading `./` is stripped. Scenario 'แตะแล้ว' (every declared path is touched, so no finding) is violated for directory entries. The result is `required: true`, so it blocks Prove and the suggested remedy (`change amend`) forces the author to rewrite a correct agreement. No test covers a directory entry. Fix: treat an entry as touched when any changed path equals it or starts with `<entry>/` (after stripping a trailing `/`), or skip entries that do not look like files. (root/.claude/harness/runtime/quality/declared-paths.mjs:23) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
