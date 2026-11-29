# repository-quality

## ADDED Requirements

### Requirement: runner-test-helpers

เทสต์ benchmark runner SHALL ใช้ตัวช่วยร่วมสำหรับ host ปลอม sandbox CRAP และการรัน CLI แบบ stub โดยจำนวนเทสต์และผลเท่าเดิม และ duplication finding ของไฟล์ไม่เพิ่ม

#### Scenario: เทสต์ผ่านเท่าเดิม

- **GIVEN** refactor แล้ว
- **WHEN** รันไฟล์เทสต์
- **THEN** จำนวนเทสต์ที่ผ่านเท่าก่อน refactor

#### Scenario: ซ้ำลดลง

- **GIVEN** refactor แล้ว
- **WHEN** วัด duplication
- **THEN** finding ของไฟล์น้อยกว่า 18
