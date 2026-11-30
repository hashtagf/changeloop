# repository-quality

## ADDED Requirements

### Requirement: split-atomic-workloads

เทสต์ atomic change start SHALL แยกเป็นสองไฟล์ไม่เกิน 1000 บรรทัด โดยจำนวนเทสต์รวมเท่าเดิม (71) และ baseline file-size ไม่มีไฟล์นี้; openspec-native-workloads แยกในงานอื่น

#### Scenario: เทสต์ครบ

- **GIVEN** แยกแล้ว
- **WHEN** รันทั้งสองไฟล์
- **THEN** 71 เทสต์ผ่านทั้งหมด

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของไฟล์ทั้งสาม
