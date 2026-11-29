<!-- change-loop:generated-investigation-report:v1 -->
# รายงานการสำรวจปัญหา: proof-speed-regression

**สถานะ:** ข้อสรุปปัจจุบัน

อัปเดต: 2026-11-29T03:42:25.993Z · 9fccbdde398925792be07c5d4c04c5ba0c7b0c4371deedca0939a145c31956fd

## ปัญหา

หลังติดตั้งระบบคุณภาพ (2026-11-24) อัตราผ่าน proof รอบแรกลดจาก 84% เหลือ 59% และเวลาต่องานเฉลี่ยเพิ่มจาก 1.12 เป็น 1.27 ชม. ต้องรู้ว่ามาจากอะไร ส่วนไหนเป็นของเสียที่ตัดได้ และตัวเลขนี้เทียบกันได้จริงหรือไม่

## ความต้องการและบริบทที่บันทึกไว้

**เป้าหมาย:** รู้สาเหตุที่ proof ผ่านรอบแรกน้อยลงและงานช้าลง จาก log จริง แยกส่วนที่เป็นการจับข้อบกพร่องจริงออกจากของเสีย

**ผลลัพธ์ที่ต้องการ:** สาเหตุที่วัดได้ พร้อมข้อเสนอแก้ที่ตัดของเสียโดยไม่ลดการตรวจ


### ผู้เกี่ยวข้อง

- maintainer
- coding agent

### ขอบเขต

- cloop outcomes
- Prove providers
- findings preflight
- review repair
- Build task verify

### ข้อกำหนดล่าสุด

- **r1@1** [behavior / confirmed] ตัวเลขก่อน/หลัง onboarding ต้องเทียบกันได้ หรือบอกชัดว่าเทียบไม่ได้เพราะชุดการตรวจเปลี่ยน; ที่มา: agent (u-goal, u-ab); เหตุผล: ผู้ใช้เลือกทำ A และ B ซึ่งเป็นการแก้ตามข้อนี้
- **r2@1** [behavior / confirmed] ข้อบกพร่องที่ตรวจเจอได้ถูกกว่าก่อน Prove ต้องถูกเจอก่อน Prove ไม่ใช่หลัง gate เต็ม; ที่มา: agent (u-goal, u-ab); เหตุผล: ผู้ใช้เลือกทำ A และ B ซึ่งเป็นการแก้ตามข้อนี้

### ผลทดลองและข้อจำกัด (ไม่ใช่ proof)

- **x-cause-split** [complete]: proof รอบแรกที่ไม่ผ่านมาจาก review repair หรือ provider ล้ม แยกตามก่อน/หลัง onboarding; เกณฑ์ตัดสิน: นับทุกงาน archived ที่มี evidence; ผลที่พบ: วิธี: cloop outcomes (JSON) + อ่าน status ของ provider log ใน proof รอบแรกของทุกงานที่ archived / ก่อน: 7/44 ไม่ผ่านรอบแรก ทั้ง 7 มาจาก review repair, provider ไม่เคยล้ม. หลัง: 21/51 ไม่ผ่าน = review repair อย่างเดียว 9, provider ล้ม 12 (ทั้ง 12 คือ static-analysis), ทั้งสองอย่าง 5; ข้อจำกัด: ใช้ firstProofPass ตามนิยามของ outcomes-runtime ไม่ได้ดูว่า review finding แต่ละข้อถูกต้องหรือไม่; refs: r1@1
- **x-provider-coverage** [complete]: ชุด provider ที่ Prove รันเปลี่ยนหลัง onboarding หรือไม่; เกณฑ์ตัดสิน: นับ provider ต่องานในสองช่วง; ผลที่พบ: วิธี: นับ provider ที่รันในแต่ละงาน / static-analysis (gate เต็ม run-all.sh) รันใน 7/44 งานก่อน onboarding และ 50/51 งานหลัง; ข้อจำกัด: งานเก่าบางงานไม่มีโฟลเดอร์ artifacts (5 งานก่อน onboarding); refs: r1@1
- **x-static-failures** [complete]: static-analysis ล้มเพราะชุดเทสต์อะไร; เกณฑ์ตัดสิน: อ่านชุดที่ล้มของทุกงานที่ล้ม; ผลที่พบ: วิธี: อ่านชุดเทสต์ที่ล้มใน static-analysis ของ proof รอบแรก 13 งาน / lint ratchet (ไฟล์โตเกิน baseline) 5 งาน; เทสต์ข้ามชุดที่งานไม่ได้รันตอน Build (quality tooling, repository onboarding, permission allowlist, review repair attempt store, context budgets, workflow documentation contracts ฯลฯ) 10 งาน; ข้อจำกัด: ดึงชื่อชุดจากบรรทัด ✗ ใน log อาจตกบางชุดเมื่อ log ถูกตัด; refs: r2@1
- **x-time** [complete]: เวลาหายไปกับอะไร และเวลาต่องานเพิ่มจริงหรือไม่; เกณฑ์ตัดสิน: durationMs ของ provider และ lead time มัธยฐานเทียบค่าเฉลี่ย; ผลที่พบ: วิธี: อ่าน durationMs ใน provider log ของทุก collect หลัง onboarding / static-analysis มัธยฐาน 149 วินาทีต่อรอบ (lane test = run-all.sh 129 วินาที, lane findings อื่นรวม ~15 วินาที), 104 รอบรวม 268 นาที; discovery/test ~8 วินาที. lead time มัธยฐาน 0.23 → 0.27 ชม.; ค่าเฉลี่ยถูกดึงด้วย 2 งานที่ค้างข้ามคืน (10.9 และ 12.2 ชม.); ข้อจำกัด: lead time นับเวลารอผู้ใช้และเวลาว่างรวมด้วย; ใช้ข้อมูลรอบเดียว ไม่มีการทำซ้ำ; refs: r1@1, r2@1
- **x-preflight** [complete]: preflight ของ 2026-11-28 ตัดความล้มแบบไหนไปแล้ว; เกณฑ์ตัดสิน: เทียบวัน archive ของงานที่ล้มกับวันที่ preflight ขึ้น; ผลที่พบ: วิธี: เทียบวัน archive กับ prove-quality-preflight (2026-11-28 16:01) / lint ratchet ล้มใน Prove ทั้ง 5 งานเกิดก่อนหรือระหว่างที่ preflight ยังไม่ขึ้น; หลัง preflight ไม่มีงานไหนล้มเพราะ ratchet ใน Prove อีก แต่ยังล้มเพราะเทสต์ข้ามชุด (codebase-layer-strength, lesson-loop-closure) และ review repair (6 จาก 7 งาน); ข้อจำกัด: มีงานหลัง preflight แค่ 7 งาน; refs: r2@1

### สาระจากบทสนทนา

- **u-goal** [user]: เลือก: หาสาเหตุที่ proof ช้าลง, แก้จุดเล็กที่ค้างอยู่, เพิ่มคะแนนชั้นของ repo นี้, ลดหนี้คุณภาพโค้ด (answer to question cc1b9552)
- **u-ab** [user]: ทำ A และ B; Land และ push main ทุกงาน (answer to question fad33f39)

### ช่องว่างของประวัติที่เข้าถึงไม่ได้

- งานก่อน onboarding 37 จาก 44 ไม่ได้รัน gate เต็มใน Prove จึงไม่รู้ว่าถ้ารันจะผ่านรอบแรกเท่าไร

## ข้อสรุปปัจจุบัน

การลดของอัตราผ่าน proof รอบแรก (84% → 59%) ส่วนใหญ่มาจากการวัดที่เปลี่ยน: หลัง onboarding Prove รัน gate เต็มในแทบทุกงาน (ก่อนหน้า 7/44) และทั้ง 12 งานที่ provider ล้มคือ gate นั้น ไม่นับงานที่ล้มเพราะ gate อย่างเดียว อัตราคือ 73%. เวลาไม่ได้แย่ลงจริง: lead time มัธยฐาน 0.23 → 0.27 ชม. ค่าเฉลี่ยถูกดึงด้วย 2 งานที่ค้างข้ามคืน. ของเสียที่ตัดได้มีสองแบบ: (1) ไฟล์โตเกิน ratchet เจอหลัง gate 2.5 นาที ซึ่ง preflight ของ 2026-11-28 แก้แล้ว (หลังจากนั้นไม่มีอีก) (2) เทสต์ข้ามชุดพังเจอหลัง gate เต็ม ยังเกิดอยู่ แก้ได้ด้วย preflight ที่รันเทสต์ affected (ทางเลือก A). review repair ยังเป็นสาเหตุหลักที่เหลือ (6/7 งานหลัง preflight) และตอนนี้มีรหัสหมวดแล้ว ต้องสะสม 3+ งานก่อนรู้ว่าหมวดไหนซ้ำ. แนะนำทำ A + B เป็นงานเดียว

## ข้อเสนอแนะและเหตุผล

 — 

ยังไม่ได้บันทึก

## ข้อเท็จจริงที่มีแหล่งอ้างอิง

- **first-pass-definition:** firstProofPass เป็น false เมื่อมี review repair อย่างน้อยหนึ่งรอบ หรือ provider ใดใน proof รอบแรก exit ไม่เป็น 0 ([.claude/harness/runtime/observability/outcomes-runtime.mjs](<../../.claude/harness/runtime/observability/outcomes-runtime.mjs>))
- **gate-now-in-proof:** หลัง onboarding quality config ทำให้ Prove รัน gate เต็ม (run-all.sh) ในแทบทุกงาน ก่อนหน้านั้นรันแค่บางงาน การเทียบก่อน/หลังจึงเทียบชุดการตรวจที่ต่างกัน ([quality/foundation-quality.json](<../../quality/foundation-quality.json>), [.claude/harness/runtime/observability/outcomes-runtime.mjs](<../../.claude/harness/runtime/observability/outcomes-runtime.mjs>))
- **preflight-covers-findings-only:** preflight ก่อน Prove รันเฉพาะ findings lane (lint, type-check, file-size, nesting-depth, duplication, workaround-comments, module-boundaries) ไม่รันเทสต์ที่ได้รับผลกระทบจากไฟล์ที่แก้ ([openspec/changes/archive/2026-11-28-prove-quality-preflight/specs/quality-tooling/spec.md](<../changes/archive/2026-11-28-prove-quality-preflight/specs/quality-tooling/spec.md>))
- **affected-exists:** run-all.sh มีโหมด --affected ที่เลือกชุดเทสต์จากไฟล์ที่เปลี่ยน ([.claude/tests/run-all.sh](<../../.claude/tests/run-all.sh>))

## สมมติฐานและหลักฐาน

- **h-measurement — มีหลักฐานสนับสนุน:** ส่วนใหญ่ของการลดลงเป็นผลจากการวัดที่เปลี่ยน (gate เข้ามาอยู่ใน Prove) ไม่ใช่ agent ทำงานแย่ลง: ถ้าไม่นับงานที่ล้มเพราะ static-analysis อย่างเดียว อัตราหลัง onboarding คือ 37/51 = 73%; หลักฐาน: first-pass-definition, gate-now-in-proof
- **h-late-discovery — มีหลักฐานสนับสนุน:** เทสต์ข้ามชุดที่พังเจอช้า: เจอหลัง gate เต็ม ~2.5 นาทีและ proof รอบใหม่ ทั้งที่ --affected หาได้ตั้งแต่ Build; หลักฐาน: preflight-covers-findings-only, affected-exists
- **h-time-regression — มีหลักฐานหักล้าง:** เวลาต่องานเพิ่มขึ้นจริงอย่างมีนัย; หลักฐาน: first-pass-definition

## ทางเลือกและข้อแลกเปลี่ยน

### A-affected-preflight

preflight ก่อน Prove รันเทสต์ที่ได้รับผลกระทบจากไฟล์ที่ change แก้ (โปรเจกต์ประกาศคำสั่ง affected ใน quality config; repo นี้ใช้ run-all.sh --affected) จำผลด้วย hash เนื้อหาเหมือน findings lane และคืน REPAIR พร้อมชุดที่ล้มก่อน Prove

ข้อค้นพบ:

ยังไม่ได้บันทึก

ข้อแลกเปลี่ยน:

ยังไม่ได้บันทึก

แหล่งอ้างอิง: 

ต้นแบบ (ไม่ใช่หลักฐานพิสูจน์): ยังไม่ได้บันทึก

### B-comparable-outcomes

cloop outcomes รายงานการเปลี่ยนชุด provider ระหว่างก่อน/หลัง onboarding และแสดงอัตราผ่านรอบแรกเฉพาะ provider ที่รันทั้งสองช่วง พร้อมแยกสาเหตุ (review repair / provider ไหน)

ข้อค้นพบ:

ยังไม่ได้บันทึก

ข้อแลกเปลี่ยน:

ยังไม่ได้บันทึก

แหล่งอ้างอิง: 

ต้นแบบ (ไม่ใช่หลักฐานพิสูจน์): ยังไม่ได้บันทึก

### C-reopen-verify

advance หลัง amendment ที่ reopen task รัน verify ของ task นั้นทันทีแทนการคืน EDIT ก่อน

ข้อค้นพบ:

ยังไม่ได้บันทึก

ข้อแลกเปลี่ยน:

ยังไม่ได้บันทึก

แหล่งอ้างอิง: 

ต้นแบบ (ไม่ใช่หลักฐานพิสูจน์): ยังไม่ได้บันทึก

## การตัดสินใจ

- **fix-scope — ตัดสินใจแล้ว:** แก้ proof ช้าด้วยทางเลือกไหน
  ตัวเลือก: A และ B เป็นงานเดียว; ข้อเสนอแนะและเหตุผล: ผู้ใช้เลือก; หลักฐาน: ยังไม่ได้บันทึก

## สิ่งที่ยังไม่รู้และงานที่เหลือ

ยังไม่ได้บันทึก

## แหล่งอ้างอิง

- [.claude/harness/runtime/observability/outcomes-runtime.mjs](<../../.claude/harness/runtime/observability/outcomes-runtime.mjs>)
- [.claude/tests/run-all.sh](<../../.claude/tests/run-all.sh>)
- [openspec/changes/archive/2026-11-28-prove-quality-preflight/specs/quality-tooling/spec.md](<../changes/archive/2026-11-28-prove-quality-preflight/specs/quality-tooling/spec.md>)
- [quality/foundation-quality.json](<../../quality/foundation-quality.json>)

## ขั้นตอนถัดไป

พร้อมเสนอ Change โดยยังต้องมีเจตนาของผู้ใช้

The investigation is source-grounded and has a terminal conclusion.

คำสั่งที่ agent ใช้ทำต่อ:

```text
cloop investigate openspec/investigations/proof-speed-regression.json
```

