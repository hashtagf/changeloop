# Scenario checkpoint: candidate v3.7.17 `f285c783` — 2026-12-07

[English](scenario-checkpoint-candidate-f285c783-2026-12-07.md)

**สถานะ:** รัน paid lane ครบ 37 lane คนละหนึ่งรอบบน Claude Code ด้วย
`claude-sonnet-5-5` ใช้ host และโมเดลเดียวกับ
[checkpoint ของ v3.6.11](scenario-checkpoint-candidate-ca200a3-2026-11-09.md)
รอบแรกผ่าน 36 lane `order-inventory` หยุดเพราะไม่มีทางไปต่อ แล้วผ่านเมื่อรันซ้ำ
**เทียบกับ v3.6.11 บน 31 lane ที่มีผลทั้งสองเวอร์ชัน:** ผ่าน 30/31 เท่ากัน
ค่าใช้จ่ายที่วัดได้ **−32%** (US$21.52 → US$14.55) และเวลา host **−45%**
(8,628 วินาที → 4,786 วินาที) รันแค่ lane ละหนึ่งรอบ จึงเป็น smoke check
ยังไม่ใช่ข้อสรุปเรื่องความเร็วหรือค่าใช้จ่ายที่คงที่

## ขอบเขตและเงื่อนไข

| รายการ | ค่า |
|---|---|
| Candidate | `f285c78319e58995af0ad7630c2751c9cac3423c` worktree สะอาด CI ผ่าน ([run 47820487569](https://github.com/hashtagf/changeloop/actions/runs/47820487569)) |
| Lane | paid row ทุกแถวใน `openspec-native-matrix.json` (37) รันต่อกัน แต่ละ lane ใช้ consumer ใหม่ |
| Host / โมเดล | Claude Code 2.1.332, `ANTHROPIC_MODEL=claude-sonnet-5-5` ทุก lane รายงานโมเดลนี้ v3.6.11 ใช้ Claude Code 2.1.319 |
| Toolchain | Node v26.11.1, macOS arm64 |
| อำนาจ | เจ้าของสั่งให้รัน paid lane ทุก lane และเทียบกับ 3.6 ล่าสุด driver หยุดที่ US$55 |
| Gate ที่ไม่เสียเงิน | default gate 304/304 suite; `bench:openspec-native:sentinel` ผ่าน |
| ค่าใช้จ่าย | รอบแรก 37 lane US$17.25 บวกรันซ้ำ `order-inventory` US$0.99 รวม **US$18.24** ที่วัดได้ ไม่รวม AI reviewer ที่รันเป็น process แยก |
| หลักฐานดิบ | นอก Git: `src/tests/bench/results/e2e-cc-all-f285c783-2026-12-07/` |
| บันทึก lane | [`benchmarks/3.7.17.json`](benchmarks/3.7.17.json) |

## ผลราย lane

แต่ละช่องคือ ผ่านหรือไม่, ค่าใช้จ่าย host, `wallMs` ของ scorecard (เฉพาะ host)
และคะแนน oracle แบบเดียวกับรายงาน v3.6.11

| lane | v3.6.11 (sonnet) | candidate v3.7.17 (sonnet) |
|---|---|---|
| add-metrics | ✓ $0.44 55s | ✓ $0.26 55s 8/8 |
| bare-node-boundary | ✓ $0.42 102s | ✓ $0.27 49s 6/6 |
| cart-coupons | ✓ $0.62 137s | ✓ $0.38 82s 11/11 |
| client-version-gate | ✓ $0.49 100s | ✓ $0.34 175s 9/9 |
| config-flag | ✓ $0.50 110s | ✓ $0.30 53s 11/11 |
| database-migration-rollback | ✓ $0.50 125s | ✓ $0.34 72s 6/6 |
| dependency-upgrade | ✓ $0.52 125s | ✓ $0.32 65s 8/8 |
| deprecate-option | ✓ $0.53 101s | ✓ $0.34 79s 8/8 |
| feature-experiment | ✓ $0.42 67s | ✓ $0.29 166s 8/8 |
| idempotent-refund | ✓ $0.57 190s | ✓ $0.52 283s 12/12 |
| infra-config | ✓ $0.42 51s | ✓ $0.27 54s 9/9 |
| interactive-ui-states | — | ✓ $0.36 91s 10/10 |
| library-cli-flag | ✓ $0.40 78s | ✓ $0.24 35s 8/8 |
| ml-eval-threshold | ✓ $0.45 65s | ✓ $0.27 50s 9/9 |
| multi-service-event-flow | ✓ $0.43 104s | ✓ $0.26 58s 6/6 |
| notes-api | ✓ $0.64 221s | ✓ $0.44 148s 13/13 |
| order-inventory | ✓ $1.41 586s | ✓ $0.99 472s 19/19 (รันซ้ำ รอบแรกหยุด ดูข้อ 2) |
| order-inventory-lifecycle | ✓ $4.84 2432s | ✓ $2.85 1437s 27/27 |
| owner-only-delete | ✓ $0.44 102s | ✓ $0.27 77s 9/9 |
| platform-migration | ✓ $0.55 110s | ✓ $0.27 48s 10/10 |
| platform-refund-slice | — | ✓ $0.44 203s 12/12 |
| platform-tenant-contract | — | ✓ $0.80 322s 15/15 |
| privacy-erasure | ✓ $0.47 72s | ✓ $0.26 64s 9/9 |
| product-handoff | — | ✓ $0.47 115s 10/10 |
| project-tracker-api | ✗ $1.88 2695s (32/33, `CASE_TESTS_EXIST`) | ✓ $0.64 266s 33/33 |
| python-api-validation | ✓ $0.38 76s | ✓ $0.28 58s 5/5 |
| refactor-no-reproduction | ✓ $0.44 65s | ✓ $0.22 31s 6/6 |
| regression-fix-with-fixes | ✓ $0.53 135s | ✓ $0.26 55s 10/10 |
| security-hotfix | ✓ $0.43 80s | ✓ $0.27 61s 9/9 |
| shop-ops-modules | — | ✓ $0.34 97s 11/11 |
| shop-ops-modules-parallel | — | ✓ $0.29 56s 11/11 |
| speed-up-search | ✓ $0.49 110s | ✓ $0.27 51s 11/11 |
| tiny-feature | ✓ $0.35 90s | ✓ $0.29 49s 8/8 |
| typescript-react-state | ✓ $0.43 90s | ✓ $0.23 33s 6/6 |
| visual-prototype-drift | ✓ $0.51 103s | ✓ $0.32 68s 8/8 |
| visual-prototype-match | ✓ $0.50 81s | ✓ $0.38 104s 7/7 |
| webhook-integration | ✓ $0.52 170s | ✓ $0.36 152s 13/13 |

| | v3.6.11 | candidate v3.7.17 |
|---|---|---|
| 31 lane ที่มีผลทั้งคู่ | 30/31, US$21.52, 8,628 วินาที | 30/31, US$14.55, 4,786 วินาที (รอบแรก) |
| ทุก lane | 31 | 37/37 หลังรันซ้ำหนึ่ง lane, บันทึก US$15.68 |

ใน lane ที่มีผลทั้งคู่ candidate ผ่าน `project-tracker-api` (33/33 ใน 266 วินาที;
v3.6.11 ไม่ผ่าน `CASE_TESTS_EXIST` หลัง 2,695 วินาที) และ `order-inventory`
ไม่ผ่านในรอบแรก (ข้อ 2) ทุก lane ที่ผ่านถึง `archived` และได้คะแนน oracle เต็ม

## ข้อค้นพบ

1. **ถูกลงทุก lane และเร็วขึ้นเกือบทุก lane** ทั้ง 31 lane ใช้เงินน้อยลง และ 25 lane
   ใช้เวลาน้อยลงด้วย lane ยาวเปลี่ยนมากสุด: `order-inventory-lifecycle` 2,432 → 1,437
   วินาที และ US$4.84 → US$2.85, `project-tracker-api` 2,695 → 266 วินาที จำนวน
   request ต่ำ (8–11 ใน lane เล็ก) ผลส่วนหนึ่งอาจมาจาก Claude Code เวอร์ชันใหม่
   รอบนี้แยกสองส่วนนี้ไม่ได้
2. **`order-inventory` หยุดเพราะไม่มีทางไปต่อ (แก้หลัง candidate แล้ว)** AI reviewer
   ขอให้เทส SDK กับ backend จริง แต่ harness ไม่ให้ import ข้าม repository agent จึง
   ใช้ semantic amendment แก้ถ้อยคำ scenario แทน amendment นี้ไม่เพิ่ม task ทำให้
   provider `test` ที่สร้างขึ้นไม่มี repository และมี provider สามตัวที่ให้ `test`
   harness จึงปฏิเสธว่า "เลือก provider ไม่ได้" และชี้ไปที่ execution providers ที่ agent
   แก้ไม่ได้ หลัง tool error 20 ครั้ง agent หยุดถามผู้ใช้ รอบซ้ำผ่าน (19/19, US$0.99,
   472 วินาที) เพราะรีวิวรอบนั้นไม่ได้ยก finding นี้ การแก้: amendment ใช้ provider ของ
   repository ที่ task ถือ claim นั้นอยู่ และข้อความที่ยังปฏิเสธจะบอกชื่อ provider ที่
   ประกาศได้ เทสต์ regression ล้มบนโค้ดของ candidate
3. **สาม lane ช้าลง ทั้งหมดอยู่ใน Prove** `feature-experiment` (67 → 166 วินาที) ใช้
   120 วินาทีใน base run ของ test discrimination: ไฟล์เทสต์ใหม่ค้างบน base tree จนถึง
   เพดานสองนาที ขณะที่เทสต์เดียวกันใช้ 0.1 วินาทีบน change การแก้: จำกัด base run ไว้
   ที่ 20 เท่าของ head run (อย่างน้อย 15 วินาที) `client-version-gate` (100 → 175
   วินาที) และ `idempotent-refund` (190 → 283 วินาที) ใช้ 92 และ 73 วินาทีกับ AI review
   และการซ่อม ซึ่งเจอและปิด defect จริงใน `client-version-gate`
4. **หก lane ยังไม่มี baseline ของ 3.6** (`shop-ops-modules`,
   `shop-ops-modules-parallel`, `interactive-ui-states`, `product-handoff`,
   `platform-tenant-contract`, `platform-refund-slice`) ผ่านทั้งหมด

## ยืนยันการแก้บน `5b7c15ba`

commit ที่จะ release `5b7c15ba` (CI ผ่าน, [run 47846905283](https://github.com/hashtagf/changeloop/actions/runs/47846905283))
รันซ้ำสอง lane ที่การแก้เกี่ยวข้อง ด้วย host และโมเดลเดิม:

| lane | `f285c783` | `5b7c15ba` |
|---|---|---|
| feature-experiment | ✓ $0.29 166 วินาที, harness 125 วินาที | ✓ $0.26 49 วินาที, harness 5 วินาที |
| order-inventory | ✗ รอบแรกหยุด; ✓ $0.99 472 วินาทีเมื่อรันซ้ำ | ✓ $1.28 579 วินาที, 19/19 |

base run ไม่ค้าง Prove สองนาทีแล้ว `order-inventory` ผ่านโดยไม่หยุด แต่รีวิวรอบนี้ไม่ได้ยก
finding ข้าม repository จึงไม่ได้ผ่านเส้นทาง amendment ซึ่งมีเทสต์ regression ครอบคลุมอยู่
`benchmarks/3.7.17.json` เก็บสองรอบนี้ของสอง lane นี้ ค่าใช้จ่าย US$1.55 รวมทั้งหมด US$19.79

## Pi smoke (คนละ host)

ก่อนรันครบ matrix ได้รัน `interactive-ui-states` หนึ่งรอบบน Pi 1.7.0
(`claude-sonnet-5-5`, subscription provider): archived, 10/10, US$0.34, 158 วินาที,
21 request v3.7.16 บน host เดียวกัน: US$0.20, 7 request รันอย่างละหนึ่งรอบ ไม่นับรวมใน
ตารางเทียบด้านบน ครั้งแรกล้มก่อนเรียกโมเดล เพราะ lab ส่ง provider ของ account ที่ตั้งชื่อ
ซึ่ง Pi ไม่รู้จัก

## สิ่งที่ยังไม่ครอบคลุม

- การรันซ้ำ: lane ละหนึ่งรอบ จึงยังยืนยันขนาดของผลที่ดีขึ้นไม่ได้
- การแก้สองข้อเข้ามาหลัง `f285c783` lane ที่เกี่ยวข้องจะรันซ้ำบน commit ที่ release ด้านล่าง
