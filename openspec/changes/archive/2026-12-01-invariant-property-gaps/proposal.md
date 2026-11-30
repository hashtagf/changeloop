# Change: EDIT และ REPAIR บอก agent ว่ากฎธุรกิจ (domain invariant) ของบริเวณที่ task แตะข้อไหนยังไม่มี property-based test พร้อมชื่อ library ที่โปรเจกต์ใช้ได้ เพื่อให้ property test ค่อยๆ เพิ่มผ่างานปกติ

- **Change:** `invariant-property-gaps` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

EDIT/REPAIR บอกกฎธุรกิจของบริเวณที่แตะซึ่งยังไม่มี property-based test พร้อม library ที่ควรใช้

## เหตุผล

[Data] `cloop quality readiness` ของทุก consumer repo ที่วัดได้แสดงว่า invariant ไม่มี property test เลย (finance-company 0/18, mcp-mongodb-apikey 0/10, all-repo-ms 0/7, spiffmeter 0/6) harness ประกาศกฎได้แต่ไม่ได้ช่วยตอนเขียนโค้ด การบอกในจังหวะที่ agent แตะโค้ดบริเวณนั้นทำให้ property test เพิ่มผ่านงานปกติโดยไม่เพิ่มการรอ

## User story

- **P1** ในฐานะ เจ้าของโปรเจกต์ ฉันต้องการ agent รู้ว่ากฎธุรกิจที่โค้ดนี้ต้องรักษายังไม่มี property test เพื่อ property test เพิ่มขึ้นตามงานปกติโดยไม่ต้องเปิดงานแยก Requirement: envelope-gaps, library-hint.

## เกณฑ์ความสำเร็จ

- ทุก consumer repo ที่วัดได้มี invariant ที่ไม่มี property test 0 จากทั้งหมด (finance 0/18, mcp 0/10, all-repo 0/7, spiffmeter 0/6)
- EDIT ไม่ช้าลงเกินการอ่าน feature map หนึ่งครั้ง

## ขอบเขต

- **อยู่ในขอบเขต (`build`):** module ใหม่ quality/invariant-gaps.mjs; ต่อเข้า context builder ของ EDIT/REPAIR ข้าง priorFailures และ selfCheck; อธิบายฟิลด์ใน lifecycle/change.md
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่สร้างไฟล์ test ให้เอง
- ไม่บังคับหรือหยุดงาน เป็นคำแนะนำเท่านั้น
- ไม่ขยาย writable scope ของ task

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

EDIT/REPAIR มี invariantGaps: กฎธุรกิจของ domain ที่ task แตะซึ่งยังไม่มี property test พร้อม library ที่แนะนำ

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/quality/invariant-gaps.mjs`, `.claude/harness/runtime/composition/delivery-wiring.mjs`, `.claude/harness/tests/invariant-gaps.test.mjs`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `.claude/harness/lifecycle/change.md`, … +1 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| envelope-gaps | แตะไฟล์ใน domain ที่ขาด | success | T001 | test: `.claude/harness/tests/invariant-gaps.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | มี property test แล้ว | boundary | T001 |  |  |
|  | ไฟล์นอก domain | boundary | T001 |  |  |
|  | feature map เสีย | failure | T001 |  |  |
| library-hint | node ที่ติดตั้งแล้ว | success | T001 | test: `.claude/harness/tests/invariant-gaps.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | python ที่ยังไม่ติดตั้ง | success | T001 |  |  |
|  | ไม่รู้ ecosystem | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (7).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | envelope-gaps |  |  |
| failure-path | covered | envelope-gaps |  |  |
| non-goals | covered | envelope-gaps |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (1); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for envelope-gaps, library-hint.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f-hypothesis-inline-array: The `hypothesis` detector is `/^\s*["']?hypothesis\b/m`, which only matches a line that begins with the library name. This fits `requirements*.txt`, but it misses the common `pyproject.toml` forms where the name sits inside an array on a longer line. Examples are `dependencies = ["hypothesis>=6"]`, `test = ["pytest", "hypothesis"]` and `setup.cfg` `tests_require = hypothesis`. A project that already depends on hypothesis gets `{ name: hypothesis, installed: false }`. The agent is then told to install a library that is already present, so the requirement 'installed is true when the manifest references the library' is false for pyproject. The test only exercises the `requirements-dev.txt` shape, so the python-installed path through `pyproject.toml` is untested. (root/.claude/harness/runtime/quality/invariant-gaps.mjs:21) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | f-gopter-label: The go ecosystem entry is named `pgregory.net/rapid` but its `uses` regex also accepts `github.com/leanovate/gopter`. A go.mod that has only gopter returns `{ name: "pgregory.net/rapid", installed: true }`. The hint says rapid is installed when it is not. The spec only lists rapid. Drop gopter from `uses`, or report it as its own library. (root/.claude/harness/runtime/quality/invariant-gaps.mjs:23) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f-envelope-files-existing-only: The envelope hands `related(...)` only `existing` paths. Files that do not exist yet go to `newFiles`, and globs are skipped (advance-envelope.mjs:165-177). A task that creates `src/wallet/pay.ts`, or that names the directory `src/wallet`, gets no `invariantGaps`. A directory path cannot match `src/wallet/**`, because `globRegExp` requires the trailing slash. The gaps therefore only surface when the task edits an already existing file. The scenario text says the task 'ได้ไฟล์' without restricting it to existing files. No test goes through `envelopeContextFiles` or `delivery-wiring`, so this limit and the `withInvariantGaps` wiring are unproven end to end. (root/.claude/harness/runtime/quality/invariant-gaps.mjs:49) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | f-gopter-label-remaining: The go entry is still named `pgregory.net/rapid`, but `uses` also matches `github.com/leanovate/gopter`. A go.mod with only gopter returns `{ name: "pgregory.net/rapid", installed: true }`, which says rapid is installed when it is not. The spec lists only rapid. Drop gopter from `uses`. This was reported last round as a minor finding and is still open. It is not a closure blocker. (root/.claude/harness/runtime/quality/invariant-gaps.mjs:23) | minor | แก้แล้วในรอบ 3 | claude-opus |
| 2 | f-hypothesis-comment-false-positive: The widened detector accepts whitespace before the name. A commented line such as `# add hypothesis later` in requirements.txt, or a prose `description = "uses hypothesis"` in pyproject.toml, therefore reports `installed: true`. The agent would then skip installing the library. This is an advisory hint and the case is rare, so it is non-blocking. Strip `#` comment lines before testing, or add a test that fixes the accepted behavior. (root/.claude/harness/runtime/quality/invariant-gaps.mjs:21) | minor | แก้แล้วในรอบ 3 | claude-opus |
