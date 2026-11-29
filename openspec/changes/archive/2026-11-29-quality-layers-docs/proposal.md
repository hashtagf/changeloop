# Change: เอกสาร runtime และ skill onboard ครอบคลุม pyramid 6 ชั้น

- **Change:** `quality-layers-docs` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

เอกสารอ้างอิง runtime และ skill onboard จะบรรยายและพาทำ pyramid ครบ 6 ชั้นที่ระบบมีจริงแล้ว

## เหตุผล

[Data] หลังงาน 6 ชั้น CONSUMER-QUALITY.md ยังบรรยายแค่ lane เดิม 7 ตัวและ 5 ชั้น และ SKILL.md ของ onboard ไม่มีขั้นตอนของ static lanes, journey, test environment, Risk levels และบทเรียน ผู้ใช้สั่งให้อัปเดต

## ขอบเขต

- **อยู่ในขอบเขต (`docs`):** เอกสารอ้างอิงที่ส่งให้ผู้ใช้ตรงกับพฤติกรรม; agent onboard ครบทุกชั้นตาม playbook

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/CONSUMER-QUALITY.md`, `.claude/harness/tests/consumer-quality-reference.test.mjs`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `.claude/skills/onboard/**`, `.claude/harness/tests/codebase-discovery.test.mjs`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| runtime-reference-six-layers | ทุก lane มีในเอกสาร | unclassified | T001 | static-analysis: `.claude/harness/tests/consumer-quality-reference.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | ชั้นที่ 6 | unclassified | T001 |  |  |
| onboard-covers-layers | ขั้นตอนครบ | unclassified | T002 | static-analysis: `.claude/harness/tests/codebase-discovery.test.mjs` | — |
|  | งบคำ | unclassified | T002 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (4).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: acceptance scenarios above pass.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | runtime-reference-six-layers |  |  |
| compatibility | not-applicable |  |  | documentation only |
| non-goals | not-applicable |  |  | documentation only |
| input-boundary | not-applicable |  |  | documentation only |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for runtime-reference-six-layers, onboard-covers-layers.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1-criteria-test-excludes-ids: The scenario requires every criterion id in CRITERIA to appear in CONSUMER-QUALITY.md. The test filters out every id that ends in `-clear`, every id that starts with `ui-`, and a 'generic' allow-list (tests, verify, coverage, mutation, lessons, lint, type-check) before checking. The documentation never names the `-clear` ids. It only says in prose that 'Each findings lane is judged twice' (CONSUMER-QUALITY.md:363). The `ui-*` rows are covered only by the phrase 'the UI rows' (CONSUMER-QUALITY.md:344). So the claim is unproven for those parts of CRITERIA, and probably false. A new `-clear` or `ui-` criterion, or a renamed one, could ship undocumented and still pass. Fix: name those ids in the document (or document the `<lane>-clear` rule and have the test check that each excluded id's base lane is named), and remove the blanket exclusions. If that is not wanted, narrow the claim to match. (root/.claude/harness/tests/consumer-quality-reference.test.mjs:19) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | F2-onboard-topics-partially-tested: The scenario expects SKILL.md and references/guides.md to contain steps for static lanes, journey, test environment, Risk levels, ADR, runbook and Enforced by. 'Test environment' (and the details of static lanes and journeys) is only in references/codebase-guide.md. SKILL.md:22-23 just points there with 'domains, SDKs, journeys, intended boundary directions, tool lanes', which does not mention a test environment. The only test (codebase-discovery.test.mjs:85) checks guides.md for Risk levels, runbooks and Enforced by. It does not check ADR, static lanes, journey or test environment. (root/.claude/skills/onboard/SKILL.md:22) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F3-skill-references-dropped: The References list removes the `references/verify.md` and `references/guides.md` entries, apparently to stay under the word budget. Nothing in the agreement asks for this. The diff shows guides.md is still linked from step 7, but it does not show any other link to verify.md, so the verify reference may now be unreachable from the skill. The new `references/codebase-guide.md` is also not added to this list. (root/.claude/skills/onboard/SKILL.md:47) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F4-general-text-inside-feedback-item: 'Each findings lane is judged twice ...', 'A criterion without a fact is unmeasured ...' and the `doctor` sentence now continue on the same line as list item 6 (feedback). In Markdown they render as part of the feedback item, so rules that apply to every layer read as if they apply only to feedback. Start them as a separate paragraph after the list. (root/.claude/harness/CONSUMER-QUALITY.md:363) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F5-word-budget-unverifiable: No test in the diff checks the skill-catalog budget (SKILL.md at most 250 words, references at most 8500 lines in total), and the packet's static-analysis evidence for it is missing. The new reference text in codebase-guide.md and guides.md is written as very long single lines, so a line budget limits it very little. I can't confirm the budget holds from this diff. (root/.claude/skills/onboard/SKILL.md:14) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F6-out-of-agreement-scope: Most of this new file tests runtime discovery behaviour: the knip and vulture adapters, vulture's exit code 3, and drafting the domain lanes. The run-all.sh lanes and README rows for 20 other suites do the same. The agreement covers only documentation (CONSUMER-QUALITY.md and the onboard skill), so these lines go beyond it. Minor nit: `chmodSync` is imported from node:fs in a second import statement (line 9). (root/.claude/harness/tests/codebase-discovery.test.mjs:26) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | M1-duplicate-fs-import: `chmodSync` is imported from `node:fs` in a second import statement, apart from the import on line 4. Merge the two. Most of this file also tests runtime discovery behaviour, which the docs-only agreement does not cover. (root/.claude/harness/tests/codebase-discovery.test.mjs:9) | minor | ยังเปิดอยู่ | claude-opus |
