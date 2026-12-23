# Scenario checkpoint: v3.7.18 candidate `5a15d237` + `982bcb79` — 2026-12-22

[English](scenario-checkpoint-candidate-982bcb79-2026-12-22.md)

**สถานะ:** รันครบ 37 lane ที่เสียเงินบน Claude Code ด้วย `claude-sonnet-5-5` host และโมเดลเดียวกับ
[checkpoint ของ v3.7.17](scenario-checkpoint-candidate-f285c783-2026-12-07.th.md)
บน `5a15d237` ผ่าน 34 lane หนึ่งใน lane ที่ไม่ผ่านเกิดจากบั๊กของ harness (finding ของรีวิวที่อยู่ในไฟล์ของ
repository ที่เลือกไว้แต่อยู่นอกขอบเขตที่ส่งไป ทำให้ change หยุด) แก้แล้วใน `982bcb79` แล้วรันซ้ำ 3 lane ที่ไม่ผ่านบน
`982bcb79` ผ่านทั้งหมด **ผล 37/37 ถึง archived และผ่านเทสต์ลับ** เทียบ v3.7.17: ค่าใช้จ่าย host **+8%**
(US$15.95 → US$17.21) เวลา **+25%** request **+48%** เกือบทั้งหมดมาจาก lane เดียว (`order-inventory-lifecycle`:
24 → 42 นาที, US$2.85 → US$5.43, 278 request) ถ้าไม่นับ lane นั้น: ค่าใช้จ่าย host **−10%** เวลา **+6%**
รัน lane ละ 1 ครั้ง จึงเป็นการตรวจคร่าว ๆ ไม่ใช่ข้อสรุปเรื่องความเร็วหรือค่าใช้จ่าย

## ขอบเขตและเงื่อนไข

| รายการ | ค่า |
|---|---|
| Candidate | `5a15d2377609f117553916bf077fccfce492d6bc` (34 lane) และ `982bcb79b6d38dfd79af05c93c6ab65bd09a6138` (รันซ้ำ 3 lane), worktree สะอาด, CI ผ่านบน `5a15d237` ([run 51122206599](https://github.com/hashtagf/changeloop/actions/runs/51122206599)) |
| Lane | ทุกแถว paid ของ `openspec-native-matrix.json` (37) ตามลำดับเดียวกับ v3.7.17 consumer ทิ้งได้แยกต่อ lane |
| Host / โมเดล | Claude Code 2.1.346, `claude-sonnet-5-5`; v3.7.17 ใช้ 2.1.332 |
| Toolchain | Node v26.11.1, macOS arm64 |
| สิทธิ์ | เจ้าของสั่ง checkpoint ครบแล้ว release งบ US$30 แล้วขยายเป็น US$45 เพื่อแก้บั๊กขอบเขตรีวิวและรันซ้ำ lane ที่ไม่ผ่าน |
| การตรวจที่ไม่เสียเงิน | default gate ผ่านทั้งสอง commit; `release:preflight` releaseReady; sentinel ผ่าน |
| ค่าใช้จ่าย | US$25.32 (37 lane บน `5a15d237`) + US$10.59 (รันซ้ำ 3 lane) = **US$35.91** รวม host และ reviewer ในชุดที่เก็บไว้ reviewer คิดเป็น US$10.54 บันทึกของ v3.7.17 ไม่มีค่า reviewer |
| หลักฐานดิบ | นอก Git: `src/tests/bench/results/e2e-cc-all-5a15d237-2026-12-19/`, `src/tests/bench/results/e2e-cc-rerun-2026-12-22/` |
| บันทึก lane | [`benchmarks/3.7.18.json`](benchmarks/3.7.18.json) (รันล่าสุดของแต่ละ lane) |

## ผล

| | 3.7.17 | 3.7.18 | เปลี่ยน |
|---|---|---|---|
| ผ่าน (archived และเทสต์ลับผ่าน) | 37/37 | 37/37 | |
| เวลา | 88.7 นาที | 110.7 นาที | +25% |
| ค่าใช้จ่าย host | US$15.95 | US$17.21 | +8% |
| Model request | 505 | 749 | +48% |
| ไม่นับ `order-inventory-lifecycle`: ค่าใช้จ่าย host, เวลา | US$13.10, 64.8 นาที | US$11.78, 68.5 นาที | −10%, +6% |

แต่ละช่องคือ ผ่านไหม, คะแนนเทสต์ลับ, เวลาเป็นนาที และค่าใช้จ่าย host (ไม่รวม reviewer เหมือนบันทึกของ v3.7.17)

| Lane | 3.7.17 | 3.7.18 |
|---|---|---|
| add-metrics | ✅ 8/8 · 0.91 min · $0.261 | ✅ 8/8 · 0.79 min · $0.244 |
| bare-node-boundary | ✅ 6/6 · 0.81 min · $0.269 | ✅ 6/6 · 0.72 min · $0.196 |
| cart-coupons | ✅ 11/11 · 1.37 min · $0.379 | ✅ 11/11 · 1.41 min · $0.273 |
| client-version-gate | ✅ 9/9 · 2.91 min · $0.339 | ✅ 9/9 · 0.93 min · $0.188 |
| config-flag | ✅ 11/11 · 0.89 min · $0.303 | ✅ 11/11 · 0.75 min · $0.171 |
| database-migration-rollback | ✅ 6/6 · 1.2 min · $0.34 | ✅ 6/6 · 1.24 min · $0.24 |
| dependency-upgrade | ✅ 8/8 · 1.08 min · $0.318 | ✅ 8/8 · 0.91 min · $0.19 |
| deprecate-option | ✅ 8/8 · 1.31 min · $0.344 | ✅ 8/8 · 1.55 min · $0.277 |
| feature-experiment | ✅ 8/8 · 0.82 min · $0.263 | ✅ 8/8 · 0.78 min · $0.25 |
| idempotent-refund | ✅ 12/12 · 4.71 min · $0.519 | ✅ 12/12 · 7.47 min · $0.693 |
| infra-config | ✅ 9/9 · 0.9 min · $0.271 | ✅ 9/9 · 0.76 min · $0.222 |
| interactive-ui-states | ✅ 10/10 · 1.51 min · $0.365 | ✅ 10/10 · 1.25 min · $0.26 |
| library-cli-flag | ✅ 8/8 · 0.58 min · $0.236 | ✅ 8/8 · 0.58 min · $0.188 |
| ml-eval-threshold | ✅ 9/9 · 0.83 min · $0.272 | ✅ 9/9 · 1.95 min · $0.218 |
| multi-service-event-flow | ✅ 6/6 · 0.96 min · $0.26 | ✅ 6/6 · 1.53 min · $0.272 |
| notes-api | ✅ 13/13 · 2.47 min · $0.44 | ✅ 13/13 · 2.49 min · $0.414 |
| order-inventory | ✅ 19/19 · 9.65 min · $1.284 | ✅ 19/19 · 7.86 min · $0.895 |
| order-inventory-lifecycle | ✅ 27/27 · 23.95 min · $2.846 | ✅ 27/27 · 42.14 min · $5.427 |
| owner-only-delete | ✅ 9/9 · 1.29 min · $0.269 | ✅ 9/9 · 1.24 min · $0.231 |
| platform-migration | ✅ 10/10 · 0.8 min · $0.272 | ✅ 10/10 · 0.87 min · $0.193 |
| platform-refund-slice | ✅ 12/12 · 3.39 min · $0.438 | ✅ 12/12 · 2.82 min · $0.421 |
| platform-tenant-contract | ✅ 15/15 · 5.37 min · $0.798 | ✅ 15/15 · 7.19 min · $0.975 |
| privacy-erasure | ✅ 9/9 · 1.07 min · $0.261 | ✅ 9/9 · 0.72 min · $0.204 |
| product-handoff | ✅ 10/10 · 1.91 min · $0.47 | ✅ 10/10 · 1.85 min · $0.416 |
| project-tracker-api | ✅ 33/33 · 4.43 min · $0.641 | ✅ 33/33 · 6.53 min · $0.763 |
| python-api-validation | ✅ 5/5 · 0.97 min · $0.277 | ✅ 5/5 · 0.52 min · $0.146 |
| refactor-no-reproduction | ✅ 6/6 · 0.52 min · $0.221 | ✅ 6/6 · 0.96 min · $0.193 |
| regression-fix-with-fixes | ✅ 10/10 · 0.91 min · $0.255 | ✅ 10/10 · 1.38 min · $0.273 |
| security-hotfix | ✅ 9/9 · 1.02 min · $0.265 | ✅ 9/9 · 0.68 min · $0.166 |
| shop-ops-modules | ✅ 11/11 · 1.61 min · $0.339 | ✅ 11/11 · 1.15 min · $0.294 |
| shop-ops-modules-parallel | ✅ 11/11 · 0.94 min · $0.292 | ✅ 11/11 · 1.82 min · $0.622 |
| speed-up-search | ✅ 11/11 · 0.85 min · $0.266 | ✅ 11/11 · 1.26 min · $0.328 |
| tiny-feature | ✅ 8/8 · 0.81 min · $0.29 | ✅ 8/8 · 0.57 min · $0.14 |
| typescript-react-state | ✅ 6/6 · 0.55 min · $0.228 | ✅ 6/6 · 0.72 min · $0.239 |
| visual-prototype-drift | ✅ 8/8 · 1.14 min · $0.319 | ✅ 8/8 · 1.11 min · $0.285 |
| visual-prototype-match | ✅ 7/7 · 1.74 min · $0.38 | ✅ 7/7 · 1.2 min · $0.306 |
| webhook-integration | ✅ 13/13 · 2.53 min · $0.36 | ✅ 13/13 · 2.96 min · $0.394 |

## สิ่งที่พบ

1. **บั๊กขอบเขตรีวิว (แก้แล้วใน `982bcb79`):** ใน `order-inventory-lifecycle` บน `5a15d237` reviewer ชี้ไฟล์
   `backend/orders.test.mjs` ที่ถูกแก้หลังส่ง delta review ไปแล้ว เดิมยอมรับเฉพาะไฟล์ใน root ที่อยู่นอกขอบเขต ผลรีวิวจึงผูกไม่ได้
   infra หมดโควตา decision ref ที่ใช้ reset ใช้ซ้ำไม่ได้ agent จึงหยุดรอผู้ใช้ ตอนนี้ไฟล์ของ repository ที่เลือกไว้ทุกตัวนับเป็น finding ที่แก้ต่อได้
2. **`order-inventory`** ตก `CASE_EXPIRY_BOUNDARY` (18/19) บน `5a15d237` เป็นความผิดพลาดของ agent รันซ้ำผ่าน 19/19
   v3.7.17 ก็ต้องรันซ้ำ lane นี้เหมือนกัน
3. **`visual-prototype-match`** หยุดบน `5a15d237` เพราะทั้งสอง scenario ผูกกับ prototype แบบ strict แต่สคริปต์ถ่ายภาพจับแค่สถานะเริ่มต้น
   agent จึงถามว่าจะลดขอบเขต spec ไหม รันซ้ำผ่าน 7/7 รันครั้งเดียวจึงยังไม่รู้ว่าจะเกิดซ้ำไหม
4. **ค่าใช้จ่ายของ `order-inventory-lifecycle`** ในการรันซ้ำ (278 request, 42 นาที) เป็นที่มาของส่วนที่แพงขึ้นเกือบทั้งหมด lane ผ่าน แต่ยังไม่ได้แยกว่ารอบที่เพิ่มมาจากอะไร
5. **ค่า reviewer** (US$10.54) ตอนนี้อยู่ในทุก scorecard แล้ว ใกล้เคียงกับค่า host และ v3.7.17 ไม่ได้วัด จึงยังเทียบยอดรวมไม่ได้

## ไม่ได้ครอบคลุม

- Pi และ host อื่น
- การรันซ้ำ: lane ละ 1 ครั้ง
- การวัดแบบเสียเงินว่าการซ่อน skill ที่ไม่ใช่ขั้นตอน 35 ตัวลด token ต่อ request ใน lane เหล่านี้จริง
