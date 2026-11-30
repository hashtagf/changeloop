# แผนพัฒนา: Agent เร็วขึ้นและแม่นยำขึ้น (Time to Verified Outcome) — 2026-11-30

**สถานะ (2026-11-30 เช้า):** ดำเนินการแล้ว ดู § 0 ผลการดำเนินการ ตัวเลขเป้าหมายทั้งหมดยังเป็นเป้าทดลอง
ไม่ใช่ผลวัด แหล่งที่มาของโค้ดอ้างอิง ณ `085f28dd` (main, 2026-11-30)

**ที่มา:** งานวิจัยภายในเรื่อง Harness Engineering (12 ด้าน) เทียบกับสิ่งที่ Change Loop
มีอยู่แล้ว แผนนี้เลือกเฉพาะช่องว่างจริง ไม่สร้างของซ้ำกับระบบเดิม

## 0. ผลการดำเนินการ

ทุก change ผ่าน Change → Build → Prove (AI review + quality gate) → Land (full gate) และอยู่ใน main
เป็น diff ที่ยังไม่ commit

| # | Change | สถานะ | หมายเหตุ |
|---|---|---|---|
| 1 | `ttvo-phase-breakdown` | archived | เพิ่ม TTVO ใน `outcomes` ด้วย |
| 2 | `pi-host-telemetry-import` | archived | duration ของ tool นับแบบไม่ซ้อน (จากผลลัพธ์ก่อนหน้า) |
| 3 | `harness-ab-eval-protocol` | archived | paid A/B `7991a26c` vs `145a2e28` (80 run, US$30.43): wall 0.98, tokens 0.90, cost 0.97 — inconclusive ทุกตัว ดู [รายงาน](ab-ttvo-7991a26c-145a2e28-2026-11-30.md) |
| 4 | `failure-digest-in-repair` | archived | secret rules ย้ายไป `core/secret-lines.mjs`; ช่องที่ REPAIR แบบ evidence-collection ไม่แนบ digest แก้แล้วใน `failure-digest-runtime-repair` (die() ทิ้ง details เมื่อ error ไม่มี owner) |
| 5 | `lane-input-reuse` | archived | เดิมคือ `digest-based-test-reuse` (impact high) ซึ่ง abandon ตามที่ผู้ใช้ตัดสิน เพราะ high บังคับ CRAP แต่ repo นี้ไม่มี CRAP lane และ waive รายบรรทัดไม่ได้ จึงเริ่มใหม่ที่ impact medium; reuse เฉพาะ lane exit-code ที่ประกาศ `paths` และผ่านแบบ full (ไม่ใช่ระดับไฟล์ test) |
| 6 | `flaky-test-classification` | archived | เกณฑ์เปลี่ยนเป็น "ล้มบน workspace ที่เคยผ่าน" แทน closure ของ diff |
| 7 | `related-files-context` | archived | import graph ข้าม `.claude/` จึงใช้ได้กับโค้ด consumer ไม่ใช่โค้ด harness ใน repo นี้ |
| 8 | `cloop-context-query` | archived | คำสั่งใหม่ `context` (public surface 74 → 75) |
| 9 | `model-tier-outcomes-escalation` | archived | |
| 10 | `parallel-wave-measurement` | archived | ทำเฉพาะส่วนวัดผล: `outcomes` มี `buildParallelism` ต่อ change และ proposal `parallelism`; ใน repo นี้ 62 จาก 131 change มีรอบที่ task พร้อม 2+ ตัวแต่ทำทีละตัว; ยังไม่วัดเวลาที่ประหยัดได้เทียบ token ส่วนเพิ่ม เพราะยังไม่เคย dispatch แบบขนานจริง |
| 11 | `area-repair-memory` | archived | |
| 12 | `harness-improvement-proposals` | archived | อยู่ใน `cloop outcomes` (ไม่เพิ่ม flag ให้ `feedback`) |

`cloop outcomes` บน repo นี้ (128 change ที่วัด TTVO ได้) เสนอ: first-proof pass 0.67 (< 0.7),
between-commands เกิน 60% ใน 71 change (median 0.67), Prove เกิน 40% ใน 30 change; median TTVO 13.6 นาที

## 1. หลักที่แผนนี้ต้องเคารพ

- ตัวชี้วัดหลักคือ **Time to Verified Outcome (TTVO)**: เวลาตั้งแต่ `change start` ถึง
  `proven` และถึง `archived` ไม่ใช่เวลาเขียนโค้ด
- ทุก change ต้องไม่เพิ่มการรอ ไม่เพิ่มจุดหยุดถามผู้ใช้ และไม่ลดมาตรฐานหลักฐาน
  (หลักการ owner ใน `AGENTS.md`)
- ค่าที่วัดไม่ได้เป็น `null`/`unavailable` ห้ามแปลงเป็น 0 หรือ pass
- การ reuse ผลตรวจต้องผูกกับ digest ของ input เสมอ วิเคราะห์ไม่ได้ให้ขยายขอบเขตการตรวจ
- เคลมว่าเร็วขึ้นต้องเทียบก่อน/หลังบน lane เดียวกัน ระบุจำนวนรอบ (ดู change 3)

## 2. สิ่งที่มีอยู่แล้ว (ไม่ทำซ้ำ)

| ด้าน | มีแล้ว | ที่อยู่ |
|---|---|---|
| Spec / Deterministic / Verification | OpenSpec packet, receipt, gate | `runtime/workflow`, `runtime/evidence` |
| Execution mode ตามความเสี่ยง | lane `rapid` / `standard` | change proposal ("Lane: …") |
| Affected tests | Prove รันเฉพาะ lane ที่กระทบ, full ครั้งเดียวก่อน Land | `quality-runtime.mjs` (`notAffectedLane`), `affected-prove-full-land` |
| Model tier | `fast/standard/deep`, `models.routing` | `agent-planning.mjs` `defaultTaskModelTier`, `telemetry-runtime.mjs` `recommendedPhaseModelTier` |
| Telemetry | command spans (`stageSpans`), scheduler events, host import `generic/codex/cursor/otel/claude` | `command-telemetry.mjs`, `metrics-runtime.mjs`, `telemetry-runtime.mjs` |
| Outcomes | first-proof cause, review repair rounds, cohort | `outcomes-runtime.mjs`, `outcomes-comparison.mjs` |
| Lessons | blocker/review code ที่เกิดซ้ำ ≥3 changes → check ที่ enforce | `lessons-runtime.mjs`, `openspec/lessons.md` |
| Runner parsing | pytest, cargo, maven, phpunit, dotnet, dart, swift, exunit, rspec, minitest, go, JUnit XML; node/jest ใน watched exec | `runner-summaries.mjs`, `watched-exec.mjs` |
| Import graph | หลายภาษา, resolver, alias | `quality/import-graph.mjs` |
| Paid lab | 31 lanes, scorecard, `time-gate compare` | `.claude/tests/bench/openspec-native/` |

**พื้นฐานที่เพิ่งเสร็จ:** `baseline-from-change-workspace` (`085f28dd`) — baseline ใน change
ใช้เฉพาะผลวัดของ workspace นั้น change 5 ใช้หลักเดียวกัน

## 3. ภาพรวม: 12 changes ใน 5 ระลอก

| # | Change id | ระลอก | Priority | พึ่ง | Lane คาด |
|---|---|---|---|---|---|
| 1 | `ttvo-phase-breakdown` | 0 วัดผล | P0 | — | standard |
| 2 | `pi-host-telemetry-import` | 0 วัดผล | P0 | — | standard |
| 3 | `harness-ab-eval-protocol` | 0 วัดผล | P0 | 1 | standard (repo-only) |
| 4 | `failure-digest-in-repair` | 1 ตรวจเร็ว | P0 | — | standard |
| 5 | `digest-based-test-reuse` | 1 ตรวจเร็ว | P0 | 1 | standard (high risk) |
| 6 | `flaky-test-classification` | 1 ตรวจเร็ว | P1 | 4 | standard |
| 7 | `related-files-context` | 2 context | P1 | — | standard |
| 8 | `cloop-context-query` | 2 context | P1 | 7 | standard |
| 9 | `model-tier-outcomes-escalation` | 3 execution | P1 | 1 | standard |
| 10 | `parallel-wave-measurement` | 3 execution | P2 (มีเงื่อนไข) | 1, 3 | rapid/standard |
| 11 | `area-repair-memory` | 4 learning | P2 | 4 | standard |
| 12 | `harness-improvement-proposals` | 4 learning | P2 | 1, 3, 11 | standard |

ลำดับ: ระลอก 0 ก่อนเสมอ เพราะทุกระลอกหลังต้องมี baseline TTVO
change ที่ไม่มีลูกศรพึ่งกันทำขนานได้: (1, 2, 4, 7) เริ่มพร้อมกันได้

```text
1 ─┬─> 3 ─┬─> 10
   ├─> 5  └─> 12
   └─> 9       ^
2              |
4 ─┬─> 6       |
   └─> 11 ─────┘
7 ───> 8
```

---

## ระลอก 0 — วัดก่อน optimize

### Change 1 — `ttvo-phase-breakdown`

**ปัญหา:** `lifecycleStageMetrics` รวมเวลาเป็นราย harness stage แต่ไม่ตอบว่าเวลาทั้งหมด
ของ change หนึ่งหายไปกับอะไร ไม่มีตัวเลข TTVO ต่อ change และไม่แยกเวลาของ harness
ออกจากเวลาของ agent, test และการรอผู้ใช้

**ผลที่ผู้ใช้เห็น:** `cloop metrics <change>` และ `cloop outcomes` แสดง
`timeToProvenMs`, `timeToArchivedMs` และ breakdown ต่อหมวด พร้อมหมวดที่ใช้เวลามากสุด

**ขอบเขต**
- หมวดเวลา (คงที่, จัดจาก span ที่มีอยู่): `agreement` (change start → approval),
  `user-wait` (ASK_USER → คำตอบถัดไป), `build-agent` (ช่วงระหว่าง EDIT/REPAIR envelope
  กับ advance ถัดไป), `harness` (เวลา command ที่ไม่ใช่ provider), `verification`
  (provider/test run), `review`, `repair` (REPAIR → advance ถัดไป), `land`
- นับจาก operation log และ `stageSpans` ที่มีอยู่ ไม่เพิ่ม hook ใหม่ใน hot path
- ช่วงที่ไม่มีข้อมูลเป็น `unattributed` แสดงเป็นเวลา ไม่กลืนเข้าหมวดอื่น
- รายการ top-3 ของ provider ที่ช้าที่สุดต่อ change

**นอกขอบเขต:** แยกเวลาในตัว agent (อ่านไฟล์/คิด/แก้) ซึ่งเป็นของ change 2;
dashboard UI ใหม่

**การออกแบบ**
- โมดูลใหม่ `runtime/observability/ttvo-breakdown.mjs` เป็นฟังก์ชันบริสุทธิ์รับ operation
  rows คืน `{ startedAt, provenAt, archivedAt, totals, categories, unattributedMs }`
- ผูกเข้ากับ `createMetricsRuntime` และ `createOutcomesRuntime` เท่านั้น
- ช่วงเวลาซ้อนกัน (provider ขนาน) นับ wall-clock ไม่ใช่ผลรวม CPU

**Requirements / scenarios**
- change ที่ archived แล้วได้ `timeToArchivedMs` = archive time − start time
- change ที่ยังไม่ proven ได้ `timeToProvenMs: null`
- span provider สองตัวที่ซ้อนกัน 10 วินาทีนับ `verification` เป็น 10 วินาที ไม่ใช่ 20
- operation log ที่ขาดช่วงแสดงเป็น `unattributedMs > 0` ไม่ใช่กระจายลงหมวดอื่น
- ทดสอบที่ fail บนโค้ดเดิม: fixture operation log → คาด breakdown (ฟิลด์ยังไม่มี)

**ไฟล์คาด:** `observability/ttvo-breakdown.mjs` (ใหม่), `metrics-runtime.mjs`,
`outcomes-runtime.mjs`, `.claude/harness/tests/ttvo-breakdown.test.mjs`,
`.claude/harness/README.md` (operator surface), feature map แถว "Status, history, and diagnosis"

**Contract:** เพิ่มฟิลด์ใน output JSON ของ `metrics`/`outcomes` (additive) ตรวจว่าต้องขยับ
protocol pin หรือไม่ใน `protocol.json`

**วัดผล:** ใช้ได้กับ `.foundation/runtime` ของ repo นี้ (~120 changes) ทันที
ได้ baseline TTVO ของ changes ล่าสุดเป็น output แรก

**ความเสี่ยง:** log เก่าไม่มีบาง span → แสดง unattributed; rollback คือถอดฟิลด์

---

### Change 2 — `pi-host-telemetry-import`

**ปัญหา:** `TELEMETRY_IMPORT_FORMATS` รองรับ `generic, codex, cursor, otel, claude`
แต่ไม่มี Pi ซึ่งเป็น host หลักที่ใช้อยู่ ทำให้ไม่รู้ token, model latency และเวลาเรียก tool
ของ agent ฝั่ง Pi ส่วน `usageAvailability` จะรายงาน unavailable

**ผลที่ผู้ใช้เห็น:** ใน Pi session, `cloop metrics <change>` แสดง token, จำนวน model
request, เวลา tool แยกชนิด (read/grep/edit/bash/test) และสัดส่วน `context-discovery`
(read/search ก่อน edit แรกของแต่ละรอบ)

**ขอบเขต**
- รูปแบบ import `pi` อ่าน session log ของ Pi แบบ cursor (offset + identity เหมือน
  `syncClaudeTelemetrySource`) ผูกกับ change ผ่าน session id ที่ phase context บันทึกไว้
- จัดหมวด tool call: `discovery` (read, rg/grep/find, ls), `edit` (edit/write),
  `execution` (bash ที่ไม่ใช่ test), `test` (คำสั่งที่ตรง lane command), `harness` (`cloop …`)
- ใช้ `hostToolProfile` เดิมเป็นที่รวมผล

**นอกขอบเขต:** ส่ง telemetry ออกนอกเครื่อง; OTel exporter

**การออกแบบ**
- ตรวจ format ของ Pi session file จาก docs ของ Pi ก่อน (`docs/sdk.md`/session format) อ่าน
  แบบ read-only และทนต่อแถวที่ไม่รู้จัก
- ไม่เก็บเนื้อหา prompt/ผลลัพธ์ เก็บเฉพาะชนิด tool, เวลา, token, model id
  (redaction เหมือน `sanitizedCommandArgs`)

**Requirements / scenarios**
- fixture Pi session 1 ไฟล์ → token และ tool profile ตรงค่าที่คาด
- import ซ้ำด้วย cursor เดิมไม่นับซ้ำ (`assertUniqueTelemetryRequest`)
- แถวที่ parse ไม่ได้ถูกข้ามและนับใน `skippedRows` ไม่ทำให้ import ล้ม
- ไม่มีข้อความ prompt อยู่ใน telemetry ที่บันทึก (test ตรวจ string ใน fixture)

**ไฟล์คาด:** `telemetry-runtime.mjs` (เพิ่ม format), `observability/pi-telemetry-source.mjs`
(ใหม่), pi-extensions ส่วนที่ส่ง session id ตอน phase เริ่ม (ถ้ายังไม่ส่ง),
`.claude/harness/EVIDENCE.md`/README ส่วน telemetry

**Contract:** เพิ่มค่าใน enum import format → protocol pin + upgrade coverage

**ความเสี่ยง:** format ของ Pi เปลี่ยนตามเวอร์ชัน → ผูก parser กับ version field และรายงาน
`unavailable` เมื่อไม่รู้จัก

---

### Change 3 — `harness-ab-eval-protocol` (repository-only)

**ปัญหา:** lab มี 31 lanes และ `time-gate compare` แต่ smoke ล่าสุดทุกรอบเป็น n=1 และผล
"within noise" (เช่น v3.7.11 −7% time) จึงตัดสินไม่ได้ว่า change ด้านความเร็วช่วยจริงไหม

**ผลที่ผู้ใช้ (maintainer) เห็น:** คำสั่ง `npm run bench:openspec-native:ab -- --base <commit>
--candidate <commit> --lanes <set> --runs N` ได้รายงานเปรียบเทียบ TTVO, first-pass,
repair rounds, token, cost พร้อมช่วงความเชื่อมั่นและคำตัดสิน `improved / regressed /
inconclusive`

**ขอบเขต**
- กำหนดชุด lane มาตรฐานสำหรับ A/B ความเร็ว (เช่น 8 lanes ที่ครอบ bugfix, feature, api,
  ui, refactor, multi-repo) จาก lanes ที่มีอยู่ ไม่สร้าง lane ใหม่
- สลับลำดับ A/B ต่อรอบ (interleave) ลด drift ของ model/เครือข่าย
- ใช้ breakdown ของ change 1 ในรายงาน เพื่อบอกว่าเวลาลดที่หมวดไหน
- คำตัดสินใช้ median + bootstrap CI; n < 3 ต่อ arm ได้ `inconclusive` เสมอ

**นอกขอบเขต:** การรัน paid จริง (ต้องได้รับอนุญาตงบแยกทุกครั้ง); dataset 100–200 งาน
จาก production

**Requirements / scenarios**
- results fixture n=1 → `inconclusive`
- fixture n=5 ที่ candidate ช้ากว่าชัด → `regressed`
- arm ที่ oracle fail ไม่ถูกนับเป็นเร็วขึ้น (เวลาของงานที่ไม่สำเร็จไม่เข้า median)

**ไฟล์คาด:** `.claude/tests/bench/openspec-native/ab.mjs` (ใหม่), `aggregate.mjs`,
`time-gate.mjs` (reuse), bench README, `package.json` scripts

**Contract:** repo-only ห้ามเข้า `install.sh MANAGED`

**ความเสี่ยง:** ค่าใช้จ่าย paid สูงเมื่อ n มาก → ตัวคำนวณประมาณงบก่อนรัน, ต้องมี
`--budget-usd` ที่บังคับ

---

## ระลอก 1 — ตรวจสอบเร็วขึ้นโดยมาตรฐานเท่าเดิม

### Change 4 — `failure-digest-in-repair`

**ปัญหา:** `evidenceFailureFindings` ส่งให้ agent แค่ `rootCause`/`message` จาก
`failure.reason` agent ต้องไปเปิด log ยาวเองเพื่อหาว่า test ไหน fail ที่บรรทัดไหน
เสีย token และรอบ repair

**ผลที่ผู้ใช้เห็น:** REPAIR envelope มี `failures[]` ที่อ่านแล้วแก้ได้ทันที: ชื่อ test,
`file:line`, assertion, expected/actual (ตัดความยาว), stack frame ที่อยู่ใน workspace
เท่านั้น และ `logPath` ของ log เต็ม

**ขอบเขต**
- parser ร่วม: ใช้ `parseLanguageRunnerSummary`, `parseJUnitXmlOutput` เดิม และเพิ่ม
  ตัวแยกรายละเอียดต่อ test สำหรับ node test (TAP), jest/vitest, pytest, go test เป็นชุดแรก
- จำกัด: สูงสุด 10 failures, 2 KB ต่อ failure, 16 KB รวม; ที่เกินบอกจำนวนที่ตัดไป
- parse ไม่ได้ → ส่ง tail 60 บรรทัดสุดท้าย + `logPath` (ไม่ซ่อนข้อมูล)
- ใช้กับ build/lint/type error ด้วย (`file:line: message` รูปแบบมาตรฐาน)

**นอกขอบเขต:** สรุปด้วย LLM; การเปลี่ยน verdict ของ gate

**การออกแบบ**
- โมดูลใหม่ `runtime/evidence/failure-digest.mjs` รับ `{ output, exitCode, runner, workspace }`
  คืน digest; เรียกตอนสร้าง receipt ที่ fail และเก็บใน receipt เป็นฟิลด์ใหม่ที่เครื่องเป็นเจ้าของ
- `repair-stops.mjs` แนบ digest เข้า finding; `advance-envelope.mjs` แสดงในส่วน REPAIR
- path ใน stack แปลงเป็น path สัมพัทธ์ workspace; frame ใน `node_modules`/stdlib ถูกตัด

**Requirements / scenarios**
- output jest ที่มี 2 test fail → digest 2 รายการ มี file:line ถูกต้อง
- output ที่ไม่รู้จัก → `kind: "tail"` + logPath
- output 1 MB → digest ≤ 16 KB และ `truncated` > 0
- secret ใน output ถูก redact ก่อนเข้า digest (ใช้ `secret-scan.mjs`)
- ทดสอบที่ fail บนโค้ดเดิม: REPAIR envelope ไม่มี `failures[].location`

**ไฟล์คาด:** `evidence/failure-digest.mjs` (ใหม่), `runner-summaries.mjs`, `watched-exec.mjs`
(ส่ง tail ที่เก็บไว้แล้ว 64 KB), `proof-execution/repair-stops.mjs`, `advance-envelope.mjs`,
`EVIDENCE.md`, `lifecycle/prove.md`

**Contract:** receipt/envelope ฟิลด์ใหม่ → protocol pin, upgrade test ที่ receipt เก่าไม่มีฟิลด์

**วัดผล:** repair rounds ต่อ change และ token ช่วง REPAIR (change 1/2) บน A/B (change 3)

**ความเสี่ยง:** digest ผิดทำให้ agent หลงทาง → มี `logPath` เสมอ และไม่ใช้ digest ตัดสิน gate

---

### Change 5 — `digest-based-test-reuse`

**ปัญหา:** Prove ข้าม lane ที่ไม่กระทบ (`notAffectedLane`) แล้ว แต่ lane ที่กระทบจะรันทั้ง lane
ทุกรอบ repair แม้ไฟล์ test ส่วนใหญ่ใน lane ไม่ได้เกี่ยวกับสิ่งที่แก้ในรอบนั้น
และ full suite ก่อน Land รันใหม่ทั้งหมดแม้ผลรอบก่อนผูกกับ input เดียวกัน

**ผลที่ผู้ใช้เห็น:** รอบ repair รันเฉพาะไฟล์ test ที่ input เปลี่ยนตั้งแต่ผลผ่านล่าสุด
receipt ระบุ `reused: N, executed: M` และ digest ที่ใช้ตัดสิน

**ขอบเขต**
- input digest ต่อไฟล์ test = hash ของ: ไฟล์ test, closure ของ import ใน `importGraph`,
  lockfile, config ของ runner, toolchain version, env ที่ lane ประกาศ
- reuse เฉพาะผล **pass** ที่ digest ตรงทุกส่วน; ผล fail ไม่ reuse
- เงื่อนไขที่ต้องรันเต็ม lane: ภาษาที่ import graph ไม่รองรับ, มี dynamic import ที่ resolve
  ไม่ได้, ไฟล์ config/fixture ที่ไม่อยู่ใน graph เปลี่ยน, lane ไม่รองรับการระบุไฟล์ test
- full suite ก่อน Land: reuse ได้ต่อเมื่อ digest **ของทั้ง workspace** ตรงกับรอบที่ผ่าน
  (ไม่ reuse รายไฟล์ในขั้นนี้)
- เก็บที่ `.foundation/cache/test-results/<repo>/<digest>.json` (machine-owned)

**นอกขอบเขต:** remote cache ข้ามเครื่อง; cache ของ build artifact

**การออกแบบ**
- ใช้หลัก "ผลวัดต้องมาจาก workspace นี้" เดียวกับ `baseline-from-change-workspace`
- runner ต้องรับรายการไฟล์ test ได้: ประกาศใน `toolchain-packs.json` ต่อ toolchain
  (`fileArgs: true`); ไม่มีประกาศ → รันเต็ม lane
- receipt บันทึก `assurance: "reused"` ต่อไฟล์ พร้อม digest และ receipt ต้นทาง
- ตัวเลือก config `quality.testReuse: off` สำหรับปิด

**Requirements / scenarios**
- แก้ไฟล์ A ที่ test X import → รัน X, reuse Y ที่ไม่ import A
- แก้ `package.json`/lockfile → รันทั้ง lane
- ผล fail รอบก่อน → รอบนี้รัน test นั้นเสมอ
- resolve import ไม่ได้ → รันทั้ง lane และบอกเหตุผล
- Land: workspace digest ต่างแม้ไฟล์เดียว → full suite รันจริง
- ทดสอบที่ fail บนโค้ดเดิม: รอบ repair ที่สองรันจำนวนไฟล์ test เท่ารอบแรก

**ไฟล์คาด:** `quality/test-reuse.mjs` (ใหม่), `quality-runtime.mjs`, `import-graph.mjs`
(export closure), `toolchain-packs.json`, `receipt-validity.mjs`, `CONSUMER-QUALITY.md`

**Contract:** ฟิลด์ receipt ใหม่และ config ใหม่ → protocol pin, upgrade coverage, docs EN/TH

**วัดผล:** เวลา `verification` ต่อรอบ repair, cache hit rate, และ escaped defect บน A/B
(oracle ของ lab ต้องไม่ตก)

**ความเสี่ยง (สูงสุดในแผน):** reuse ผิดคือหลักฐานปลอม → reuse เฉพาะ pass, digest ครอบ
config/env, fallback รันเต็ม, full suite ก่อน Land ยังรันจริงเมื่อมีอะไรเปลี่ยน, และ
ทดสอบแบบ mutation ว่าแก้ไฟล์ใน closure แล้วต้องรันจริง

---

### Change 6 — `flaky-test-classification`

**ปัญหา:** ไม่มีการแยก test ที่ fail แบบสุ่มออกจาก defect จริง agent อาจเสียรอบ repair
กับ test ที่ไม่เกี่ยวกับงาน หรือรันซ้ำเองแบบไม่มีหลักฐาน

**ผลที่ผู้ใช้เห็น:** เมื่อ test ที่ไม่อยู่ใน closure ของไฟล์ที่ change แตะ fail ระบบรันเฉพาะ
test นั้นซ้ำหนึ่งครั้งในตัว ถ้าผ่านจะได้ finding `flaky` ที่ระบุทั้งสองผล ไม่ส่งเป็น REPAIR
ของ product แต่ยังแสดงก่อน Land

**ขอบเขต**
- rerun ครั้งเดียว เฉพาะ test ที่ fail, เฉพาะเมื่อ test นั้นไม่ได้อยู่ใน closure ของ diff
  (ใช้ graph จาก change 5; ไม่มี graph → ไม่ classify, ถือเป็น fail ปกติ)
- test ใน closure ของ diff ที่ fail แล้วผ่าน → ยังเป็น REPAIR (อาจเป็น race ที่ change สร้าง)
- บันทึกประวัติ flaky ต่อ test; flaky ซ้ำใน ≥3 changes → เข้า lessons (`lessons-runtime`)
- receipt เก็บทั้งสองผล ไม่แทนผลแรก

**นอกขอบเขต:** quarantine อัตโนมัติ (ต้องเป็นการตัดสินใจของผู้ใช้ผ่าน lesson)

**Requirements / scenarios**
- test นอก closure fail แล้ว rerun ผ่าน → finding flaky, gate ไม่ส่ง REPAIR product
- fail ทั้งสองครั้ง → REPAIR ปกติ พร้อม digest (change 4)
- test ใน closure fail แล้วผ่าน → REPAIR พร้อมหมายเหตุ "ไม่เสถียร อาจเกิดจาก change"
- ไม่มี import graph → ไม่ rerun

**ไฟล์คาด:** `evidence/flaky-classifier.mjs` (ใหม่), `proof-execution-steps.mjs`,
`repair-stops.mjs`, `lessons-runtime.mjs`, `EVIDENCE.md`

**Contract:** finding class ใหม่ → protocol pin

**ความเสี่ยง:** ปล่อย race จริงผ่าน → จำกัดเฉพาะนอก closure, เก็บผลทั้งคู่, แสดงก่อน Land

---

## ระลอก 2 — Context ที่ตรงงาน

### Change 7 — `related-files-context`

**ปัญหา:** `advance-envelope.mjs` สร้าง `contextFiles` จาก packet, specs, prototype และ
ไฟล์ที่ task ประกาศ แต่ไม่บอกไฟล์ที่เกี่ยวข้องทางโค้ด (ผู้เรียก, ผู้ถูกเรียก, test ที่ครอบ)
agent จึงต้องค้นเองทุกรอบ

**ผลที่ผู้ใช้เห็น:** EDIT/REPAIR envelope มี `relatedFiles[]` สูงสุด 12 ไฟล์ แต่ละไฟล์มี
`reason` (`imports-target`, `imported-by-target`, `covering-test`, `same-requirement`)
และ `symbols` ระดับ top-level ที่เกี่ยวข้อง

**ขอบเขต**
- จัดอันดับ: covering test > ผู้ import โดยตรง > ไฟล์ที่ target import > ไฟล์ที่ requirement เดียวกันแตะ
- symbol index แบบเบา: export/function/class ระดับบนด้วย regex ต่อภาษาที่ `languageOf` รองรับ
  (ไม่เพิ่ม dependency, ไม่ใช้ embedding)
- cache index ตาม file hash ใน `.foundation/cache/context-map.json` สร้างแบบ incremental
- งบเวลา: สร้าง index ต้อง < 2 วินาทีสำหรับ repo ขนาด repo นี้ เกินงบ → ส่ง envelope โดย
  ไม่มี `relatedFiles` และบันทึก `contextMap: "skipped-budget"` (ห้ามทำให้ advance ช้า)

**นอกขอบเขต:** vector search, LSP integration (ทำต่อได้ภายหลังถ้า change 1/2 ชี้ว่า discovery
ยังเป็นคอขวด)

**Requirements / scenarios**
- task แก้ `a.mjs` ที่ `b.test.mjs` import → `b.test.mjs` อยู่อันดับแรก reason `covering-test`
- ไฟล์ที่ไม่มีใน graph → `relatedFiles: []` ไม่ error
- index เกินงบ → envelope ส่งได้ตามปกติพร้อม flag
- `contextScope` เดิมคงรูปแบบเดิม (เพิ่มเท่านั้น)

**ไฟล์คาด:** `quality/symbol-index.mjs` (ใหม่), `workflow/context/related-files.mjs` (ใหม่),
`advance-envelope.mjs`, `advance-runtime.mjs`, `lifecycle/build.md`

**Contract:** ฟิลด์ envelope ใหม่ → protocol pin; อัปเดตสัญญา agent ว่า `relatedFiles` คือ
ไฟล์ที่ควรเปิดก่อนค้นเอง

**วัดผล:** สัดส่วน `discovery` (change 2) และจำนวน read/grep ก่อน edit แรก บน A/B

**ความเสี่ยง:** ส่งไฟล์มากเกินจนเปลือง context → cap 12 และส่งแค่ path + reason ไม่ส่งเนื้อหา

---

### Change 8 — `cloop-context-query`

**ปัญหา:** เมื่อ agent ต้องการมากกว่าที่ envelope ให้ ต้องใช้ grep ทั้ง repo; harness มี
import graph, feature map, specs อยู่แล้วแต่ไม่มีทางเรียกถามแบบเจาะจง

**ผลที่ผู้ใช้เห็น:** คำสั่ง read-only ใหม่
`cloop context <change> --symbol <name> | --dependents <path> | --tests-for <path> | --rules-for <path>`
คืน JSON สั้น: ตำแหน่ง symbol, ผู้ใช้, test ที่ครอบ, requirement/scenario ใน OpenSpec ที่ผูกกับไฟล์

**ขอบเขต**
- ใช้ index จาก change 7 และ feature map (`docs/feature-map.json` / project feature map)
- `--rules-for` คืน requirement id + scenario ที่ task binding ชี้ถึงไฟล์นั้น
- ใช้ได้ทุก phase, ไม่เขียน state

**นอกขอบเขต:** MCP server แยก (CLI เพียงพอและทุก host เรียกได้)

**Requirements / scenarios**
- `--symbol createResolver` → `quality/import-graph.mjs:198`
- `--tests-for` ไฟล์ที่ไม่มี test → `[]` พร้อม `reason: "no-covering-test"`
- รันใน Build sandbox อ่าน workspace ของ change ไม่ใช่ root

**ไฟล์คาด:** `workflow/context/context-query.mjs` (ใหม่), `commands.json`, `foundation.mjs`
(composition เท่านั้น), `.claude/harness/README.md`, skill `build` (บรรทัดเดียวชี้คำสั่ง)

**Contract:** command ใหม่ → command registry, `features` surface test, docs EN/TH

**ความเสี่ยง:** agent เรียกบ่อยจนช้า → index ใช้ cache เดียวกับ change 7

---

## ระลอก 3 — Execution

### Change 9 — `model-tier-outcomes-escalation`

**ปัญหา:** มี tier `fast/standard/deep` และ `recommendedModelTier` ต่อ phase แต่ไม่มีหลักฐานว่า
tier ที่เลือกได้ผลอย่างไร (`actualModel` บันทึกแล้วแต่ไม่ถูกนำไปเทียบกับผล) และไม่มีการยกระดับ
เมื่อ tier ต่ำทำไม่สำเร็จ

**ผลที่ผู้ใช้เห็น:**
- `cloop outcomes --by-tier` แสดงต่อ tier: first-pass rate, repair rounds, TTVO, token
- เมื่อ task ที่ tier `fast` ได้ REPAIR สองรอบติดที่ไม่มีความคืบหน้า envelope ถัดไปแนะนำ
  `standard` (และ `standard` → `deep`) พร้อมเหตุผล ไม่หยุดถามผู้ใช้

**ขอบเขต**
- ผูก `actualModel` จาก phase context row กับผล task/proof
- กติกา escalation ใช้สัญญาณ no-progress เดิมของ repair (ไม่สร้างตัวนับใหม่)
- รองรับ family แบบ OpenAI-compatible endpoint ใน `models` config เพื่อทดลอง local
  inference (เช่น DGX) — เป็นแค่ config, ไม่ใส่ endpoint ใดในค่า default

**นอกขอบเขต:** router ที่เรียก model เอง (harness แนะนำ tier, host เป็นผู้เลือก model)

**Requirements / scenarios**
- task fast ที่ repair ไม่คืบหน้า 2 รอบ → envelope `model.tier: "standard"`, `escalatedFrom: "fast"`
- task highRisk ยังไม่ลงไป fast (กติกาเดิมคงอยู่)
- outcomes ที่ไม่มี `actualModel` → นับใน `unknown` ไม่ปนกับ tier ใด

**ไฟล์คาด:** `agent-planning.mjs`, `outcomes-runtime.mjs`, `outcomes-comparison.mjs`,
`repair-stops.mjs`, `workflow-policy` config schema, `.claude/harness/README.md`

**Contract:** ฟิลด์ envelope + option ใหม่ของ `outcomes` → registry, protocol pin

**วัดผล:** first-pass และ cost per successful task ต่อ tier บน A/B (routing on vs off)

---

### Change 10 — `parallel-wave-measurement` (มีเงื่อนไข)

**เงื่อนไขเริ่ม:** ทำเมื่อ breakdown จาก change 1 แสดงว่า change ที่มีหลาย task ใช้เวลา
`build-agent` แบบเรียงกันเกิน 30% ของ TTVO ถ้าไม่ถึง ให้ปิด change นี้พร้อมเหตุผล

**ปัญหา:** `agents plan`/`agents dispatch` และ `maxParallelAgents` มีแล้ว แต่ไม่รู้ว่าเมื่อแยก
task ขนานแล้วเร็วขึ้นหรือเสีย token มากขึ้นเท่าไร (งานวิจัยของ Anthropic ชี้ว่า multi-agent ใช้ token สูง)

**ผลที่ผู้ใช้เห็น:** `cloop metrics` แสดงต่อ wave: เวลาจริง, เวลาถ้าทำเรียงกัน (ผลรวม),
speedup, token ส่วนเพิ่ม และ conflict/rework ที่เกิดจากการแยก

**ขอบเขต:** วัดและรายงานจาก `schedulerEvents` เดิม + telemetry ต่อ worker; ปรับ planner
ให้แนะนำ single-agent เมื่อ task แชร์ไฟล์/สัญลักษณ์ (ใช้ index ของ change 7)

**นอกขอบเขต:** DAG scheduler ใหม่

**ไฟล์คาด:** `metrics-runtime.mjs` (`lifecycleSchedulerMetrics`), `agent-planning.mjs`

---

## ระลอก 4 — เรียนรู้จากงานจริง

### Change 11 — `area-repair-memory`

**ปัญหา:** lessons จับเฉพาะ code ที่ซ้ำข้าม ≥3 changes ทั่วทั้ง repo ไม่จำว่า "บริเวณโค้ดนี้
เคยพังด้วยเหตุอะไร" agent ตัวถัดไปที่แตะบริเวณเดียวกันจึงทำผิดซ้ำได้

**ผลที่ผู้ใช้เห็น:** EDIT envelope ที่แตะไฟล์/โมดูลที่เคยมี repair มี `priorFailures[]`
สูงสุด 3 รายการ: change id, finding code, digest สั้นของสาเหตุ และวิธีที่แก้ผ่าน (ไฟล์ test ที่เพิ่ม)

**ขอบเขต**
- เก็บจาก change ที่ archived เท่านั้น (ผ่าน Land แล้ว = แก้จริง) ใน
  `.foundation/memory/repairs.jsonl` (machine-owned)
- key ตาม module boundary/lane ของ quality (`module-lanes-discovery`) ไม่ใช่แค่ path
- หมดอายุ: ไฟล์ที่เกี่ยวข้องถูกลบ/ย้าย หรือเกิน N changes ที่ไม่เกิดซ้ำ → ไม่แสดง
- ไม่ใช่ rule: การยกเป็นกฎยังผ่าน lessons adoption เดิม

**นอกขอบเขต:** vector memory, การเก็บเนื้อหา prompt

**Requirements / scenarios**
- change A archived หลัง REPAIR ที่ `src/pay/*` → change B ที่แตะ `src/pay/x` เห็น priorFailures ของ A
- change ที่ abandoned ไม่สร้าง memory
- ไฟล์ถูกลบแล้ว → entry ไม่แสดง

**ไฟล์คาด:** `observability/repair-memory.mjs` (ใหม่), land/archive hook ใน `land-runtime.mjs`,
`advance-envelope.mjs`

**Contract:** envelope ฟิลด์ใหม่ → protocol pin; `.foundation/memory` ต้อง survive upgrade

---

### Change 12 — `harness-improvement-proposals`

**ปัญหา:** มีข้อมูล blocker, lessons, outcomes แต่ไม่มีขั้นที่สรุปเป็น "ควรปรับ harness ตรงไหน"
พร้อมหลักฐาน และไม่มีเส้นทางพิสูจน์ว่าการปรับนั้นดีขึ้น

**ผลที่ผู้ใช้เห็น:** `cloop feedback --proposals` คืนข้อเสนอเรียงตามผลกระทบ แต่ละข้อมี:
หลักฐาน (เช่น "lane `e2e` ใช้ 41% ของ TTVO ใน 12 changes ล่าสุด"), ประเภทการปรับตามตาราง
failure → ส่วนที่ควรปรับ (context, spec, tool, verification, recovery, model routing),
และ draft เริ่มต้นสำหรับ `change start`

**ขอบเขต**
- กติกาเป็น deterministic จากข้อมูล change 1/2/4/9/11 ไม่ใช้ LLM ตัดสิน
- ข้อเสนอไม่แก้ harness เอง ต้องผ่าน change ปกติ และ (สำหรับ repo นี้) A/B ของ change 3
- หมวด failure: อ่านไฟล์มากก่อน edit → context, REPAIR เพราะเข้าใจ requirement ผิด
  (spec-drift/semantic finding) → spec, provider ช้า → verification, repair ไม่คืบหน้า → recovery,
  tier ต่ำ repair บ่อย → routing

**นอกขอบเขต:** การเปลี่ยนกฎ production อัตโนมัติ

**Requirements / scenarios**
- ข้อมูลที่ verification > 40% ของ TTVO ใน ≥5 changes → ข้อเสนอหมวด verification
- ข้อมูลไม่พอ (< 5 changes ที่มี breakdown) → `insufficient-data` ไม่เดา
- draft ที่สร้างผ่าน `change validate` ได้

**ไฟล์คาด:** `observability/improvement-proposals.mjs` (ใหม่), `feedback-runtime.mjs`,
`commands.json` (option ใหม่), `.claude/harness/README.md`

**Contract:** option ใหม่ของ `feedback` → registry, docs EN/TH

---

## 4. วิธีพิสูจน์ว่าแผนได้ผล

| Metric | แหล่ง | หลักฐานที่ต้องมี |
|---|---|---|
| TTVO (proven, archived) | change 1 | A/B n ≥ 3 ต่อ arm ต่อ lane (change 3) |
| สัดส่วนเวลา verification | change 1 | ลดลงหลัง change 5 โดย oracle pass rate ไม่ลด |
| Repair rounds ต่อ change | outcomes | ลดลงหลัง change 4 |
| Token ช่วง discovery | change 2 | ลดลงหลัง change 7/8 |
| First-pass ต่อ tier | change 9 | ไม่ลดลงเมื่อเปิด routing |
| Escaped defect | oracle ของ lab, incident | ไม่เพิ่ม |

เป้าเชิงตัวเลขจากงานวิจัย (เช่น TTVO −50%) ใช้เป็นเป้าทดลองเท่านั้น ห้ามเขียนในเอกสารสาธารณะ
จนกว่า change 3 ให้คำตัดสิน `improved`

## 5. การตัดสินใจที่รอผู้ใช้

1. เริ่มระลอก 0 และ change ที่ไม่พึ่งกัน (1, 2, 4, 7) หรือไม่
2. งบ paid สำหรับ A/B ของ change 3 (ประมาณ: 8 lanes × 2 arms × 3 runs ≈ 48 runs; ค่าเฉลี่ย
   smoke ล่าสุด ≈ US$0.38/run → ≈ US$18–20 ต่อการเปรียบเทียบหนึ่งครั้ง)
3. change 10 ทำแบบมีเงื่อนไขตามผลของ change 1 หรือไม่ทำ
