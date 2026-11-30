# Scenario smoke: candidate v3.7.12 `fed92466` (2026-11-30)

**ขอบเขต:** paid lane 10 lane ที่บันทึกไว้สำหรับ v3.7.11 และ lane ใหม่
`shop-ops-modules` รันครั้งเดียวต่อ lane บน release candidate เป็น smoke check
(n=1) ไม่ใช่ repeated assurance หรือการอ้างเรื่องความเร็ว ข้อมูลดิบอยู่นอก Git ที่
`.claude/tests/bench/results/egm-fed92466-cc/`

| รายการ | ค่า |
|---|---|
| Candidate | `fed92466a60925a5fec9a032f0f1b023b498be38` (worktree ของ `main` ที่สะอาด, CI full run 46435668807 ผ่าน) |
| Host / model | Claude Code 2.1.332, `claude-sonnet-5-5` (ค่าเริ่มต้นของ matrix) |
| Toolchain | Node v26.11.1, macOS arm64 |
| Concurrency | ทีละ lane |
| งบ | US$100 ที่เจ้าของอนุมัติสำหรับ A/B ของงาน TTVO และ release นี้; smoke นี้หยุดเริ่ม run ใหม่เมื่อเกิน US$15 และใช้ US$4.35 |
| บันทึกผล | [`benchmarks/3.7.12.json`](benchmarks/3.7.12.json) เทียบกับ [`benchmarks/3.7.11.json`](benchmarks/3.7.11.json) |
| Release gate ในเครื่อง | `run-all.sh --release` ขณะ load ราว 30: 10 suite แค่หมดเวลา และผ่านทุกตัวเมื่อรันแยกด้วยคำสั่งของตัวเอง |

## ผล

ทั้ง 11 lane ถึง `archived` และ oracle ก่อน Land ผ่าน

| | 3.7.11 | candidate 3.7.12 | เปลี่ยน |
|---|---|---|---|
| ผ่าน (archived, oracle ผ่าน) 10 lane ที่เหมือนกัน | 10/10 | 10/10 | |
| เวลา | 15.8 นาที | 17.4 นาที | +10% |
| ค่าใช้จ่าย | US$3.75 | US$3.95 | +5% |
| Model requests | 88 | 98 | +11% |

| Lane | 3.7.11 | 3.7.12 candidate |
|---|---|---|
| bare-node-boundary | 6/6 · 0.70 min · $0.244 | 6/6 · 1.04 min · $0.302 |
| cart-coupons | 11/11 · 1.02 min · $0.379 | 11/11 · 1.70 min · $0.507 |
| database-migration-rollback | 6/6 · 1.38 min · $0.317 | 6/6 · 1.07 min · $0.301 |
| multi-service-event-flow | 6/6 · 1.33 min · $0.315 | 6/6 · 1.39 min · $0.312 |
| notes-api | 13/13 · 2.31 min · $0.490 | 13/13 · 2.97 min · $0.536 |
| project-tracker-api | 33/33 · 6.63 min · $0.896 | 33/33 · 6.08 min · $0.898 |
| python-api-validation | 5/5 · 0.81 min · $0.298 | 5/5 · 1.10 min · $0.243 |
| refactor-no-reproduction | 6/6 · 0.53 min · $0.269 | 6/6 · 0.81 min · $0.315 |
| tiny-feature | 8/8 · 0.51 min · $0.270 | 8/8 · 0.71 min · $0.305 |
| typescript-react-state | 6/6 · 0.57 min · $0.270 | 6/6 · 0.57 min · $0.227 |
| shop-ops-modules (new) | — | 11/11 · pass · $0.41 |

เป็นการรันครั้งเดียวบนเครื่องที่โหลดหนัก A/B 4 รอบของงาน TTVO ชุดเดียวกัน
([A/B 2026-11-30](ab-ttvo-7991a26c-145a2e28-2026-11-30.md)) วัดอัตราส่วนเวลาใหม่/เก่า
0.98 ช่วงความเชื่อมั่น 95% คือ 0.91–1.07 และค่าใช้จ่าย 0.97 (0.93–1.05) ตัวเลข
+10%/+5% ครั้งนี้จึงอยู่ในช่วงความผันผวน ไม่ใช่หลักฐานว่าแย่ลง

## สิ่งที่ candidate นี้เปลี่ยน

ตั้งแต่ v3.7.11: Time to Verified Outcome ใน `metrics` และ `outcomes`; telemetry
จาก session ของ Pi; failure digest ใน REPAIR; ใช้ผล lane ซ้ำภายใน change; รันซ้ำ lane
ที่ flaky; `relatedFiles`, `priorFailures` และ `selfCheck` ใน EDIT/REPAIR;
`cloop context`; ผลลัพธ์ตาม model tier และการยก tier; ข้อเสนอปรับ harness และ build
parallelism ใน `outcomes`; ตัวเลือก `execution.parallelSharedWorkspace`; lane
`shop-ops-modules`; test runner ไม่รับ session ของ Pi ที่กำลังใช้งาน ไม่มี lane ใด
หยุดรอการตัดสินใจของผู้ใช้

## สิ่งที่ไม่ครอบคลุม

- รันครั้งเดียวต่อ lane ไม่มี repeated assurance
- lane เหล่านี้แทบไม่เข้ารอบซ่อมจาก review มีแค่ `shop-ops-modules` ที่ประกาศ lane
  `paths` และไม่ได้เปิด parallel task ดังนั้น failure digest, การใช้ผล lane ซ้ำ,
  prior failures และกลุ่ม parallel แทบไม่ถูกใช้
- Claude Code เท่านั้น
