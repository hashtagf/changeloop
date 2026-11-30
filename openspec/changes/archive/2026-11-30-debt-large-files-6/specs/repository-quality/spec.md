# repository-quality

## ADDED Requirements

### Requirement: split-semantic-draft

เทสต์ change draft materialization SHALL แยกเป็นไฟล์ละไม่เกิน 1000 บรรทัด โดยจำนวนเทสต์รวมเท่าเดิม (131) และ baseline file-size ไม่มีไฟล์เหล่านี้

#### Scenario: เทสต์ครบ

- **GIVEN** แยกแล้ว
- **WHEN** รันทั้งสี่ไฟล์
- **THEN** 131 เทสต์ผ่านทั้งหมด

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของไฟล์ทั้งห้า
