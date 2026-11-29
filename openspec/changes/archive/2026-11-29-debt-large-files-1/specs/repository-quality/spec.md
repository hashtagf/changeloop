# repository-quality

## ADDED Requirements

### Requirement: split-change-revise-tests

เทสต์ change revise SHALL แยกเป็นไฟล์ละไม่เกิน 1000 บรรทัด โดยจำนวนเทสต์รวมเท่าเดิมและ baseline file-size ไม่มี change-revise.test.mjs

#### Scenario: เทสต์ครบ

- **GIVEN** แยกแล้ว
- **WHEN** รันทั้งสองไฟล์
- **THEN** จำนวนเทสต์รวมเท่าก่อนแยกและผ่านทั้งหมด

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของไฟล์ change-revise
