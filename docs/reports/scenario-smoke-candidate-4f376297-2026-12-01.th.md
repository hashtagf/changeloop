# Scenario smoke: v3.7.13 candidate `4f376297` (2026-12-01)

**ขอบเขต:** lane แบบเสียเงิน 11 lane ที่บันทึกไว้ของ v3.7.12 รันบน candidate
8 lane มาจากฝั่ง candidate ของ
[A/B template](ab-speed-736d4286-0c5adc29-2026-12-01.md#follow-up-template-ab-ab0433a9--4f376297)
(lane ละ 3 run บันทึก run ล่าสุด) อีก 3 lane รันครั้งเดียว เป็น smoke ไม่ใช่การยืนยันซ้ำ
ไฟล์ผล run อยู่นอก Git ที่ `src/tests/bench/results/ab-template-2026-12-01/`

| รายการ | ค่า |
|---|---|
| Candidate | `4f3762972b3695d84cf70897d105cd5427d2b265` (CI full run ผ่าน) |
| Host / model | Claude Code 2.1.332, model ตั้งต้นของ matrix |
| Toolchain | Node v26.11.1, macOS arm64 |
| การรันพร้อมกัน | ทีละ run |
| งบ | ราว US$20 ตามที่เจ้าของอนุมัติสำหรับ A/B และ smoke นี้; ใช้ไปราว US$16.3 |
| บันทึก lane | [`benchmarks/3.7.13.json`](benchmarks/3.7.13.json) เทียบกับ [`benchmarks/3.7.12.json`](benchmarks/3.7.12.json) |

## ผล

ทั้ง 11 lane ถึง `archived` และได้คะแนน oracle ก่อน Land เต็ม

| | 3.7.12 | 3.7.13 candidate | เปลี่ยน |
|---|---|---|---|
| ผ่าน (archived, oracle ผ่าน) | 11/11 | 11/11 | |
| เวลา | 18.8 นาที | 19.0 นาที | +1% |
| ค่าใช้จ่าย | US$4.35 | US$3.87 | −11% |
| model request | 106 | 113 | +7% |

ตารางราย lane อยู่ใน[ฉบับภาษาอังกฤษ](scenario-smoke-candidate-4f376297-2026-12-01.md#result)
บันทึกเก็บ lane ละหนึ่ง run; A/B ที่รันซ้ำบนงานเดียวกันแสดงว่าความต่างเหล่านี้อยู่ในความแกว่งปกติ

## run ที่ล้มและเก็บไว้

`notes-api` ฝั่ง candidate หนึ่ง run (A/B รอบ 2) จบแบบ `incomplete` เพราะดิสก์ของเครื่องเต็ม
(`ENOSPC`) ระหว่าง agent เขียนร่างใหม่ พื้นที่ว่างกลับมาในไม่กี่นาทีและไม่เกี่ยวกับไฟล์ของ product
จึงรันซ้ำหนึ่งครั้งและผ่าน run ที่ล้มยังอยู่ในโฟลเดอร์ผล

## ไม่ครอบคลุม

- ไม่มี lane ที่ต้อง Prove ซ้ำ จึงแทบไม่ได้ทดสอบ Land prewarm, การเลือก suite ที่แคบลง และการรันซ้ำเมื่อ timeout
- Claude Code เท่านั้น
