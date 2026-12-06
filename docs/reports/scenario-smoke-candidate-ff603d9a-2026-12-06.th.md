# Scenario smoke: v3.7.16 candidate `ff603d9a` (2026-12-06)

**ขอบเขต:** lane เดียวคือ `interactive-ui-states` รันบน **Pi** หนึ่งครั้ง ซึ่งเป็น host เดียวกับบันทึก
ของ v3.7.15 นี่คือ smoke ตรวจความถูกต้อง ไม่ใช่การยืนยันซ้ำ ไฟล์ผล run อยู่นอก Git ที่
`src/tests/bench/results/e2e-pi-1lane-ff603d9a-2026-12-06/`

| รายการ | ค่า |
|---|---|
| Candidate | `ff603d9ac527c1392099ca694a4eb47496c1c08d` รันจาก worktree ที่ไม่มีไฟล์ค้าง CI ผ่าน |
| Host / model | Pi 1.7.0 (`lab.mjs --host pi`), `claude-sonnet-5-5`, provider แบบ Claude subscription; AI reviewer อิสระรันบน Claude Code (`sonnet`) |
| Toolchain | Node v26.11.1, macOS arm64 |
| การรันพร้อมกัน | run เดียว |
| งบ | เจ้าของอนุมัติให้รัน 1 lane; ราคาตามที่ Pi คำนวณต่อข้อความ US$0.196 ซึ่งตัดจากโควตา subscription ไม่ได้เรียกเก็บแยก; ค่า reviewer US$0.152 อยู่บน host Claude Code ไม่นำมารวม |
| บันทึก lane | [`benchmarks/3.7.16.json`](benchmarks/3.7.16.json) คู่กับ [`benchmarks/3.7.15.json`](benchmarks/3.7.15.json) |

## ผล

lane ถึง `archived` ได้คะแนน oracle ก่อน Land เต็ม (10/10) และได้ `uxui.md`
`lane-results.mjs compare 3.7.15 3.7.16` (โจทย์และ host เดียวกัน):

| | 3.7.15 | 3.7.16 | เปลี่ยน |
|---|---|---|---|
| ผ่าน (archived, oracle ผ่าน) | 1/1 | 1/1 | |
| เวลาจริง | 1.5 นาที | 1.6 นาที | +7% |
| ค่าใช้จ่าย | $0.28 | $0.20 | −29% |
| จำนวน request ของโมเดล | 12 | 7 | −42% |

รันเวอร์ชันละครั้ง จึงไม่ใช่การอ้างว่าเร็วขึ้นหรือถูกลง ที่ต่างกันมาจากเส้นทางรีวิว ไม่ใช่ harness
เปลี่ยน: รอบ v3.7.15 reviewer ที่ใช้ Claude Code ชนลิมิตรายสัปดาห์ agent จึงรีวิวใน session หลัก
ตามที่ benchmark อนุญาต (request บน Pi มากขึ้น เวลา harness ราว 16 วินาที) รอบนี้ reviewer อิสระ
ทำงานจริง (26 จาก 34 วินาทีของเวลา harness) และ agent เรียกโมเดลน้อยลง

## candidate นี้เปลี่ยนอะไร

หลัง v3.7.15: การอัปเกรดไม่จัดรูปแบบ `foundation.json` ใหม่เมื่อค่าไม่เปลี่ยน โปรเจกต์ที่ตรวจรูปแบบไฟล์
จึงไม่ล้มบน commit อัปเกรดอีก lane นี้ติดตั้งลง fixture ใหม่ จึงไม่ได้ผ่านทางอัปเกรดนี้ ส่วนที่ครอบคลุมคือ
ชุดทดสอบ installer host (อัปเกรดทับไฟล์ที่เป็นปัจจุบันแล้วต้องเหมือนเดิมทุกไบต์ ซึ่ง installer ของ v3.7.15 ไม่ผ่าน)

## ที่ยังไม่ครอบคลุม

- อีก 12 lane ที่บันทึกไว้ของ v3.7.15 ไม่ได้รันซ้ำ เพราะสิ่งที่เปลี่ยนมีแค่ทางอัปเกรดของ installer ข้างบน
  ซึ่งชุดทดสอบ installer ครอบคลุมแล้ว
- `notes-api`, agent host แบบ Claude Code และคำถาม `ux-brief` ของหน้าจอใหม่

ไฟล์ผล run (นอก Git): `changeloop-bench-archive/smoke-3.7.16-pi-2026-12-06.tgz`, SHA-256 `7e1fbd5e9e216cae955628073c4f0de4e523ab1a37d35e6371b22d2ea179cdd2`
