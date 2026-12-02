# Scenario smoke: v3.7.14 candidate `d3b4131b` (2026-12-03)

**ขอบเขต:** lane แบบเสียเงิน 11 lane ที่บันทึกไว้ของ v3.7.13 รันบน candidate lane ละครั้ง
Claude Code ชนลิมิตรายสัปดาห์ เจ้าของจึงตัดสินใจให้รันบน **Pi** ส่วน v3.7.13 รันบน Claude Code
นี่คือ smoke ตรวจความถูกต้อง ไม่ใช่การยืนยันซ้ำ และไม่ใช่การเทียบความเร็วหรือค่าใช้จ่าย
ไฟล์ผล run อยู่นอก Git ที่ `src/tests/bench/results/smoke-3.7.14-pi-2026-12-03/`

| รายการ | ค่า |
|---|---|
| Candidate | `d3b4131bc7c4811cd6895ab9d289bedcc3ed353e` (CI full run ผ่าน) รันจาก worktree ที่ไม่มีไฟล์ค้าง |
| Host / model | Pi 1.7.0 (`lab.mjs --host pi`), `claude-sonnet-5-5`, provider แบบ Claude subscription |
| Toolchain | Node v26.11.1, macOS arm64 |
| การรันพร้อมกัน | ทีละ run |
| งบ | เจ้าของอนุมัติ US$10; ราคาตามที่ Pi คำนวณต่อข้อความ US$2.63 ซึ่งตัดจากโควตา subscription ไม่ได้เรียกเก็บแยก |
| บันทึก lane | [`benchmarks/3.7.14.json`](benchmarks/3.7.14.json) (ทุกแถวบันทึก `host: "pi"`) คู่กับ [`benchmarks/3.7.13.json`](benchmarks/3.7.13.json) |

## ผล

ทั้ง 11 lane ถึง `archived` และได้คะแนน oracle ก่อน Land เต็ม เท่ากับ v3.7.13
ตารางราย lane อยู่ใน[ฉบับภาษาอังกฤษ](scenario-smoke-candidate-d3b4131b-2026-12-03.md#result)

| | 3.7.13 (Claude Code) | 3.7.14 (Pi) |
|---|---|---|
| ผ่าน (archived, oracle ผ่าน) | 11/11 | 11/11 |
| เวลาของ harness | 386 วินาที | 151 วินาที |
| เวลารวม | 18.9 นาที | 15.2 นาที |
| model request | 113 | 126 |
| ค่าใช้จ่าย | US$3.87 | US$2.63 |

## ทำไมตัวเลขนี้ไม่ใช่การเร็วขึ้น

`lane-results.mjs compare 3.7.13 3.7.14` ไม่รวม lane ไหนเลย เพราะทุกคู่รันคนละ host
log ของแต่ละคำสั่งชี้สาเหตุไว้สองข้อ

- **ที่ที่ AI review ทำงาน:** บน Claude Code ตัว harness ส่ง reviewer แยกอีก session ให้รันภายใน Prove
  (ราว 24 วินาทีของเวลา harness ใน `notes-api`, `database-migration-rollback` และ `multi-service-event-flow`)
  บน Pi ตัว session หลักรีวิวเองผ่าน `authority run`/`authority record` เวลานั้นจึงนับเป็นเวลาของ agent
  และผู้รีวิวคือ session ที่เขียน change เอง ไม่ได้เป็นอิสระจากกัน เทสต์ของโปรเจกต์ใช้ไม่ถึงหนึ่งวินาทีทั้งสองฝั่ง
- **รอบซ่อม:** `project-tracker-api` บน 3.7.13 ต้อง Prove 4 รอบ (165 วินาที) รอบนี้ 2 รอบ (24 วินาที)
  จำนวนรอบขึ้นกับโค้ดที่ model เขียน ไม่ได้ขึ้นกับเวอร์ชันของ harness

ค่าใช้จ่ายเป็นราคาที่ Pi คิดต่อข้อความของบัญชี subscription และ model request นับโดย host อีกตัว
จึงเทียบกับ Claude Code ไม่ได้ทั้งคู่ ถ้าจะอ้างเรื่องเวลาหรือค่าใช้จ่ายของ release นี้ ต้องรัน lane ชุดเดิมบน Claude Code อีกครั้ง

## run ที่ล้มและเก็บไว้

- 2026-12-02 บน Claude Code: ทั้ง 11 lane หยุดตั้งแต่ request แรก (HTTP 429 ลิมิตรายสัปดาห์) ใช้เงิน US$0
  เก็บไว้ที่ `src/tests/bench/results/smoke-3.7.14-2026-12-02/`
- 2026-12-03 บน Pi บัญชี default: `notes-api` จบแบบ `incomplete` หลัง model request 4 ครั้งที่ได้ 429 ทั้งหมด
  (ลิมิตรายสัปดาห์เดียวกัน) ตัวแปลงของ Pi รายงานว่าเป็น session ว่างที่สำเร็จ ตอนนี้แก้ให้เก็บ error ของ model
  ไว้ในแถวและให้ผลเป็นล้มแล้ว lane นี้รันซ้ำด้วยบัญชีอื่นและผ่าน

## ไม่ครอบคลุม

- Claude Code ต้องรัน lane ชุดนี้ที่นั่นก่อนอ้างว่าเวลาหรือค่าใช้จ่ายเปลี่ยน
- ไม่มี lane ที่ใช้ `schedule: land` หรือ `after` จึงยังไม่ได้ทดสอบสองทางนี้
- การรีวิวบน Pi ไม่เป็นอิสระจาก session ที่เขียน change (ดูด้านบน)

commit หลัง candidate (`f34ef276` และ commit ของรายงานนี้) แก้แค่เว็บ รายงาน และเครื่องมือ benchmark กับ release
ที่ใช้เฉพาะใน repository ไฟล์ที่ติดตั้งให้ผู้ใช้ไม่ต่างจาก `d3b4131b`
