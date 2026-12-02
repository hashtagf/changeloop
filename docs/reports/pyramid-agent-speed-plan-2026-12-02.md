# แผนพัฒนา pyramid ทุกชั้นให้ agent ของผู้ใช้ทำงานเร็วและถูกต้องขึ้น — 2026-12-02

**สถานะ (อัปเดต 2026-12-02 21:20):** wave A และ wave B implement และรวมแล้วใน checkout หลัก
(ยังไม่ commit) default gate ผ่าน 301/301 suite, docs 145/145, docs build ผ่าน ส่วนที่ยังไม่ทำ:
WS10b paid A/B, การวัด outcomes ของ 3 repo หลังมีงานใหม่, CRAP lane และ fast test lane ของ repo นี้
(ต้องหาวิธีต่อโดยไม่ทำให้ gate อ่อนหรือช้าลง), แก้ต้นทุนการอ่านประวัติ review ที่ต้นทาง
ตัวเลขเดิมในเอกสารนี้คือ baseline ก่อนเริ่มงาน อ้างอิงโค้ดที่ `0f2d06f9` (main)

**วิธีทำงาน:** พัฒนาตรงใน repo นี้ ไม่ผ่าน Change Loop change (AGENTS.md § Working method ข้อ 7)
แบ่งเป็น workstream ที่แยกไฟล์กันชัด ให้ spawn agent team ทำขนานกันได้ (§ 5) ทุก workstream
ยังต้องทำตาม AGENTS.md: regression ที่จุดต่ำสุด, gate ก่อน commit, ไม่ commit/push จนผู้ใช้สั่ง,
ห้ามลดมาตรฐานหลักฐาน

---

## 0. สรุปสั้น

1. pyramid มี 6 ชั้น 72 เกณฑ์ และถูกใช้ในทุก phase แล้ว แต่ **agent เห็นกติกาตอนตก Prove
   ไม่ใช่ตอนเขียนโค้ด** spiffmeter ได้ 100% ใน 4 ชั้น แต่ first-proof pass หลัง onboard ลดจาก
   78% เหลือ 50% (n=20) static-analysis ตก 16/58 รอบ (spiffmeter) และ 17/54 รอบ (mcp)
2. เติมช่องว่าง 10 workstream: L1–L5 risk level แบบแนะนำ ไม่ block (WS1), บริบทคุณภาพใน envelope (WS2),
   self-check ระหว่าง Build ที่ Prove reuse ได้ (WS3), สถาปัตยกรรมแบบรู้จักชั้น (WS4),
   lane แบบรู้ราคาและ readiness ที่ผูกกับผลจริง (WS5), review finding → check (WS6),
   provider hygiene (WS7), pyramid ของ repo นี้เอง (WS8), ความครบของ requirement ใน OpenSpec
   ของผู้ใช้ตามแนวคิด skill prd/ux-design (WS9),
   การวัดผล (WS10)
3. รันเป็น 3 wave: A (ขนาน 6 สาย ไม่แตะไฟล์ร่วม) → B (สายที่ต้องใช้ผล A) → C (รวม, เอกสาร,
   gate, release, วัดผล) ไฟล์ร่วม (hotspot) มีเจ้าของคนเดียวต่อ wave (§ 5.3)

---

## 1. สถานะปัจจุบัน

### 1.1 pyramid ที่มี (CONSUMER-QUALITY.md § Pyramid readiness)

| ชั้น | เกณฑ์หลัก | spiffmeter | changeloop เอง |
|---|---|---|---|
| 1 codebase | domain (data-domains, invariants, api-contracts) → architecture (module-boundaries, import-cycles, shared-sdk) → code architecture (feature-map, ownership, dead-code, duplication, reference-implementations, ui-tokens) → code (file/function size, cognitive complexity, nesting) | 83% | 87% |
| 2 static | lint, type, stopgap comments, formatting, secret, dependency vulns, security scan, API compatibility, a11y lint | 100% | 88% (ไม่มี formatting lane, vuln 21) |
| 3 verification | tests (มี/เร็ว/เสถียร), verify route, critical journeys, test env, property tests, CRAP/coverage, mutation, UI rendered/a11y | 100% | 82% (test lane 251s > 120s, ไม่มี CRAP lane) |
| 4 prose | guide-rules, guide-map, domain-language, ADR, SECURITY, runbooks, DESIGN.md | 86% | 100% |
| 5 review | risk-levels, review-policy, critical-approval, first-proof-pass, escaped-defects | 100% | 80% |
| 6 feedback | lessons, lesson-enforcement, repeat-mistakes, incident-regressions | 100% | 25% (review repair 18% → 35%, 4 incident ไม่มี regression) |

### 1.2 ที่ช่วย agent ในแต่ละ phase อยู่แล้ว

| Phase | เร็วขึ้น | ถูกต้องขึ้น |
|---|---|---|
| Investigate/Change | repository-intelligence, feature map, `cloop context --symbol/--dependents/--tests-for/--rules-for` | domain language/invariants ใน draft, scratch-router risk (Low–Critical) เลือก artifact หน้าอนุมัติ |
| Build | envelope EDIT/REPAIR แนบ `relatedFiles` (related-files.mjs) และ `priorFailures` (repair-memory.mjs) | guards (advisory), workspace แยก |
| ก่อน Prove | quality preflight รัน findings lanes (วินาที) และจำผลตาม content hash | ratchet findings |
| Prove | affected tests, lane skip ตาม `paths`, lane reuse (เฉพาะ command lane), รวม repair เป็นชุดเดียว | ratchet ทุก lane, CRAP/mutation บน changed code, AI review ตาม tier |
| Land | full gate prewarm ตอน proven | full suite ครั้งเดียวก่อน apply |
| หลัง Land | `cloop outcomes` ก่อน/หลัง onboard | `cloop lessons` → check, incidents |

### 1.3 ที่ทำไปแล้วในรอบนี้ (บน main, CI เขียว, ยังไม่ release)

- `698a6a65` CRAP ตรวจเฉพาะฟังก์ชันที่แก้ + tolerance max(1, 10%) + จับคู่ฟังก์ชันไม่มีชื่อ
  replay: ฟังก์ชันที่ตก spiffmeter 141 → 14, mcp 313 → 173
- `3377fbe5` shim `.foundation/bin/cloop` รอด `brew upgrade`
- release 3.7.14 รอ paid smoke (โควตา Claude Code รีเซ็ต 2026-12-05 11:00)

### 1.4 ช่องว่างที่วัดได้ (หลักฐานต่อข้อ)

| # | ช่องว่าง | หลักฐาน |
|---|---|---|
| G1 | agent ไม่เห็นหนี้/กติกาของไฟล์ที่จะแก้ก่อนตก | envelope มี relatedFiles/priorFailures แต่ไม่มี CRAP debt, baseline findings, lesson ตาม path, ชั้นสถาปัตยกรรม, risk level |
| G2 | ไม่มี self-check ระหว่าง Build ที่ Prove reuse ได้ | preflight ครอบแค่ findings; `reusedLane` รับแค่ command lane (`exitCodeLane`) CRAP/mutation รันใหม่ทุกรอบ |
| G3 | risk level ไม่ช่วยนำทาง agent | ตาราง REVIEW.md ใช้แค่ readiness; scratch-router ใช้แค่หน้าอนุมัติ; นโยบายทีมเป็น L1–L5 (ใช้เป็นแนวทาง ไม่ block) |
| G4 | สถาปัตยกรรมไม่รู้จักชั้น | `module-boundaries` อ่าน import แบบ JS/TS relative + aliases เท่านั้น ทั้งที่ `import-graph.mjs` อ่าน Go/Python/JVM/PHP/Ruby ได้แล้ว; draft ยอมทุกทิศทางที่มีอยู่; spiffmeter เขียน `backend/test/arch/arch_test.go` เอง |
| G5 | ราคาของ lane ไม่ถูกนับ | mutation = 165/220 นาที static-analysis (spiffmeter); CRAP รัน `npm run coverage` ซ้ำ test lane (mcp 60/108 นาที) |
| G6 | readiness ไม่ผูกกับผลจริง | 100% readiness แต่ first-proof pass ลด ไม่มีคำเตือน; idip วัดไม่ได้เพราะ quality config ไม่ถูก commit |
| G7 | review เป็นสาเหตุหลักที่ตกรอบแรก | idip 8/8 งานที่ตกรอบแรกมี review; changeloop review repair 18% → 35% |
| G8 | provider แก้ repo ระหว่างตรวจ | `provider changed repository state` 4 ครั้ง (security-scan, test) |
| G9 | pyramid ของ changeloop เอง | formatting/CRAP lane ไม่มี, test lane 251s, feedback 25% |
| G10 | requirement ใน change ของผู้ใช้ไม่ครบเมื่อไม่มี PRD | `productHandoff` บังคับความครบเฉพาะโปรเจกต์ที่มี PRD; draft ไม่มี business rules, state model, permission matrix, microcopy, flows, KPI และ NFR ไม่บังคับตัวเลข (ตาราง § WS9); repo นี้เอง feature map ไม่ลิงก์ spec (0/22) |

---

## 2. เป้าหมายและตัววัด

| ตัววัด | แหล่ง | ปัจจุบัน | เป้าการทดลอง |
|---|---|---|---|
| first-proof pass (หลัง onboard) | `cloop outcomes` ของ 3 repo | spiffmeter 50% (n=20), mcp 56% (n=18), idip 33% (n=12) | ≥ 75% เมื่อแต่ละ repo มี ≥ 15 งานใหม่ |
| Prove rounds ต่อ change | outcomes `proofRuns` | median 2, p90 4 (changeloop) | median 1, p90 2 |
| static-analysis ตกต่อรอบ | evidence `collect-*/static-analysis` | 28–31% | ≤ 10% |
| สัดส่วนเวลา Prove | outcomes `ttvoShares.prove` | 35–49% | ≤ 25% |
| review repair rate | readiness feedback | 35% (changeloop) | ≤ 20% |
| เวลา static-analysis ต่อรอบ | lane durations | spiffmeter 3.8 นาที | ≤ 1.5 นาที (ไม่นับ full gate ก่อน Land) |

กติกา: วัดก่อน/หลังบน lane เดียวกัน รายงานจำนวน run และ noise (AGENTS.md § Verification)
ห้ามแปลงค่าที่วัดไม่ได้เป็นศูนย์

---

## 3. หลักการออกแบบ (ใช้กับทุก workstream)

1. **บอกก่อน ไม่ใช่จับทีหลัง:** ทุกกติกาที่ Prove บังคับ ต้องมีทางให้ agent เห็นตอน Build
   (envelope หรือ self-check) ภายในงบ context ที่จำกัด
2. **ตรวจครั้งเดียวต่อเนื้อหา:** ผลที่ผ่านแล้วบน content เดิมต้อง reuse ได้ข้าม Build → Prove → Land
3. **ไม่เพิ่มจุดรอคน:** การอนุมัติอยู่ที่ spec approval กับ Land เท่านั้น (ADR 0002)
4. **ไม่ลดมาตรฐาน:** ถ้าข้อมูลไม่พอ (diff อ่านไม่ได้, ไม่มี baseline) ให้ fallback เป็นแบบเข้ม
   ไม่ใช่ pass
5. **ไม่เปลี่ยน fingerprint ของงานที่ค้าง:** โปรเจกต์ที่ไม่เปิดฟีเจอร์ใหม่ต้องได้
   contract/review fingerprint เดิมทุก byte
6. **ภาษากลาง:** การรองรับภาษาต้องผ่าน `import-graph.mjs`/`source-scan.mjs` ไม่เขียน parser ซ้ำ

---

## 4. Workstreams

รูปแบบของแต่ละ WS: เป้า · ไฟล์ที่เป็นเจ้าของ · ขึ้นกับ · งาน · test · เกณฑ์รับงาน · เอกสาร

### WS1 — Risk Level L1–L5 (task `risk-levels-l1-l5`)

**เป้า:** นโยบาย L1–L5 ของทีม (REVIEW.md) กำหนด level ของ change = max(path, draft)
แล้วใช้ level เป็น **แนวคิดนำทาง ไม่ block**: บอก agent และผู้ใช้ว่างานนี้ควรมีหลักฐานและการ review
อะไร แสดงว่าครบหรือขาด แต่ไม่เพิ่ม gate, ไม่เพิ่ม role ที่ต้องอนุมัติ และ Land ไม่หยุดเพราะ level
(ผู้ใช้แก้คำตอบเดิมของ q ff55463b ข้อ 2 ใน q 46cfa450, 2026-12-02)

**ไฟล์ที่เป็นเจ้าของ:** `runtime/review/risk-level.mjs` (ใหม่), `quality/review-readiness.mjs`,
`contracts/scratch-router.mjs` (เฉพาะ `riskLevel`), `workflow/validation/outline-contract.mjs`
(header field เท่านั้น), `templates/REVIEW.md`, `skills/onboard/references/guides.md`

**ขึ้นกับ:** ไม่มี (เริ่ม wave A)

**งาน**
- 1a. `risk-level.mjs`: parse ตาราง `## Risk levels` ทั้งรูปแบบใหม่
  (`Level | ระดับ | นิยาม | Paths | Approval | Controls`, L1–L5) และแบบเดิม
  (low/medium/high/critical → L1/L2/L4/L5 แสดงผลเท่านั้น); `classifyChangeRisk({ paths, draft, table })`
  → `{ level, source: "path"|"draft", reasons }`; draft map Critical→L5, High→L4, Medium→L3, Low→L1
  และฟิลด์ draft `riskLevel` ที่ประกาศได้แค่ ≥ path level
- 1b. readiness: ทุก level มีนิยาม, Approval, Controls; L4/L5 มีผู้อนุมัติ (`@name`/CODEOWNERS)
  และ rollback (L4) / recovery (L5) — ต่อยอด `statesRollback`
- 1c. แม่แบบ REVIEW.md: ตาราง L1–L5 ภาษาไทยตามนโยบายผู้ใช้ (L1 Self Review … L5 Governance Review)
  พร้อม Controls ต่อ level; onboard guide ร่าง Paths จาก sensitive paths
- 1d. แสดง: proposal header (`reviewTier` → เพิ่ม `riskLevel`), หน้าอนุมัติ, envelope (ส่งต่อ WS2)
  บรรทัดเดียว "L4 High Risk — Expert Review" + checklist ครบ/ขาด
- 1e. แนะนำ ไม่บังคับ: checklist ต่อ level (L3+ integration test; L4+ security review, regression
  ชุดเต็ม, rollback plan; L5 failure scenario, business impact, recovery plan, rollout plan) แสดงสถานะ
  `มีแล้ว/ยังไม่มี` จากหลักฐานและ draft ที่มีอยู่ ใน approval page, envelope (WS2) และ proven/Land
  summary เป็น NOTE เท่านั้น; agent ใช้เป็นแนวทางเลือกเทสต์และเขียน spec
- 1f. ไม่ทำในรอบนี้: role ใหม่, lanes ตาม level, การบังคับ capability/section ตาม level
  (เปิดเป็น opt-in ภายหลังได้ถ้าทีมต้องการ โดยไม่เปลี่ยน default)

**test:** parse ทั้งสองรูปแบบ, max(path, draft), draft ต่ำกว่า path ใช้ค่า path พร้อม NOTE,
checklist status, แม่แบบ installer, readiness, **ไม่มี capability/approval/Land gate ใหม่**
และ **contract/review fingerprint byte-identical** ทั้งเมื่อมีและไม่มีตาราง L1–L5

**เกณฑ์รับงาน:** consumer fixture ที่ใช้ตาราง L1–L5 ได้ level ถูกจาก path และเห็น checklist ใน
approval page/envelope; lifecycle (Prove, Land) ผลเหมือนก่อนทุกกรณี

**เอกสาร:** `lifecycle/change.md` (level + checklist), `CONSUMER-QUALITY.md` § review,
website `approval.md`, `consumer-quality.md` (EN/TH), ADR 0007, protocol pin (draft field `riskLevel`)

### WS2 — บริบทคุณภาพใน envelope (แก้ G1, G7)

**เป้า:** EDIT/REPAIR envelope บอก agent ทุกกติกาที่ไฟล์ที่จะแก้ต้องผ่าน ก่อนเขียนโค้ด
ในงบ ≤ 1.5 KiB และ ≤ 300 ms (fallback เป็นค่าว่างพร้อม status เหมือน related-files)

**ไฟล์ที่เป็นเจ้าของ:** `quality/quality-context.mjs` (ใหม่), `workflow/advance/advance-envelope.mjs`
(เฉพาะส่วน inject), `composition/delivery-wiring.mjs` (wiring 1 จุด)

**ขึ้นกับ:** WS1a (level), WS4b (ชั้นของไฟล์) — ใช้ interface ที่ตกลงใน § 5.4 เริ่มด้วย stub ได้

**งาน**
- 2a. `qualityContext({ workspace, files, config, baselines, summary })` คืนต่อไฟล์:
  CRAP debt (ฟังก์ชันใต้เกณฑ์ใน `summary.json`/baseline), baseline findings นับตาม rule
  (duplication, file-size, nesting), coverage floor ของ class, เพดาน complexity/ขนาด
- 2b. lessons ที่ `Enforced by` ชี้ path/glob ที่ตรง (อ่าน `openspec/lessons.md`)
- 2c. review findings ที่เกิดซ้ำ (≥ 2 งาน) จากโฟลเดอร์เดียวกัน — ต่อยอด repair-memory
  (ตอนนี้แสดงแค่ blocker/major ล่าสุด 3 ข้อ) โดยไม่ซ้ำกับ priorFailures
- 2d. ชั้นสถาปัตยกรรมของไฟล์และ import ที่อนุญาต + reference implementation ของ domain
  (จาก WS4b และ feature map)
- 2e. risk level และ checklist ที่ยังขาด (จาก WS1a)
- 2f. จัดลำดับและตัดตามงบ: กติกาที่จะทำให้ตก > หนี้ > คำแนะนำ

**test:** fixture workspace ที่มี baseline/lessons/summary → ผลตรงตาม, งบ bytes/เวลา,
ไฟล์ไม่มีข้อมูล → ว่างพร้อม status, envelope snapshot test

**เกณฑ์รับงาน:** replay 10 งานที่ตกรอบแรกของ spiffmeter/mcp: ≥ 70% ของเหตุที่ตก
มีบรรทัดเตือนใน envelope ก่อน Build (วัดแบบ offline)

**เอกสาร:** `lifecycle/build.md` § envelope, `AGENT.md` (1 บรรทัด: อ่าน qualityContext ก่อนแก้)

### WS3 — Self-check ระหว่าง Build ที่ Prove reuse ได้ (แก้ G2)

**เป้า:** agent สั่งตรวจไฟล์ที่แก้ได้เองในวินาที–นาที และ Prove ไม่รันซ้ำบน content เดิม

**ไฟล์ที่เป็นเจ้าของ:** `quality/lane-reuse.mjs`, `quality/quality-preflight.mjs`,
`quality/quality-runtime.mjs` (เฉพาะ option `touched` และการเรียก reuse), `core/cli-router.mjs`
+ `commands.json` (คำสั่งใหม่ 1 ตัว — hotspot ดู § 5.3)

**ขึ้นกับ:** ไม่มี

**งาน**
- 3a. ขยาย `reusedLane` ให้ builtin/protocol lane: input digest รวม adapterVersion, baseline digest,
  policy digest และไฟล์ใน `paths` (หรือ changed files ถ้าไม่ประกาศ); ผลที่ reuse ได้ต้อง pass + full
- 3b. `cloop quality run --change <id> --touched`: รัน findings + CRAP + affected test เฉพาะ
  ไฟล์ที่แก้ บันทึก status ที่ Prove reuse ได้; report-only ไม่ fail คำสั่ง
- 3c. preflight ก่อน Prove ครอบ CRAP เมื่อ lane ประกาศ `affected`/ร่วม coverage กับ test lane
  (ลดการรัน coverage ซ้ำ — แก้ปัญหา mcp ที่ CRAP รัน `npm run coverage` แยก)
- 3d. ข้อความผลตรวจรวมเป็นรายการเดียวเรียงตาม dependency (ต่อยอด preflightFailures)

**test:** reuse builtin lane เมื่อไฟล์เดิม/ไม่ reuse เมื่อ baseline เปลี่ยน, `--touched` เลือก lane ถูก,
Prove แสดง `assurance: reused`

**เกณฑ์รับงาน:** consumer fixture: Build self-check pass → Prove รอบแรกไม่รัน findings/CRAP ซ้ำ
(durationMs = 0, reused) และผลเหมือนรันเต็ม

**เอกสาร:** `CONSUMER-QUALITY.md` § lane reuse, `lifecycle/build.md`, `cli.md` (EN/TH)

### WS4 — สถาปัตยกรรมแบบรู้จักชั้น (แก้ G4)

**เป้า:** clean/hexagonal/layered เป็นกติกาที่ตรวจได้ทุกภาษาที่ import-graph อ่าน
และบอกทางแก้

**ไฟล์ที่เป็นเจ้าของ:** `quality/findings-ratchet.mjs` (เฉพาะ adapter module-boundaries),
`quality/module-boundary-proposal.mjs`, `quality/import-graph.mjs` (ถ้าต้องเพิ่ม resolve),
`quality/architecture-layers.mjs` (ใหม่), `skills/onboard/references/*` (ส่วน architecture)

**ขึ้นกับ:** ไม่มี

**งาน**
- 4a. module-boundaries ใช้ `importGraph` แทน JS relative scan → รองรับ Go/Python/JVM/PHP/Ruby
  (คง config เดิม; digest เปลี่ยนเฉพาะ repo ที่ไม่ใช่ JS)
- 4b. `layers`: `{ "template": "hexagonal", "module": "backend/internal/modules/*", "layers":
  ["domain","port","application","adapter"] }` → allow เฉพาะทิศเข้าหา domain ทุกโมดูลผ่าน glob;
  แม่แบบ `hexagonal`, `clean`, `layered`; export `layerOf(path)` ให้ WS2
- 4c. `domain-purity` (codebase/architecture): domain/port ห้าม import รายการที่ห้าม
  (ORM, HTTP, cloud SDK) ประกาศใน feature map ต่อจาก `shared-sdk`
- 4d. ข้อความ finding มีทางแก้: `boundary/application->adapter` → "ประกาศ interface ใน port แล้ว inject"
- 4e. proposal: ถ้าโครงสร้างตรงแม่แบบ (เช่น spiffmeter `domain/port/application/adapter`)
  เสนอ layers แทน allow-all; ทิศทางที่ผิดอยู่แล้วเป็น baseline ไม่ใช่ allow
- 4f. prose `architecture-map`: เอกสารที่ระบุชั้น/ทิศทาง/"โค้ดแบบไหนวางที่ไหน" และทุกชั้นมี path จริง

**test:** Go fixture แบบ spiffmeter (domain import adapter → finding), Python fixture, template
expansion, purity, proposal เลือกแม่แบบ, JS lane เดิม digest ไม่เปลี่ยน

**เกณฑ์รับงาน:** รันบนสำเนา spiffmeter backend ได้ finding เท่ากับ `TestArch` (ไม่แก้ repo ผู้ใช้)

**เอกสาร:** `CONSUMER-QUALITY.md` § codebase, website `consumer-quality.md`, ADR 0008,
skill `hexagonal-backend` อ้างอิง lane

### WS5 — Lane แบบรู้ราคา และ readiness ที่ผูกกับผลจริง (แก้ G5, G6)

**ไฟล์ที่เป็นเจ้าของ:** `quality/flaky-lanes.mjs` (history), `quality/quality-doctor-hints.mjs`,
`observability/*outcomes*` (อ่านอย่างเดียว), `quality/pyramid-readiness.mjs` (criteria ใหม่ — hotspot)

**ขึ้นกับ:** WS3a (status history รูปแบบเดียวกัน)

**งาน**
- 5a. lane history เก็บ `durationMs`, `caught` (fail ที่ไม่ใช่ flaky แล้วงานถูกแก้) ต่อ lane
- 5b. doctor: lane ที่กินเวลา > 40% ของ static-analysis และจับปัญหา < 5% ของรอบ → แนะนำ
  `paths` แคบลง, ย้ายไป Land gate, หรือ risk-gated (ใช้ WS1 level)
- 5c. `outcomes-alignment` (review layer): readiness ≥ 90% แต่ first-proof pass หลัง onboard
  ลด ≥ 10 จุด → unmet พร้อมสาเหตุอันดับ 1 จาก `firstProofCauses`
- 5d. `quality-config-committed` (setup): ไม่ commit → outcomes วัดไม่ได้ (แก้ idip)

**test:** history aggregation, hint threshold, alignment row กับ fixture outcomes

**เอกสาร:** `CONSUMER-QUALITY.md` § readiness

### WS6 — Review finding → check (แก้ G7, changeloop feedback 25%)

**ไฟล์ที่เป็นเจ้าของ:** `observability/improvement-proposals.mjs`, `quality/feedback-readiness.mjs`,
`quality/incident-records.mjs`, ตัวรัน `cloop lessons`

**ขึ้นกับ:** ไม่มี (WS2 อ่านผล)

**งาน**
- 6a. group review finding codes ที่เกิด ≥ 2 งาน (ตอนนี้ ≥ 3) เป็น proposal พร้อม draft check
  (lint rule / test / architecture rule) ตามชนิด
- 6b. ส่ง checklist "สิ่งที่ reviewer มักจับได้ในโฟลเดอร์นี้" ให้ WS2 (interface § 5.4)
- 6c. incident ที่ปิดแล้วไม่มี regression → doctor ชี้ไฟล์ incident + draft test path

**test:** grouping threshold, proposal ต่อชนิด, incident hint

### WS7 — Provider hygiene (แก้ G8)

**ไฟล์ที่เป็นเจ้าของ:** `quality/quality-runtime.mjs` (เฉพาะ restore check — ประสานกับ WS3
ผ่าน hotspot owner), `quality/quality-doctor-hints.mjs` (ส่วนนี้)

**งาน:** เมื่อ `provider changed repository state` บอกไฟล์ที่เปลี่ยน + คำสั่ง + แนะนำ
`isolation: harness-sandbox` หรือ output path นอก repo; doctor ตรวจล่วงหน้าด้วย dry run ของ lane ล่าสุด

**test:** fixture provider ที่เขียนไฟล์ → ข้อความระบุไฟล์และคำแนะนำ

### WS8 — Pyramid ของ changeloop เอง (dogfood, แก้ G9)

**ไฟล์ที่เป็นเจ้าของ:** `quality/foundation-quality.json` (ของ repo นี้), `package.json` scripts,
`openspec/lessons.md`, `openspec/incidents/*`, test ใหม่สำหรับ incident

**งาน**
- 8a. formatting lane (`format-list` บน prettier หรือ formatter ที่ repo ใช้) + baseline (ต้องขอ decision-ref)
- 8b. CRAP lane บน `src/harness/runtime` (c8 + complexity) + baseline
- 8c. test lane เร็ว ≤ 120s: แยก slow suites ให้ `quality` test lane ชี้ fast tier
- 8d. regression test ให้ 4 incident ที่ปิดแล้ว (ชื่อใน readiness)
- 8e. check ให้ 2 recurring lessons ที่ยังไม่มี (`cloop lessons --pretty`)
- 8f. dependency vulnerabilities 21 → ลดตามที่ไม่ทำให้ contract เปลี่ยน

**เกณฑ์รับงาน:** readiness ของ repo นี้ static ≥ 94%, verification 100%, feedback ≥ 50%

**หมายเหตุ:** baseline ใหม่ต้องได้ decision จากผู้ใช้ (`quality baseline --write --decision-ref`)

### WS9 — ความครบของ requirement ใน OpenSpec ของผู้ใช้ (แนวคิด PRD/UX) + เอกสารของ repo นี้

**เป้า (ผู้ใช้กำหนด q 46cfa450):** เอาโครงของ skill `prd` (18 section) และ `ux-design` (uxui.md)
มาเป็น checklist ความครบของ requirement ตอน agent ร่าง change ให้ผู้ใช้ Change Loop เพื่อให้
OpenSpec ที่ได้มี requirement ครบตั้งแต่แรก **แม้โปรเจกต์ไม่มี PRD.md หรือ uxui.md** ไม่ใช่เขียน PRD
ของ Change Loop เอง (ตอนนี้ `productHandoff` บังคับความครบเฉพาะเมื่อมี PRD ซึ่งผู้ใช้ส่วนใหญ่ไม่มี)

**ช่องว่างที่พบ (draft v5 เทียบ PRD/UX template):**

| PRD/UX | draft ตอนนี้ | ช่องว่าง |
|---|---|---|
| §1 Goal + KPI + guardrail | `successCriteria`, `successMeasure` | ไม่บังคับตัวเลข/เป้า/guardrail |
| §5 User stories + persona | `userStories` (optional) | ไม่มี priority/persona label |
| §6 AC (failure, boundary) | scenarios + discovery `failure-path`, `input-boundary` | ครบเฉพาะ impact high/risk signal |
| §7 Glossary (terms not to mix) | `domainLanguage` | ไม่มี "คำที่ห้ามปน" |
| §8 Business rules `BR-nn` | requirements (prose) | ไม่มีชนิด rule ที่ต้องมี scenario |
| §9 Flow / state diagram | ไม่มี | entity ที่มี lifecycle ไม่มี state + transition ที่ห้าม |
| §11 NFR มีตัวเลข + วิธีวัด | `nfr` | ไม่บังคับตัวเลข/วิธีวัด |
| §15 Data (ข้อมูลส่วนบุคคล, retention) + permission matrix | `dataModel`, scenarios `access` | ไม่มี PII/retention; permission ไม่เป็น matrix action × role |
| §17 Error handling (ผู้ใช้เห็นอะไร) | `failureMatrix` | ไม่มีข้อความที่ผู้ใช้เห็น |
| §18 Open questions + ใครตอบ | `openQuestions` | ไม่มีผู้ตอบ/สิ่งที่กระทบ |
| UX §7 Screen states (empty/loading/error/success/no permission) | `uiStates` | ไม่บังคับ 5 state ต่อหน้าจอ |
| UX §8 Microcopy `MC-nn` | ไม่มี | ข้อความ error/empty/confirm ไม่ถูกกำหนด |
| UX §6 User flow + edge case | ไม่มี | flow หลัก + error path |
| UX §3 IA / §4 permission ต่อ feature × role | ไม่มี | หน้าใหม่ไม่บอกตำแหน่งในเมนู/สิทธิ์ |

**ไฟล์ที่เป็นเจ้าของ:** `workflow/validation/requirement-completeness.mjs` (ใหม่),
`workflow/draft/semantic-draft-templates.mjs` (ฟิลด์ optional ใหม่ + guidance),
`workflow/draft/draft-packet-render.mjs` (render), `workflow/validation/outline-contract.mjs`
(section ใหม่), `skills/change/*` (คำแนะนำการร่าง), `contracts/*` (approval page section),
`openspec/feature-map.json` (field `specs` — hotspot), `docs/adr/0007–0010`, glossary (EN/TH)

**ขึ้นกับ:** WS1a (level ใช้เลือกความละเอียดของ checklist) — stub ได้

**งาน**
- 9a. **Requirement completeness catalog** (`requirement-completeness.mjs`): แต่ละรายการมี id ตาม
  PRD/UX (`goal-kpi`, `stories`, `acceptance-failure`, `glossary`, `business-rules`, `state-model`,
  `nfr-measured`, `data-privacy`, `permission-matrix`, `error-messages`, `open-questions`,
  `ui-states`, `microcopy`, `user-flow`, `navigation`) พร้อมเงื่อนไขว่าเมื่อไหร่ต้องมี
  จากข้อมูลที่มีชนิดเท่านั้น (work type, riskSignals, impact, level จาก WS1, path ที่เป็น UI) ไม่อ่าน prose
  เช่น `feature` + UI path → ui-states, microcopy, user-flow; `access-control` → permission-matrix;
  `persisted-data-change` → data-privacy, state-model; L3+ → goal-kpi, business-rules, nfr-measured
- 9b. **ฟิลด์ draft ใหม่ (optional, ไม่เปลี่ยน v5 เดิม):** `businessRules[]` (`BR`, rule, scenario ids),
  `stateModel` (states, transitions, forbidden), `permissions[]` (action × role × allow/deny → scenario),
  `microcopy[]` (screen, kind, text), `flows[]` (main + error path, Mermaid), `kpi[]` (metric, target,
  guardrail) — ต่อยอดฟิลด์เดิม (`nfr` เพิ่ม `target`/`measure`, `dataModel` เพิ่ม `personal`/`retention`,
  `failureMatrix` เพิ่ม `userSees`, `uiStates` ครบ 5 state, `openQuestions` เพิ่ม `owner`/`affects`)
  ทุกรายการต้องชี้ scenario เพื่อให้กลายเป็นเทสต์ (หลักเดียวกับ productHandoff)
- 9c. **ไม่ block:** `change start` พิมพ์ `NOTE: requirement completeness` พร้อมรายการที่ขาดและตัวอย่าง
  JSON ที่ copy ได้; approval page มีส่วน "ความครบของ requirement" ให้ผู้อนุมัติเห็นก่อนกด;
  กฎที่บังคับอยู่แล้ว (required sections, discovery dimensions, productHandoff) ไม่เปลี่ยน
- 9d. **skill `change` และ template:** คำแนะนำการร่างตาม catalog (สั้น อ้าง PRD/UX template
  ไม่คัดลอก), ติดป้าย `[Data]/[Assumption]/[Decision]` ใน why/scratch ตามแนว PRD, ถามผู้ใช้เฉพาะ
  open question ที่เปลี่ยน scope (รวมครั้งเดียว)
- 9e. **render ลง OpenSpec:** proposal (KPI, business rules, open questions พร้อมผู้ตอบ), design
  (state model, flows Mermaid, permission matrix, microcopy), specs (ทุก BR/permission/state เป็น
  scenario) ในลำดับของ outline-contract
- 9f. **ความต่อเนื่องระดับโปรเจกต์:** onboard เสนอให้ import PRD/UX ที่มี (ด้วย `import-check.mjs`)
  และเก็บ glossary/permission matrix/microcopy ระดับโปรเจกต์ใน feature map (ใช้ซ้ำทุก change ไม่ต้องเขียนซ้ำ);
  readiness เกณฑ์ใหม่ชั้น prose `requirement-completeness` (สัดส่วน change ที่ archive แล้วครบตาม catalog)
- 9g. **วัดผล:** replay draft จาก 3 repo ผู้ใช้ → รายการที่ขาดต่อ change; เทียบกับสาเหตุที่ review/oracle จับได้
  (เช่น permission หรือ error path ที่หาย) เพื่อเลือกเงื่อนไขที่ได้ผลจริง

**test:** catalog ต่อเงื่อนไข, ฟิลด์ใหม่ validate + render, NOTE ไม่ block, draft v4/v5 เดิม compile ได้ผล
เหมือนเดิมทุก byte เมื่อไม่ใช้ฟิลด์ใหม่, outline-contract order test

**เกณฑ์รับงาน:** replay ส่วน 9g แสดงว่า ≥ 50% ของเหตุที่ review ตกด้วย requirement ที่หาย
จะถูก NOTE ตั้งแต่ change start; lifecycle ไม่มี gate ใหม่

**เอกสารของ repo นี้ (งานรอง):**
- 9h. feature ↔ spec: เพิ่ม `specs: [capability]` ใน feature map ทั้ง 22 feature + check ใน
  `project-feature-map.mjs` (ทุก spec อยู่ใน ≥ 1 feature, ทุก feature มี ≥ 1 spec) และ
  `scripts/docs/feature-map.mjs` render ลง `docs/feature-map.md`
- 9i. spec drift: รัน `cloop spec-drift` (read-only) แล้วแก้ requirement ที่ `missing-file`/`no-origin`
- 9j. living spec สำหรับฟีเจอร์ใหม่: `risk-levels`, `quality-context`, `build-self-check`,
  `architecture-layers`, `requirement-completeness` (หลัง implement) แบบ SHALL + scenario
- 9k. ADR 0007 risk levels L1–L5 (advisory), 0008 layer-aware boundaries, 0009 build-time
  self-check + reuse, 0010 requirement completeness; glossary เพิ่มคำเหล่านี้ (EN/TH)

**เกณฑ์รับงานส่วน repo นี้:** feature map 22/22 มี spec, docs consistency + docs build ผ่าน

### WS10 — การวัดผล

- 10a. replay offline ต่อ WS (CRAP replay ทำแล้ว; WS2 envelope replay; WS3 reuse replay)
- 10b. หลัง release: paid A/B ตาม `bench:openspec-native:ab plan` (ต้องอนุมัติงบแยก)
- 10c. `cloop outcomes` ของ 3 repo เมื่อแต่ละ repo มี ≥ 15 งานใหม่ → เทียบกับ § 2

---

## 5. การทำงานแบบ agent team

### 5.1 Waves

| Wave | สายที่ทำขนาน | เข้า wave ได้เมื่อ |
|---|---|---|
| A | WS1 (1a–1e), WS3, WS4 (4a–4b, 4d), WS6, WS8, WS9 (9a, 9b, 9h, 9i) | เริ่มได้เลย |
| B | WS2, WS4 (4c, 4e, 4f), WS5, WS7, WS9 (9c–9g, 9j, 9k) | interface § 5.4 ของ A merge แล้ว |
| C | รวม hotspot, เอกสาร, protocol pin, gate เต็ม, smoke, release, WS10 | B ผ่าน affected gate ทุกสาย |

### 5.2 การแยกพื้นที่

- แต่ละ worker ใช้ git worktree ของตัวเอง: `git worktree add ../cl-ws<N> -b ws<N> main`
  (ไม่แชร์ cwd เพื่อไม่ทับไฟล์กัน)
- worker แก้เฉพาะไฟล์ที่ WS ของตนเป็นเจ้าของ (§ 4) ถ้าต้องแตะไฟล์อื่นให้ส่ง "hotspot request"
  ถึง integrator พร้อม patch ไม่แก้เอง
- ห้าม commit ลง main; integrator (session นี้) เป็นคน merge ทีละสาย rebase ต่อกัน แล้วรัน gate

### 5.3 Hotspot (เจ้าของคนเดียว = integrator)

`src/harness/protocol.json`, `src/harness/commands.json`, `runtime/core/cli-router.mjs`,
`quality/pyramid-readiness.mjs`, `quality/quality-runtime.mjs` (ส่วนที่หลายสายแตะ),
`CHANGELOG.md`, `docs/feature-map.json`, `openspec/feature-map.json`,
`src/harness/CONSUMER-QUALITY.md`, `website/docs/**`, `quality/foundation-quality.json`,
`src/tests/run-all.sh`, `src/tests/suite-durations.tsv`

worker ส่ง (1) patch ของ hotspot (2) ย่อหน้าเอกสาร (3) บรรทัด CHANGELOG ใน report;
integrator รวมใน wave C

### 5.4 Interface ที่ตกลงก่อนเริ่ม (stub ได้)

```js
// WS1 → WS2, WS5
classifyChangeRisk({ paths, draft, table }) // { level: "L1".."L5"|null, source, reasons, missing: string[] }
// WS4 → WS2
layerOf(path, config)                      // { module, layer, mayImport: string[] } | null
// WS6 → WS2
recurringReviewFindings(root, folder)      // [{ code, summary, changes: n }] (≤ 3)
// WS3 → WS5
laneStatus(path).history[]                 // { status, durationMs, inputDigest, caught?, at }
```

### 5.5 Brief ที่ส่งให้ worker แต่ละคน (แม่แบบ)

```text
Repo: /Users/hashtagf/Desktop/Work/changeloop (พัฒนาตรง ห้ามใช้ Change Loop change)
อ่านก่อน: AGENTS.md, CLAUDE.md, docs/reports/pyramid-agent-speed-plan-2026-12-02.md § <WS>
Worktree: ../cl-ws<N> branch ws<N> จาก main
ไฟล์ที่แก้ได้: <รายการ § 4>; hotspot ห้ามแก้ ส่งเป็น patch ใน report
Interface: <§ 5.4 ที่เกี่ยว>
Skill: <coding-discipline, test-design, hexagonal-backend (WS4), prd (9a), ux-design (9b)>
ตรวจ: test ใหม่ระดับต่ำสุด + rtk test bash src/tests/run-all.sh --affected + rtk git diff --check
ห้าม: commit/push, paid run, แก้ repo ผู้ใช้ (ใช้สำเนา/fixture)
Report: SUMMARY / CHANGES (ไฟล์) / CHECKS (คำสั่ง+ผล) / HOTSPOT PATCHES / DOC SNIPPETS / BLOCKERS
```

### 5.6 Integration (wave C)

1. merge สายตามลำดับ dependency: WS4 → WS1 → WS3 → WS6 → WS2 → WS5 → WS7 → WS8 → WS9
2. ใส่ hotspot patches, protocol pin, command registry, CHANGELOG, feature map (render ใหม่)
3. `rtk test bash src/tests/run-all.sh` + docs consistency + docs build + `git diff --check`
4. push (เมื่อผู้ใช้สั่ง) → CI `--full` → paid smoke (งบแยก) → release
5. WS10 วัดผล

---

## 6. ความเสี่ยง

| ความเสี่ยง | ป้องกัน |
|---|---|
| envelope ใหญ่ขึ้นจน context แพง | งบ 1.5 KiB + จัดลำดับ + วัด token ใน replay |
| reuse ผลผิด content | digest รวม baseline/policy/adapter; test กรณี baseline เปลี่ยน |
| L1–L5 ทำให้งานที่ค้าง invalid | fingerprint byte-identical เมื่อไม่เปิด, migration ไม่บังคับ |
| module-boundaries digest เปลี่ยนทำ baseline เก่าใช้ไม่ได้ | เปลี่ยนเฉพาะ repo ที่ใช้ภาษาใหม่/layers; doctor บอกให้เขียน baseline ใหม่ |
| merge conflict หลายสาย | ไฟล์เจ้าของเดียว + hotspot ผ่าน integrator |
| PRD/UX ค้างที่ CONFIRM ของผู้ใช้ | ทำขนาน ไม่ block โค้ด; ถาม brief ครั้งเดียวรวมกัน |

## 7. สิ่งที่ต้องให้ผู้ใช้ตัดสิน (รวมถามครั้งเดียว)

1. ~~brief ของ PRD/UX~~ ตัดสินแล้ว: ใช้แนวคิด template ทำ WS9 ไม่เขียน PRD ของ repo นี้ (q 46cfa450)
2. baseline ใหม่ของ WS8 (formatting, CRAP) — decision-ref
3. งบ paid A/B หลัง release (WS10b)
4. อนุญาตให้ spawn worker ตาม § 5 (ตอนนี้โหมดแตกตัวอัตโนมัติปิด)
