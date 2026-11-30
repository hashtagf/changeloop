# test-runner

## ADDED Requirements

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
