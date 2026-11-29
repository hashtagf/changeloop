# Change: review finding มีรหัส และบทเรียนที่เกิดซ้ำมีตัวตรวจ

- **Change:** `lesson-loop-closure` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

ความผิดพลาดที่เกิดซ้ำจะนับได้และกลายเป็นตัวตรวจ: AI review ใส่รหัสให้ทุก finding, ข้อตกลงที่ผิดแบบเดิมถูกจับตั้งแต่ตอนร่าง และบทเรียนของรอบนี้ถูกบันทึกพร้อมตัวตรวจ

## เหตุผล

[Data] cloop lessons นับ review finding ไม่ได้ 223 รายการเพราะไม่มีรหัส; contract-invalid เกิดใน 3 งาน (หัวข้อ Decisions แบบข้อความ 2 งาน, requirement ที่มีอยู่แล้วตั้งเป็น added 1 งาน) และถูกจับหลัง compile; แถว repeat-mistakes แสดงงานที่ต้องแก้หลัง review เพิ่มจาก 17% เป็น 24%

## User story

- **P1** ในฐานะ ผู้ดูแล Change Loop ฉันต้องการ รู้ว่า review finding แบบไหนเกิดซ้ำ เพื่อ เปลี่ยนเป็นตัวตรวจได้และงานที่ต้องแก้หลัง review ลดลง Requirement: review-finding-codes, lessons-recorded.
- **P2** ในฐานะ coding agent ฉันต้องการ รู้ตั้งแต่ตอนร่างว่าข้อตกลงจะไม่ผ่าน เพื่อ ไม่ต้อง compile แล้วถูก rollback Requirement: decisions-prose-at-intake, added-preexisting-at-intake.

## เกณฑ์ความสำเร็จ

- finding ที่มีรหัสถูกนับใน cloop lessons
- สองสาเหตุของ contract-invalid ที่พบถูกจับเป็น draft issue ก่อน compile
- cloop lessons แสดง contract-invalid ว่ามีตัวบังคับ

## ขอบเขต

- **อยู่ในขอบเขต (`lesson-loop`):** REVIEW_SCHEMA มี code ใน finding และคำสั่ง reviewer มีรายการรหัส; draft folder และ semantic draft ตรวจสองสาเหตุของ contract-invalid; lessons.md เพิ่มบทเรียน
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่ใส่รหัสย้อนหลังให้ finding เก่า
- ไม่เปลี่ยน reviewProtocol เพราะ field เพิ่มแบบเข้ากันได้

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แตะส่วนที่ฟีเจอร์อื่นใช้ร่วม จึงต้องตรวจส่วนนั้นด้วย

- **Impact:** medium
- **Coupling:** coupled
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

AI review ใส่รหัสให้ทุก finding เพื่อให้ cloop lessons นับเรื่องที่เกิดซ้ำได้; draft ที่ใส่หัวข้อ Decisions แบบข้อความ หรือ requirement ที่มีอยู่แล้วเป็น added ถูกบอกตั้งแต่ตอนร่าง

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/evidence/review-result-validation.mjs`, `.claude/harness/runtime/evidence/configured-reviewer.mjs`, `.claude/harness/runtime/evidence/review-finding-codes.mjs`, `.claude/harness/runtime/observability/lessons-runtime.mjs`, `.claude/harness/tests/review-finding-codes.test.mjs`, `.claude/harness/tests/configured-reviewer.test.mjs`, … +14 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| review-finding-codes | schema ขอรหัส | success | T001 | test: `.claude/harness/tests/review-finding-codes.test.mjs`, `.claude/harness/tests/configured-reviewer.test.mjs`, `.claude/harness/tests/claude-review-operation.test.mjs`, `.claude/harness/tests/authority-fingerprint.test.mjs` | — |
|  | finding มีรหัสถูกนับ | success | T001 |  |  |
|  | reviewer เก่าไม่ส่งรหัส | boundary | T001 |  |  |
|  | รหัสนอกรายการ | failure | T001 |  |  |
| decisions-prose-at-intake | ไม่มีหัวข้อ Decisions | success | T002 | test: `.claude/harness/tests/draft-intake-contract.test.mjs`, `.claude/harness/tests/draft-folder.test.mjs` | — |
|  | Decisions เป็นข้อความ | failure | T002 |  |  |
|  | หัวข้อภาษาไทย | failure | T002 |  |  |
| added-preexisting-at-intake | ชื่อใหม่ | success | T002 | test: `.claude/harness/tests/draft-intake-contract.test.mjs`, `.claude/harness/tests/draft-folder.test.mjs` | — |
|  | ชื่อซ้ำกับ spec เดิม | failure | T002 |  |  |
| lessons-recorded | contract-invalid ถูกบังคับ | success | T003 | test: `.claude/tests/run-all.sh`, `.claude/tests/harness/test-registration.test.mjs`, `.claude/tests/harness/test-readme-coverage.test.mjs`, `scripts/quality/test/scorecard.test.mjs` | — |
|  | ทุกบทเรียนมีตัวบังคับ | success | T003 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (11).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, configured model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | review-finding-codes |  |  |
| compatibility | covered | review-finding-codes |  |  |
| non-goals | covered | review-finding-codes |  |  |
| input-boundary | covered | review-finding-codes |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (4); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for review-finding-codes, decisions-prose-at-intake, added-preexisting-at-intake, lessons-recorded.

## Appendix: Amendment history

- Revision 2 (2026-11-29): The size ratchet keeps tracked large files from growing: the reviewer instruction moves into review-diff.mjs beside the other review instructions, and the added-requirement check into its own draft module.
- Revision 3 (2026-11-29): Review: prose Decisions compiles when change.json has no typed decisions (the existing Thai-heading test), so the requirement states that condition; the code list moves into contracts so the lessons count can share it; the attempt record keeps only listed codes.
- Revision 4 (2026-11-29): semantic-draft.mjs shrank below its size baseline after extracting acceptance claim lookup; the ratchet requires lowering the baseline in the same change.
- Revision 5 (2026-11-29): The default gate showed review-repair-attempt.test.mjs used invented codes (valid-code, kept-code), which the attempt record now drops; the test uses listed codes.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: EVIDENCE.md now says a code outside the list still validates and counts as uncoded, and the requirement asks for codes from a fixed list. But the only filter on the recording path is `FINDING_CODE_PATTERN` (`/^[a-z0-9]+(?:-[a-z0-9]+)*$/`) in `.claude/harness/runtime/evidence/review-attempt-values.mjs:99-106`, which this change does not touch; `REVIEW_FINDING_CODES` is used only inside REVIEW_SCHEMA. A finding with code `made-up` or `flaky` is kept on the attempt. `lessons-runtime.mjs:187` then counts it through `validCode` (the same pattern) as a review lesson, not as uncoded. Failure scenario: a reviewer that doesn't enforce the schema enum (a human, or a provider without strict structured output) returns `code: "needs-tests"` in three changes, and `cloop lessons` reports a recurring `review needs-tests` lesson with an adoption draft. The test (`review-finding-codes.test.mjs:31-34`) uses only the malformed `Made Up`, so it never exercises this case. Fix: in `findingCode`, keep a code only if `REVIEW_FINDING_CODES.includes(value)`, and add a regression test for a well-formed code that is not on the list. (root/.claude/harness/EVIDENCE.md:661) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | F2: `decisionProseIssues` and `durableDecisionProse` were inserted between `splitProse`'s doc comment ('Splits one markdown file into { key: body } by level-2 headings...') and `splitProse`. That comment now describes `decisionProseIssues`, and `splitProse` has no comment. Move the new functions above or below that pair. (root/.claude/harness/runtime/workflow/draft/draft-folder.mjs:31) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F3: The requirement decisions-prose-at-intake says to report any design.md Decisions section that is not a Decision ID block. The implementation reports it only when change.json has a non-empty `decisions[]` (`typed &&`), and the test explicitly accepts prose Decisions with no typed decisions (`draft-intake-contract.test.mjs:23`). If compile also rejects prose without typed decisions, this narrowing leaves the defect in place for those drafts. If it doesn't, the agreement text should state the condition. (root/.claude/harness/runtime/workflow/draft/draft-folder.mjs:39) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F4: Scenario lessons-recorded-cloop-lessons (running cloop lessons on the repository's lessons.md gives contract-invalid the status enforced) is not tested. The scorecard test checks only that every row names an existing check and that there are at least 8 rows. The enforced status comes from the `enforcedBy` regex matching the row text. That holds today because the new row is the first to mention the code, but nothing would catch a regression. (root/openspec/lessons.md:14) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F5: Two edits don't trace to the agreement: collapsing the `semantic-draft-text.mjs` import onto one line, and joining the `defaultTestEvidence` declaration (around line 598). Separately, `added-preexisting.mjs:12` wraps the canonical-spec parse in `catch { names = [] }`. An unparsable canonical spec then silently skips this check, which hides the cause instead of reporting it. (root/.claude/harness/runtime/workflow/draft/semantic-draft.mjs:14) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | D1: `findingCode` now requires `REVIEW_FINDING_CODES.includes(value)`. That makes the `value.length <= 64` and `FINDING_CODE_PATTERN.test(value)` checks before it redundant, because every listed code already passes both. Likewise, the line-102 comment's 'A malformed code is dropped' is now a subset of the new rule. That leaves dead conditions and two overlapping comments. Shrink the check to the list-membership test (keeping the `typeof` guard is optional) and merge the comments. (root/.claude/harness/runtime/evidence/review-attempt-values.mjs:107) | minor | ยังเปิดอยู่ | claude-opus |
| 3 | D1: The prompt now inserts `REVIEW_FINDING_CODE_INSTRUCTIONS`, but no test checks that the prompt asks for a finding code. Only `configured-reviewer.test.mjs:38` matches the nearby text 'return only the required JSON object'. If the concatenation were dropped, every suite would still pass and the reviewer would never be told the code meanings, even though the requirement says AI review gives each finding a code. Add an `assert.match` on the prompt for the code instruction, for example /give each finding the code of its category/ plus one listed code. (root/.claude/harness/runtime/evidence/configured-reviewer.mjs:175) | minor | ยังเปิดอยู่ | claude-opus |
| 3 | D2: The new assertion only checks that the number parsed from the detail string is at least 8. It does not check that the four lessons the requirement names (contract-invalid, silent-pass, glob vs literal path, test-cannot-fail) are present. Deleting the glob row or the test-cannot-fail row while any other row is added keeps it green. Its message ('the lessons of the quality-layer changes are recorded') claims more than it checks, and it relies on the wording of the detail string. Checking the four rows in `openspec/lessons.md` directly, for example with `lessonRows`, would pin the claim. (root/scripts/quality/test/scorecard.test.mjs:142) | minor | ยังเปิดอยู่ | claude-opus |
