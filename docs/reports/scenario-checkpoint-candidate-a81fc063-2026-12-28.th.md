# Scenario checkpoint: v3.7.20 candidate `a81fc063` — 2026-12-28

[English](scenario-checkpoint-candidate-a81fc063-2026-12-28.md)

**สถานะ:** รันครบ 37 lane ที่เสียเงินบน Claude Code ด้วย `claude-sonnet-5-6` lane ละ 1 ครั้งบน commit เดียวที่สะอาด
**ผล 37/37 ถึง archived และผ่านเทสต์ลับ** (391/391 ข้อ) ตั้งแต่รอบแรก ไม่ต้องรันซ้ำ
host, โมเดล, fixture และ prompt ตรงกับ [v3.7.19](scenario-checkpoint-candidate-93e047d2-2026-12-23.th.md) จึงเทียบกันได้
เวลารวมเร็วขึ้น 5% แต่มาจาก lane เดียวทั้งหมด อีก 36 lane รวมกันไม่ได้เร็วขึ้น และรัน lane ละครั้งเดียว

## ขอบเขตและเงื่อนไข

| รายการ | ค่า |
|---|---|
| Candidate | `a81fc063d585998dd42cedc1cf943f7fe9fc07fb`, worktree สะอาด, CI ผ่าน ([run 51723330718](https://github.com/hashtagf/changeloop/actions/runs/51723330718)) |
| Lane | ทุกแถว paid ของ `openspec-native-matrix.json` (37) รันทีละ lane consumer ทิ้งได้แยกต่อ lane; เรียงตาม matrix โดยให้ `order-inventory` สอง lane อยู่ท้าย |
| Host / โมเดล | Claude Code 2.1.357, ขอและได้ `claude-sonnet-5-6` ทุก lane เหมือน v3.7.19 |
| Toolchain | Node v26.11.1, macOS arm64 |
| สิทธิ์ | เจ้าของสั่งทำให้เสร็จแล้ว release เพิ่มหนึ่ง patch; เพดาน US$45 |
| การตรวจที่ไม่เสียเงิน | default gate และเอกสาร 146/146 ก่อน commit; sentinel และ `release:preflight` ผ่าน |
| ค่าใช้จ่าย | **US$21.98**: host US$13.99 และ reviewer US$7.99 (39 รีวิว) วัดได้ครบทุก lane |
| การตรวจส่งมอบ | คำสั่งปกติของโปรเจกต์ การติดตั้งใหม่ และเทสต์หลังติดตั้ง ผ่าน 37/37 lane; วัดคุณภาพได้ 37/37 |
| หลักฐานดิบ | นอก Git: `src/tests/bench/results/e2e-cc-all-a81fc063-2026-12-28/`; ไฟล์เก็บ `e2e-cc-a81fc063-2026-12-28.tar.gz`, SHA-256 `49ec127d005df00294fea1a27d557540c31955bca620b0628cf5b8965226646b` |
| บันทึก lane | [`benchmarks/3.7.20.json`](benchmarks/3.7.20.json) |

## ผล

| | 3.7.19 | 3.7.20 | เปลี่ยน |
|---|---|---|---|
| ผ่าน (archived และเทสต์ลับผ่าน) | 37/37 | 37/37 | |
| เวลารวมของ lane | 78.3 นาที | 74.3 นาที | −5% |
| เวลาเมื่อไม่นับ `order-inventory-lifecycle` | 59.3 นาที | 59.6 นาที | +1% |
| ค่าใช้จ่าย host | อย่างน้อย US$14.83 | US$13.99 | ไม่สรุป เพราะ v3.7.19 ขาดค่าของหนึ่ง lane และอีก lane วัดได้บางส่วน |
| ค่าใช้จ่าย host เฉพาะ 35 lane ที่วัดได้ครบทั้งสองรุ่น | US$12.33 | US$12.19 | −1% |
| ค่า reviewer | US$7.73 | US$7.99 | +3% |
| Model request | 425 | 397 | −7% |

แต่ละช่องคือ ผ่านไหม, คะแนนเทสต์ลับ, เวลาเป็นนาที และค่าใช้จ่าย host (ไม่รวม reviewer)

| Lane | 3.7.19 | 3.7.20 |
|---|---|---|
| add-metrics | ✅ 8/8 · 1.03 min · $0.232 | ✅ 8/8 · 1.01 min · $0.243 |
| bare-node-boundary | ✅ 6/6 · 0.92 min · $0.21 | ✅ 6/6 · 0.96 min · $0.222 |
| cart-coupons | ✅ 11/11 · 1.33 min · $0.286 | ✅ 11/11 · 1.46 min · $0.297 |
| client-version-gate | ✅ 9/9 · 1.54 min · $0.302 | ✅ 9/9 · 1.68 min · $0.318 |
| config-flag | ✅ 11/11 · 1.12 min · $0.234 | ✅ 11/11 · 1.01 min · $0.211 |
| database-migration-rollback | ✅ 6/6 · 1.39 min · $0.314 | ✅ 6/6 · 1.37 min · $0.368 |
| dependency-upgrade | ✅ 8/8 · 1.11 min · $0.311 | ✅ 8/8 · 1.22 min · $0.32 |
| deprecate-option | ✅ 8/8 · 1.27 min · $0.263 | ✅ 8/8 · 1.27 min · $0.289 |
| feature-experiment | ✅ 8/8 · 0.94 min · $0.268 | ✅ 8/8 · 1.01 min · $0.208 |
| idempotent-refund | ✅ 12/12 · 2.29 min · $0.406 | ✅ 12/12 · 2.79 min · $0.432 |
| infra-config | ✅ 9/9 · 0.81 min · $0.259 | ✅ 9/9 · 0.92 min · $0.229 |
| interactive-ui-states | ✅ 10/10 · 1.52 min · $0.268 | ✅ 10/10 · 2.08 min · $0.415 |
| library-cli-flag | ✅ 8/8 · 0.86 min · $0.224 | ✅ 8/8 · 0.88 min · $0.201 |
| ml-eval-threshold | ✅ 9/9 · 1.04 min · $0.249 | ✅ 9/9 · 1.06 min · $0.218 |
| multi-service-event-flow | ✅ 6/6 · 1.46 min · $0.319 | ✅ 6/6 · 1.51 min · $0.364 |
| notes-api | ✅ 13/13 · 3.33 min · $0.456 | ✅ 13/13 · 2.79 min · $0.426 |
| order-inventory | ✅ 19/19 · 5.28 min · $0.799 | ✅ 19/19 · 5.74 min · $0.929 |
| order-inventory-lifecycle | ✅ 27/27 · 19.03 min · $2.496 | ✅ 27/27 · 14.76 min · $1.44 |
| owner-only-delete | ✅ 9/9 · 1.19 min · $0.289 | ✅ 9/9 · 1.38 min · $0.289 |
| platform-migration | ✅ 10/10 · 1.07 min · $0.221 | ✅ 10/10 · 1.09 min · $0.222 |
| platform-refund-slice | ✅ 12/12 · 2.81 min · $0.761 | ✅ 12/12 · 3.11 min · $0.767 |
| platform-tenant-contract | ✅ 15/15 · 4.94 min · $1.22 | ✅ 15/15 · 4.14 min · $1.092 |
| privacy-erasure | ✅ 9/9 · 1.3 min · $0.292 | ✅ 9/9 · 1.24 min · $0.253 |
| product-handoff | ✅ 10/10 · 1.67 min · $0.408 | ✅ 10/10 · 1.58 min · $0.359 |
| project-tracker-api | ✅ 33/33 · 3.86 min · $0.609 | ✅ 33/33 · 3.2 min · $0.523 |
| python-api-validation | ✅ 5/5 · 0.61 min · $0.179 | ✅ 5/5 · 0.65 min · $0.173 |
| refactor-no-reproduction | ✅ 6/6 · 2.19 min · $0.43 | ✅ 6/6 · 1.16 min · $0.203 |
| regression-fix-with-fixes | ✅ 10/10 · 0.83 min · $0.274 | ✅ 10/10 · 1.65 min · $0.333 |
| security-hotfix | ✅ 9/9 · 1.68 min · $0.312 | ✅ 9/9 · 1.49 min · $0.309 |
| shop-ops-modules | ✅ 11/11 · 1.13 min · $0.237 | ✅ 11/11 · 1.45 min · $0.342 |
| shop-ops-modules-parallel | ✅ 11/11 · 1.18 min · cost n/a | ✅ 11/11 · 1.2 min · $0.354 |
| speed-up-search | ✅ 11/11 · 1.14 min · $0.339 | ✅ 11/11 · 1.27 min · $0.358 |
| tiny-feature | ✅ 8/8 · 0.67 min · $0.155 | ✅ 8/8 · 0.64 min · $0.151 |
| typescript-react-state | ✅ 6/6 · 0.96 min · $0.176 | ✅ 6/6 · 1.06 min · $0.164 |
| visual-prototype-drift | ✅ 8/8 · 1.35 min · $0.272 | ✅ 8/8 · 1.04 min · $0.228 |
| visual-prototype-match | ✅ 7/7 · 1.19 min · $0.322 | ✅ 7/7 · 1.34 min · $0.354 |
| webhook-integration | ✅ 13/13 · 2.27 min · $0.438 | ✅ 13/13 · 2.1 min · $0.384 |

## สิ่งที่พบ

1. **แก้ข้อตกลงหลาย repository ในครั้งเดียว:** `order-inventory-lifecycle` แก้ requirement ของสาม repository ระหว่าง Build
   การเรียก `change amend` ลดจาก 25 ครั้ง (ถูกปฏิเสธ 20) เหลือ 2 ครั้ง (ถูกปฏิเสธ 1 เพราะ scenario รวมหลายกรณีด้วย `;`)
   request ลดจาก 79 เหลือ 60 และเวลาจาก 19.0 เหลือ 14.8 นาที เป็น lane ที่การแก้นี้ตั้งใจช่วย และรันครั้งเดียว
2. **`change start --intent` ถูกปฏิเสธเพราะรูปแบบน้อยลง:** การปฏิเสธเพราะความยาว `;` หรือ placeholder ลดจาก 10 เหลือ 2
   (ประโยคเกิน 60 คำหนึ่งครั้ง และขาด `productHandoff` หนึ่งครั้ง) ส่วนการปฏิเสธเพราะความเสี่ยงเท่าเดิมที่ 6
   แต่ lane อื่นรวมกันไม่ได้เร็วขึ้น: เร็วขึ้น 14 ช้าลง 22 เท่าเดิม 1 ซึ่งอยู่ในช่วงความแกว่งปกติ
3. **มีการวัดชุดเล็กที่รันซ้ำ:** สาม lane เล็ก ฝั่งละสามครั้งเมื่อ 2026-12-24 (`de73ccff` เทียบ `b907e33e`, US$4.54)
   อัตราส่วนเวลา 0.91 (95% 0.83–0.9998), ค่าใช้จ่าย 0.97 (0.82–1.04 สรุปไม่ได้), เทสต์ลับ 9/9 ทั้งสองฝั่ง
   `b907e33e` มีคำแนะนำหนึ่งอย่างที่ถอดออกก่อน candidate นี้ ผลนั้นจึงไม่ตรงกับ candidate นี้ทั้งหมด
4. **ปัญหาคุณภาพไม่ใช่เรื่องใหม่:** 5 lane เดิมจบโดยมีฟังก์ชันเกินเพดาน CRAP จำนวนต่อ lane เท่ากับ v3.7.19
   ค่าสูงสุดของ `platform-tenant-contract` ลดจาก 90 เหลือ 56
5. **memory ไม่ได้ถูกใช้:** ไม่มี lane ใดได้รับบทเรียนหรือ `premiseCheck`

## ไม่ได้ครอบคลุม

- Pi และ host อื่น และการรันซ้ำทั้งชุด (lane ละ 1 ครั้ง)
- งานเล็กมีค่าใช้จ่ายน้อยลงไหม ผลที่วัดมายังสรุปไม่ได้
