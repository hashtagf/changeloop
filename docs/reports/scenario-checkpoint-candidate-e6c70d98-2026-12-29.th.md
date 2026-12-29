# Scenario checkpoint: v3.7.21 candidate `e6c70d98` — 2026-12-29

[English](scenario-checkpoint-candidate-e6c70d98-2026-12-29.md)

**สถานะ:** รันครบ 37 lane ที่เสียเงินบน Claude Code ด้วย `claude-sonnet-5-6` lane ละ 1 ครั้งบน commit เดียวที่สะอาด
**ผล 37/37 ถึง archived และผ่านเทสต์ลับ** (391/391 ข้อ) ตั้งแต่รอบแรก ไม่ต้องรันซ้ำ
โมเดล, fixture และ prompt ตรงกับ [v3.7.20](scenario-checkpoint-candidate-a81fc063-2026-12-28.th.md) รุ่นนี้เปลี่ยนแค่ skill สองตัวที่เปิดเมื่อต้องใช้และเอกสาร
โค้ด runtime ไม่เปลี่ยน เวลารวมช้าลง 7% แต่ไม่มี lane ใดเปิด skill ที่เปลี่ยน จึงไม่นับว่าเป็นผลของรุ่นนี้ และรัน lane ละครั้งเดียว

## ขอบเขตและเงื่อนไข

| รายการ | ค่า |
|---|---|
| Candidate | `e6c70d98b70a9e40227f30d0d0a42054fd610933`, worktree สะอาด, CI ผ่าน ([run 52472603721](https://github.com/hashtagf/changeloop/actions/runs/52472603721)) |
| สิ่งที่เปลี่ยนจาก v3.7.20 | `test-design` และ `ux-ui-principles` อัปเดตเป็น `hashtagf/skills` 0.18.1; ข้อความเรื่องรุ่นของ draft ในแม่แบบและคู่มือ; เทสต์ที่ล็อกต้นทางของ skill ไม่มีอะไรเปลี่ยนใน `src/harness/runtime` |
| Lane | ทุกแถว paid ของ `openspec-native-matrix.json` (37) รันทีละ lane consumer ทิ้งได้แยกต่อ lane; เรียงตาม matrix โดยให้ `order-inventory` สอง lane อยู่ท้าย |
| Host / โมเดล | Claude Code 2.1.358 (v3.7.20 รันบน 2.1.357), ขอและได้ `claude-sonnet-5-6` ทุก lane |
| Toolchain | Node v26.11.1, macOS arm64 |
| สิทธิ์ | เจ้าของสั่งออก 3.7.21 โดยรันครบทุก lane; เพดาน US$35 |
| การตรวจที่ไม่เสียเงิน | default gate ไม่ผ่านหนึ่งชุดเพราะเลขรุ่นเก่าในเทสต์; หลังแก้ ชุดที่กระทบ (11), เอกสาร 146/146 และ CI เต็มผ่าน; sentinel และ `release:preflight` ผ่าน |
| ค่าใช้จ่าย | **US$23.01**: host US$14.62 และ reviewer US$8.39 (41 รีวิว) วัดได้ครบทุก lane |
| การตรวจส่งมอบ | คำสั่งปกติของโปรเจกต์ การติดตั้งใหม่ และเทสต์หลังติดตั้ง ผ่าน 37/37 lane; วัดคุณภาพได้ 37/37 |
| หลักฐานดิบ | นอก Git: `src/tests/bench/results/e2e-cc-all-e6c70d98-2026-12-29/`; ไฟล์เก็บ `e2e-cc-e6c70d98-2026-12-29.tar.gz`, SHA-256 `d5ac3bbd4e91871980db72721eda7b00cb08e3b49566d7e0838e500eb7fb04e0` |
| บันทึก lane | [`benchmarks/3.7.21.json`](benchmarks/3.7.21.json) |

## ผล

| | 3.7.20 | 3.7.21 | เปลี่ยน |
|---|---|---|---|
| ผ่าน (archived และเทสต์ลับผ่าน) | 37/37 | 37/37 | |
| เวลารวมของ lane | 74.3 นาที | 79.8 นาที | +7% |
| เวลาเมื่อไม่นับ `order-inventory-lifecycle` | 59.6 นาที | 62.1 นาที | +4% |
| ค่าใช้จ่าย host | US$13.99 | US$14.62 | +5% |
| ค่าใช้จ่าย host เมื่อไม่นับ `order-inventory-lifecycle` | US$12.55 | US$12.17 | −3% |
| ค่า reviewer | US$7.99 | US$8.39 | +5% |
| Model request | 397 | 375 | −6% |

แต่ละช่องคือ ผ่านไหม, คะแนนเทสต์ลับ, เวลาเป็นนาที และค่าใช้จ่าย host (ไม่รวม reviewer)

| Lane | 3.7.20 | 3.7.21 |
|---|---|---|
| add-metrics | ✅ 8/8 · 1.01 min · $0.243 | ✅ 8/8 · 1 min · $0.192 |
| bare-node-boundary | ✅ 6/6 · 0.96 min · $0.222 | ✅ 6/6 · 1 min · $0.276 |
| cart-coupons | ✅ 11/11 · 1.46 min · $0.297 | ✅ 11/11 · 1.5 min · $0.291 |
| client-version-gate | ✅ 9/9 · 1.68 min · $0.318 | ✅ 9/9 · 0.99 min · $0.208 |
| config-flag | ✅ 11/11 · 1.01 min · $0.211 | ✅ 11/11 · 1.02 min · $0.221 |
| database-migration-rollback | ✅ 6/6 · 1.37 min · $0.368 | ✅ 6/6 · 1.55 min · $0.293 |
| dependency-upgrade | ✅ 8/8 · 1.22 min · $0.32 | ✅ 8/8 · 1.83 min · $0.337 |
| deprecate-option | ✅ 8/8 · 1.27 min · $0.289 | ✅ 8/8 · 1.24 min · $0.271 |
| feature-experiment | ✅ 8/8 · 1.01 min · $0.208 | ✅ 8/8 · 1.47 min · $0.237 |
| idempotent-refund | ✅ 12/12 · 2.79 min · $0.432 | ✅ 12/12 · 2.94 min · $0.481 |
| infra-config | ✅ 9/9 · 0.92 min · $0.229 | ✅ 9/9 · 0.94 min · $0.228 |
| interactive-ui-states | ✅ 10/10 · 2.08 min · $0.415 | ✅ 10/10 · 1.97 min · $0.377 |
| library-cli-flag | ✅ 8/8 · 0.88 min · $0.201 | ✅ 8/8 · 0.87 min · $0.197 |
| ml-eval-threshold | ✅ 9/9 · 1.06 min · $0.218 | ✅ 9/9 · 1.14 min · $0.228 |
| multi-service-event-flow | ✅ 6/6 · 1.51 min · $0.364 | ✅ 6/6 · 1.4 min · $0.298 |
| notes-api | ✅ 13/13 · 2.79 min · $0.426 | ✅ 13/13 · 2.89 min · $0.398 |
| order-inventory | ✅ 19/19 · 5.74 min · $0.929 | ✅ 19/19 · 5.48 min · $0.813 |
| order-inventory-lifecycle | ✅ 27/27 · 14.76 min · $1.44 | ✅ 27/27 · 17.77 min · $2.456 |
| owner-only-delete | ✅ 9/9 · 1.38 min · $0.289 | ✅ 9/9 · 1.31 min · $0.267 |
| platform-migration | ✅ 10/10 · 1.09 min · $0.222 | ✅ 10/10 · 1.18 min · $0.243 |
| platform-refund-slice | ✅ 12/12 · 3.11 min · $0.767 | ✅ 12/12 · 2.92 min · $0.687 |
| platform-tenant-contract | ✅ 15/15 · 4.14 min · $1.092 | ✅ 15/15 · 4.92 min · $1.238 |
| privacy-erasure | ✅ 9/9 · 1.24 min · $0.253 | ✅ 9/9 · 1.38 min · $0.276 |
| product-handoff | ✅ 10/10 · 1.58 min · $0.359 | ✅ 10/10 · 1.49 min · $0.346 |
| project-tracker-api | ✅ 33/33 · 3.2 min · $0.523 | ✅ 33/33 · 4.07 min · $0.6 |
| python-api-validation | ✅ 5/5 · 0.65 min · $0.173 | ✅ 5/5 · 0.71 min · $0.183 |
| refactor-no-reproduction | ✅ 6/6 · 1.16 min · $0.203 | ✅ 6/6 · 1.44 min · $0.265 |
| regression-fix-with-fixes | ✅ 10/10 · 1.65 min · $0.333 | ✅ 10/10 · 0.81 min · $0.183 |
| security-hotfix | ✅ 9/9 · 1.49 min · $0.309 | ✅ 9/9 · 1.84 min · $0.329 |
| shop-ops-modules | ✅ 11/11 · 1.45 min · $0.342 | ✅ 11/11 · 1.2 min · $0.234 |
| shop-ops-modules-parallel | ✅ 11/11 · 1.2 min · $0.354 | ✅ 11/11 · 1.18 min · $0.238 |
| speed-up-search | ✅ 11/11 · 1.27 min · $0.358 | ✅ 11/11 · 1.19 min · $0.337 |
| tiny-feature | ✅ 8/8 · 0.64 min · $0.151 | ✅ 8/8 · 0.69 min · $0.151 |
| typescript-react-state | ✅ 6/6 · 1.06 min · $0.164 | ✅ 6/6 · 2.05 min · $0.236 |
| visual-prototype-drift | ✅ 8/8 · 1.04 min · $0.228 | ✅ 8/8 · 1.2 min · $0.237 |
| visual-prototype-match | ✅ 7/7 · 1.34 min · $0.354 | ✅ 7/7 · 1.23 min · $0.375 |
| webhook-integration | ✅ 13/13 · 2.1 min · $0.384 | ✅ 13/13 · 2.02 min · $0.394 |

## สิ่งที่พบ

1. **`order-inventory-lifecycle` ช้าลงและแพงขึ้น:** จาก 14.8 เป็น 17.8 นาที และจาก US$1.44 เป็น US$2.46
   `change amend` ถูกปฏิเสธ 4 ครั้ง (v3.7.20 ครั้งเดียว): รูปแบบของ amendment ผิด 2 ครั้ง, task อ้าง requirement ที่ไม่มี 1 ครั้ง
   และขาด evidence capabilities 1 ครั้ง โค้ดส่วน amendment เหมือนกันทั้งสองรุ่น ผลของ v3.7.20 ใน lane นี้
   (ถูกปฏิเสธครั้งเดียว 14.8 นาที) จึงมีส่วนที่เป็นรอบที่ออกมาดี แม่แบบยังเปิดช่องให้พลาดแบบนี้ได้
2. **skill ที่เปลี่ยนไม่ได้ถูกใช้:** ไม่มี lane ใดเปิด `test-design` หรือ `ux-ui-principles` ไฟล์ skill ที่ถูกเปิดมีแต่ของ `change`
   ใน 18 lane เท่ากับ v3.7.20 checkpoint นี้ยืนยันว่าขั้นตอนยังส่งมอบงานได้ แต่ไม่บอกว่าเนื้อหา skill ใหม่ช่วยหรือไม่
3. **`change start --intent` ไม่ถูกปฏิเสธเพราะรูปแบบ:** การปฏิเสธเพราะรูปแบบลดจาก 2 เหลือ 0 และเพราะความเสี่ยงจาก 6 เหลือ 4
   บนโค้ดเดิม จึงเป็นความแกว่งระหว่างรอบ
4. **คุณภาพ:** 5 lane จบโดยมีฟังก์ชันเกินเพดาน CRAP `order-inventory-lifecycle` เพิ่มเข้ามา (หนึ่งฟังก์ชันที่ 32.01)
   ส่วน `platform-tenant-contract` ไม่มีแล้ว
5. **memory ไม่ได้ถูกใช้:** ไม่มี lane ใดได้รับ `premiseCheck`

## ไม่ได้ครอบคลุม

- พฤติกรรมของ skill ที่อัปเดตเมื่อ agent ใช้จริง
- Pi และ host อื่น และการรันซ้ำทั้งชุด (lane ละ 1 ครั้ง)
