# Change: แยกการอ่าน stream ของ host และบัญชีการรันของ host ออกจาก openspec-native/run.mjs (1623 บรรทัด) เป็น host-stream.mjs โดยพฤติกรรมเท่าเดิม

- **Change:** `debt-large-files-8` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

แยกการอ่าน stream ของ host ออกจาก benchmark runner

## เหตุผล

[Data] openspec-native/run.mjs 1623 บรรทัด อยู่ใน baseline file-size; ผู้ใช้สั่ง "ทำหนี้ ที่ค้าง"

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ runner แยกเป็นโมดูล เพื่อ แก้ส่วนเดียวโดยไม่อ่านทั้งไฟล์ Requirement: host-stream-module.

## เกณฑ์ความสำเร็จ

- run.mjs ไม่เกิน 1000 บรรทัด
- เทสต์ benchmark ผ่านเท่าเดิม

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** host-stream.mjs; import ในเทสต์
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยนพฤติกรรม runner
- ไม่ re-export

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ไม่มีผลกับผู้ใช้: แยกโมดูล benchmark runner

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/tests/bench/openspec-native/run.mjs`, `.claude/tests/bench/openspec-native/host-stream.mjs`, `.claude/tests/bench/tests/openspec-native-runner.test.mjs`, `.claude/tests/bench/tests/openspec-native-runner-2.test.mjs`, `.claude/tests/bench/tests/openspec-native-cost.test.mjs`, `.claude/tests/bench/tests/openspec-native-lifecycle.test.mjs`, … +3 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| host-stream-module | เทสต์ผ่าน | success | T001 | test: `.claude/tests/bench/openspec-native/run.mjs`, `.claude/tests/bench/openspec-native/host-stream.mjs`, `.claude/tests/bench/tests/openspec-native-runner.test.mjs`, `.claude/tests/bench/tests/openspec-native-runner-2.test.mjs`, `.claude/tests/bench/tests/openspec-native-cost.test.mjs`, `.claude/tests/bench/tests/openspec-native-lifecycle.test.mjs` | — |
|  | ไม่เกินเพดาน | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | host-stream-module |  |  |
| non-goals | covered | host-stream-module |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for host-stream-module.

## Appendix: Amendment history

- Revision 1 (2026-11-30): host-stream.mjs alone left run.mjs at 1328 lines; boundary detection, prompts, and project-process helpers move to their own modules too

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | unused-imports-run-mjs: After the move, run.mjs still imports costMeasurement and digest from ./scorecard.mjs (line 11), but their only callers now live in host-stream.mjs and run-boundaries.mjs; the only other match for digest is a comment at line 935. It also imports streamUsage from ./host-stream.mjs (line 18) but never calls it; line 954 only reads the property parsedHost.observedUsage.streamUsage. These are dead imports left over from the extraction. (root/.claude/tests/bench/openspec-native/run.mjs:11) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | extra-modules-beyond-agreement: The agreement names only host-stream.mjs (stream, tools, cost, and host run accounting). The diff also adds run-prompts.mjs, run-boundaries.mjs and project-processes.mjs and repoints test imports at them. The moves look behavior-preserving and probably needed to get run.mjs under 1000 lines, but the requirement and intent don't mention them. (root/.claude/tests/bench/openspec-native/run-boundaries.mjs:1) | minor | ยังเปิดอยู่ | claude-opus |
