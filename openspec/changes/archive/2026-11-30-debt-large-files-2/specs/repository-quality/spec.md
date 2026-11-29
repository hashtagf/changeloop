# repository-quality

## ADDED Requirements

### Requirement: split-two-tests

เทสต์ advance recovery และ sandbox create phases SHALL แยกเป็นไฟล์ละไม่เกิน 1000 บรรทัด โดยจำนวนเทสต์รวมเท่าเดิม และ baseline file-size ไม่มีสองไฟล์นี้

#### Scenario: เทสต์ครบ

- **GIVEN** แยกแล้ว
- **WHEN** รันทั้งสองคู่
- **THEN** จำนวนเทสต์รวมเท่าก่อนแยก (51 และ 50) และผ่านทั้งหมด

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของไฟล์ทั้งสี่
