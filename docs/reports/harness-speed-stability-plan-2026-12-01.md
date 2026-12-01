# แผนทำ Change Loop ให้เร็วและเสถียรขึ้น: วัดก่อนว่าช้าที่ไหน — 2026-12-01

**สถานะ:** แผนงาน; root cause § 2.9 และนโยบาย § 7.1 ผู้ใช้อนุมัติแล้ว (2026-12-01) เริ่มแก้โค้ดตาม Phase 1 ตัวเลขทั้งหมดในเอกสารนี้เป็นผลวัดจาก log จริง ไม่ใช่ค่าประมาณ
เว้นแต่จะเขียนว่า "สมมติฐาน" ไว้ อ้างอิงโค้ดที่ `2ea9dd14` (main)

**วิธีทำงาน:** แก้ตรงใน repo โดยไม่เปิด Change Loop change แต่ยังต้องทำตามกฎใน `AGENTS.md`
ได้แก่ เพิ่ม regression ที่จุดต่ำสุดที่จับบั๊กได้, รัน default gate ก่อน commit, ไม่ commit/push
จนกว่าผู้ใช้สั่ง, และห้ามลดมาตรฐานหลักฐาน (ดู § 7)

---

## 0. สรุปสั้น

1. **เวลาส่วนใหญ่ไม่ใช่เวลาทำงาน:** ใน Pi session ของ repo นี้ 84% ของ wall clock คือรอผู้ใช้
   (60%) และช่วงว่างยาว (25%) เวลาที่ทำงานจริง (model + tool) มี 77.6 ชั่วโมง หรือ 16%
2. **ในเวลาทำงานจริง model กิน 60% และ tool กิน 40%** latency ของ model โตตามขนาด context
   (7.5 วินาทีที่ context ต่ำกว่า 100k → 12.3 วินาทีที่ 700k ขึ้นไป) และ agent เรียก model 16,988 ครั้ง
3. **ฝั่ง harness ที่ช้าที่สุดคือ Prove:** `prove.execute` ใช้ 14.0 ชั่วโมง (median 100 วินาทีต่อครั้ง,
   fail 70 จาก 431 ครั้ง) ส่วน full gate ก่อน Land ใช้ median 3.5 นาที
4. **agent รัน test ซ้ำเองนอก harness เกือบเท่ากับที่ harness รัน:** run-all รายชุด, test ไฟล์เดี่ยว
   และ node test รวมกันประมาณ 5.8 ชั่วโมง แล้ว Prove ก็รันชุดเดียวกันอีกรอบ
5. **agent เสียเวลารอแบบ poll:** loop `while … sleep` รวม 3.8 ชั่วโมง (265 ครั้ง) ทั้งที่มี
   `background_bash` ซึ่งแจ้งเตือนเองเมื่องานเสร็จ
6. **ความไม่เสถียรที่เห็นใน log:** tool error 528 ครั้ง ส่วนใหญ่ไม่ใช่บั๊กของ product แต่เป็นแรงเสียดทาน
   ของ guard หรือ Land approval หรือ path ของ host (ดู § 3.4) นอกจากนี้ `build/exec` fail 21%
   และพบ `git index.lock` ชนกัน 10 ครั้ง
7. **กระบวนการทำงานซ้ำ (§ 2.8):**
   - 52% ของเวลา Prove (4.3 จาก 8.2 ชั่วโมง) อยู่ในรอบที่สองขึ้นไป; Prove ต่อ change median 2, p90 4 รอบ (ตัวเลขแก้แล้ว ดู § 2.8)
   - มี 27 รอบที่รันอย่างน้อย 30 วินาทีแล้วจบแบบไม่ผ่าน (1.4 ชั่วโมง)
   - agent สั่ง `advance` ซ้ำติดกันตั้งแต่ 3 ครั้งขึ้นไปบน input เดิม 46 ครั้ง
   - agent รันคำสั่ง test เดิมซ้ำโดยไม่ได้แก้ไฟล์ระหว่างนั้น 95 ครั้ง (1.5 ชั่วโมง)
8. **ตัววัดของ harness เองยังวัดไม่ครบ:** `outcomes.ttvoShares.user-wait` เป็น 0 ทุก change
   เวลารอผู้ใช้จึงไปปนอยู่ใน `between-commands` (85.5% ของ TTVO รวม) ทำให้สรุปจาก `outcomes` อย่างเดียวไม่ได้ว่าช้าที่ไหน

**ลำดับที่แนะนำ:**
- Phase 0: แก้ตัววัดก่อน
- Phase 1: ตัดการรอและการรันซ้ำที่เห็นชัด
- Phase 2: ลด critical path ของ test
- Phase 3: เสถียรภาพ
- Phase 4: ลด context และจำนวนรอบที่ต้องเรียก model
- Phase 5: refactor โค้ดตามแผน CRAP

---

### 0.1 ความคืบหน้า (แก้ตรงใน main, ยังไม่ commit)

| item | สถานะ | ไฟล์ |
|---|---|---|
| P0.1 สคริปต์วัด | ทำแล้ว: `sessions` และ `operations` (รวมงานซ้ำตาม § 2.8) | `scripts/quality/harness-time.mjs`, `scripts/quality/test/harness-time.test.mjs` |
| P1.1 prewarm | landed และ commit แล้ว (`736d4286`) | — |
| P1.4 cache preflight | มีอยู่แล้ว: ผลผ่านถูกจำต่อ content hash (`rememberedRun`) ไม่ต้องแก้ | — |
| P1.6 ตัวเลือก affected (R2) | ทำแล้ว: `foundation.mjs` และ `cli-router.mjs` เลือก suite ของ wiring, registry, seam, reliability และ blocking policy แทนทุก suite | `.claude/tests/affected-suite-selector.mjs` |
| P1.10 บอกชื่อ suite (R4) | ทำแล้ว: gate ที่ล้มบอก lane, เหตุผล, regression แรกๆ หรือ suite ที่ล้ม; code `quality-gate` มีอยู่แล้วสำหรับ record ใหม่ (`c5a35ce8`) | `runtime/quality/quality-runtime.mjs` |
| P1.11 timeout → รันซ้ำเดี่ยว (R6) | ทำแล้วใน `run-all.sh` (repo-only) ไม่แตะสัญญา flake ใน `prove.md` | `.claude/tests/run-all.sh` |
| P1.9 รวม lint สองชุด (R5) | ทำแล้ว: สาเหตุจริงจาก log ที่เหลือคือไฟล์ใหญ่ที่ติดตามโตขึ้น, type error ใหม่ และ entry ที่ต้อง `--tighten` (ไม่ใช่ขนาดฟังก์ชันตามที่ R5 เดา); lane `lint` รายงานผลของ ratchet ด้วย preflight จึงเห็นภายในวินาที | `scripts/quality/repository-findings.mjs` |
| P1.2, P1.3 guidance | ทำแล้ว: กฎไม่รันชุดเต็มเองและไม่ sleep-poll ใน `AGENT.md` (ยัง 298 คำ, ผู้ใช้อนุมัติร่าง) | `.claude/harness/AGENT.md` |
| P1.12 | มีอยู่แล้ว: advance ตอบ `WORKING` ตอนมี proof รันอยู่ | — |
| P1.6 ส่วนที่เหลือ | ทำแล้วแบบปรับ: Prove รัน `--affected` อยู่แล้ว (สมมติฐาน R1 ที่ว่ารันชุดเต็มตรงๆ ผิด ต้นเหตุคือ R2) จึงไม่ถอด lane test เพราะจะทำให้ Land gate หาย; เพิ่ม `--defer-cross-cutting` ให้ไฟล์ cross-cutting ที่เหลือ (`protocol.json` 18 commit/21 วัน, `tests/lib`) ไม่ขยายเต็มใน Prove | `affected-suite-selector.mjs`, `run-all.sh`, `quality/foundation-quality.json` |
| P2.1 critical path ของ default gate | ทำแล้ว: `installer-split.test.mjs` ข้ามการรัน installer smoke ซ้ำ (141 วินาที) ใน default gate และ affected; ยังตรวจใน `--full` | `scripts/quality/test/installer-split.test.mjs` |
| P0.5 สาเหตุ Prove หลายรอบ | ทำแล้ว: ตัวเลข § 2.8 เดิมนับ preflight ราย lane เป็นรอบ (p90 9 → จริง 4, ≥6 รอบ 22 → 2 change); สาเหตุหลักที่เหลือคือ suite เฉพาะ (permission allowlist, repository onboarding, standalone contracts), scope และ lint ratchet | `scripts/quality/harness-time.mjs` นับเฉพาะรอบ ≥ 30 วินาที |
| P3.5 state ค้าง | ทำแล้ว (ผู้ใช้เลือกปิด): abandon `phase-guard-invalid-mode-advisory` แบบ `--applied keep` และย้ายการ์ด 5 ใบที่ source หายเข้าถังขยะ (กู้คืนได้) | task board |
| P2.2 suite-durations | ทำแล้ว (ผู้ใช้เลือกอัปเดตตอนเตรียม release): ขั้นตอนใน `RELEASING.md` ทั้งสองเส้นทาง และ refresh ตารางจาก CI run `46564128985` (`736d4286`) | `RELEASING.md`, `.claude/tests/suite-durations.tsv` |
| ย้ายซอร์ส `.claude/` → `src/` | ทำแล้ว (`7148fe89`): ที่ติดตั้งยังเป็น `.claude/`; repo นี้ไม่ใช่โปรเจกต์ Change Loop แล้ว | — |
| P1.7 / P1.12 advance ซ้ำตอน proof กำลังรัน | ทำแล้ว: advance รอ owner ที่ยังมีชีวิต (สูงสุด 30 นาที) แล้วอ่านผลต่อ แทนการตอบ `WORKING` ให้ agent poll | `advance-runtime.mjs`, `process-lock.mjs` |
| P0.2 user-wait | ทำแล้ว: `outcomes` ไม่เคยอ่าน transcript ที่ import (ต้นเหตุ 0 ทุก change); ตอนนี้ใช้ `human-wait.mjs` ร่วมกับ `metrics` และเป็น `null` เมื่อไม่มี transcript; session เก่าไม่มี transcript เพราะ agent สั่ง `env -u PI_SESSION_FILE` | `outcomes-runtime.mjs`, `human-wait.mjs` |
| P0.3 เวลาราย provider | มีอยู่แล้ว: `metrics` มี `providers` และ `ttvo.slowestProviders`; เวลาราย lane อยู่ใน quality summary | — |
| P1.8 REPAIR รวมรอบเดียว | มีอยู่แล้ว: provider ที่ไม่พึ่งกันรันครบทุกตัว และ AI review รันขนานกับ provider; สาเหตุที่วนหลายรอบคือ R4 (แก้แล้วใน P1.10) | — |
| P0.4 ส่วนที่เหลือ | ตรวจแล้ว: `build/exec` ล้ม 74 จาก 75 ครั้งเพราะ verify ของ task ยังไม่ผ่าน (exit 1) ซึ่งเป็นปกติตอนแก้งาน; หางเวลาของ edit/write เป็นการนับเวลาของ tool อื่นในข้อความเดียวกัน | — |
| P1.5 Land approval | มีอยู่แล้ว: การปฏิเสธหลัง "land ได้เลย" เกิด 2026-11-15 ก่อน `5715d3c9` (natural Land consent); ที่เหลือเป็นคำที่ไม่ใช่การอนุมัติ Land ("ทำเลย") ตามสัญญา | — |
| P3.1 / P3.4 | ไม่เกิดแล้ว: guard เห็น phase `unknown` ครั้งสุดท้าย 2026-11-16, ชื่อ tool ผิดครั้งสุดท้าย 2026-11-12 | — |
| P3.3 git `index.lock` | ทำแล้ว: ทุกครั้งเป็น `git commit` ชนกับ `git status` ของ suite ที่รันอยู่; `run-all.sh` ตั้ง `GIT_OPTIONAL_LOCKS=0` | `src/tests/run-all.sh` |
| P3.2 shell route `cd … && git` | ทำแล้ว: Pi รันคำสั่งนี้โดยไม่ถามอนุมัติ คำแนะนำจึงเป็นแค่ noise; guard ข้ามเมื่อ `FOUNDATION_HOST=pi` (Claude Code ยังแนะนำเหมือนเดิม) | `src/hooks/shell-route-guard.mjs` |
| P3.6 flaky | แก้แล้ว: `CASE_CONCURRENT_STOCK` ล้มบน CI 2/3 รอบเพราะ calibration server เรียก python ทุก query แบบ blocking คำขอ 50 รายการคิวเกิน timeout 10s ของ oracle; จำลองได้ 14/16 ล้ม → ใช้ `node:sqlite` ใน process ผ่าน 32/32; runner เก็บ diagnostics ของ case ที่ fail แล้ว | — |
| P4.1 วัด context | ทำแล้ว (40 session, tool output 25.6 MB): output ของ harness เล็ก (`cloop advance` เฉลี่ย 1.0 KB, `cloop` อื่น 1.1 KB, รวม 5%; digest ต่อ session 1.1 KB) ส่วนใหญ่มาจาก agent อ่านและค้นเอง (bash/sed/read/search/codemode 73%) และ system prompt ของ host ~72 KB ต่อ request; จึง**ไม่ทำ P4.2** (ตัด output harness ได้ไม่คุ้ม) | `/tmp/ctx.mjs` |
| P2.3 งบเวลาต่อ suite | ไม่ทำ: timeout ที่เกิดจากเครื่องหนักถูกรันซ้ำเดี่ยวแล้ว (P1.11) และ critical path ของ default gate ลดจาก 292s เหลือประมาณ 1 นาที; งบเพิ่มอีก gate หนึ่งชั้นโดยไม่มีปัญหาที่มันจะจับเพิ่ม (§ 7.1 ข้อ 1) | — |
| P2.4 affected แม่นขึ้น | พอแล้วตอนนี้: ไฟล์กลางเลือก 11–17 suite (จาก ~300); จะปรับต่อเมื่อมีข้อมูล Land gate fail หลัง Prove ผ่าน | — |
| Phase 5 ชุดแรก | ทำแล้ว: `derived-coverage.mjs` 100% lines (มี test ตรงเป็นครั้งแรก), `human-wait.mjs` 100%, `process-lock.mjs` lines 85→98% branches 60→89%, test ของ `packagePath`; ลบ `affectedRanNothing` ที่ไม่มีใครใช้; baseline lines 92.41→92.74 ตาม CI | `ttvo-breakdown.test.mjs`, `process-lock.test.mjs` |
| วัดผล (A/B แบบเสียเงิน) | ทำแล้ว: 48 run US$15.47 ผล inconclusive (wall 1.06, cost 0.90); ตัวแปรหลักคือร่าง change ถูกตีกลับ ~1/3 ของ run | `docs/reports/ab-speed-736d4286-0c5adc29-2026-12-01.md` |
| P4.3 | เริ่มแล้ว: placeholder ของ minimal draft บอกกฎ one-case-per-scenario และ covers; ต้องวัดด้วย A/B รอบใหม่ | `semantic-draft-templates.mjs` |
| ยังเหลือ | Phase 5 ชุดถัดไป, แก้ flaky `CASE_CONCURRENT_STOCK`, วัด TTVO ก่อน/หลังจาก change จริง (ต้องวัดในโปรเจกต์ consumer หรือ lab เพราะ repo นี้ไม่ใช่โปรเจกต์ Change Loop แล้ว) | — |

## 1. แหล่งข้อมูลและข้อจำกัด

| แหล่ง | ขอบเขต | ใช้วัดอะไร |
|---|---|---|
| Pi sessions `~/.pi/agent/sessions/--Users-hashtagf-Desktop-Work-changeloop--/*.jsonl` | 40 session, 2026-11-10 ถึง 2026-12-01, 868 turn ของผู้ใช้, 17,036 tool call | แยกเวลา model / tool / รอผู้ใช้ / ว่าง, แยกเวลาตาม tool และประเภทคำสั่ง bash, ขนาด context, error |
| `.foundation/logs/*/operations.jsonl` | ทุก change ใน repo นี้ | เวลาของแต่ละ operation และ stage ภายใน harness (`stageSpans`) |
| `.foundation/logs/*/land-full-gate.json` | 51 ครั้ง | เวลาของ full gate ก่อน Land |
| `cloop outcomes` | 156 change ที่ archive แล้ว ระหว่าง 2026-11-15 ถึง 2026-12-01 | TTVO, first-proof pass, สัดส่วนเวลาตามเฟส |
| `.claude/tests/suite-durations.tsv` | 332 suite (ค่าจาก CI) | critical path ของ test |

**สคริปต์วัด** (ชั่วคราว ยังไม่อยู่ใน repo):
- `/tmp/pi-time.mjs` — วิเคราะห์ Pi sessions
- `/tmp/harness-ops.mjs` — วิเคราะห์ operations.jsonl

ขั้นแรกของ Phase 0 คือย้ายสองไฟล์นี้เข้า repo เพื่อให้รันซ้ำได้

**ข้อจำกัดที่ต้องรู้:**
- timestamp ของข้อความ assistant ใน Pi คือเวลาที่ข้อความเสร็จ เวลา model จึงนับเป็นช่วงจาก event
  ก่อนหน้าถึง assistant และเวลา tool นับจาก event ก่อนหน้าถึง toolResult
  ถ้าข้อความหนึ่งมี tool หลายตัว เวลาจะถูกแบ่งตามลำดับที่ผลกลับมา
- ช่วงที่ไม่มี event เกิน 5 นาทีก่อน assistant หรือเกิน 30 นาทีก่อน toolResult นับเป็น "ว่าง"
  (เช่น เครื่อง sleep หรือ session ค้างไว้) ไม่นับเป็นเวลาทำงาน
- ข้อมูลมาจากเครื่องเดียว คนเดียว และ model เดียว (`claude-opus-5-5`, deep tier 145 จาก 156 change)
  ยังสรุปไปถึง consumer project หรือ host อื่นไม่ได้
- bash ที่รันผ่าน `background_bash` ไม่นับเวลารันจริงใน tool time (วัดได้แค่ตอนสั่งเริ่ม)
  เวลาของ test ที่รัน background จึงต่ำกว่าความจริง

---

## 2. ผลวัด

### 2.1 Wall clock ของ Pi session (495 ชั่วโมง)

| ส่วน | ชั่วโมง | สัดส่วน |
|---|---:|---:|
| รอผู้ใช้ (assistant ตอบจบ → ผู้ใช้พิมพ์ต่อ) | 295.0 | 59.6% |
| ว่างยาว (gap เกินเกณฑ์) | 122.7 | 24.8% |
| model สร้างคำตอบ | 46.5 | 9.4% |
| tool ทำงาน | 31.1 | 6.3% |

สรุปได้ว่า ถ้าผู้ใช้ยังต้องเข้ามาตอบระหว่างทาง การเร่ง harness หรือ test จะช่วยน้อยกว่าการ**ลดจุดที่ต้องหยุดถามผู้ใช้**

ตัวอย่างที่เห็นใน log คือการขอ Land approval ซ้ำ:
- error "Land needs user approval" 18 ครั้ง
- error "Land requires an explicit /land" 18 ครั้ง

### 2.2 เวลาทำงานจริง 77.6 ชั่วโมง แยกตาม tool

| Tool | ครั้ง | ชั่วโมง | % ของเวลาทำงาน | เฉลี่ย |
|---|---:|---:|---:|---:|
| (model) | 16,988 | 46.5 | 59.9% | 9.8s |
| bash | 11,214 | 24.2 | 31.2% | 7.8s |
| edit | 1,075 | 3.3 | 4.2% | median 0.13s, p90 13.4s, p99 209s |
| codemode | 1,460 | 2.6 | 3.4% | 6.5s |
| write | 656 | 0.8 | 1.0% | median 0.16s, p90 6.2s |
| read | 755 | 0.1 | 0.1% | median 0.05s |

หาง p90/p99 ของ edit และ write ผิดปกติสำหรับการแก้ไฟล์ **สมมติฐาน:** มาจาก guard hook
หรือการนับเวลาเมื่อข้อความเดียวมี tool หลายตัว ต้องตรวจใน Phase 0

### 2.3 bash แยกตามประเภทคำสั่ง

| ประเภท | ครั้ง | ชั่วโมง | เฉลี่ย |
|---|---:|---:|---:|
| อื่นๆ (สคริปต์ ad-hoc, node -e, ฯลฯ) | 4,668 | 5.6 | 4.3s |
| **poll/sleep loop** | 265 | **3.8** | 51.9s |
| run-all `<suite>` (agent รันเอง) | 392 | 3.1 | 28.2s |
| `cloop advance --through archived` | 135 | 3.0 | 79.2s |
| `cloop advance --through proven` | 170 | 2.9 | 62.1s |
| test ไฟล์เดี่ยว | 1,067 | 2.4 | 8.1s |
| run-all `--affected` | 30 | 0.6 | 68.9s |
| search/read ผ่าน shell | 2,666 | 0.6 | 0.8s |
| git | 705 | 0.4 | 2.2s |
| node test | 254 | 0.3 | 4.7s |
| `gh run watch` | 2 | 0.2 | 340s |
| `cloop advance --through build` | 79 | 0.1 | 6.4s |
| `cloop change start` | 109 | 0.1 | 2.1s |

คำสั่งที่ช้าที่สุด 15 อันดับแรกเป็น poll loop 5 อันดับ ยาวสุด 17.5 นาที

**ข้อสังเกต:**
- 5,211 จาก 11,214 คำสั่ง bash ขึ้นต้นด้วย `cd … &&`
- การถามอนุมัติ shell route `cd … && git` เกิด error 22 ครั้ง

### 2.4 ภายใน harness (`operations.jsonl`)

| Operation | ครั้ง | ชั่วโมง | median | p90 | fail |
|---|---:|---:|---:|---:|---:|
| meta/advance (รวมทุกเฟสที่ advance ผ่าน) | 444 | 17.63 | 112s | 311s | 12 |
| prove/quality-run | 414 | 9.19 | 42s | 193s | 33 |
| land/advance | 112 | 1.73 | 5.5s | 216s | 0 |
| build/exec | 353 | 0.78 | 1.9s | 13s | **75** |
| build/advance | 254 | 0.67 | 4.0s | 20s | 0 |
| change/start | 162 | 0.12 | 2.0s | 4.9s | 4 |

| Stage | ครั้ง | ชั่วโมง | median | p90 | fail |
|---|---:|---:|---:|---:|---:|
| **prove.execute** | 431 | **14.01** | 100s | 228s | **70** |
| prove.quality-preflight | 232 | 2.57 | 15s | 31s | 0 |
| build.task-check | 365 | 1.27 | 1.0s | 40s | 0 |
| advance.review-run | 37 | 0.39 | 27s | 89s | 9 |
| advance.evidence-wiring | 110 | 0.15 | 5.7s | 9.6s | 4 |
| advance.sandbox-sync | 63 | 0.11 | 5.4s | 10s | 0 |
| land.check | 356 | 0.05 | 0.4s | 0.9s | 42 |
| ทุก stage ของ change.* | — | < 0.1 | ≤ 1.3s | — | — |

**ข้อสังเกต:**
- ฝั่ง Change และ Land (ไม่นับ full gate) เร็วอยู่แล้ว ไม่ควรลงแรงที่นี่
- full gate ก่อน Land: median 3.5 นาที, สูงสุด 4.5 นาที, 51 ครั้ง, fail 0
  ตัวเลขนี้ยืนยันเหตุผลของ `land-gate-prewarm`
- `land/land-gate` มี 18 record ที่ duration 0 และ status ไม่ใช่ completed
  ต้องตรวจว่าเป็นการบันทึกผิดหรือเป็น gate ที่ถูกข้ามไป
- `prove.quality-preflight` ใช้ median 15 วินาทีทุกครั้งที่ advance ไป proven
  ถ้า input ไม่เปลี่ยนควร reuse ผลได้

### 2.5 ผลลัพธ์ระดับ change (`cloop outcomes`, 156 change)

- TTVO ถึง archived: median 13.8 นาที, p90 106 นาที; ถึง proven: median 10.1 นาที
- first-proof pass: 104 จาก 156 (0.67)
  - สาเหตุที่ไม่ผ่านรอบแรก: review 41 ครั้ง, provider `static-analysis` 18 ครั้ง
- proof runs ต่อ change: median 2, p90 4
- impact low: median 11.6 นาที (93 change); impact medium: median 18.9 นาที (63 change)
- ผลรวมของ `ttvoShares` × เวลา (140 ชั่วโมง):

  | ส่วน | สัดส่วน |
  |---|---:|
  | between-commands | 85.5% |
  | prove | 10.0% |
  | land | 2.6% |
  | build | 1.3% |
  | user-wait | **0.0%** (วัดไม่ได้จริง ไม่ใช่ว่าไม่มีการรอ) |

- change ที่ยาวที่สุด 7 อันดับ (4–12 ชั่วโมง) มี between-commands 97–99.9%
  เกือบทั้งหมดเป็นเวลารอผู้ใช้หรือ session ที่ค้างไว้

### 2.6 Test suite

- มี 332 suite รวมกัน 77.2 นาทีถ้ารันเรียงทีละชุด (ค่า CI)
- `run-all.sh` รันขนานได้สูงสุด `min(cores,16)` ชุด เครื่องนี้มี 14 core
- suite ที่ยาวที่สุด: benchmark workload oracles 298s, harness coverage ratchet 282s,
  upgrade from 3.7.0 278s, installer smoke 214s, evidence binding mutation 207s
- เมื่อรันขนาน wall time จะถูกจำกัดด้วย suite เดี่ยวที่ยาวที่สุด (~5 นาทีบน CI) ไม่ใช่ผลรวม

### 2.8 งานซ้ำในกระบวนการ (Prove หลายรอบ, test ซ้ำ, advance ซ้ำ)

สคริปต์วัด: `/tmp/repeat-work.mjs`

**หมายเหตุการนับ:** stage `prove.execute` ครอบ operation `quality-run` ไว้ข้างใน ตัวเลขใน § 2.4
(14.0 + 9.2 ชั่วโมง) จึงห้ามนำมารวมกัน ส่วนนี้นับรอบ Prove จาก `quality-run` เท่านั้น

**แก้ตัวเลข (2026-12-01 บ่าย):** การนับรอบแรกใช้ทุก `quality-run` ซึ่งรวม preflight ที่รันทีละ lane
(ครั้งละ ~1 วินาที) จึงทำให้ change อย่าง `debt-large-files-8` ดูเหมือน Prove 20 รอบ ทั้งที่รันจริงรอบเดียว
ตารางด้านล่างนับเฉพาะ `quality-run` ที่ใช้อย่างน้อย 30 วินาที (106 change) ส่วนตัวเลขเดิมเก็บไว้ในวงเล็บ

**Prove หลายรอบ (`quality-run` ≥ 30 วินาที, 106 change)**

| ตัววัด | ค่า |
|---|---|
| จำนวนรอบต่อ change | median 2, p90 4, สูงสุด 7 (เดิมนับ p90 9, สูงสุด 27) |
| การกระจาย | 1 รอบ: 48, 2: 32, 3: 12, 4: 9, 5: 3, ≥6: 2 change (เดิมนับ 22) |
| เวลา Prove ทั้งหมด | 8.24 ชั่วโมง |
| เวลาในรอบที่ 2 ขึ้นไป | **4.28 ชั่วโมง (52%)** (เดิมนับ 63%) |
| รอบที่ใช้ ≥ 30 วินาทีแล้วไม่ผ่าน | 27 รอบ (1.36 ชั่วโมง) |
| รอบที่ไม่จบด้วย completed | quality-gate 19 รอบ (1.25 ชั่วโมง), policy-guard 14 รอบ (0.67 ชั่วโมง) |
| รอบที่รันนานกว่า 60 วินาทีแล้วค่อย block หรือ fail | **29 รอบ (1.88 ชั่วโมง)** |
| quality-run บน input fingerprint ที่เคยรันแล้ว | 57 จาก 415 (0.26 ชั่วโมง เพราะส่วนใหญ่ reuse ได้เร็ว) |

ตัวอย่าง `allowlist-find-git` (`operations.jsonl`):
- quality-run รัน 201 วินาที แล้วจบด้วย `blocked: policy-guard`
- รอบถัดมารัน 239 วินาที แล้วถูก block แบบเดียวกันอีก
- block ทั้งสองรอบติดป้าย `policy-guard` แต่เหตุผลจริงคือ "consumer quality gate fail" (จัดประเภทผิด, § 2.9 R4)
- หลังจากนั้นมี `advance` 8 ครั้งภายใน 3 นาทีบน fingerprint เดิม (`52b4a8b3`) แต่ละครั้งใช้ 1–5 วินาที
  แปลว่า agent วนเรียกซ้ำโดยไม่ได้แก้อะไร

change ที่ Prove นานที่สุด:

| change | รอบ | เวลา |
|---|---:|---:|
| `land-gate-prewarm` | 9 | 59 นาที |
| `allowlist-find-git` | 7 | 28 นาที |
| `codebase-layer-strength` | 7 | 23 นาที |
| `cloop-context-query` | 4 | 19 นาที |

**advance ซ้ำ:** agent สั่ง `meta/advance` ซ้ำติดกันตั้งแต่ 3 ครั้งขึ้นไปบน input fingerprint เดิม 46 ครั้ง (1.76 ชั่วโมง)
และ advance บน fingerprint ที่เคยเห็นแล้วมีทั้งหมด 101 ครั้ง (3.62 ชั่วโมง)

**test ซ้ำฝั่ง agent (Pi sessions)**

| ตัววัด | ค่า |
|---|---|
| คำสั่ง test และ verify (รวม `cloop advance` และ `exec`) | 2,638 ครั้ง, 13.65 ชั่วโมง |
| รันคำสั่งเดิมซ้ำใน session เดียวกัน | 244 ครั้ง (9%) |
| รันซ้ำโดย**ไม่มี edit หรือ write ระหว่างนั้น** | **95 ครั้ง, 1.53 ชั่วโมง** ในนั้นเป็น `cloop advance` 34 ครั้ง (0.98 ชั่วโมง) |
| `advance` ต่อ change และ target | median 1, p90 3, สูงสุด 12 (`land-gate-prewarm` → proven) |
| คำสั่งที่ซ้ำมากสุด | doc-consistency 25 ครั้ง, `run-all.sh` 24 ครั้ง, skill-catalog test 12 ครั้ง |

**แก้ไฟล์เดิมซ้ำ:** จำนวน edit ต่อไฟล์ต่อ session มี median 1, p90 2 และไม่มีไฟล์ไหนถูกแก้ถึง 10 ครั้ง
จึง**ไม่พบ**การทำโค้ดเดิมใหม่หลายรอบในระดับไฟล์ งานที่ซ้ำอยู่ที่การตรวจ ไม่ใช่การเขียนโค้ด

สมมติฐานเดิม "policy guard ตรวจหลังรัน test" **ผิด**: block ทั้ง 14 ครั้งที่ติดป้าย `policy-guard` มีเหตุผลจริงเป็น "consumer quality gate fail" สาเหตุที่ยืนยันแล้วอยู่ใน § 2.9

### 2.9 Root cause: ทำไม Prove ช้าและวนหลายรอบ

วิธีหา:
- อ่าน `operations.jsonl` และ log ของ provider ทั้ง 227 ไฟล์
- ไล่ timeline ของ `land-gate-prewarm` (Prove 9 รอบ, 59 นาที) เทียบกับสิ่งที่ agent ทำใน Pi session ช่วงเวลาเดียวกัน
- ลองรัน `run-all.sh --affected --list` กับไฟล์ที่ change นั้นแตะ

**R1 — Prove รัน test ชุดเต็มทุกรอบ ซึ่งขัดกับสัญญาของตัวเอง**
- `.claude/harness/lifecycle/prove.md` กำหนดว่า test provider รันเฉพาะ verify ของ task
  ส่วนชุดเต็มรันครั้งเดียวก่อน Land
- แต่ provider `static-analysis` ของ repo นี้มี lane `test` = `run-all.sh --skip-mutation`
  (ตัว affected คือ `--affected`) อยู่ใน `quality/foundation-quality.json`
- จาก 227 log, lane นี้ใช้ **7.75 จาก 9.24 ชั่วโมง (84%)** ของ provider
  - อีก 21 lane รวมกันใช้ 0.87 ชั่วโมง
  - mutation ใช้ 0.58 ชั่วโมง
- provider `test` จริง (verify ของ task) ใช้แค่ 0.13–0.29 วินาทีต่อรอบ

**R2 — ตัวเลือก affected เลือกทุก suite เมื่อแตะไฟล์กลาง (coupling)**
- ไฟล์ของ `land-gate-prewarm` ทำให้ `--affected` เลือก 307 suite ซึ่ง**มากกว่า** default gate (297)

  | ไฟล์ที่แตะ | suite ที่ถูกเลือก |
  |---|---:|
  | `cli-router.mjs` | 298 |
  | `foundation.mjs` | 297 |
  | `commands.json` | 34 |
  | ไฟล์อื่นๆ | 7–14 |

- การเพิ่มคำสั่งใหม่ต้องแก้ไฟล์กลางเหล่านี้ ใน 21 วันมี 47 จาก 353 commit (13%) ที่แตะ
  `foundation.mjs` หรือ `cli-router.mjs`
- test ทุกตัวเรียก CLI ผ่าน composition root ตัวเลือกจึงเลือกทั้งหมด

**R3 — ตรวจซ้ำหลายชั้น**
- ต่อหนึ่ง change, test ชุดเดียวกันอาจรันได้ถึง 5 ครั้ง:
  1. agent รันเองใน Build
  2. Prove test lane ทุกรอบ
  3. agent รันเองอีกครั้งก่อน Prove ใหม่
  4. full gate ก่อน Land
  5. CI `--full`
- full gate ก่อน Land **fail 0 จาก 51 ครั้ง** ใน repo นี้ จึงยังไม่เคยจับอะไรเพิ่มจาก Prove

**R4 — ข้อมูลความผิดพลาดหายระหว่างชั้น**
- blocker บอกแค่ "consumer quality gate fail" และ code ถูกติดเป็น `quality-gate` บ้าง `policy-guard` บ้าง
- ชื่อ suite ที่ fail อยู่ใน JSON ยาว 8,000 บรรทัด
- **ผลใน `land-gate-prewarm`:**
  - รอบ 1–3 (~21 นาที) fail ด้วย suite ชุดเดิม (`lint ratchet`, `lint rules`,
    `workflow documentation contracts`)
  - agent ไปแก้ finding จาก review และยืนยัน test ของตัวเองก่อน
  - ตอน 01:31 agent ใช้ grep 4 ครั้งขุดชื่อ suite จาก log แล้วแก้เสร็จในราว 1 นาที
  - เสีย 2 รอบเต็ม (~14 นาที)
- `failure-digest-in-repair` ยังไม่ครอบคลุม test runner ที่รันซ้อนอยู่ใน provider

**R5 — ระบบ lint สองชุด baseline คนละไฟล์**
- findings lane (`function-size`, `cognitive-complexity`) ผ่าน
- แต่ `lint ratchet` (`scripts/lint/ratchet.mjs`, `quality/baselines/lint-ratchet-v1.json`) fail
  ด้วย rule เดียวกัน เช่น "failureEnvelope is 135 lines (limit 80)"
- suite ที่ทำให้ Prove test lane fail บ่อยที่สุด (32 รอบที่ fail):

  | suite | ครั้ง |
  |---|---:|
  | `lint ratchet` | 13 |
  | `lint rules` | 10 |
  | `workflow documentation contracts` | 5 |
  | `quality tooling` | 5 |
  | `quality tooling` timeout | 2 |

- ส่วนใหญ่เป็น check ที่รันได้ในไม่กี่วินาที แต่ต้องรอ 6 นาทีถึงจะรู้ผล

**R6 — นโยบายเปลี่ยนปัญหาของเครื่องเป็นงานแก้ product**
- รอบ 4–5 fail เพราะ `quality tooling (timed out after 300s)` ตอนที่ agent รัน `run-all` ซ้อนอยู่
- รอบต่อมาผ่านบน fingerprint เดิม (`cff67d`) จึงไม่ใช่บั๊กของโค้ด
- แต่ `prove.md` บังคับให้ซ่อมบนเนื้อหาที่เปลี่ยน
- agent จึง amend change เพื่อยก timeout (02:18) ซึ่งเป็นงานนอก scope และต้อง Prove เพิ่ม 3 รอบ (~21 นาที)

**R7 — advance บล็อกนานโดยไม่บอกความคืบหน้า**
- advance ไป proven ใช้ 6–7 นาทีโดยไม่มีผลระหว่างทาง
- `allowlist-find-git`: agent สั่ง advance ทุก ~25 วินาที 13 ครั้งระหว่างที่ quality-run ยังรันอยู่
- `land-gate-prewarm`: agent รัน `run-all` เอง (~6 นาที) ซ้อนกับ Prove ทำให้เครื่อง load จนเกิด R6

### 2.10 Change Loop ซับซ้อนเกินไปไหม

**ขนาดของระบบ (ที่ `2ea9dd14`):**
- runtime 85,909 บรรทัด, test 131,270 บรรทัด
- 101 คำสั่ง (agent 31, internal 26, conditional 22, admin 12, host 10)
- state 30 โฟลเดอร์, 97 ไฟล์ต่อหนึ่ง change
- 332 suite, markdown 1,609 ไฟล์, 44 skill, 18 hook
- `lifecycle/change.md` ยาว 970 บรรทัด

**ข้อสรุป:**
- ขั้นหลักของ lifecycle ไม่ได้ช้า: stage ของ Change, Build และ Land (ไม่นับ full gate) ใช้ไม่กี่วินาที
  และรวมกันไม่ถึง 3% ของเวลา
- ความซับซ้อนที่ทำให้ช้ามีสามแบบ:
  - ชั้นการตรวจที่ซ้อนและซ้ำกัน (R1, R3, R5)
  - coupling ที่ไฟล์กลาง (R2)
  - กฎที่ไม่แยกปัญหาของเครื่องออกจากบั๊ก (R6)
- repo นี้เป็นทั้ง harness และ consumer จึงมี feedback loop: แก้แรงเสียดทานหนึ่งเรื่องมักเพิ่ม rule, test
  และเอกสาร ทำให้ suite และ gate โตขึ้น และ change ถัดไปช้าลง
  ใน 21 วัน 63 จาก 353 commit เป็น `fix`

| กลไก | เป้าหมาย (why) | สิ่งที่เกิดจริง | ทำเกินไหม | ทางเลือก |
|---|---|---|---|---|
| findings lanes 21 ตัว | จับ regression แบบถูกและเร็ว | 0.87 ชั่วโมง, ผ่านแม้ ratchet จะ fail | ไม่เกิน แต่ซ้ำกับ lint ratchet | รวมเป็นระบบเดียวที่รันก่อน |
| Prove test lane = `run-all` | สัญญาไม่ได้กำหนดให้มี | 84% ของเวลา provider, ชุดเต็มทุกรอบ | **เกิน** | affected ที่มีเพดาน ถ้าเกินเพดานให้พึ่ง Land gate ที่ prewarm ไว้ |
| full gate ก่อน Land | ชุดเต็มครั้งเดียวบนเนื้อหาสุดท้าย | fail 0 จาก 51 | ซ้ำกับ Prove | เก็บไว้เป็นจุดเดียวที่รันชุดเต็ม |
| agent รัน `run-all` เอง | ไม่มีในสัญญา | ~5.8 ชั่วโมง และทำให้เครื่อง load | **เกิน** | ปรับ guidance และให้ advance รายงานความคืบหน้า |
| flake ต้องซ่อมบนเนื้อหาที่เปลี่ยน | กันการรันซ้ำจนกว่าจะเขียว | timeout ตอนเครื่อง load บังคับให้ amend นอก scope | **เกินสำหรับ timeout** | timeout ให้รัน suite นั้นซ้ำหนึ่งครั้งพร้อมบันทึกทั้งสองรอบ |
| AI review | ความเห็นอิสระ | 41 first-proof fail, 0.39 ชั่วโมง | ไม่เกิน | ย้าย finding ที่ซ้ำไปไว้ใน self-check |
| automated mutation | วัดความแข็งของ test | 0.58 ชั่วโมง | ไม่เกิน | — |
| state 30 โฟลเดอร์, 97 ไฟล์ต่อ change | audit และ recovery | ระบบเร็ว แต่ agent ต้องขุด log เอง | ยังไม่ชัด | ให้ blocker ส่ง digest มาให้ |

### 2.7 Error และความไม่เสถียร (528 tool error)

| กลุ่ม | ตัวอย่างข้อความ | ครั้ง (โดยประมาณ) | ชนิด |
|---|---|---:|---|
| Land approval friction | "Land needs user approval…", "Land requires an explicit /land…" | 36 | แรงเสียดทานของ workflow |
| Phase guard block | "BLOCKED: phase guard (unknown/Write)", "(unknown/Edit)", "(land/Bash)" | 29+ | guard ระบุ phase เป็น `unknown` |
| Shell route approval | "the host asks approval for `cd … && git`" | 22 | แรงเสียดทานของ adapter |
| git lock | "fatal: Unable to create '…index.lock'" | 10 | race ระหว่างงานที่รันพร้อมกัน |
| ชื่อ tool ผิด | "Tool _edit not found", "Tool _write not found" | 11 | prompt หรือ host ใช้ชื่อ tool ไม่ตรงกัน |
| codemode script fail | "Script failed" | 16 | ข้อผิดพลาดของ agent |
| agent_spawn เกินเพดาน | "Maximum 8 active managed agents" | 6 | เพดานของ host |
| exit 1 ไม่มี output | — | 28 | ส่วนใหญ่เป็น grep ที่ไม่เจอผล |

ฝั่ง harness:
- `build/exec` fail 75 จาก 353
- `prove.execute` fail 70 จาก 431
- `land.check` fail 42 จาก 356
- `prove/quality-run` fail 33

ส่วนหนึ่งเป็นผล fail ที่ถูกต้องของ product ส่วนที่เหลือต้องแยกสาเหตุใน Phase 0

ประวัติ commit ช่วง 21 วัน: 63 จาก 353 commit เป็น `fix` หลายตัวเกี่ยวกับ test timeout, เช่น
`ccdcd72d`, `8db31edb` ที่ยก limit เป็น 600s และ test ที่รบกวนกันเอง เช่น `34d4e6b4`

---

## 3. คอขวดเรียงตามผลกระทบ

| # | คอขวด | หลักฐาน | เวลาที่ลดได้ (สมมติฐาน) |
|---|---|---|---|
| B1 | หยุดรอผู้ใช้ระหว่าง flow โดยเฉพาะที่ Land | รอผู้ใช้ 295 ชั่วโมง, Land approval error 36 ครั้ง | มากที่สุด แต่ต้องวัด user-wait ให้ได้ก่อน |
| B2 | latency ของ model โตตาม context, เรียก model ราว 17k ครั้ง | context ≥700k ช้ากว่า <100k 64% | 10–20% ของเวลาทำงาน |
| B3 | Prove รัน provider ช้าและรันซ้ำ | prove.execute 14 ชั่วโมง, proof runs median 2 | 30–50% ของ Prove |
| B4 | agent รัน test เองแล้ว harness รันซ้ำ | ~5.8 ชั่วโมงนอก harness | ส่วนใหญ่ของ 5.8 ชั่วโมง |
| B5 | poll loop แทน notification | 3.8 ชั่วโมง | ~3.8 ชั่วโมง และลด token |
| B6 | full gate ก่อน Land | median 3.5 นาที × 51 | ~3 นาทีต่อ Land (`land-gate-prewarm`) |
| B7 | suite เดี่ยวที่ยาว เป็น critical path | top 5 อยู่ที่ 207–298s | 1–2 นาทีต่อ full run |
| B8 | guard, adapter และ git lock ทำให้ต้องลองใหม่ | ~100 error ที่ไม่ใช่ product | ลดรอบเสียเปล่า และเพิ่มเสถียรภาพ |
| B9 | first-proof fail 33% (review 41, static-analysis 18) | outcomes | ลด proof runs |
| B10 | Prove หลายรอบ: รันชุดเต็มทุกรอบ (R1, R2) + REPAIR ไม่บอกชื่อ suite (R4) + timeout ถูกนับเป็นบั๊ก (R6) | 52% ของเวลา Prove อยู่ในรอบที่ 2 ขึ้นไป, run-all = 84% ของเวลา provider | 3–5 ชั่วโมงในชุดข้อมูลนี้ |
| B11 | advance หรือ test ซ้ำโดยไม่มีอะไรเปลี่ยน | advance ซ้ำ 3 ครั้งขึ้นไป 46 ครั้ง, test ซ้ำโดยไม่ได้แก้ 95 ครั้ง | ~1.5–3.6 ชั่วโมง |

---

## 4. แผนงาน

ทุก item มีข้อมูลดังนี้:
- เป้าหมาย
- ไฟล์ที่น่าจะเกี่ยว (ต้องอ่านโค้ดก่อนแก้)
- วิธีพิสูจน์ผล
- ความเสี่ยง

### Phase 0 — วัดให้ถูกก่อน (ต้องทำก่อนทุก phase)

**P0.1 ย้ายสคริปต์วัดเข้า repo**
- ย้ายไปที่ `scripts/perf/pi-session-time.mjs` และ `scripts/perf/harness-ops-time.mjs`
  ซึ่งเป็น repository-only ห้าม managed file พึ่งพา
- รองรับช่วงวันที่ (`--since`), output เป็น JSON และตาราง และนับ p50/p90 ทุกหมวด
- **พิสูจน์:** รันซ้ำบนข้อมูลชุดนี้ได้ตัวเลขเดียวกับ § 2

**P0.2 ให้ `outcomes` วัด user-wait ได้จริง**
- ตอนนี้ `ttvoShares.user-wait` เป็น 0 ทุก change ต้องตรวจว่าทำไม ASK_USER และการรอ Land approval
  ไม่ถูกนับเป็น user-wait
- ไฟล์ที่เกี่ยว: `.claude/harness/runtime/observability/outcomes-runtime.mjs`, `metrics-runtime.mjs`,
  `telemetry-runtime.mjs`
- เมื่อมี host telemetry (`telemetry sync` จาก `PI_SESSION_FILE`) ให้แยก between-commands เป็น
  model / tool / user-wait / idle
- **พิสูจน์:**
  - regression test ที่สร้าง event รอผู้ใช้แล้ว `user-wait > 0`
  - ค่าที่วัดไม่ได้ต้องเป็น `null` ห้ามเป็น 0
- **ความเสี่ยง:** ถ้าเปลี่ยน shape ของ wire `outcomes` ต้อง pin protocol ด้วย

**P0.3 แยกเวลาราย provider ใน Prove**
- `prove.execute` เป็นก้อนเดียวขนาด 14 ชั่วโมง ต้องบันทึก `stageSpans` แยกตาม provider
  (test, static-analysis, review ฯลฯ) และบันทึกว่า reuse หรือรันจริง
- ไฟล์ที่เกี่ยว: `observability/command-telemetry.mjs` และจุดที่เรียก provider ใน `runtime/evidence`
  และ `quality-runtime.mjs`
- **พิสูจน์:** operations.jsonl ของ change ใหม่มี span แยกราย provider และผลรวมใกล้กับ `prove.execute`

**P0.4 ตรวจ record ที่ผิดปกติ**
- `land/land-gate`: 18 record ที่ duration 0 และ status ไม่ใช่ completed
- หาง p90/p99 ของ edit และ write (13 และ 209 วินาที)
- `build/exec` fail 75 ครั้ง: แยกเป็น product fail, command ผิด และ guard
- **พิสูจน์:** ได้ตารางสาเหตุในรายงานนี้ (ภาคผนวก) หรือได้ bug ที่มี regression test

**P0.5 แยกสาเหตุของ Prove หลายรอบ**
- ทุก change ที่ Prove ตั้งแต่ 3 รอบขึ้นไป ให้บันทึกต่อรอบว่า:
  - อะไรเปลี่ยนจากรอบก่อน (ไฟล์ product, test, agreement หรือไม่เปลี่ยน)
  - blocker หรือ finding ตัวไหนที่ทำให้ต้องวนรอบ
  - finding นั้นมีอยู่แล้วตั้งแต่รอบแรกหรือไม่ (ถ้ามี แปลว่า REPAIR บอกไม่ครบ)
- ย้าย `/tmp/repeat-work.mjs` เข้า `scripts/perf/` พร้อมแก้การนับซ้ำของ `prove.execute` และ `quality-run`
- **พิสูจน์:** ได้ตารางสาเหตุของ change ที่ Prove ตั้งแต่ 3 รอบขึ้นไป (ผลอยู่ใน § 0.1)

**ผลของ Phase 0:** ได้ baseline ที่เชื่อถือได้ของ B1–B9 และยืนยันหรือตัดสมมติฐานใน § 3

### Phase 1 — ตัดการรอและการรันซ้ำที่เห็นชัด (เสี่ยงต่ำ)

**P1.1 ทำ `land-gate-prewarm` ให้เสร็จ (B6)**
- change นี้อยู่ใน Build แล้ว ทำต่อตาม route เดิมของ change นั้น
- **พิสูจน์:** Land หลัง proven ที่เนื้อหาไม่เปลี่ยนต้องไม่รัน full gate ซ้ำ
  และ `land-full-gate.json` ต้องแสดงว่าใช้ผลเดิม

**P1.2 เลิก poll loop (B5)**
- ทั้งคำสั่งใน guidance และ resume route ที่ให้ agent รอผลต้องชี้ไปที่ `background_bash`
  พร้อม completion notification
- ตรวจว่าตรงไหนในเอกสารหรือ output ของ harness ที่ทำให้ agent เขียน `while … sleep`
  เช่น การรอ full gate หรือ `gh run watch`
- อาจเพิ่ม guard แบบ advisory: ถ้าตรวจเจอ `while … sleep` ใน bash ให้เตือนว่าควรใช้ background job
  และต้องเป็นแค่คำแนะนำ ไม่ปฏิเสธคำสั่ง (ตามหลัก guard advise)
- **พิสูจน์:** หมวด poll/sleep ใน session ใหม่ต้องลดลงชัดเจน

**P1.3 ไม่ให้ agent รัน test ที่ harness จะรันอยู่แล้ว (B4)**
- REPAIR และ next action ต้องบอกชัดว่า "harness จะรัน X ใน Prove; รันเฉพาะ test ที่ task นี้แตะ"
- `build/exec` ต้องบันทึกผล test ให้ Prove reuse ได้เมื่อ digest ของ input ตรงกัน
  (มีบางส่วนแล้วใน `check-results.json` → `passes`)
- **พิสูจน์:**
  - เวลา run-all `<suite>` รวมกับ test ไฟล์เดี่ยวใน session ลดลง
  - Prove รายงานจำนวนที่ reuse ได้
  - first-proof pass ต้องไม่ลดลง

**P1.4 cache `prove.quality-preflight` (B3)**
- ถ้า input ของ preflight ไม่เปลี่ยน (digest ตรงกัน) ให้ใช้ผลเดิม ตอนนี้เสีย 15 วินาทีทุกครั้ง
- **พิสูจน์:** advance รอบที่สองโดยไม่แก้ไฟล์ต้องข้าม preflight และมีบันทึกว่า reuse

**P1.5 ลดแรงเสียดทานของ Land approval (B1)**
- ไล่ดู log ทั้ง 36 ครั้ง: ผู้ใช้อนุมัติไปแล้วแต่ adapter ไม่เห็น หรือ agent พยายาม Land โดยไม่มีอำนาจ
- ถ้าเป็นแบบแรก ให้แก้การส่งต่อ authority ใน Pi adapter
- ถ้าเป็นแบบหลัง ให้ปรับ guidance ให้ถามผู้ใช้ครั้งเดียวพร้อม proven summary
- ห้ามผ่อนกฎ Land: Land ยังเป็น hard gate เพียงจุดเดียว
- **พิสูจน์:** error ในกลุ่มนี้ใน session ใหม่เป็น 0 และ Land ยังต้องได้คำสั่งชัดเจนจากผู้ใช้

**P1.6 ชุดเต็มรันที่เดียว (R1, R2, R3) — ผลมากที่สุด ทำก่อน**
- Prove test lane ใช้ affected ที่มีเพดาน
- ถ้าเลือกเกินเพดาน (เช่น เกิน 30% ของ suite) ให้รันเฉพาะ suite ที่ map ตรงกับไฟล์ที่แตะ
  แล้วปล่อยชุดเต็มให้ Land gate ที่ prewarm ไว้ (P1.1)
- ให้ `foundation.mjs` และ `cli-router.mjs` map ไปที่ suite ของ router, registry และ command ที่แตะ
- ไฟล์ที่เกี่ยว:
  - `.claude/tests/affected-suite-selector.mjs`
  - `runtime/quality/quality-lanes.mjs`
  - `quality-preflight.mjs`
  - `quality/foundation-quality.json`
- **พิสูจน์:**
  - ไฟล์ชุดของ `land-gate-prewarm` ต้องเลือกน้อยกว่า 297 suite
  - Prove test lane median ลดลง
  - นับ fail ที่ Land gate เทียบกับ escaped defect
- **ความเสี่ยง:** ความผิดพลาดจะไปโผล่ที่ Land แทน Prove

**ตั้งค่า Prove ของ repo นี้ให้เหมือน consumer ทั่วไป (ส่วนหนึ่งของ P1.6)**
- ถอด lane `test` (`run-all.sh`) ออกจาก provider `static-analysis` ใน `quality/foundation-quality.json`
- Prove ใช้ verify ของ task + affected ที่มีเพดานตามสัญญาใน `prove.md`
- ชุดเต็มรันที่เดียวคือ Land gate (prewarm ตาม P1.1)
- กฎดูแล repo (`lint ratchet`, `lint rules`, doc contracts, feature-map) ย้ายไปอยู่ใน findings lane
  ที่รันก่อน Prove (P1.9) หรืออยู่ใน default gate และ CI เท่านั้น
- **พิสูจน์:** เวลาของ Prove test lane ใน repo นี้ใกล้เคียงกับ consumer lab บน lane เดียวกัน

**P1.7 advance ที่ input ไม่เปลี่ยนต้องตอบทันทีและบอกสิ่งที่ต้องทำ (B11)**
- ถ้า fingerprint ตรงกับรอบก่อนที่ไม่ผ่าน ให้ส่งผลเดิมกลับทันที พร้อมข้อความว่า
  "ไม่มีอะไรเปลี่ยนตั้งแต่รอบก่อน ต้องแก้ X ก่อน" ห้ามรันใหม่และห้ามเปลี่ยนผลตรวจ
- **พิสูจน์:**
  - มี regression test ที่ advance ซ้ำบน input เดิมแล้วได้ผลเดิมโดยไม่รัน provider
  - advance ซ้ำ 3 ครั้งขึ้นไปบน input เดิมใน session ใหม่ลดลง

**P1.8 REPAIR ต้องรวม finding ทั้งหมดในรอบเดียว (B10)**
- ทำตามหลักเดิม "gates aggregate independent findings" ให้ครบ: provider ที่ไม่พึ่งกันต้องรันให้จบทุกตัวก่อนส่ง REPAIR
  ห้ามหยุดที่ตัวแรกที่ fail
- รอบถัดไปให้รันเฉพาะ provider ที่ input เปลี่ยน
- **พิสูจน์:**
  - median รอบ Prove ต่อ change ลดลงจาก 2 และ p90 ลดลงจาก 4
  - สัดส่วนเวลา Prove ในรอบที่ 2 ขึ้นไปลดลงจาก 52%

**P1.9 รวม lint ratchet กับ findings lanes (R5)**
- ให้ `lint ratchet`, `lint rules`, `workflow documentation contracts` และ feature-map check
  เป็น findings lane ที่รันก่อน Prove หรือใช้ baseline เดียวกัน
- **พิสูจน์:**
  - ฟังก์ชันยาวเกินกำหนดต้องได้ REPAIR ภายในไม่กี่วินาที
  - fail ของ `lint ratchet` ใน Prove test lane ต้องเป็น 0

**P1.10 blocker ต้องบอกชื่อ suite และบรรทัดแรกที่ fail (R4)**
- ขยาย `failure-digest-in-repair` ไปถึง test runner ที่รันซ้อนใน provider
- quality gate fail ต้องได้ code `quality-gate` เสมอ ห้ามเป็น `policy-guard`
- **พิสูจน์:**
  - regression test ที่ lane ซ้อนแล้ว fail ต้องได้ชื่อ suite ใน REPAIR
  - agent ไม่ต้องใช้ grep ขุด log ของ provider

**P1.11 แยก timeout และปัญหาของเครื่องออกจากบั๊ก (R6)**
- timeout ให้รัน suite นั้นซ้ำเดี่ยวหนึ่งครั้ง
- ถ้าผ่าน บันทึกเป็น flaky-infra พร้อมผลทั้งสองรอบ และไม่บังคับ repair
- ถ้าไม่ผ่าน ยังเป็น fail
- แก้ `prove.md` เฉพาะกรณี timeout ห้ามผ่อนกับ assertion fail
- **พิสูจน์:** regression test ทั้งสองกรณี

**P1.12 advance รายงานความคืบหน้าและห้ามรันซ้อน (R7)**
- ถ้ามี quality-run ของเนื้อหาเดียวกันกำลังรันอยู่ ให้ตอบ WAIT แทนการเริ่มรอบใหม่
- guidance ห้ามรัน `run-all` เองระหว่าง Prove
- **พิสูจน์:** advance ซ้ำระหว่างที่ quality-run ยังรันอยู่ต้องเป็น 0

### Phase 2 — ลด critical path ของ test

**P2.1 แตก suite ที่เป็น critical path (B7)**
- วัดจริงใน default gate บนเครื่องนี้ (2026-12-01): `quality tooling` ใช้ 292 จาก 320 วินาที
  เพราะ `installer-split.test.mjs` รัน installer smoke ทั้งชุด (141 วินาที) ซึ่งเป็น suite ช้าที่ default gate ตั้งใจข้าม
- suite ยาวอันดับต้นของ CI (benchmark workload oracles, harness coverage ratchet, upgrade from 3.7.0,
  installer smoke, evidence binding mutation) อยู่ใน slow tier จึงกระทบเฉพาะ `--full` ใน CI
- **พิสูจน์:** wall time ของ `run-all.sh` ก่อนและหลัง จำนวน test ที่รันต้องไม่ลดใน `--full`

**P2.2 refresh `suite-durations.tsv` อัตโนมัติ**
- ใช้ `scripts/quality/suite-durations.mjs` ทุกครั้งที่ CI full ผ่าน เพื่อให้การเรียง longest-first ถูกต้อง
- ต้องให้ CI เขียนกลับเข้า repo จึงต้องมีอำนาจ commit/push จากผู้ใช้

**P2.3 แทน timeout ที่ยกขึ้นเรื่อยๆ ด้วยงบเวลาต่อ suite**
- suite ที่ช้ากว่างบเกิน X% ให้ fail พร้อมบอกชื่อ suite แทนการขยาย limit (อ้างอิง `ccdcd72d`, `8db31edb`)
- **พิสูจน์:** มี regression test ของ budget checker และไม่มี suite ไหนเกินงบใน CI 3 รอบติดกัน

**P2.4 affected selection แม่นขึ้น**
- ตรวจว่า `--affected` เลือก suite เกินจำเป็นแค่ไหน เทียบชุดที่ถูกเลือกกับ suite ที่ fail จริงในประวัติ
- **พิสูจน์:** จำนวน suite ที่เลือกต่อ change ลดลง และ Land full gate ไม่ fail เพิ่ม

### Phase 3 — เสถียรภาพ

**P3.1 phase guard ที่เห็น phase เป็น `unknown` (29+ ครั้ง)**
- หาว่าทำไม guard resolve phase ไม่ได้ เช่น ไม่มี active change, หลาย session หรือ state ค้าง
- **พิสูจน์:** regression test ที่สร้าง state แบบนั้นแล้ว guard ให้คำแนะนำที่ถูกต้องแทนการ block

**P3.2 Shell route `cd … && git` (22 ครั้ง)**
- Pi host เริ่มทุก bash call ใน workspace อยู่แล้ว ปรับ guidance หรือให้ adapter รู้จักรูปแบบที่ปลอดภัยนี้
- **พิสูจน์:** error ในกลุ่มนี้เป็น 0

**P3.3 git `index.lock` ชนกัน (10 ครั้ง)**
- หาจุดที่ harness เรียก git พร้อมกันบน repo เดียวกัน ใส่ lock หรือ retry แบบมีขอบเขต
- **พิสูจน์:** regression test แบบ concurrent ที่ทำให้เกิดการชนแล้วต้องผ่าน

**P3.4 ชื่อ tool ไม่ตรงกัน (`_edit`, `_write` not found, 11 ครั้ง)**
- ตรวจว่า prompt หรือ instruction ส่วนไหนพูดถึงชื่อ tool ที่ host ไม่มี

**P3.5 ล้าง state และไฟล์ที่หาย**
- orphan `phase-guard-invalid-mode-advisory` และ runtime file ที่ task board หาไม่เจอ 4 ตัว
- ต้องตัดสินใจรายตัวว่าจะกู้คืนหรือปิด ห้ามลบงานที่ยังไม่เสร็จ

**P3.6 ไล่ flaky log** จาก `flaky-test-classification` แก้ทีละตัวพร้อม root cause

### Phase 4 — ลด context และจำนวนรอบที่ต้องเรียก model (B2, B9)

**P4.1 วัดขนาด context ต่อเฟส** หาว่าอะไรกิน context: system prompt, skill, digest หรือ tool output ยาว

**P4.2 ตัด output ของ harness ที่ไม่จำเป็น** envelope ให้ failure digest และ path ของ log แทน log เต็ม;
พิสูจน์ด้วย token ต่อ change ที่ลดลงโดย first-proof pass ไม่แย่ลง (อย่างน้อย 3 change ต่อฝั่ง)

**P4.3 ลดสาเหตุ first-proof fail** review fail 41 ครั้งย้ายเข้า self-check ก่อน Prove (`d58db894`);
static-analysis fail 18 ครั้งให้ Build รัน lint เฉพาะไฟล์ที่แก้; เป้า first-proof pass ≥ 0.8 บน 20 change ใหม่

### Phase 5 — refactor โค้ด (ทำต่อเนื่อง)

- แผนเดิม `docs/reports/refactoring-plan/`: W1–W4 เป็น 0 แล้ว เหลือ W5 คือ 537 ฟังก์ชันที่ coverage ต่ำกว่า floor
- ทำทีละ batch เล็ก โดยให้ module ที่ Phase 0–3 แตะเป็นลำดับแรก
- กติกาเดิม: branch coverage ≥ 80%, CC ≤ 30 และ CRAP < 30, mutation score ต้องไม่ถอย

---

## 5. วิธีพิสูจน์ว่าทั้งแผนได้ผล

| ตัวชี้วัด | baseline (§ 2) | เป้าทดลอง | แหล่ง |
|---|---|---|---|
| เวลา poll/sleep | 3.8 ชั่วโมง / 17k call | ≈ 0 | `harness-time sessions` |
| เวลาที่ agent รัน test เองนอก harness | ~5.8 ชั่วโมง | −50% | `harness-time sessions` |
| prove.execute median | 100s | −30% | `harness-time operations` |
| Land full gate หลัง proven ที่ไม่เปลี่ยน | 3.5 นาที | ~0 (prewarm) | `land-full-gate.json` |
| default gate wall time | 320s (2026-12-01) | ≤ 200s | `run-all.sh` 3 รอบ |
| tool error ที่ไม่ใช่ product | ~100 | −80% | `harness-time sessions` |
| first-proof pass | 0.67 | ≥ 0.8 | `cloop outcomes` |
| Prove รอบต่อ change | median 2, p90 4 | p90 ≤ 3 | `harness-time operations` |
| สัดส่วนเวลา Prove ในรอบที่ 2 ขึ้นไป | 52% | ≤ 35% | `harness-time operations` |
| รอบ Prove ที่ไม่ผ่านหลังรัน ≥ 30 วินาที | 27 รอบ | −50% | `harness-time operations` |
| user-wait ใน outcomes | 0 (วัดไม่ได้) | วัดได้จริง | `cloop outcomes` |

กติกาการเคลม: เทียบก่อนและหลังบนเครื่องและ lane เดียวกัน ระบุจำนวนรอบ; ค่าที่วัดไม่ได้เป็น `null`;
ห้ามเขียนตัวเลขเป้าลงเอกสารสาธารณะจนกว่าจะวัดได้จริง; paid A/B ต้องให้ผู้ใช้อนุมัติงบแยก

## 6. ลำดับและการพึ่งพา

```text
P0.1 ─┬─> P0.2 ─> P1.5, P4.*
      ├─> P0.3 ─> P1.3, P1.4, P2.4
      ├─> P0.4 ─> P3.1–P3.4
      └─> P0.5 ─> P1.6–P1.12
P1.1 (landed)   P1.2 (AGENT.md)   P2.1–P2.3 (วัดด้วย run-all)
P3.5, P3.6 ทำขนานได้   Phase 5 ทำต่อเนื่องตามไฟล์ที่ phase อื่นแตะ
```

## 7. กติกาเมื่อแก้โดยไม่ผ่าน Change

- อ่าน `git status` ก่อน และไม่ทับงานที่ยังไม่ commit
- แก้ runtime behavior ใน domain ใต้ `.claude/harness/runtime/` และให้ `foundation.mjs` เป็นแค่ composition root
- ทุกบั๊กต้องมี regression test ที่ boundary ต่ำที่สุด
- ถ้าเปลี่ยน contract ต้องอัปเดต command registry, protocol pin และเอกสาร canonical ทั้ง EN และ TH
- ก่อน commit: `rtk test bash .claude/tests/run-all.sh`, doc-consistency ถ้าแก้เอกสาร, `rtk git diff --check`
- ถ้าแก้ shipped file ต้องรอ CI `--full` ผ่านก่อน merge หรือ release
- ห้าม commit, push หรือรัน paid scenario โดยไม่มีคำสั่งจากผู้ใช้

### 7.1 นโยบายการพัฒนา Change Loop (ผู้ใช้อนุมัติ 2026-12-01, แก้ไขวันเดียวกัน)

**หลัก:** พัฒนา Change Loop **ตรงบน repo ทุกงาน ไม่ผ่าน Change Loop change** (แทนนโยบายเดิมที่ให้งานที่ผู้ใช้เห็นผ่าน change)
แก้ให้ครบทั้งชุดก่อน แล้วทดสอบครั้งเดียวก่อน commit (default gate + docs ถ้าแก้เอกสาร) บันทึกไว้ใน `AGENTS.md` และ `CLAUDE.md`

**หลักของผลิตภัณฑ์:** Change Loop ต้องช่วยผู้ใช้พัฒนา software ไม่ block user หรือ agent
และไม่ทำงานซ้ำซ้อนโดยไม่จำเป็น (check ที่ชั้นอื่นรันแล้วบนเนื้อหาเดิมต้อง reuse) บันทึกใน Design principles ของ `AGENTS.md`

ผลต่อแผน: ทุก item ที่เคยระบุว่าต้องผ่าน Change Loop (P0.2, P0.3, P1.5, P1.7, P1.8, P3.1–P3.4) ทำตรงได้เลย
โดยยังต้องมี regression test และอัปเดต protocol pin กับเอกสาร EN/TH เมื่อสัญญาเปลี่ยน

**กติกา gate และ rule:**
1. gate, rule หรือ suite ใหม่ในเส้นทางของทุก change ต้องระบุปัญหาจริงที่มันจับได้ และบอกว่าทำไมชั้นที่มีอยู่จับไม่ได้
2. ถ้าตรวจเรื่องที่ชั้นอื่นตรวจอยู่แล้ว ต้องรวมกับชั้นนั้น ห้ามมีสองระบบตัดสินเรื่องเดียวกัน
3. check ที่รันได้ในไม่กี่วินาทีต้องอยู่ก่อน check ที่ช้า
4. ทุกไตรมาส (หรือทุก release) ทบทวน gate ที่ไม่เคยจับอะไรที่ชั้นก่อนพลาด แล้วตัดสินว่าจะถอด, รวม
   หรือเก็บไว้พร้อมเหตุผล ตัวอย่างแรก: Land full gate fail 0 จาก 51 (ตัดสินหลัง P1.6 เพราะตอนนี้เป็นจุดเดียวที่รันชุดเต็ม)
5. ทุก change ที่เพิ่มขั้นตอนต้องวัด TTVO ก่อนและหลังตาม § 5

## 8. คำถามที่รอผู้ใช้

ไม่มีคำถามค้าง (P3.5 และ P2.2 ตัดสินแล้ว 2026-12-01)
