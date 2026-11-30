# Change: แยก proof-advance.test.mjs ที่เกิน 1000 บรรทัด เป็นสองไฟล์พร้อม fixture ร่วม โดย assertion เท่าเดิม

- **Change:** `debt-large-files-5` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

แยกไฟล์เทสต์ proof advance

## เหตุผล

[Data] proof-advance.test.mjs 1519 บรรทัด 270 assertion; ผู้ใช้สั่ง "ทำหนี้ ที่ค้าง"

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ ไฟล์เทสต์ไม่เกินเพดาน เพื่อ อ่านง่าย Requirement: split-proof-advance.

## เกณฑ์ความสำเร็จ

- สองไฟล์ไม่เกิน 1000 บรรทัด
- assertion รวมเท่าเดิม

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** fixture ร่วม; ไฟล์ที่สองใน suite เดิม
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยน runtime

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ไม่มีผลกับผู้ใช้: แยกไฟล์เทสต์

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/tests/proof-advance.test.mjs`, `.claude/harness/tests/proof-advance-2.test.mjs`, `.claude/harness/tests/fixtures/proof-advance-fixture.mjs`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `quality/baselines/root/file-size-v1.json`, … +3 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| split-proof-advance | ผ่านทั้งสอง | success | T001 | test: `.claude/harness/tests/proof-advance.test.mjs`, `.claude/harness/tests/proof-advance-2.test.mjs`, `.claude/harness/tests/fixtures/proof-advance-fixture.mjs`, `.claude/tests/run-all.sh` | — |
|  | ไม่เกินเพดาน | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | split-proof-advance |  |  |
| non-goals | covered | split-proof-advance |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for split-proof-advance.

## Appendix: Amendment history

- Revision 1 (2026-11-30): The duplication count did not move, so its baseline is unchanged; drop it from the task's paths (the declared-path scope check found it)

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: The regenerated file-size baseline adds a finding for .claude/harness/tests/change-atomic-start.test.mjs at 1825 lines (lines 15-19). In this workspace that file is 874 lines because the earlier change split it (change-atomic-start-2.test.mjs is 806 lines). The baseline was measured at repositoryCommit 3a5d4c1e, which predates that split, rather than on the current workspace. Landing it would allow change-atomic-start.test.mjs to grow back to 1825 lines without any new file-size finding. It also leaves 9 files over the ceiling instead of 8, which contradicts the CHANGELOG ('10 to 9', then 'one fewer'). Fix: regenerate the baseline on the workspace that includes the change-atomic-start split, so the only difference from landed is that the proof-advance.test.mjs entry is removed. (root/quality/baselines/root/file-size-v1.json:15) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | F2: The manifest diff deletes two landed records and replaces them with one new entry. The deleted records are the duplication record ('change-atomic-start split moves its duplicates into the -2 file; total 415 -> 414', target duplication-v1.json) and the file-size record 'split change-atomic-start tests under 1000 lines'. This change does not touch duplication-v1.json, so after landing, the duplication baseline that file holds no longer has a manifest decision record, and the earlier split's baseline history is lost. The new entry should be appended after the existing records, not written over them. (root/quality/baselines/manifest.json:565) | major | ยืนยันการแก้ในรอบ 3 | claude-opus |
| 1 | F3: The landed 1519-line file never called process.setMaxListeners and built more runtimes per process than either half does now. Raising the cap to 100 for every importer of the fixture therefore suppresses the warning instead of explaining it. If a runtime starts leaking exit or signal listeners, the scenario's 'no MaxListeners warning' check would still pass and the leak would go unnoticed. (root/.claude/harness/tests/fixtures/proof-advance-fixture.mjs:6) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | F2: The delta diff against landed still removes two records. One is the duplication record ('change-atomic-start split moves its duplicates into the -2 file; total 415 -> 414', target duplication-v1.json). The other is the file-size record 'split change-atomic-start tests under 1000 lines'. It then rewrites the first record's slot into the 'split proof-advance tests under 1000 lines' entry. After landing, the duplication baseline would have no manifest decision record, and the earlier split's baseline history would be lost. Fix: restore both landed records and append the proof-advance entry after them. (root/quality/baselines/manifest.json:565) | major | ยืนยันการแก้ในรอบ 3 | claude-opus |
