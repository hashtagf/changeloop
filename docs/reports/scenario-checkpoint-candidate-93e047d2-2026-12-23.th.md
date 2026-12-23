# Scenario checkpoint: v3.7.19 candidate `93e047d2` — 2026-12-23

[English](scenario-checkpoint-candidate-93e047d2-2026-12-23.md)

**สถานะ:** รันครบ 37 lane ที่เสียเงินบน Claude Code ด้วย `claude-sonnet-5-6` lane ละ 1 ครั้งบน commit เดียวที่สะอาด
**ผล 37/37 ถึง archived และผ่านเทสต์ลับ** (391/391 ข้อ) ตั้งแต่รอบแรก ไม่ต้องรันซ้ำ นี่เป็น checkpoint แรกบน Sonnet 5.6
ส่วน [v3.7.18](scenario-checkpoint-candidate-982bcb79-2026-12-22.th.md) ใช้ Sonnet 5.5 และ Claude Code รุ่นเก่ากว่า
จึง**ไม่**สรุปว่าเวลา ค่าใช้จ่าย หรือจำนวน request ที่ต่างกันมาจาก Change Loop และ `lane-results.mjs compare` ไม่รวมยอด lane ใดเลย
ความสามารถใหม่ด้าน memory ไม่ได้ทำงานใน lane ใด ผลนี้จึงบอกว่าไม่ทำให้พัง ไม่ได้บอกว่าช่วย

## ขอบเขตและเงื่อนไข

| รายการ | ค่า |
|---|---|
| Candidate | `93e047d2d01dc9f72256ea1112cb5d48ae6ec628`, worktree สะอาด, CI ผ่าน ([run 51366051007](https://github.com/hashtagf/changeloop/actions/runs/51366051007)) |
| Lane | ทุกแถว paid ของ `openspec-native-matrix.json` (37) ตามลำดับของ v3.7.18 รันทีละ lane consumer ทิ้งได้แยกต่อ lane |
| Host / โมเดล | Claude Code 2.1.357, ขอและได้ `claude-sonnet-5-6` ทุก lane; v3.7.18 ใช้ 2.1.346 กับ `claude-sonnet-5-5` |
| Toolchain | Node v26.11.1, macOS arm64 |
| สิทธิ์ | เจ้าของสั่ง push, ทดสอบแบบเสียเงิน แล้ว release; ครบ 37 lane เพดาน US$45 สำหรับรอบนี้ |
| การตรวจที่ไม่เสียเงิน | default gate 303/303 และเอกสาร 146/146 ก่อน commit; sentinel และ `release:preflight` ผ่าน |
| ค่าใช้จ่าย | อย่างน้อย **US$22.56**: host US$14.83 และ reviewer US$7.73 (36 รีวิว) `shop-ops-modules-parallel` ไม่มีค่า host (วัดไม่ได้) และ `order-inventory-lifecycle` วัดได้บางส่วน |
| การตรวจส่งมอบ | คำสั่งปกติของโปรเจกต์ การติดตั้งใหม่ และเทสต์หลังติดตั้ง ผ่าน 37/37 lane; วัดคุณภาพได้ 37/37 |
| หลักฐานดิบ | นอก Git: `src/tests/bench/results/e2e-cc-all-93e047d2-2026-12-23/`; ไฟล์เก็บ `e2e-cc-93e047d2-2026-12-23.tar.gz`, SHA-256 `103c436532fb1db5f13db8c94486f9e6abe72eb86e6c354db33cfb7f39101d8a` |
| บันทึก lane | [`benchmarks/3.7.19.json`](benchmarks/3.7.19.json) เป็นบันทึกแรกที่เก็บชื่อโมเดล |

## ผล

วางเทียบให้ดูเท่านั้น ทั้งโมเดลและรุ่นของ host เปลี่ยน จึงไม่ใส่ช่องเปอร์เซ็นต์ที่เปลี่ยน

| | 3.7.18 (Sonnet 5.5) | 3.7.19 (Sonnet 5.6) |
|---|---|---|
| ผ่าน (archived และเทสต์ลับผ่าน) | 37/37 หลังแก้หนึ่งจุดและรันซ้ำ 3 lane | 37/37 ตั้งแต่รอบแรก |
| เวลารวมของ lane | 110.7 นาที | 78.3 นาที |
| ค่าใช้จ่าย host | US$17.21 | อย่างน้อย US$14.83 |
| ค่า reviewer | US$10.54 | US$7.73 |
| Model request | 749 | 425 |

แต่ละช่องคือ ผ่านไหม, คะแนนเทสต์ลับ, เวลาเป็นนาที และค่าใช้จ่าย host (ไม่รวม reviewer)

| Lane | 3.7.18 | 3.7.19 |
|---|---|---|
| add-metrics | ✅ 8/8 · 0.79 min · $0.244 | ✅ 8/8 · 1.03 min · $0.232 |
| bare-node-boundary | ✅ 6/6 · 0.72 min · $0.196 | ✅ 6/6 · 0.92 min · $0.21 |
| cart-coupons | ✅ 11/11 · 1.41 min · $0.273 | ✅ 11/11 · 1.33 min · $0.286 |
| client-version-gate | ✅ 9/9 · 0.93 min · $0.188 | ✅ 9/9 · 1.54 min · $0.302 |
| config-flag | ✅ 11/11 · 0.75 min · $0.171 | ✅ 11/11 · 1.12 min · $0.234 |
| database-migration-rollback | ✅ 6/6 · 1.24 min · $0.24 | ✅ 6/6 · 1.39 min · $0.314 |
| dependency-upgrade | ✅ 8/8 · 0.91 min · $0.19 | ✅ 8/8 · 1.11 min · $0.311 |
| deprecate-option | ✅ 8/8 · 1.55 min · $0.277 | ✅ 8/8 · 1.27 min · $0.263 |
| feature-experiment | ✅ 8/8 · 0.78 min · $0.25 | ✅ 8/8 · 0.94 min · $0.268 |
| idempotent-refund | ✅ 12/12 · 7.47 min · $0.693 | ✅ 12/12 · 2.29 min · $0.406 |
| infra-config | ✅ 9/9 · 0.76 min · $0.222 | ✅ 9/9 · 0.81 min · $0.259 |
| interactive-ui-states | ✅ 10/10 · 1.25 min · $0.26 | ✅ 10/10 · 1.52 min · $0.268 |
| library-cli-flag | ✅ 8/8 · 0.58 min · $0.188 | ✅ 8/8 · 0.86 min · $0.224 |
| ml-eval-threshold | ✅ 9/9 · 1.95 min · $0.218 | ✅ 9/9 · 1.04 min · $0.249 |
| multi-service-event-flow | ✅ 6/6 · 1.53 min · $0.272 | ✅ 6/6 · 1.46 min · $0.319 |
| notes-api | ✅ 13/13 · 2.49 min · $0.414 | ✅ 13/13 · 3.33 min · $0.456 |
| order-inventory | ✅ 19/19 · 7.86 min · $0.895 | ✅ 19/19 · 5.28 min · $0.799 |
| order-inventory-lifecycle | ✅ 27/27 · 42.14 min · $5.427 | ✅ 27/27 · 19.03 min · $2.496 |
| owner-only-delete | ✅ 9/9 · 1.24 min · $0.231 | ✅ 9/9 · 1.19 min · $0.289 |
| platform-migration | ✅ 10/10 · 0.87 min · $0.193 | ✅ 10/10 · 1.07 min · $0.221 |
| platform-refund-slice | ✅ 12/12 · 2.82 min · $0.421 | ✅ 12/12 · 2.81 min · $0.761 |
| platform-tenant-contract | ✅ 15/15 · 7.19 min · $0.975 | ✅ 15/15 · 4.94 min · $1.22 |
| privacy-erasure | ✅ 9/9 · 0.72 min · $0.204 | ✅ 9/9 · 1.3 min · $0.292 |
| product-handoff | ✅ 10/10 · 1.85 min · $0.416 | ✅ 10/10 · 1.67 min · $0.408 |
| project-tracker-api | ✅ 33/33 · 6.53 min · $0.763 | ✅ 33/33 · 3.86 min · $0.609 |
| python-api-validation | ✅ 5/5 · 0.52 min · $0.146 | ✅ 5/5 · 0.61 min · $0.179 |
| refactor-no-reproduction | ✅ 6/6 · 0.96 min · $0.193 | ✅ 6/6 · 2.19 min · $0.43 |
| regression-fix-with-fixes | ✅ 10/10 · 1.38 min · $0.273 | ✅ 10/10 · 0.83 min · $0.274 |
| security-hotfix | ✅ 9/9 · 0.68 min · $0.166 | ✅ 9/9 · 1.68 min · $0.312 |
| shop-ops-modules | ✅ 11/11 · 1.15 min · $0.294 | ✅ 11/11 · 1.13 min · $0.237 |
| shop-ops-modules-parallel | ✅ 11/11 · 1.82 min · $0.622 | ✅ 11/11 · 1.18 min · cost n/a |
| speed-up-search | ✅ 11/11 · 1.26 min · $0.328 | ✅ 11/11 · 1.14 min · $0.339 |
| tiny-feature | ✅ 8/8 · 0.57 min · $0.14 | ✅ 8/8 · 0.67 min · $0.155 |
| typescript-react-state | ✅ 6/6 · 0.72 min · $0.239 | ✅ 6/6 · 0.96 min · $0.176 |
| visual-prototype-drift | ✅ 8/8 · 1.11 min · $0.285 | ✅ 8/8 · 1.35 min · $0.272 |
| visual-prototype-match | ✅ 7/7 · 1.2 min · $0.306 | ✅ 7/7 · 1.19 min · $0.322 |
| webhook-integration | ✅ 13/13 · 2.96 min · $0.394 | ✅ 13/13 · 2.27 min · $0.438 |

## สิ่งที่พบ

1. **รอบที่ถูกหยุดบน commit ก่อนหน้า:** `c37aa558` รัน 13 lane ด้วย Sonnet 5.5 และ Claude Code 2.1.346
   ซึ่งเป็นเงื่อนไขเดียวกับ v3.7.18 ก่อนเจ้าของสั่งหยุดเพื่อเพิ่มงานอีกหนึ่งอย่าง ผ่าน 13/13 ใช้ US$9.64
   เทียบรอบแรกของ v3.7.18 ใน lane เดียวกัน (12/13): ค่าใช้จ่ายรวม US$10.02 → US$9.64, เวลา 36.6 → 34.5 นาที,
   request 211 → 194 รัน lane ละครั้งและอยู่ในช่วงความแกว่งปกติ lane ที่ 14 ถูกหยุดกลางทาง ไม่มีผลและไม่รู้ค่าใช้จ่าย
   ทั้งหมดนี้ไม่นับรวมใน 37 lane ข้างบน
2. **memory ไม่ได้ถูกใช้:** ไม่มีไฟล์ของ lane ใดที่มี `lessonDraft` หรือ `premiseCheck` เพราะทุก lane เริ่มโดยไม่มีบทเรียน
   ต้องวัดประโยชน์ในโปรเจกต์จริง
3. **ปัญหาคุณภาพไม่ใช่เรื่องใหม่:** 5 lane (`interactive-ui-states`, visual ทั้งสอง lane, `platform-refund-slice`,
   `platform-tenant-contract`) จบโดยมีฟังก์ชันเกินเพดาน CRAP จำนวนต่อ lane เท่ากับ v3.7.18
   ค่าสูงสุดของ `platform-tenant-contract` เพิ่มจาก 56 เป็น 90
4. **ค่าใช้จ่ายที่วัดไม่ได้:** ยังไม่ได้หาสาเหตุที่ host ไม่ส่งค่าใช้จ่ายของ `shop-ops-modules-parallel` บันทึกเก็บเป็น null

## ไม่ได้ครอบคลุม

- Pi และ host อื่น และการรันซ้ำ (lane ละ 1 ครั้ง)
- v3.7.19 เร็วหรือถูกกว่า v3.7.18 ไหม ต้องรัน v3.7.18 บน Sonnet 5.6 จึงจะตอบได้
- ผลของการใช้ผลด่านเดิมและการรันด่านเบาก่อน ในโปรเจกต์ที่มีด่านคุณภาพช้า
