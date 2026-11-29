# Change: รอบพิสูจน์ระหว่างทางรันเฉพาะเทสต์ที่ได้รับผล และรันชุดเต็มครั้งเดียวก่อน Land

- **Change:** `affected-prove-full-land` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

รอบพิสูจน์ระหว่างทางรันเฉพาะเทสต์ที่ได้รับผล และรันชุดเต็มครั้งเดียวก่อน Land

## เหตุผล

[Data] readiness-truth รอบละ ~321 วินาที: preflight 167s (findings 17s + เทสต์ affected 120s) + Prove ชุดเต็ม 150s; review รันขนานไม่เพิ่มเวลา; ผู้ใช้เลือกทางเลือก B (คำตอบ 7f65ef74)

## User story

- **P1** ในฐานะ coding agent ฉันต้องการ รอบแก้งานหลัง review เร็ว เพื่อ ไม่รอชุดเทสต์เต็มทุกรอบ Requirement: affected-in-prove.
- **P1** ในฐานะ ผู้ใช้ ฉันต้องการ งานที่ Land ผ่านชุดเทสต์เต็มเสมอ เพื่อ การเร่งไม่ลดความปลอดภัย Requirement: full-gate-before-land.

## เกณฑ์ความสำเร็จ

- รอบ Prove ของ change ที่ไม่แตะไฟล์กลางไม่รันชุดเต็ม
- Land ไม่ apply ถ้าชุดเต็มล้ม
- ไม่รันชุดเต็มซ้ำเมื่อเนื้อหาไม่เปลี่ยน

## ขอบเขต

- **อยู่ในขอบเขต (`quality-tooling`):** quality run ใน change ใช้คำสั่ง affected ของ test lane; preflight เหลือ findings; gate ชุดเต็มก่อน Land
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยนสิ่งที่ CI รัน
- ไม่เดาคำสั่ง affected ให้โปรเจกต์ที่ไม่ประกาศ

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แตะส่วนที่ฟีเจอร์อื่นใช้ร่วม จึงต้องตรวจส่วนนั้นด้วย

- **Impact:** medium
- **Coupling:** coupled
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

test lane ที่ประกาศ affected รันเฉพาะเทสต์ที่ได้รับผลในทุกรอบ Prove และรันชุดเต็มครั้งเดียวก่อน Land รอบแก้งานจึงสั้นลง โดยไม่มีงานไหน Land โดยไม่ผ่านชุดเต็ม

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/quality/quality-lanes.mjs`, `.claude/harness/runtime/quality/quality-runtime.mjs`, `.claude/harness/runtime/quality/quality-preflight.mjs`, `.claude/harness/tests/quality-preflight.test.mjs`, `.claude/harness/tests/affected-prove-full-land.test.mjs`, `.claude/harness/runtime/composition/delivery-wiring.mjs`, … +8 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| affected-in-prove | lane ประกาศ affected | success | T001 | test: `.claude/harness/tests/quality-preflight.test.mjs`, `.claude/harness/tests/affected-prove-full-land.test.mjs` | — |
|  | preflight | success | T001 |  |  |
|  | ไม่ประกาศ affected | boundary | T001 |  |  |
|  | --full | boundary | T001 |  |  |
| full-gate-before-land | ชุดเต็มผ่าน | success | T002 | test: `.claude/harness/tests/affected-prove-full-land.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | เนื้อหาเดิม | boundary | T002 |  |  |
|  | ไม่ประกาศ affected | boundary | T002 |  |  |
|  | ชุดเต็มล้ม | failure | T002 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (8).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, configured model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | affected-in-prove |  |  |
| compatibility | covered | full-gate-before-land |  |  |
| non-goals | covered | affected-in-prove |  |  |
| input-boundary | covered | full-gate-before-land |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (1); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for affected-in-prove, full-gate-before-land.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | land-gate-silent-pass-unavailable: rememberedRun derives the gate verdict from preflightFailures(summaries), which keeps only lanes with status === "fail". When the full test lane cannot run, laneStartFailure returns status "unavailable" (quality-runtime.mjs:87-90, executable missing), and a null or empty summary also yields no failures. In both cases the gate reports status "pass", writes land-full-gate.json { hash, kind: "full-test-gate", status: "pass" } for this content, and landAfterFullGate calls land(). Concrete scenario: test lane command ["make","test"], affected ["npm","run","test:affected"], make not installed in the sandbox. Every Prove passes on the affected run, the gate is marked passed, and Land applies without the whole suite ever running. Later attempts reuse the false pass for the same content. The gate should require that each full test lane it ran reports status "pass" (or that the summary status is pass) and treat unavailable, missing, or empty results as failures. No test covers a non-pass, non-fail full lane. (root/.claude/harness/runtime/quality/quality-preflight.mjs:128) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | dead-affected-ran-nothing: affectedRanNothing (and NOTHING_RAN) no longer has any caller after the preflight stopped running the affected tests. The old guard that refused to treat a zero-suite affected run as a pass is gone, and Prove's test:affected lane now counts a selector that ran 0 suites as a passing test lane (and as compensating evidence). Either remove the dead helper or apply it to the in-Prove affected lane. (root/.claude/harness/runtime/quality/quality-preflight.mjs:64) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | runland-wiring-untested: The gate tests call landAfterFullGate directly with a fake quality `run`. Nothing exercises the runLand composition in delivery-wiring or the advance failure envelope that turns the thrown error into a REPAIR. Removing the landAfterFullGate wrapper from runLand would leave every test green. (root/.claude/harness/runtime/composition/delivery-wiring.mjs:252) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | gate-overwrites-summary: The Land gate's run({ capability: "test", full: true }) writes .foundation/quality/results/summary.json after Prove. It replaces Prove's full quality summary with a test-only summary, so `cloop quality report` and `quality debt` after the gate show only the test lane. The preflight's equivalent write happened before Prove and was overwritten by it, but this one is not. (root/.claude/harness/runtime/quality/quality-runtime.mjs:569) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | stale-compensating-comment: The comment still says a passing *full* test lane inside a change is the compensating evidence. With preferAffected, the lane run inside a change is now test:affected. (root/.claude/harness/runtime/quality/quality-runtime.mjs:506) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | dead-affected-ran-nothing: `affectedRanNothing` and `NOTHING_RAN` are still exported, but nothing calls them (a grep of .claude finds only the definition). The guard that refused to count a zero-suite affected run as a pass is gone. Prove's `test:affected` lane can now pass after a selector that ran 0 suites. Either remove the helper or apply it to the affected lane inside Prove. (root/.claude/harness/runtime/quality/quality-preflight.mjs:64) | minor | ยังเปิดอยู่ | claude-opus |
