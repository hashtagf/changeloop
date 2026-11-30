# repository-quality

## ADDED Requirements

### Requirement: split-two-more-tests

เทสต์ pull request runtime และ advance runtime SHALL แยกเป็นไฟล์ละไม่เกิน 1000 บรรทัด โดยจำนวนเทสต์รวมเท่าเดิม และ baseline file-size ไม่มีสองไฟล์นี้

#### Scenario: เทสต์ครบ

- **GIVEN** แยกแล้ว
- **WHEN** รันทั้งสองคู่
- **THEN** จำนวนเทสต์รวมเท่าก่อนแยก (13 และ 69) และผ่านทั้งหมด

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของไฟล์ทั้งหก
