# repository-quality

## ADDED Requirements

### Requirement: split-installer-tests

เทสต์ installer SHALL แยกเป็น run-installer-tests.sh และ run-installer-host-tests.sh ที่รันเดี่ยวได้ ไม่เกิน 1000 บรรทัดต่อไฟล์ suite installer smoke รันทั้งสอง และจำนวน assertion ที่ผ่านรวมเท่าก่อนแยก

#### Scenario: assertion เท่าเดิม

- **GIVEN** แยกแล้ว
- **WHEN** รันทั้งสองไฟล์
- **THEN** PASS รวมเท่าก่อนแยกและไม่มี FAIL

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของสองไฟล์
