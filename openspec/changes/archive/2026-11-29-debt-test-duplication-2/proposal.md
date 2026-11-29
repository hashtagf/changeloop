# Change: ลดโค้ดซ้ำใน openspec-native-runner.test.mjs ด้วยตัวช่วยร่วม โดยพฤติกรรมเทสต์ไม่เปลี่ยน

- **Change:** `debt-test-duplication-2` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

ลดโค้ดซ้ำในเทสต์ benchmark runner

## เหตุผล

[Data] duplication 426 finding; ไฟล์นี้มากที่สุด 18 จุด; ผู้ใช้เลือกทำหนี้ทั้ง 4 การ์ด (b76c6543)

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ เทสต์ runner ไม่ซ้ำ เพื่อ แก้ที่เดียว Requirement: runner-test-helpers.

## เกณฑ์ความสำเร็จ

- duplication ใน openspec-native-runner.test.mjs ลดลง
- เทสต์ทั้งไฟล์ผ่านเท่าเดิม

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** ตัวช่วย host ปลอม, sandbox CRAP, รัน CLI แบบ stub
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยน run.mjs หรือพฤติกรรม benchmark

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ไม่มีผลกับผู้ใช้: ลดโค้ดซ้ำในเทสต์ benchmark runner

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/tests/bench/tests/openspec-native-runner.test.mjs`, `quality/baselines/root/duplication-v1.json`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| runner-test-helpers | เทสต์ผ่านเท่าเดิม | success | T001 | test: `.claude/tests/bench/tests/openspec-native-runner.test.mjs` | — |
|  | ซ้ำลดลง | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | runner-test-helpers |  |  |
| non-goals | covered | runner-test-helpers |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for runner-test-helpers.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: The only hunk in the duplication baseline changes repositoryCommit (now 10d8fec0, not the base head df07515c) and workspaceDigest. No finding entries are removed. But the CHANGELOG ("duplicate blocks fall from 426 to 418 and the baseline is lowered to match") and the new manifest entry ("runner test helpers remove 8 duplicate blocks") both say it was lowered. As written, the baseline is re-stamped to a new commit and digest but still holds the 8 removed blocks. That means up to 8 duplicates could come back without the ratchet catching them, and the record no longer matches the workspace it claims to describe. Remove the 8 findings so the baseline really drops to 418, or correct the CHANGELOG and manifest reason. (root/quality/baselines/root/duplication-v1.json:4) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | F2: Scenario runner-test-helpers-duplication (this file has fewer than 18 duplication findings) has no supporting evidence. The packet's static-analysis evidence is 'missing', and the diff contains no per-file finding count, only an overall 426→418 figure in the CHANGELOG. Removing 8 blocks from a file with 18 or more findings would not by itself prove fewer than 18 remain. Attach a duplication measurement that shows this file's finding count. (root/.claude/tests/bench/tests/openspec-native-runner.test.mjs:68) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | F3: Scenario runner-test-helpers-1 (same pass count as before the refactor) is unproven. The packet's test evidence is 'missing'. Reading the code, nothing changed behavior: there are 59 top-level test() calls before and after, statusHost writes the same shell script, and runRunner only replaced calls whose only option was { encoding: 'utf8' }. Still, no run shows the pass count. Attach a test run of this file and compare its pass count to the pre-refactor run. (root/.claude/tests/bench/tests/openspec-native-runner.test.mjs:69) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | F4: The shared helpers were not applied everywhere they fit. The external-authority test (1131-1143) and dryRun (1386-1393) still build the runner URL and call spawnSync inline with only { encoding: 'utf8' }, which is exactly what runRunner does. The lifecycle host builder at line 173 still calls chmodSync inline instead of using stubHost. These leftovers keep duplication the requirement asks to remove. (root/.claude/tests/bench/tests/openspec-native-runner.test.mjs:1131) | minor | แก้แล้วในรอบ 2 | claude-opus |
