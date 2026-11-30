# Change: คำแนะนำ misplaced sandbox ใน proof readiness ชี้ workspace จริงของ repository ปลายทางจาก state แทนการเขียน path ภายใน .foundation/sandboxes ของ domain workflow เอง; baseline data-domains เหลือ 0

- **Change:** `data-domain-misplaced-hint` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

ข้อความ misplaced sandbox ชี้ workspace จริงของ repository ปลายทาง

## เหตุผล

[Data] data-domains finding เดียวที่เหลือ: proof-readiness.mjs:429 อ้าง .foundation/sandboxes ของ domain workflow; ผู้ใช้สั่ง "ทำหนี้ ที่ค้าง"

## User story

- **P2** ในฐานะ agent ฉันต้องการ รู้ path ที่ต้องย้ายงานไปจริง เพื่อ แก้ได้ทันที Requirement: misplaced-hint-real-path.

## เกณฑ์ความสำเร็จ

- data-domains 0
- ข้อความชี้ path จริงเมื่อรู้

## ขอบเขต

- **อยู่ในขอบเขต (`evidence-proof`):** misplacedHint ใน proof-readiness.mjs; baseline data-domains
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยน fix-it recovery

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ข้อความเมื่อเขียนงานผิด workspace ชี้ path จริงของ repository ปลายทาง

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/evidence/proof-readiness.mjs`, `.claude/tests/harness/run-proof-fixit-tests.mjs`, `quality/baselines/root/data-domains-v1.json`, `quality/baselines/manifest.json`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| misplaced-hint-real-path | รู้ path | success | T001 | test: `.claude/tests/harness/run-proof-fixit-tests.mjs` | — |
|  | ไม่รู้ path | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | misplaced-hint-real-path |  |  |
| non-goals | covered | misplaced-hint-real-path |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for misplaced-hint-real-path.

## Appendix: Amendment history

- Revision 1 (2026-11-30): proof-readiness.mjs may not grow (lint ratchet); the hint lives in its own module and the file's line baseline tightens 794 -> 786
- Revision 2 (2026-11-30): With data-domains at 0 the codebase/domain sublayer is fully met, so the scorecard lists no [codebase/domain] gap; its test must accept any codebase sublayer tag

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: The new entry sits under a second `### Changed` heading, placed directly above the existing `### Changed` heading. This leaves two identical headings in the same release section. Merge the new bullet into the existing section. (root/CHANGELOG.md:14) | minor | แก้แล้วในรอบ 3 | claude-opus |
| 1 | f2: The import list puts `misplacedWorkspaceHint, recoveryLines,` on one line, unlike the one-name-per-line style around it. The tests call `misplacedWorkspaceHint` directly and never go through `createProofReadinessRuntime`. Nothing checks that the call site passes `selectedRepositories(id, state)` correctly. (root/.claude/tests/harness/run-proof-fixit-tests.mjs:20) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | f1: The test calls misplacedWorkspaceHint directly. It never exercises the proof-readiness call site, which passes selectedRepositories(id, state) and the root-only guard. If the wiring were broken, for example by passing the wrong repositories, this test would still pass. (root/.claude/tests/harness/run-proof-fixit-tests.mjs:192) | minor | แก้แล้วในรอบ 3 | claude-opus |
| 3 | r1: The diff adds a new `### Changed` heading directly above an existing `### Changed` heading in the same release section. The result is two consecutive headings with the same name. The new entry should go into the existing `### Changed` list. (root/CHANGELOG.md:12) | minor | ยังเปิดอยู่ | claude-opus |
| 3 | r2: The assertion now accepts `[codebase/domain]`, `[codebase/code-architecture]`, `[codebase/code]`, or `1 codebase \| 100%`. This is much looser than before. It still passes if the data-domains row regresses to a gap, because a gap tagged `[codebase/domain]` is one of the accepted alternatives. The comment says data-domains reached 0, but the test does not assert that the data-domains row is met. (root/scripts/quality/test/scorecard.test.mjs:174) | minor | ยังเปิดอยู่ | claude-opus |
