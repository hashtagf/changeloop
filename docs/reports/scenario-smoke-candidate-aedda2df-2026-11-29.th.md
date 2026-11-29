# Scenario smoke: candidate v3.7.11 `aedda2df` (2026-11-29)

**ขอบเขต:** paid lane 10 lane ที่บันทึกไว้สำหรับ v3.7.10 รันครั้งเดียวต่อ lane บน
release candidate เป็น smoke check (n=1) ไม่ใช่ repeated assurance หรือการอ้างว่า
เร็วขึ้น ข้อมูลดิบอยู่นอก Git ที่ `.claude/tests/bench/results/egm-aedda2df-cc/`

| รายการ | ค่า |
|---|---|
| Candidate | `aedda2df65371c6709232f053e1f3622bbf02bf7` (`main` สะอาด, CI `--full` ผ่าน, run 46252559994) |
| Host / model | Claude Code 2.1.332, `claude-sonnet-5-5` (ค่าเริ่มต้นของ matrix) |
| Toolchain | Node v26.11.1, macOS arm64 |
| Concurrency | ทีละ lane |
| งบ | US$10 ที่เจ้าของอนุมัติสำหรับทั้งรอบ; เพดานต่อ lane US$0.90 (`project-tracker-api` US$1.50) |
| บันทึกผล | [`benchmarks/3.7.11.json`](benchmarks/3.7.11.json) เทียบกับ [`benchmarks/3.7.10.json`](benchmarks/3.7.10.json) |

## ผล

ทั้ง 10 lane ถึง `archived` และ oracle ก่อน Land ผ่าน

| | 3.7.10 | candidate 3.7.11 | เปลี่ยน |
|---|---|---|---|
| ผ่าน (archived, oracle ผ่าน) | 10/10 | 10/10 | |
| เวลา | 17.0 นาที | 15.8 นาที | −7% |
| ค่าใช้จ่าย | US$3.77 | US$3.75 | −1% |
| Model requests | 91 | 88 | −3% |

| Lane | 3.7.10 | 3.7.11 candidate |
|---|---|---|
| bare-node-boundary | 6/6 · 0.83 min · $0.288 | 6/6 · 0.70 min · $0.244 |
| cart-coupons | 11/11 · 1.34 min · $0.447 | 11/11 · 1.02 min · $0.379 |
| database-migration-rollback | 6/6 · 1.15 min · $0.312 | 6/6 · 1.38 min · $0.317 |
| multi-service-event-flow | 6/6 · 1.27 min · $0.261 | 6/6 · 1.33 min · $0.315 |
| notes-api | 13/13 · 2.61 min · $0.480 | 13/13 · 2.31 min · $0.490 |
| project-tracker-api | 33/33 · 7.44 min · $0.927 | 33/33 · 6.63 min · $0.896 |
| python-api-validation | 5/5 · 0.76 min · $0.232 | 5/5 · 0.81 min · $0.298 |
| refactor-no-reproduction | 6/6 · 0.50 min · $0.270 | 6/6 · 0.53 min · $0.269 |
| tiny-feature | 8/8 · 0.58 min · $0.280 | 8/8 · 0.51 min · $0.270 |
| typescript-react-state | 6/6 · 0.52 min · $0.273 | 6/6 · 0.57 min · $0.270 |

เวลาและค่าใช้จ่ายรายตัวต่างกันในระดับ noise ของการรันครั้งเดียว เวลาทั้งสองฝั่งมาจาก
stopwatch ใน scorecard ของ runner ไม่รวมเวลาติดตั้งและเตรียม seed ของ lab

## candidate นี้เปลี่ยนอะไร

ตั้งแต่ v3.7.10: quality readiness 6 ชั้นพร้อม floor ของชั้น codebase, data domain
และชั้น feedback; finding ของ AI review มีรหัสหมวดที่ `cloop lessons` นับได้; สาเหตุ
สองข้อของ `contract-invalid` ถูกจับตอนร่าง; test lane ประกาศเทสต์ `affected` ที่รัน
ก่อน Prove ได้; `cloop outcomes` รายงานอัตราก่อน/หลังที่เทียบได้และสาเหตุ; แก้กรณีขอบ
ของ readiness; และแก้การกู้คืน review สองข้อ (finding ที่มีรหัสบันทึกได้, verdict ของ
workspace เก่าไม่บล็อก review ใหม่) ไม่มี lane ไหนหยุดรอการตัดสินใจของผู้ใช้

## สิ่งที่ไม่ครอบคลุม

- รันครั้งเดียวต่อ lane ไม่มี repeated assurance
- 10 lane ใช้ seed repo เดียวขนาดเล็กที่ไม่ประกาศคำสั่งเทสต์ `affected` และไม่มี
  review finding ที่ต้องแก้ ส่วน affected preflight และรหัส finding จึงมีแค่ coverage
  แบบ deterministic
- ไม่มีหลักฐานจาก production หรือ dogfood
