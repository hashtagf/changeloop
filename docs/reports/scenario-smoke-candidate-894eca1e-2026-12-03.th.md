# Scenario smoke: v3.7.15 candidate `894eca1e` (2026-12-03)

**ขอบเขต:** 10 จาก 11 lane ที่บันทึกไว้ของ v3.7.14 (ยกเว้น `notes-api`) และ lane UI อีก 3 lane
(`interactive-ui-states`, `visual-prototype-match`, `visual-prototype-drift`) รันบน **Pi**
lane ละครั้ง ซึ่งเป็น host เดียวกับบันทึกของ v3.7.14 นี่คือ smoke ตรวจความถูกต้อง ไม่ใช่การยืนยันซ้ำ
ไฟล์ผล run อยู่นอก Git ที่ `src/tests/bench/results/e2e-pi-*-2026-12-03/`

| รายการ | ค่า |
|---|---|
| Candidate | `894eca1ea2f180082126f82820b3d5050dccafca` (10 lane และ `interactive-ui-states`); `1827d7f42758190f626dd2d9f38fcb1f9194ec93` (lane ตรวจภาพ 2 lane) รันจาก worktree ที่ไม่มีไฟล์ค้าง CI ผ่าน |
| Host / model | Pi 1.7.0 (`lab.mjs --host pi`), `claude-sonnet-5-5`, provider แบบ Claude subscription |
| Toolchain | Node v26.11.1, macOS arm64; headless Chrome สำหรับภาพหน้าจอของ lane ตรวจภาพ |
| การรันพร้อมกัน | ทีละ run |
| งบ | เจ้าของอนุมัติให้รัน โดยหยุดที่ US$5; ราคาตามที่ Pi คำนวณต่อข้อความ US$3.56 ซึ่งตัดจากโควตา subscription ไม่ได้เรียกเก็บแยก |
| บันทึก lane | [`benchmarks/3.7.15.json`](benchmarks/3.7.15.json) (ทุกแถวบันทึก commit และ `host: "pi"`) คู่กับ [`benchmarks/3.7.14.json`](benchmarks/3.7.14.json) |

## ผล

ทั้ง 13 lane ถึง `archived` และได้คะแนน oracle ก่อน Land เต็ม
ตารางราย lane อยู่ใน[ฉบับภาษาอังกฤษ](scenario-smoke-candidate-894eca1e-2026-12-03.md#result)

| | 3.7.14 | 3.7.15 | เปลี่ยน |
|---|---|---|---|
| ผ่าน (archived, oracle ผ่าน) | 10/10 | 10/10 | |
| เวลาจริง | 13.4 นาที | 13.3 นาที | −1% |
| ค่าใช้จ่าย | $2.30 | $2.35 | +2% |
| จำนวน request ของโมเดล | 113 | 109 | −4% |

รัน lane ละครั้ง ตัวเลขรวมจึงไม่ใช่การอ้างว่าเร็วขึ้นหรือถูกลง lane ที่ต่างมากที่สุดคือ
`bare-node-boundary` (0.69 → 1.22 นาที) เพราะรอบนี้ agent เลือกทางรันคำสั่งภายนอกและ
`authority run`/`record` ไม่ใช่เพราะ harness เปลี่ยน

lane UI ได้ `uxui.md` (flow, รายการหน้าจอ และสำหรับ lane ตรวจภาพคือแบบหน้าจอที่ผูกไว้) และ
`design.md` ที่ไม่มีส่วน UI ซ้ำ และผ่าน evidence `accessibility` กับ `visual` ไม่มี lane ไหน
สร้างหน้าใหม่ คำถาม `ux-brief` จึงยังไม่ถูกทดสอบ

## ความล้มเหลวที่เก็บไว้

- 2026-12-03, `visual-prototype-match` และ `visual-prototype-drift` บน `894eca1e`: ค้างที่
  `building` เพราะตัวตรวจภาพคือ Claude Code ซึ่งชนลิมิตรายสัปดาห์ และ reviewer แสดงคำเตือนจาก
  stderr ที่ไม่เกี่ยวข้องแทนสาเหตุจริง (แก้ใน `1827d7f4`) เก็บไว้ที่ `e2e-pi-ui-894eca1e-2026-12-03/`
- รอบที่ผ่านของ lane ตรวจภาพส่งตัวตรวจภาพไป Pi ผ่านตัวแทน `claude` ที่ใช้เฉพาะ lab บน `PATH`
  ก่อนจะมี adapter `pi-cli` (`c4fbaa90`) ตัวแทนนี้ถูกเรียกตอน AI review lane ละ 2 ครั้งด้วย
  แต่ได้ผลที่ไม่ใช่ JSON agent จึงใช้การรีวิวใน session หลักที่ benchmark อนุญาต เหมือน v3.7.14

## ที่ยังไม่ครอบคลุม

- commit หลัง `1827d7f4`: `c4fbaa90` เพิ่ม reviewer แบบ `pi-cli` ที่ต้องเปิดใช้เอง ครอบคลุมด้วย
  unit test และการลองกับ Pi จริงหนึ่งครั้งทั้งตรวจภาพและรีวิวโค้ด (ผ่านทั้งคู่) แต่ไม่มี lane รัน
  ส่วน commit เตรียม release แก้แค่ตารางเวลาชุดตรวจและรายงาน
- `notes-api`, Claude Code และคำถาม `ux-brief` ของหน้าจอใหม่
- การรีวิวบน Pi ในรอบนี้ไม่เป็นอิสระจาก session ที่เขียนงาน

ไฟล์ผล run (นอก Git): `changeloop-bench-archive/smoke-3.7.15-pi-2026-12-03.tgz`, SHA-256 `d2c6d8e1f5777a59ef0c2312c47b619d5b3f573fe687b6046e92a2f0ca67822f`
