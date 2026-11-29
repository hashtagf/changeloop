# Change: เทสต์ที่พังเพราะงานนี้ถูกเจอก่อน Prove และตัวเลข outcomes ก่อน/หลัง onboarding เทียบกันได้

- **Change:** `proof-speed-preflight` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

เทสต์ของส่วนอื่นที่พังเพราะงานนี้ถูกเจอก่อน Prove และ cloop outcomes บอกได้ว่าอัตราผ่าน proof รอบแรกเปลี่ยนเพราะการวัดหรือเพราะงาน

## เหตุผล

[Data] investigation proof-speed-regression: หลัง onboarding Prove รันชุดเต็มใน 50/51 งาน (ก่อนหน้า 7/44); ทั้ง 12 งานที่ provider ล้มคือชุดนั้น ไม่นับงานที่ล้มเพราะชุดเต็มอย่างเดียว อัตราคือ 73% ไม่ใช่ 59%; เทสต์ข้ามชุดที่พังเจอหลังชุดเต็มทำให้ต้อง Prove และ review ใหม่ใน 10 งาน

## User story

- **P1** ในฐานะ coding agent ฉันต้องการ รู้ว่าเทสต์ส่วนอื่นพังก่อนเริ่ม Prove เพื่อ ไม่ต้อง Prove และ review ใหม่ทั้งรอบ Requirement: affected-preflight, affected-lane-config.
- **P2** ในฐานะ ผู้ดูแล Change Loop ฉันต้องการ เห็นว่าอัตราผ่าน proof เปลี่ยนเพราะการวัดหรือเพราะงาน เพื่อ ตัดสินใจแก้ถูกจุด Requirement: comparable-outcomes.

## เกณฑ์ความสำเร็จ

- เทสต์ข้ามชุดที่พังได้ REPAIR ก่อน Prove
- เนื้อหาเดิมไม่รัน affected ซ้ำ
- outcomes ของ repo นี้แสดงว่า static-analysis เปลี่ยนชุดและอัตราที่เทียบได้

## ขอบเขต

- **อยู่ในขอบเขต (`quality-tooling`):** test lane มี field affected; quality preflight รัน affected หลัง findings; run-all.sh selector อ่าน FOUNDATION_QUALITY_CHANGED_FILES; repo นี้ประกาศ affected; cloop outcomes แยกสาเหตุและเทียบได้
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- Prove ไม่ข้ามหรือย่อชุดเต็ม
- ไม่เดาคำสั่ง affected ให้โปรเจกต์ที่ไม่ประกาศ

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แตะส่วนที่ฟีเจอร์อื่นใช้ร่วม จึงต้องตรวจส่วนนั้นด้วย

- **Impact:** medium
- **Coupling:** coupled
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ก่อน Prove, advance รันเทสต์ที่ได้รับผลจากไฟล์ที่แก้เมื่อ test lane ประกาศคำสั่ง affected และ cloop outcomes บอกเมื่อชุดการตรวจเปลี่ยนระหว่างก่อน/หลัง onboarding พร้อมอัตราผ่านรอบแรกที่เทียบได้และสาเหตุ

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/quality/quality-lanes.mjs`, `.claude/harness/runtime/quality/quality-runtime.mjs`, `.claude/harness/runtime/quality/quality-preflight.mjs`, `.claude/harness/runtime/quality/quality-config.mjs`, `.claude/harness/runtime/composition/delivery-wiring.mjs`, `.claude/harness/tests/quality-preflight.test.mjs`, … +15 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| affected-lane-config | affected ถูกต้อง | success | T001, T003 | test: `.claude/harness/tests/quality-preflight.test.mjs`, `.claude/tests/affected-suite-selector.mjs`, `.claude/tests/harness/affected-suite-selector.test.mjs`, `.claude/harness/tests/consumer-quality-reference.test.mjs` | — |
|  | affected ผิดรูป | failure | T001, T003 |  |  |
| affected-preflight | ผ่าน | success | T001 | test: `.claude/harness/tests/quality-preflight.test.mjs`, `.claude/tests/affected-suite-selector.mjs`, `.claude/tests/harness/affected-suite-selector.test.mjs` | — |
|  | เนื้อหาเดิม | boundary | T001 |  |  |
|  | ไม่ประกาศ affected | boundary | T001 |  |  |
|  | ประวัติ lane เต็มไม่เปลี่ยน | boundary | T001 |  |  |
|  | เทสต์พัง | failure | T001 |  |  |
| comparable-outcomes | provider ใหม่หลัง onboarding | success | T002, T003 | test: `.claude/harness/tests/outcomes-lessons.test.mjs`, `.claude/harness/tests/outcomes-comparison.test.mjs`, `.claude/tests/run-all.sh`, `.claude/harness/tests/consumer-quality-reference.test.mjs` | — |
|  | สาเหตุต่องาน | success | T002, T003 |  |  |
|  | ไม่มีข้อมูลรอบแรก | boundary | T002, T003 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (10).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, configured model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: การสืบค้น

- **ID:** proof-speed-regression
- **ผลลัพธ์:** ready-for-change
- **สรุป:** การลดของอัตราผ่าน proof รอบแรก (84% → 59%) ส่วนใหญ่มาจากการวัดที่เปลี่ยน: หลัง onboarding Prove รัน gate เต็มในแทบทุกงาน (ก่อนหน้า 7/44) และทั้ง 12 งานที่ provider ล้มคือ gate นั้น ไม่นับงานที่ล้มเพราะ gate อย่างเดียว อัตราคือ 73%. เวลาไม่ได้แย่ลงจริง: lead time มัธยฐาน 0.23 → 0.27 ชม. ค่าเฉลี่ยถูกดึงด้วย 2 งานที่ค้างข้ามคืน. ของเสียที่ตัดได้มีสองแบบ: (1) ไฟล์โตเกิน ratchet เจอหลัง gate 2.5 นาที ซึ่ง preflight ของ 2026-11-28 แก้แล้ว (หลังจากนั้นไม่มีอีก) (2) เทสต์ข้ามชุดพังเจอหลัง gate เต็ม ยังเกิดอยู่ แก้ได้ด้วย preflight ที่รันเทสต์ affected (ทางเลือก A). review repair ยังเป็นสาเหตุหลักที่เหลือ (6/7 งานหลัง preflight) และตอนนี้มีรหัสหมวดแล้ว ต้องสะสม 3+ งานก่อนรู้ว่าหมวดไหนซ้ำ. แนะนำทำ A + B เป็นงานเดียว
- **เจตนาของ change:** ก่อน Prove, advance รันเทสต์ที่ได้รับผลกระทบจากไฟล์ที่ change แก้ (คำสั่ง affected ที่โปรเจกต์ประกาศใน quality config) จำผลด้วย hash เนื้อหาและคืน REPAIR พร้อมชุดที่ล้มก่อนเริ่ม Prove; cloop outcomes แสดงว่าชุด provider เปลี่ยนระหว่างก่อน/หลัง onboarding, ให้อัตราผ่านรอบแรกที่เทียบได้ และแยกสาเหตุที่ไม่ผ่าน
- **State:** .foundation/investigations/proof-speed-regression.json @ 9fccbdde398925792be07c5d4c04c5ba0c7b0c4371deedca0939a145c31956fd
- **Sources:** sha256:5702803892dd70d7e7fcca25dbdf68ccce3854b23a88320638dce6b71d98bf25

เป้าหมาย: รู้สาเหตุที่ proof ผ่านรอบแรกน้อยลงและงานช้าลง จาก log จริง แยกส่วนที่เป็นการจับข้อบกพร่องจริงออกจากของเสีย

ผลลัพธ์ที่ต้องการ: สาเหตุที่วัดได้ พร้อมข้อเสนอแก้ที่ตัดของเสียโดยไม่ลดการตรวจ

### ขอบเขตและผู้เกี่ยวข้อง

- cloop outcomes
- Prove providers
- findings preflight
- review repair
- Build task verify
- maintainer
- coding agent

### ความครบของ requirement

| Source | Requirement | สถานะ | Targets | รายละเอียด |
|---|---|---|---|---|
| r1@1 | ตัวเลขก่อน/หลัง onboarding ต้องเทียบกันได้ หรือบอกชัดว่าเทียบไม่ได้เพราะชุดการตรวจเปลี่ยน | behavior / confirmed / agent | requirement: comparable-outcomes | ผู้ใช้เลือกทำ A และ B ซึ่งเป็นการแก้ตามข้อนี้ |
| r2@1 | ข้อบกพร่องที่ตรวจเจอได้ถูกกว่าก่อน Prove ต้องถูกเจอก่อน Prove ไม่ใช่หลัง gate เต็ม | behavior / confirmed / agent | requirement: affected-preflight | ผู้ใช้เลือกทำ A และ B ซึ่งเป็นการแก้ตามข้อนี้ |

ลิงก์นี้ตรวจความครบเชิงโครงสร้าง Agent ต้องตรวจความหมายกับต้นทางก่อนเสนออนุมัติ spec

### ผลทดลองและข้อจำกัด (ไม่ใช่ proof)

- x-cause-split [complete]: proof รอบแรกที่ไม่ผ่านมาจาก review repair หรือ provider ล้ม แยกตามก่อน/หลัง onboarding; criteria: นับทุกงาน archived ที่มี evidence; findings: วิธี: cloop outcomes (JSON) + อ่าน status ของ provider log ใน proof รอบแรกของทุกงานที่ archived / ก่อน: 7/44 ไม่ผ่านรอบแรก ทั้ง 7 มาจาก review repair, provider ไม่เคยล้ม. หลัง: 21/51 ไม่ผ่าน = review repair อย่างเดียว 9, provider ล้ม 12 (ทั้ง 12 คือ static-analysis), ทั้งสองอย่าง 5; limitations: ใช้ firstProofPass ตามนิยามของ outcomes-runtime ไม่ได้ดูว่า review finding แต่ละข้อถูกต้องหรือไม่; refs: r1@1
- x-provider-coverage [complete]: ชุด provider ที่ Prove รันเปลี่ยนหลัง onboarding หรือไม่; criteria: นับ provider ต่องานในสองช่วง; findings: วิธี: นับ provider ที่รันในแต่ละงาน / static-analysis (gate เต็ม run-all.sh) รันใน 7/44 งานก่อน onboarding และ 50/51 งานหลัง; limitations: งานเก่าบางงานไม่มีโฟลเดอร์ artifacts (5 งานก่อน onboarding); refs: r1@1
- x-static-failures [complete]: static-analysis ล้มเพราะชุดเทสต์อะไร; criteria: อ่านชุดที่ล้มของทุกงานที่ล้ม; findings: วิธี: อ่านชุดเทสต์ที่ล้มใน static-analysis ของ proof รอบแรก 13 งาน / lint ratchet (ไฟล์โตเกิน baseline) 5 งาน; เทสต์ข้ามชุดที่งานไม่ได้รันตอน Build (quality tooling, repository onboarding, permission allowlist, review repair attempt store, context budgets, workflow documentation contracts ฯลฯ) 10 งาน; limitations: ดึงชื่อชุดจากบรรทัด ✗ ใน log อาจตกบางชุดเมื่อ log ถูกตัด; refs: r2@1
- x-time [complete]: เวลาหายไปกับอะไร และเวลาต่องานเพิ่มจริงหรือไม่; criteria: durationMs ของ provider และ lead time มัธยฐานเทียบค่าเฉลี่ย; findings: วิธี: อ่าน durationMs ใน provider log ของทุก collect หลัง onboarding / static-analysis มัธยฐาน 149 วินาทีต่อรอบ (lane test = run-all.sh 129 วินาที, lane findings อื่นรวม ~15 วินาที), 104 รอบรวม 268 นาที; discovery/test ~8 วินาที. lead time มัธยฐาน 0.23 → 0.27 ชม.; ค่าเฉลี่ยถูกดึงด้วย 2 งานที่ค้างข้ามคืน (10.9 และ 12.2 ชม.); limitations: lead time นับเวลารอผู้ใช้และเวลาว่างรวมด้วย; ใช้ข้อมูลรอบเดียว ไม่มีการทำซ้ำ; refs: r1@1, r2@1
- x-preflight [complete]: preflight ของ 2026-11-28 ตัดความล้มแบบไหนไปแล้ว; criteria: เทียบวัน archive ของงานที่ล้มกับวันที่ preflight ขึ้น; findings: วิธี: เทียบวัน archive กับ prove-quality-preflight (2026-11-28 16:01) / lint ratchet ล้มใน Prove ทั้ง 5 งานเกิดก่อนหรือระหว่างที่ preflight ยังไม่ขึ้น; หลัง preflight ไม่มีงานไหนล้มเพราะ ratchet ใน Prove อีก แต่ยังล้มเพราะเทสต์ข้ามชุด (codebase-layer-strength, lesson-loop-closure) และ review repair (6 จาก 7 งาน); limitations: มีงานหลัง preflight แค่ 7 งาน; refs: r2@1

### สาระจากบทสนทนา

- u-goal [user]: เลือก: หาสาเหตุที่ proof ช้าลง, แก้จุดเล็กที่ค้างอยู่, เพิ่มคะแนนชั้นของ repo นี้, ลดหนี้คุณภาพโค้ด (answer to question cc1b9552)
- u-ab [user]: ทำ A และ B; Land และ push main ทุกงาน (answer to question fad33f39)

### ช่องว่างของประวัติ

- งานก่อน onboarding 37 จาก 44 ไม่ได้รัน gate เต็มใน Prove จึงไม่รู้ว่าถ้ารันจะผ่านรอบแรกเท่าไร

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | affected-preflight, comparable-outcomes |  |  |
| compatibility | covered | affected-lane-config |  |  |
| non-goals | covered | affected-preflight |  |  |
| input-boundary | covered | affected-lane-config |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (2); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for affected-lane-config, affected-preflight, comparable-outcomes.

## ภาคผนวก: ประวัติการแก้ไข

- Revision 1 (2026-11-29): Review: run-all strips FOUNDATION_QUALITY_CHANGED_FILES, so --affected selected nothing and passed; run-all now maps it to FOUNDATION_CHANGED_FILES for --affected, and an affected run that selects nothing is recorded as not run.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1-affected-repair-loses-suite-names: The REPAIR often won't name the failing suite with real runner output. (1) `failedSuites` scans `lane.stdout` + `lane.stderr`, but on a non-zero exit `runQualityProvider` returns only `stderr: String(result.stderr).slice(-4000)` with no stdout (quality-runtime.mjs:134-139). Any runner that prints its failures to stdout (TAP `not ok`, `go test` `FAIL pkg`, pytest, vitest, or a `✗` line on stdout) falls back to the last stderr line, which is often empty. So the `FAIL`/`not ok` branches of the regex never match in a real run. (2) Only the first 5 unique matching lines are kept. `run-all.sh` writes `✗ <label>` early, then 40-line tails of each failing suite (node's `✖ ...` / `not ok ...` test-case lines), and only at the very end `failed suites:\n  ✗ <label>` (run-all.sh:956-981). When the 4000-char stderr window drops the early `✗` lines, and two failing suites or a few failing subtests produce ≥5 distinct `✖`/`not ok` lines, the suite labels are cut. The REPAIR then lists test-case lines, not the suite names the spec requires. The only test of this path (quality-preflight.test.mjs:91) replaces the quality runtime with a fake `run` that returns curated stderr. It cannot catch either problem. Fix: put the runner's own `✗` lines ahead of other matches, or read the `failed suites:` list. Keep stdout's tail on failure, or stop matching stdout-only markers. Add a test that runs the real runtime with a command that fails noisily. (root/.claude/harness/runtime/quality/quality-preflight.mjs:35) | major | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F2-marker-reuse-ignores-affected: Reuse checks only `marker.hash === hash && marker.status === "pass"`. A marker written by the previous preflight (findings only, no `affectedTests` field) is still reused for the same content, so the affected tests never run for it. The same happens when `affected` is added to a quality config that the content hash doesn't cover. This contradicts the new comment at line 73 ("A corrupt or older marker is not a pass"). The test with that name (quality-preflight.test.mjs:116) only covers a corrupt marker. Prove still runs the full gate, so this costs speed, not assurance. Comparing `marker.affectedTests === affected` before reusing would fix it. (root/.claude/harness/runtime/quality/quality-preflight.mjs:75) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F3-selector-promotes-in-full-gate: `FOUNDATION_QUALITY_CHANGED_FILES` now also feeds the `--promoted` call that `run-all.sh` makes in the default `fast` mode (run-all.sh:510-512). Prove's full test lane (`run-all.sh --skip-mutation`) gets that variable from the quality runtime. So inside a change sandbox, where git used to see nothing, it now promotes slow suites based on the change's paths. That may be an improvement, but it changes the full gate's suite selection and duration. The agreement and docs don't mention it, and no test covers it. (root/.claude/tests/affected-suite-selector.mjs:255) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | F1-remaining-suite-label-lost: F1 part (2) is still open. In a real `run-all.sh --affected` failure, stderr holds: `✗ <label>` (run-all.sh:956), then `tail -n 40` of each failing suite (run-all.sh:978), then `failed suites:` with each name indented as `  ✗ <label>` (run-all.sh:957,980). SUITE_FAILURE is anchored at `^✗ ` and the lines are only trimEnd'd, so the indented list never matches. The only unindented `✗` line comes before the tails, and one 40-line node failure tail with a stack trace is enough to push it out of the 4000-char stderr window. stdout is also concatenated first, and its last 4000 chars come from the `cat` of suite outputs (run-all.sh:951). Top-level node `test()` failures print `✖ <case>` and `✖ failing tests:` without indentation, which matches `^✖ `. So up to five case lines fill `named` before any suite label, even when one survives. The result is a REPAIR that lists test cases or nothing useful, not the suite the scenario requires. The test at quality-preflight.test.mjs:93 cannot catch this. It uses a fake `run` that puts `✗ <suite>` on stdout and indents the `✖` case line, which is the opposite of what run-all and node actually print. Fix: rank `✗` matches first and read the `failed suites:` block (trimStart its entries), or parse run-all's list directly. Add a test that feeds run-all-shaped stderr with a tail longer than 4000 chars and unindented `✖` lines. (root/.claude/harness/runtime/quality/quality-preflight.mjs:35) | major | ยืนยันการแก้ในรอบ 3 | claude-opus |
| 2 | F2-quality-changed-files-stripped-by-run-all: The new FOUNDATION_QUALITY_CHANGED_FILES branch never takes effect for the project's declared affected command (`sh .claude/tests/run-all.sh --affected --skip-mutation`, quality/foundation-quality.json:327). At startup, run-all.sh:31-37 unsets every FOUNDATION_* variable except FOUNDATION_TEST_JOBS, FOUNDATION_SUITE_TIMEOUT_SECONDS, FOUNDATION_CHANGED_FILES, FOUNDATION_TEST_BASE, and FOUNDATION_RUN_ALL_TIER. The selector called at run-all.sh:849 therefore always falls back to `changedFiles` (git). The comment says git sees nothing in a fresh change workspace, so the selection is empty, no rows match (run-all.sh:859-862), and run-all exits 0 with 0 suites. The preflight records that as a pass for the content hash, which silently defeats the claim that tests the change broke are caught before Prove. The new selector test (affected-suite-selector.test.mjs:210) runs the selector script directly, so it passes even though the real path through run-all drops the variable. Fix: add FOUNDATION_QUALITY_CHANGED_FILES to run-all's allowlist or map it to FOUNDATION_CHANGED_FILES there. Make an empty affected selection count as not-run, not pass. Add a test that runs the affected path through run-all.sh. (root/.claude/tests/affected-suite-selector.mjs:257) | major | ยืนยันการแก้ในรอบ 4 | claude-opus |
| 3 | F2-quality-changed-files-stripped-by-run-all: Still open. run-all.sh:34 only lets FOUNDATION_TEST_JOBS, FOUNDATION_SUITE_TIMEOUT_SECONDS, FOUNDATION_CHANGED_FILES, FOUNDATION_TEST_BASE, and FOUNDATION_RUN_ALL_TIER through. The quality runtime passes the change's paths only as FOUNDATION_QUALITY_CHANGED_FILES (quality-runtime.mjs:521), so run-all unsets that variable before the selector call at run-all.sh:846-849. The selector branch at affected-suite-selector.mjs:257-259 is therefore dead code for the declared affected command (quality/foundation-quality.json:327). Selection falls back to git, which per the selector's own comment (affected-suite-selector.mjs:253-255) sees nothing in a fresh change workspace. No suites are selected and run-all exits 0 with 'ALL SUITES PASS (0 suites ...)' (run-all.sh:969-971). The preflight then writes status pass for the content hash (quality-preflight.mjs:91-96), and a resumed advance reuses it. A broken test elsewhere is therefore not caught before Prove, which defeats the claim. The second half of the original fix (treat an empty affected selection as not-run, not as a pass) is also not done. The selector test (affected-suite-selector.test.mjs:210-228) still calls the selector script directly, so it passes while the real run-all path drops the variable. Fix: add FOUNDATION_QUALITY_CHANGED_FILES to the allowlist at run-all.sh:34, or map it to FOUNDATION_CHANGED_FILES there. Report a 0-suite affected selection as not-run or non-zero. Add a test that runs `run-all.sh --affected --list` with only FOUNDATION_QUALITY_CHANGED_FILES set and asserts the suites it selects. (root/.claude/tests/run-all.sh:34) | major | ยืนยันการแก้ในรอบ 4 | claude-opus |
