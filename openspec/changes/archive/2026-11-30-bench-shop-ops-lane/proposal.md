# Change: lab มี lane ใหม่ shop-ops-modules ที่มีสองโมดูลอิสระ quality lane ที่ประกาศ paths และกฎ JSDoc ของโปรเจกต์ที่มักทำให้ต้องซ่อม และ lane คู่ shop-ops-modules-parallel ที่เปิด execution.parallelSharedWorkspace ผ่านฟิลด์ foundation_overrides ของ matrix เพื่อวัดงาน TTVO ในเส้นทางที่ lane เดิมไม่เข้า

- **Change:** `bench-shop-ops-lane` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

lab: lane shop-ops-modules และ foundation_overrides ต่อ scenario (repository-only)

## เหตุผล

[Data] A/B 7991a26c→145a2e28 สรุปไม่ได้ เพราะ lane เดิมผ่าน Prove รอบแรก ไม่มี lane ที่ประกาศ paths และไม่มีหลาย task อิสระ งาน TTVO จึงไม่ถูกใช้ ผู้ใช้ให้วัดบน lane ที่เข้าเส้นทางเหล่านี้

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ lane ที่เข้าเส้นทางซ่อม lane paths และ task ขนาน เพื่อ วัดผลงาน TTVO ได้ Requirement: shop-ops-lane, foundation-overrides.

## เกณฑ์ความสำเร็จ

- seed ไม่ผ่าน oracle และคำตอบอ้างอิงผ่านครบ
- lane เดิมไม่เปลี่ยน

## ขอบเขต

- **อยู่ในขอบเขต (`packet-benchmarks`):** task 48-shop-ops-modules seed และ oracle; สอง scenario ใน matrix; lab merge foundation_overrides
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยน lane เดิม
- ไม่ติดตั้งให้ consumer

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

lab: lane shop-ops-modules และ foundation_overrides ต่อ scenario (repository-only)

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/tests/bench/tasks/48-shop-ops-modules/seed/package.json`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/CONTRIBUTING.md`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/SPEC.md`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/src/pricing/catalog.js`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/src/pricing/index.js`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/src/shipping/index.js`, … +13 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| shop-ops-lane | คำตอบผ่าน | success | T001 | test: `.claude/tests/bench/tasks/48-shop-ops-modules/seed/src/pricing/catalog.js`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/src/pricing/index.js`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/src/shipping/index.js`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/test/pricing/pricing.test.js`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/test/shipping/shipping.test.js`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/scripts/doc-check.mjs`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/quality/foundation-quality.json`, `.claude/tests/bench/tasks/48-shop-ops-modules/oracle/run.sh`, `.claude/tests/bench/tasks/48-shop-ops-modules/oracle/check.mjs`, `.claude/tests/bench/config/openspec-native-matrix.json`, `.claude/tests/bench/openspec-native/lab.mjs`, `.claude/tests/bench/tests/openspec-native-shop-ops.test.mjs`, `.claude/tests/bench/tests/openspec-native-matrix.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | seed ล้ม | failure | T001 |  |  |
| foundation-overrides | merge | success | T001 | test: `.claude/tests/bench/tasks/48-shop-ops-modules/seed/src/pricing/catalog.js`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/src/pricing/index.js`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/src/shipping/index.js`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/test/pricing/pricing.test.js`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/test/shipping/shipping.test.js`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/scripts/doc-check.mjs`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/quality/foundation-quality.json`, `.claude/tests/bench/tasks/48-shop-ops-modules/oracle/run.sh`, `.claude/tests/bench/tasks/48-shop-ops-modules/oracle/check.mjs`, `.claude/tests/bench/config/openspec-native-matrix.json`, `.claude/tests/bench/openspec-native/lab.mjs`, `.claude/tests/bench/tests/openspec-native-shop-ops.test.mjs`, `.claude/tests/bench/tests/openspec-native-matrix.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | ไม่มี override | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (4).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | shop-ops-lane |  |  |
| failure-path | covered | foundation-overrides |  |  |
| non-goals | covered | shop-ops-lane |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (1); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for shop-ops-lane, foundation-overrides.

## Appendix: Amendment history

- Revision 1 (2026-11-30): The 48-shop-ops-modules seed and oracle were written before the sandbox was created, so they belong to its base and are unchanged by this change; they leave the task's paths.
- Revision 2 (2026-11-30): The 48-shop-ops-modules seed and oracle were written before the sandbox was created, so they belong to its base and are unchanged by this change; they leave the task's paths; the oracle wrapper is shortened to avoid duplicating other oracles.
- Revision 3 (2026-11-30): The 48-shop-ops-modules seed and oracle were written before the sandbox was created, so they belong to its base and are unchanged by this change; they leave the task's paths; the oracle wrapper is shortened to avoid duplicating other oracles.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: The override tests call applyFoundationOverrides directly and check the matrix field. Nothing exercises the foundationOverrides pass-through in prepareLabProject or runScenarioLab, so dropping `foundationOverrides: scenario.foundation_overrides` in lab.mjs would still leave every test passing. (root/.claude/tests/bench/tests/openspec-native-shop-ops.test.mjs:63) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f2: applyFoundationOverrides only checks `typeof overrides === "object"`. An array passed as the whole override would write numeric index keys into foundation.json instead of being rejected. No current scenario does this. (root/.claude/tests/bench/openspec-native/lab.mjs:176) | minor | แก้แล้วในรอบ 2 | claude-opus |
