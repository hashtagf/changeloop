# Change: CI วัด harness coverage เป็น 4 ส่วนขนานกันแล้วรวมผลก่อนเทียบ baseline แทนการรันชุดเดียว 281 วินาทีใน shard

- **Change:** `ci-coverage-parts` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

CI วัด coverage เป็น 4 ส่วนขนานกันแล้วรวมผล

## เหตุผล

[Data] CI 1c066f3f: wall 310s; shard 2/8 307s ซึ่งมี harness coverage ratchet 281s; shard อื่น 130-227s

## User story

- **P1** ในฐานะ ผู้ดูแล ฉันต้องการ CI ไม่ติดที่ coverage เพื่อ รู้ผลเร็ว Requirement: coverage-parts.

## เกณฑ์ความสำเร็จ

- ผลรวม 4 ส่วนเท่ากับวัดครั้งเดียวภายใน TOLERANCE
- ส่วนหายหรือซ้ำแล้วล้ม

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** --part K/N --out; --merge <dir>; FOUNDATION_COVERAGE_SPLIT ใน shard; job coverage ใน workflow
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยน baseline หรือ TOLERANCE
- run-all --full ในเครื่องยังวัดครั้งเดียว

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ไม่มีผลกับผู้ใช้: CI วัด coverage ขนานกัน

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `scripts/quality/coverage-ratchet.mjs`, `scripts/quality/test/coverage-ratchet.test.mjs`, `.github/workflows/workflow-tests.yml`, `.claude/tests/README.md`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| coverage-parts | แบ่งไฟล์ | success | T001 | test: `scripts/quality/test/coverage-ratchet.test.mjs` | — |
|  | รวมผล | success | T001 |  |  |
|  | workflow | success | T001 |  |  |
|  | ส่วนหาย | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (4).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | coverage-parts |  |  |
| failure-path | covered | coverage-parts |  |  |
| non-goals | covered | coverage-parts |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for coverage-parts.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: With FOUNDATION_COVERAGE_SPLIT=1, `main` logs that CI measures coverage and returns 0 for every argument set except `--merge` or `--summary`. A run with `--tighten` therefore measures nothing, exits 0 and does not raise the baseline. Only a maintainer who exports the variable locally would hit this, but the exit code reports success for work that did not run. (root/scripts/quality/coverage-ratchet.mjs:162) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | f2: `option(name)` returns `undefined` when a flag is the last argument. `--part` with no value then falls through to a full 280-second measure, and `--merge` with no value falls through to a full measure instead of reporting a usage error. Only the missing `--out` case is handled. (root/scripts/quality/coverage-ratchet.mjs:175) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | f3: `coverageParts` filters on `protocol` and then calls `value.part.split("/")`. A v2-protocol file with a missing or non-string `part` throws a raw TypeError instead of a descriptive error. The mixed-N check also uses the raw string without validating the K/N shape. (root/scripts/quality/coverage-ratchet.mjs:93) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | f4: The workflow assertion `needs: coverage-part[\s\S]*coverage-ratchet\.mjs --merge` is a text regex over the YAML. The `needs:` prefix would also match `coverage-part-x`. The regex would still pass if `needs` sat on a different job from the one running `--merge`, as long as the `--merge` line appears later in the file. It does not parse the job graph, so it only loosely proves the merge job needs all four parts. (root/scripts/quality/test/coverage-ratchet.test.mjs:105) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | f5: The `coverage-part` job checks out with `fetch-depth: 0` (full history) four times. The `--part` command appears to need only the working tree. (root/.github/workflows/workflow-tests.yml:199) | minor | ยังเปิดอยู่ | claude-opus |
