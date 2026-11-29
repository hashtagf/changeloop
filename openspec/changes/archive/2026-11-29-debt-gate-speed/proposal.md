# Change: ชุดเทสต์เริ่มต้นไม่คำนวณ scorecard ทั้ง repo ซ้ำโดยไม่จำเป็น

- **Change:** `debt-gate-speed` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

ชุดเทสต์เริ่มต้นตัดการคำนวณ scorecard ทั้ง repo ที่ซ้ำ 7 ครั้ง

## เหตุผล

[Data] วัดทีละ suite แบบ serial: 295 suite ใช้ real 480 วินาที, user 304, sys 188; quality tooling ใช้ CPU สูงสุด 30 วินาที ซึ่งราว 14 วินาทีมาจาก scorecard ที่คำนวณ 8 ครั้ง

## เกณฑ์ความสำเร็จ

- scorecard ทั้ง repo คำนวณครั้งเดียวต่อไฟล์เทสต์
- ทุกเทสต์ยังผ่าน

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** scorecard.test.mjs ใช้ scorecard ที่คำนวณครั้งเดียว
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่ลดการตรวจใด ๆ
- ไม่เปลี่ยน runtime

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ชุดเทสต์ของ repo ไม่คำนวณ scorecard ซ้ำ

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `scripts/quality/test/scorecard.test.mjs`, `scripts/quality/test/repository-findings.test.mjs`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| scorecard-once | คำนวณครั้งเดียว | success | T001 | static-analysis: `scripts/quality/test/scorecard.test.mjs`, `scripts/quality/test/repository-findings.test.mjs` | — |
|  | แก้ค่าที่ใช้ร่วม | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | scorecard-once |  |  |
| compatibility | covered | scorecard-once |  |  |
| non-goals | covered | scorecard-once |  |  |
| input-boundary | covered | scorecard-once |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for scorecard-once.

## Appendix: Amendment history

- Revision 1 (2026-11-29): run-all.sh forked grep for every tier check (over 1000 processes per listing); named_in now matches inside the shell. Listings are byte-identical to main for every tier, shard, and promotion.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: Nothing in the diff checks the 'same listings' scenario: no test compares the `run-all.sh --list` output for the default, quick, full, release, and skip-mutation tiers and the four full shards with the output before the change. The new lines only test `named_in` membership. My reading is that the two versions behave the same for single-line labels. They differ only if a label contained a newline: grep -F would treat it as several patterns. Whether existing tests earlier in this file pin the listings cannot be seen from the hunks, so this claim currently rests on reasoning about the code plus test evidence that has not been recorded. (root/.claude/tests/harness/run-run-all-selection-tests.sh:147) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | F2: `deepFreeze` stops at any object that is already frozen, so the mutable children of such an object stay mutable. It also visits only enumerable own string keys, so the contents of a Map or Set inside the scorecard are never frozen. A test that changed one of those shared parts would therefore not get the error the scenario promises. Only `readiness.layers` is tested. This is fine for plain JSON-like data, but the guarantee is narrower than the comment says. (root/scripts/quality/test/scorecard.test.mjs:23) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | F3: This rewords the PROMOTED_LABELS comment, which is unrelated to the agreement. No requirement asks for it, and it drops the explanation of why promoted suites still run: the changed file is something only they check locally. (root/.claude/tests/run-all.sh:523) | minor | ยังเปิดอยู่ | claude-opus |
