# Change: repo นี้ได้คะแนนชั้น Static, Verification และ Prose เพิ่มด้วยตัวตรวจจริง และชุดเทสต์เริ่มต้นเร็วพอรันทุกรอบ

- **Change:** `repo-layer-scores` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

repo ของ Change Loop ได้ตัวตรวจจริงที่ชั้น Static, Verification และ Prose ยังขาด และชุดเทสต์เริ่มต้นเร็วพอรันทุกรอบ

## เหตุผล

[Data] scorecard: Static 69%, Verification 67%, Prose 86%; test lane 129 วินาที (เกณฑ์ 120); npm audit พบ 11 ช่องโหว่ใน devDependencies; ชุด risk-tiered เคยเกิน timeout 300 วินาทีใน CI

## เกณฑ์ความสำเร็จ

- scorecard Static, Verification, Prose สูงขึ้นโดยไม่มีแถวที่เพิ่มเพราะตั้งค่าหลวม
- test lane ต่ำกว่า 120 วินาทีบนเครื่อง dev
- ลบคำสั่งหรือ argument ของ CLI ได้ finding api-compatibility

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** quality config เพิ่ม lane dependency-vulnerabilities, security-scan, api-compatibility พร้อม baseline; property test ของ invariant ด้วย fast-check; feature map ประกาศ critical journey; devcontainer; ADR ใน docs/adr; ชุดเทสต์เริ่มต้นเร็วขึ้น
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่แก้ช่องโหว่ dependency เดิม (เข้า baseline)
- ไม่เพิ่ม formatting lane
- ไม่เปลี่ยน runtime ที่ ship ให้ผู้ใช้

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แตะส่วนที่ฟีเจอร์อื่นใช้ร่วม จึงต้องตรวจส่วนนั้นด้วย

- **Impact:** medium
- **Coupling:** coupled
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

repo ของ Change Loop ตรวจ dependency ที่มีช่องโหว่, security pattern และการเปลี่ยน CLI ที่ทำให้ผู้ใช้พัง, มี property test ของกฎธุรกิจ, critical journey, devcontainer และ ADR และชุดเทสต์เริ่มต้นเร็วขึ้น

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `quality/foundation-quality.json`, `quality/semgrep-rules.yml`, `quality/baselines/root/**`, `scripts/quality/repository-findings.mjs`, `scripts/quality/cli-compatibility.mjs`, `scripts/quality/test/cli-compatibility.test.mjs`, … +14 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| static-lanes | readiness ชั้น static | success | T001 | static-analysis: `scripts/quality/test/cli-compatibility.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | semgrep ไม่มี | failure | T001 |  |  |
| cli-compatibility | เพิ่มคำสั่ง | success | T001 | static-analysis: `scripts/quality/test/cli-compatibility.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | ไม่มี HEAD | boundary | T001 |  |  |
|  | ลบคำสั่ง | failure | T001 |  |  |
|  | flag หาย | failure | T001 |  |  |
| invariant-properties | unmeasured ไม่ใช่ pass | success | T002 | static-analysis: `.claude/harness/tests/invariant-properties.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | floor ตั้งหลวม | failure | T002 |  |  |
|  | receipt เนื้อหาอื่น | failure | T002 |  |  |
|  | Land drift | failure | T002 |  |  |
| critical-journeys | journey ครบ | success | T002 | static-analysis: `.claude/harness/tests/invariant-properties.test.mjs`, `.claude/tests/run-all.sh` | — |
| test-environment | มี devcontainer | success | T002 | static-analysis: `.claude/harness/tests/invariant-properties.test.mjs`, `.claude/tests/run-all.sh` | — |
| fast-test-lane | เวลาชุดเริ่มต้น | success | T003 | static-analysis: `.claude/tests/run-all.sh`, `.claude/tests/harness/run-risk-tiered-review-tests.mjs`, `.claude/harness/tests/**`, `.claude/tests/harness/**` | — |
| decision-records | มี ADR | success | T004 | static-analysis | — |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (14).
- Review: risk-tiered AI review (medium tier, configured model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | static-lanes |  |  |
| compatibility | covered | static-lanes |  |  |
| non-goals | covered | static-lanes |  |  |
| input-boundary | covered | cli-compatibility |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for static-lanes, cli-compatibility, invariant-properties, critical-journeys, test-environment, fast-test-lane, decision-records.

## Appendix: Amendment history

- Revision 1 (2026-11-29): The new property test found that a -clear codebase row was met at zero findings counted under a limit looser than its floor, which the codebase-floors requirement forbids; the fix is shipped runtime, so the non-goal is lifted for that one bug. The project feature map is generated from docs/feature-map.json, whose generator now passes journeys through. semgrep is a contributor requirement.
- Revision 2 (2026-11-29): User decision ask-user aa657d02: the default gate's under-120s target moves to the code-health debt work (measured as a median of three runs); this change keeps the process and ordering reductions it already made. Measurements on a loaded host ranged 117-145s.
- Revision 3 (2026-11-29): Review D2: the six rows this change makes met need a scorecard test asserting met, which lives in scripts/quality/test/scorecard.test.mjs.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: `commandSurface` says it covers 'Every command, CLI and runtime', but `.claude/harness/commands.json` stores `runtimeCommands` as bare strings (line 805 onward: "describe", "investigate", "proof-run", …). Line 16 keeps only rows where `typeof row?.name === "string"`, so every runtime command is dropped. Failure case: a change deletes "proof-run" from `runtimeCommands` (part of the agent contract the header says this lane protects). `cliCompatibilityFindings` returns [] and the ratchet passes, so the claim that removing a command from `commands.json` is a finding is false for that whole group. The test fixture (`cli-compatibility.test.mjs:11`) always uses `runtimeCommands: []`, so the gap cannot show up. Fix: accept string rows as name-only entries with no flags, and add a test that removes a runtime command. (root/scripts/quality/cli-compatibility.mjs:15) | major | ยืนยันการแก้ในรอบ 3 | claude-opus |
| 1 | F2: (outside the dispatched review scope: widen the task's paths with change amend before repairing it) Nothing that could fail checks the readiness outcomes these claims promise. `design.md:107` maps 'journey ครบ; มี devcontainer' to `invariant-properties.test.mjs`, which never reads journeys or the devcontainer. `design.md:109` maps 'มี ADR' to `documentation-governance.test.mjs`, which never reads `docs/adr`. The only repository-level checks (`scorecard.test.mjs:98-99,106`) assert only that the detail is not 'not read', never `status === "met"`. No test asserts that the three static rows (No new vulnerable dependency / No new security finding / No API change breaks a client) are met. Failure case: deleting `.devcontainer/devcontainer.json`, `docs/adr/*`, a journey's e2e file, or one of the three new baselines turns those rows unmet while every mapped check stays green. Fix: assert `met` for critical-journeys, test-environment, decision-records and the three static rows in the repository scorecard test. (root/scripts/quality/test/scorecard.test.mjs:95) | major | ยืนยันการแก้ในรอบ 3 | claude-opus |
| 1 | F3: `registryAtHead` catches every error, not just 'no registry at HEAD'. Git missing from PATH, a corrupt or unparseable `commands.json` at HEAD, or a broken repository all return null, which means zero findings, which the lane reports as a pass. Only the missing-path / no-commit case should map to 'nothing to compare'; anything else should fail the lane. (root/scripts/quality/cli-compatibility.mjs:36) | minor | แก้แล้วในรอบ 3 | claude-opus |
| 1 | F4: The parse self-check only counts failures (`.length === 1`). It does not check that the failure names `bad.mjs`. The scenario says the check reports that module, so a parser that flagged the wrong file would still pass. Assert that the single failure starts with the `bad.mjs` path. (root/.claude/tests/harness/run-architecture-tests.mjs:125) | minor | แก้แล้วในรอบ 3 | claude-opus |
| 1 | F5: The scenario says a layer's percent counts only measured rows. The property checks `layer.measured` and `layer.met`, and checks percent only when nothing is measured (null). When rows are measured, percent is never compared with round(met/measured*100), so a percent that divided by `total` instead of `measured` would pass. (root/.claude/harness/tests/invariant-properties.test.mjs:41) | minor | แก้แล้วในรอบ 3 | claude-opus |
| 1 | F6: This change made the comment at 234-236 false. It says npm audit and semgrep are not run and those rows 'stay not set up rather than claiming a pass', but lines 180-186 now mark those lanes as ratcheting and take their counts from the baselines. Lines 180-181 also say CI has none of these tools, yet api-compatibility needs only git and could be measured live, not copied from its baseline. (root/scripts/quality/scorecard.mjs:234) | minor | แก้แล้วในรอบ 3 | claude-opus |
| 1 | F7: `design.md` still says CI installs semgrep before the gate (line 7), and T001 lists `.github/workflows/workflow-tests.yml`, but the workflow is unchanged. Revision 1 says semgrep is a contributor requirement. Either update the design or install semgrep in CI; as it stands, no automated environment runs the security-scan ratchet. (contract/design.md:7) | minor | แก้แล้วในรอบ 3 | claude-opus |
