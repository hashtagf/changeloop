# Change: Change Loop อ่าน token, ค่าใช้จ่าย, การเรียก tool และเวลาของ tool จาก session ของ Pi ได้ ทั้งแบบ telemetry import --format pi และแบบอัตโนมัติเมื่อรันใน Pi โดยไม่เก็บเนื้อหา prompt

- **Change:** `pi-host-telemetry-import` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

Change Loop นำเข้า usage และ tool call ของ Pi ได้ ทั้งแบบสั่งเองและอัตโนมัติ

## เหตุผล

[Plan] docs/reports/agent-speed-accuracy-plan-2026-11-30.md change 2: Pi เป็น host หลักแต่ telemetry รองรับแค่ Claude, Codex, Cursor, OTel งานใน Pi จึงไม่มี token หรือเวลาของ tool ให้วิเคราะห์

## User story

- **P1** ในฐานะ ผู้ดูแลที่ใช้ Pi ฉันต้องการ เห็น token และเวลาที่ agent ใช้กับ tool แต่ละแบบ เพื่อ รู้ว่า agent ใช้เวลาไปกับการค้นไฟล์ แก้ไข หรือรัน test Requirement: pi-telemetry-import, pi-telemetry-sync, pi-tool-profile.

## เกณฑ์ความสำเร็จ

- นำเข้าซ้ำไม่นับซ้ำ
- ไม่มีข้อความ prompt หรือคำสั่ง bash ใน telemetry ที่บันทึก
- host อื่นไม่เปลี่ยน

## ขอบเขต

- **อยู่ในขอบเขต (`runtime-observability`):** โมดูลใหม่ pi-telemetry-source.mjs แปลง entry ของ Pi session; format pi ใน telemetry import; telemetry sync และ Land ใช้ PI_SESSION_FILE เมื่อไม่มี Claude transcript; hostToolProfile รับ pi-session และรายงานเวลารวมต่อหมวด
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่ส่ง telemetry ออกนอกเครื่อง
- ไม่วัด latency ของ model ต่อ request

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

Change Loop นำเข้า usage และ tool call ของ Pi ได้ ทั้งแบบสั่งเองและอัตโนมัติ

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/observability/pi-telemetry-source.mjs`, `.claude/harness/runtime/observability/telemetry-runtime.mjs`, `.claude/harness/runtime/observability/telemetry.mjs`, `.claude/harness/runtime/observability/metrics-runtime.mjs`, `.claude/harness/commands.json`, `.claude/harness/tests/pi-telemetry.test.mjs`, … +4 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| pi-telemetry-import | นำเข้า | success | T001 | test: `.claude/harness/tests/pi-telemetry.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | นำเข้าซ้ำ | boundary | T001 |  |  |
|  | ไม่เก็บข้อความ | boundary | T001 |  |  |
|  | ไม่มี usage | failure | T001 |  |  |
| pi-telemetry-sync | sync ใน Pi | success | T001 | test: `.claude/harness/tests/pi-telemetry.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | ไฟล์หาย | failure | T001 |  |  |
| pi-tool-profile | เวลา tool | success | T001 | test: `.claude/harness/tests/pi-telemetry.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | ไม่มีเวลา | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (8).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | pi-telemetry-import |  |  |
| failure-path | covered | pi-telemetry-sync |  |  |
| non-goals | covered | pi-tool-profile |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for pi-telemetry-import, pi-telemetry-sync, pi-tool-profile.

## Appendix: Amendment history

- Revision 1 (2026-11-29): hostToolProfile gains durationMsByCategory; the existing exact-shape assertion in host-tool-profile.test.mjs names the new field.
- Revision 2 (2026-11-29): Moving the Pi import out of telemetry-runtime.mjs shrank that tracked large file below its lint-ratchet baseline; the ratchet requires recording the lowered baseline.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f-scope-ttvo: The diff carries TTVO work that no Pi claim covers. It adds a `ttvo` field to `metrics`, imports `ttvo-breakdown.mjs` (a file outside reviewScope.paths), and extracts `evidenceReuseSummary`/`changeTtvo`. It also adds TTVO rows to the harness README (`metrics`, `outcomes`), a ttvo-breakdown row to the tests README, the ttvo-breakdown suite in run-all.sh, and a CHANGELOG entry. None of this traces to the Pi claims. It should ship as its own change, or be added to the agreement. `ttvo-breakdown.mjs` is outside the reviewed paths, so this review did not examine it. (root/.claude/harness/runtime/observability/metrics-runtime.mjs:7) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f-sync-source-unasserted: The sync test passes `quiet: true` and checks only the `imported` counts. Nothing asserts that the non-quiet output reports `source pi-session`, nor that sync-imported events have `source: "pi-session"`. That is the THEN clause of the 'sync ใน Pi' scenario. The 'ไฟล์หาย' case calls the function directly, so it does not exercise the CLI exit code or the non-quiet message. Both are implemented in `syncHostTelemetryOperation` but untested. (root/.claude/harness/tests/pi-telemetry.test.mjs:121) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | f-duration-no-dedupe: `toolDurationByCategory` sums every call in `observed.flatMap(...)`. `toolCallProfile` de-duplicates calls by id, so `byCategory` counts each call once. If the same Pi call id appears in two event rows, its duration is counted twice while the call is counted once. Pi import generates unique per-entry request ids, so this is unlikely today. The two profiles can still disagree. (root/.claude/harness/runtime/observability/metrics-runtime.mjs:14) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 3 | f-ttvo-scope-drift: The diff adds a TTVO feature that the agreement does not mention: `changeTtvo`, a new `ttvo` field in `cloop metrics`, and `ttvo-breakdown.mjs`. It also touches `outcomes-runtime.mjs` (`timeToProvenMs` and `timeToArchivedMs` per change), a README `metrics`/`outcomes` row, a CHANGELOG entry, a `run-all.sh` entry, a tests README row, and `ttvo-breakdown.test.mjs`. A grep of the contract (proposal, design, specs, tasks) for 'ttvo' returns nothing, and the intent covers only Pi token, cost and tool telemetry. The `evidenceReuseSummary` extraction in the same file is also unrelated: it only makes room for the new line. The feature adds a new `metrics` output field and reads `proof.json` on every `cloop metrics` call. If `ttvo` threw, it would also break the `cloop metrics` path that the pi-tool-profile claims rely on. Split TTVO into its own change, or amend the contract to cover it. (root/.claude/harness/runtime/observability/metrics-runtime.mjs:301) | minor | แก้แล้วในรอบ 4 | claude-opus |
| 3 | f-sync-source-untested: The 'sync ใน Pi' scenario requires that the sync reports `source pi-session`. The test calls `syncClaudeTelemetry` with `quiet: true`, so the log line `source pi-session` is never captured or asserted. The test only checks the `imported` counts. The 'ไฟล์หาย' scenario requires `imported 0` and exit 0. The test checks `imported` at the function level only and never goes through the CLI `telemetry-sync` route. For a missing file, `piSessionFile` returns null, so the sync falls through to the Claude path, which prints 'Claude transcript unavailable; imported 0'. That output is reasonable, but nothing asserts it. (root/.claude/harness/tests/pi-telemetry.test.mjs:112) | minor | แก้แล้วในรอบ 4 | claude-opus |
| 4 | f-pi-sync-log-unasserted: The 'sync ใน Pi' scenario requires the sync to say `source pi-session`. The test calls `syncClaudeTelemetry` with `quiet: true`, so the log line from `syncHostTelemetryOperation` (`output: console`) is never produced or asserted. The 'ไฟล์หาย' case checks only `imported === 0` in-process. It never checks that a missing `PI_SESSION_FILE` falls through to the Claude path and exits 0 without a failure. This was reported in the earlier round and is still open. It is non-blocking because the code path is straightforward. (root/.claude/harness/tests/pi-telemetry.test.mjs:112) | minor | ยังเปิดอยู่ | claude-opus |
| 4 | f-pi-duration-scenario-and-parallel: The 'เวลา tool' scenario says bash running `node --test` takes 3000 ms and read takes 10 ms, giving `testRuns` 3000. The test fixture is bent to 2990, because a call's duration is measured from the previous result in the same message. The literal 3000 ms figure and the case where the calls are in separate messages are not tested. If parallel calls return results out of call order (c1 result later than c2), the `finished >= previous` guard gives the later call `durationMs: null` and leaves `previous` unchanged. That under-counts tool time without any signal, and no test covers it. The README documents the sequential model but not this null case. (root/.claude/harness/runtime/observability/pi-telemetry-source.mjs:40) | minor | ยังเปิดอยู่ | claude-opus |
