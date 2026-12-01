# test-runner Specification

## Purpose
Installer smoke ไม่ถูก watchdog ฆ่าที่ 300 วินาทีบน CI.
## Requirements
### Requirement: installer-smoke-timeout

run-all.sh SHALL ให้ suite installer smoke มี watchdog 600 วินาทีโดยปริยาย และ suite อื่นที่ไม่อยู่ในรายการขยายยังมี 300 วินาที

#### Scenario: installer smoke ได้ 600 วินาที

- **GIVEN** ไม่ได้ตั้ง FOUNDATION_SUITE_TIMEOUT_SECONDS
- **WHEN** ถามค่า timeout ของ suite ชื่อ installer smoke
- **THEN** ได้ 600

#### Scenario: suite อื่นยังได้ 300 วินาที

- **GIVEN** ไม่ได้ตั้ง FOUNDATION_SUITE_TIMEOUT_SECONDS
- **WHEN** ถามค่า timeout ของ suite ที่ไม่อยู่ในรายการขยาย
- **THEN** ได้ 300

#### Scenario: ตัวแปรสภาพแวดล้อมครอบทุก suite

- **GIVEN** ตั้ง FOUNDATION_SUITE_TIMEOUT_SECONDS เป็น 45
- **WHEN** ถามค่า timeout ของ installer smoke และของ suite อื่น
- **THEN** ทั้งสองได้ 45

### Requirement: timeout-reported-as-cause

run-all.sh SHALL นับ suite ที่ถูก watchdog ฆ่าว่าล้มเสมอและรายงานสาเหตุว่า timed out พร้อมจำนวนวินาทีที่ตั้งไว้ แม้ shell ของ suite จะพิมพ์ผลสำเร็จก่อนถูกฆ่า

#### Scenario: suite ที่ถูกฆ่ารายงาน timed out

- **GIVEN** watchdog บันทึกขีด 300 วินาทีของ suite หนึ่ง
- **WHEN** สร้างหมายเหตุ timeout ของ suite นั้น
- **THEN** ได้ข้อความ timed out after 300s

#### Scenario: suite ที่ถูกฆ่านับว่าล้มแม้สถานะเป็น 0

- **GIVEN** suite หนึ่งมีไฟล์ timeout แต่ไฟล์สถานะเป็น 0
- **WHEN** ตัดสินว่า suite ล้มหรือไม่
- **THEN** นับว่าล้ม

#### Scenario: suite ปกติไม่มีหมายเหตุ

- **GIVEN** suite หนึ่งไม่มีไฟล์ timeout และสถานะเป็น 0
- **WHEN** สร้างหมายเหตุและตัดสินว่าล้มหรือไม่
- **THEN** ไม่มีหมายเหตุ timeout และไม่นับว่าล้ม

### Requirement: topology-planning-timeout

run-all.sh SHALL ให้ suite harness contracts (topology planning) มี watchdog 1200 วินาทีโดยปริยาย โดย suite ยาวอื่นยังมี 600 วินาทีและ suite ปกติยังมี 300 วินาที

#### Scenario: topology planning ได้ 1200 วินาที

- **GIVEN** ไม่ได้ตั้ง FOUNDATION_SUITE_TIMEOUT_SECONDS
- **WHEN** ถามค่า timeout ของ suite ชื่อ harness contracts (topology planning)
- **THEN** ได้ 1200

#### Scenario: suite ยาวอื่นยังได้ 600 วินาที

- **GIVEN** ไม่ได้ตั้ง FOUNDATION_SUITE_TIMEOUT_SECONDS
- **WHEN** ถามค่า timeout ของ installer smoke, pull request delivery, proof loop end to end, apply conflict และ concurrent repositories seam
- **THEN** ทุกตัวได้ 600

#### Scenario: ตัวแปรสภาพแวดล้อมยังครอบทุก suite

- **GIVEN** ตั้ง FOUNDATION_SUITE_TIMEOUT_SECONDS เป็น 45
- **WHEN** ถามค่า timeout ของ topology planning และของ suite ปกติ
- **THEN** ทั้งสองได้ 45

### Requirement: two-tier-selection

run-all.sh SHALL ใช้ประตูเร็วเป็นค่าปริยาย โดยรันทุก suite ยกเว้นชั้น SLOW, suite แบบ exclusive และ suite release-only ส่วน `--full` SHALL รันทุก suite ยกเว้น release-only และ `--release` SHALL เท่ากับ `--full` บวก suite release-only และ `--affected` SHALL ยังเลือก suite ชั้น SLOW เมื่อไฟล์ที่มันเป็นเจ้าของเปลี่ยน

#### Scenario: ค่าปริยายตัดชั้น SLOW

- **GIVEN** ไม่ได้ส่ง flag เลือกโหมด
- **WHEN** แสดงรายการ suite ของ run-all.sh
- **THEN** ไม่มี installer smoke และ openspec native benchmark แต่ยังมี runtime syntax และ `--quick` ได้รายการเดียวกัน

#### Scenario: --full รันชุดครบ

- **GIVEN** ส่ง `--full`
- **WHEN** แสดงรายการ suite
- **THEN** มีทุก suite ยกเว้น openspec native sentinel และ `--release` ได้รายการเดียวกันบวก sentinel

#### Scenario: --affected ยังเลือก suite ช้าของไฟล์ที่เปลี่ยน

- **GIVEN** ไฟล์ที่เปลี่ยนคือ `.claude/tests/harness/run-installer-tests.sh`
- **WHEN** แสดงรายการ suite ด้วย `--affected`
- **THEN** มี installer smoke

### Requirement: runner-pi-isolation

run-all.sh และ .claude/tests/lib/assert.sh SHALL ล้าง PI_SESSION_FILE ก่อนรัน suite เหมือนตัวแปร session อื่นของ host

#### Scenario: test library

- **GIVEN** PI_SESSION_FILE ถูกตั้งใน shell
- **WHEN** โหลด assert.sh
- **THEN** ไม่มี PI_SESSION_FILE ใน env

#### Scenario: run-all

- **GIVEN** PI_SESSION_FILE ถูกตั้งใน shell
- **WHEN** run-all.sh รัน suite
- **THEN** suite ไม่เห็น PI_SESSION_FILE

### Requirement: shop-ops-tests-oracle

oracle ของ shop-ops-modules SHALL ให้ CASE_TESTS_EXIST ผ่านเมื่อ test ที่ส่งมาผ่านบนโค้ดที่ส่งมาและล้มเมื่อวางบน src ของ seed ไม่ว่า test จะอยู่ในไฟล์ใหม่หรือไฟล์เดิม

#### Scenario: test ในไฟล์เดิม

- **GIVEN** test ใหม่ถูกเพิ่มใน test/pricing/pricing.test.js
- **WHEN** รัน oracle
- **THEN** CASE_TESTS_EXIST pass

#### Scenario: test ที่ไม่ทดสอบของใหม่

- **GIVEN** test ที่ส่งมาผ่านบน src ของ seed ด้วย
- **WHEN** รัน oracle
- **THEN** CASE_TESTS_EXIST fail

### Requirement: upgrade-compat-timeout

run-all.sh SHALL ให้ suite upgrade compatibility เพดานเวลา 600 วินาทีเมื่อไม่ได้ตั้ง FOUNDATION_SUITE_TIMEOUT_SECONDS และ SHALL คงค่า 300 วินาทีของ suite ทั่วไป

#### Scenario: upgrade compatibility

- **GIVEN** ไม่ได้ตั้ง FOUNDATION_SUITE_TIMEOUT_SECONDS
- **WHEN** ถามเพดานของ upgrade compatibility
- **THEN** 600

#### Scenario: suite ทั่วไป

- **GIVEN** ไม่ได้ตั้ง FOUNDATION_SUITE_TIMEOUT_SECONDS
- **WHEN** ถามเพดานของ runtime syntax
- **THEN** 300

### Requirement: reliability-timeout

run-all.sh SHALL ให้ suite harness reliability gaps เพดานเวลา 600 วินาทีเมื่อไม่ได้ตั้ง FOUNDATION_SUITE_TIMEOUT_SECONDS เท่ากับ suite apply conflict

#### Scenario: reliability gaps

- **GIVEN** ไม่ได้ตั้ง FOUNDATION_SUITE_TIMEOUT_SECONDS
- **WHEN** ถามเพดานของ harness reliability gaps
- **THEN** 600

#### Scenario: suite ทั่วไป

- **GIVEN** ไม่ได้ตั้ง FOUNDATION_SUITE_TIMEOUT_SECONDS
- **WHEN** ถามเพดานของ scratch router
- **THEN** 300

### Requirement: text-refs

selectAffectedSuites SHALL เลือก suite ที่ไฟล์ runner ที่ลงทะเบียนไว้มีข้อความ path ของไฟล์ที่เปลี่ยน (โฟลเดอร์สุดท้ายและชื่อไฟล์) ในบรรทัดที่ไม่ใช่ import หรือ export; การ import ไฟล์นั้นอย่างเดียวไม่เลือกเพิ่ม และอ่านไฟล์ runner ไม่ได้ให้ข้ามไฟล์นั้น

#### Scenario: อ่านเป็นข้อความ

- **GIVEN** suite X มี runner ที่มี new URL("../runtime/composition/delivery-wiring.mjs")
- **WHEN** delivery-wiring.mjs เปลี่ยน
- **THEN** เลือก X พร้อมเหตุผลว่าอ้างไฟล์เป็นข้อความ

#### Scenario: import อย่างเดียว

- **GIVEN** runner ของ suite Y มีแค่ import ... from "../runtime/composition/delivery-wiring.mjs"
- **WHEN** delivery-wiring.mjs เปลี่ยน
- **THEN** ไม่เลือก Y จากเหตุนี้

#### Scenario: อ่าน runner ไม่ได้

- **GIVEN** ไฟล์ runner ไม่มีอยู่
- **WHEN** เลือก suite
- **THEN** ข้ามไฟล์นั้นโดยไม่ error

### Requirement: pi-split

selectAffectedSuites SHALL เลือก Pi host adapter และ host capability matrix แต่ไม่เลือก installer smoke เมื่อไฟล์ที่เปลี่ยนคือ Pi adapter (pi-extension) และ SHALL ยังเลือก installer smoke เมื่อไฟล์ติดตั้ง Pi หรือ install-support เปลี่ยน

#### Scenario: แก้ adapter

- **GIVEN** ไฟล์ที่เปลี่ยนคือ .claude/harness/adapters/pi-extension.mjs
- **WHEN** เลือก suite
- **THEN** มี Pi host adapter และ host capability matrix ไม่มี installer smoke

#### Scenario: แก้ไฟล์ติดตั้ง

- **GIVEN** ไฟล์ที่เปลี่ยนคือ .claude/harness/adapters/install-support.sh
- **WHEN** เลือก suite
- **THEN** มี installer smoke
