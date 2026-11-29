# Change: เทสต์ evidence ใช้ helper กลางแทนบล็อกที่คัดลอกซ้ำ

- **Change:** `debt-test-duplication-1` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

เทสต์ evidence ใช้ helper กลางแทนบล็อกที่คัดลอกซ้ำ

## เหตุผล

[Data] duplication baseline: 381 จาก 441 finding อยู่ในเทสต์; evidence-proof.sh มี 18 จุด มากที่สุดเท่ากับ openspec-native-runner.test.mjs

## เกณฑ์ความสำเร็จ

- finding duplication ใน evidence-proof.sh ลดลง
- จำนวน assertion ที่ผ่านของ harness contracts เท่าเดิม

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** เพิ่ม helper ใน harness-fixture.sh; evidence-proof.sh เรียก helper
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยนสิ่งที่เทสต์ตรวจ
- ไม่แตะ runtime

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

เทสต์ evidence ใช้ helper กลาง (ไม่มีผลต่อผู้ใช้)

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/tests/lib/harness-fixture.sh`, `.claude/tests/harness/contracts/evidence-proof.sh`, `quality/baselines/root/duplication-v1.json`, `quality/baselines/lint-ratchet-v1.json`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| shared-fixture-helpers | assertion เท่าเดิม | success | T001 | test: `.claude/tests/lib/harness-fixture.sh`, `.claude/tests/harness/contracts/evidence-proof.sh` | — |
|  | provider นับรอบ | success | T001 |  |  |
|  | ratchet ลดลง | success | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (3).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | shared-fixture-helpers |  |  |
| compatibility | covered | shared-fixture-helpers |  |  |
| non-goals | covered | shared-fixture-helpers |  |  |
| input-boundary | covered | shared-fixture-helpers |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for shared-fixture-helpers.

## Appendix: Amendment history

- Revision 1 (2026-11-29): Writing the lowered duplication baseline also appends to quality/baselines/manifest.json.
- Revision 2 (2026-11-29): Review: the 'ratchet lower' scenario was proven only by the test capability, which never runs the duplication lane. Bind the requirement to static-analysis too, whose provider runs quality-run --enforce including the duplication ratchet against the recorded baseline.
- Revision 3 (2026-11-29): Review R2: repository-findings.mjs only prints findings and cannot fail, and nothing ran counting_provider twice. scripts/quality/test/test-fixture-helpers.test.mjs now runs the duplication lane against the recorded baseline (fails on any regression) and runs the generated provider twice asserting the counter is 2; both were seen failing on a planted fault. The requirement is proven by the test capability through that file.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: The 'ratchet ลดลง' claim (shared-fixture-helpers-duplication-lane) only requires the 'test' capability. Its provider, like T001's verify step and the design test map, runs `sh .claude/tests/harness/run-harness-tests.sh evidence-proof`, which never runs the duplication lane. The `quality-run --enforce` static-analysis provider in execution.yaml is not required by any claim. As a result, proof can pass even if evidence-proof.sh findings did not drop or another file gained findings. The only support for the claim is the hand-edited quality/baselines/root/duplication-v1.json (18 entries down to 3) and the new manifest entry, which nothing re-derives. Fix: bind the claim to the static-analysis/duplication capability, or add a check that runs the duplication lane against the baseline. (contract/evidence.yaml:38) | major | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F2: The 'provider นับรอบ' scenario requires that two calls leave the counter file at 2 and that the provider prints the given report. Nothing calls a counting_provider script twice or checks the value 2. Every use in evidence-proof.sh expects 1 (lines 299, 384, 422, 634, 641, 693, 704) or compares the count before and after (1184). If the generated increment `count=$((count + 1))` were broken, for example by always writing 1, every one of those checks would still pass. The report text is only checked indirectly through test-discovery's minimum count. Fix: add a direct check that sources the helper, runs the generated script twice, and asserts that the counter reads 2 and the output equals the report. (root/.claude/tests/lib/harness-fixture.sh:69) | major | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F3: The design file map and tree mark quality/baselines/lint-ratchet-v1.json as changed (T001's paths also list it), but the diff does not touch it. The file that did change, quality/baselines/manifest.json, is missing from the design map. (contract/design.md:32) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | F1-R2: The 'ratchet ลดลง' claim requires static-analysis, but the static-analysis provider (lines 51-60) and the test provider (lines 36-50) both run `(sh .claude/tests/harness/run-harness-tests.sh evidence-proof) && (node scripts/quality/repository-findings.mjs duplication)`. repository-findings.mjs (scripts/quality/repository-findings.mjs:71-77) writes the current duplication findings to stdout and exits 0. It never loads quality/baselines/root/duplication-v1.json or compares anything to it. Under the 'command' adapter, the provider therefore passes when evidence-proof.sh findings did not drop and when any file has more findings than the baseline. The ratchet comparison the scenario names ('ไม่มี finding เกิน baseline') never runs. execution.yaml still declares `quality-run --enforce`, but evidence.yaml's provider replaces it, so that command does not back the claim. Fix: make the static-analysis provider run `node .claude/harness/foundation.mjs quality-run --enforce` (or another ratchet that compares against the recorded baseline and exits non-zero on regression). (contract/evidence.yaml:57) | major | ยืนยันการแก้ในรอบ 3 | claude-opus |
| 2 | F2-R2: The 'provider นับรอบ' scenario (two calls leave the counter file at 2, and the provider prints the given report) is still not checked directly. The delta only edits contract files. Root .claude/tests/lib/harness-fixture.sh:69 and evidence-proof.sh are unchanged, and the only counting_provider calls are at evidence-proof.sh lines 292, 320, 341, 687 and 1136. Each expects a single call or compares counts before and after. A broken increment, for example one that always writes 1, would still pass every check and both providers. Fix: add a check that sources harness-fixture.sh, runs the generated script twice, and asserts that the counter reads 2 and stdout equals the report. List it in T001's verify step. (contract/tasks.md:5) | major | ยืนยันการแก้ในรอบ 3 | claude-opus |
| 2 | F3-R2: Amendment Revision 2 says the static-analysis provider 'runs quality-run --enforce including the duplication ratchet against the recorded baseline'. evidence.yaml's static-analysis provider instead runs the evidence-proof harness plus `repository-findings.mjs duplication`, which does not check against the baseline. T001 also still lists quality/baselines/lint-ratchet-v1.json, which the change does not touch, and proposal line 50 omits quality/baselines/manifest.json. (contract/proposal.md:85) | minor | แก้แล้วในรอบ 3 | claude-opus |
| 3 | F1-R3: No claim lists the 'static-analysis' capability anymore: all three claims are 'test' only. The static-analysis provider (lines 49-58) still repeats the test provider's whole command, so a collect may run the evidence-proof harness twice for no claim. Separately, both providers still include `node scripts/quality/repository-findings.mjs duplication`, which only prints findings and exits 0 (repository-findings.mjs:71-77). It can't fail, and test-fixture-helpers.test.mjs already does the real comparison. Drop the unused provider and the step that can't fail. (contract/evidence.yaml:49) | minor | ยังเปิดอยู่ | claude-opus |
| 3 | F2-R3: The in-scope file list names quality/baselines/lint-ratchet-v1.json, which the change never touches. It leaves out quality/baselines/manifest.json, scripts/quality/test/test-fixture-helpers.test.mjs and .claude/tests/README.md, which the change does edit. T001 (tasks.md:5) still lists lint-ratchet-v1.json too. The pass-criteria table (proposal.md:58-60) maps all three scenarios to T001, which runs only the harness. The 'provider นับรอบ' and 'ratchet ลดลง' checks actually come from T003's test file. Amendment Revision 2 (line 85) still says the static-analysis provider runs quality-run --enforce. Revision 3 replaces that, but the earlier line was left as is. (contract/proposal.md:50) | minor | ยังเปิดอยู่ | claude-opus |
