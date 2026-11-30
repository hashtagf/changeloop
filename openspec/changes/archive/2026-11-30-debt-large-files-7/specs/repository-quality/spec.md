# repository-quality

## ADDED Requirements

### Requirement: split-native-runner

เทสต์ openspec native runner SHALL แยกเป็นสองไฟล์ไม่เกิน 1000 บรรทัด โดยจำนวนเทสต์รวมเท่าเดิม (59) และ baseline file-size ไม่มีไฟล์นี้

#### Scenario: เทสต์ครบ

- **GIVEN** แยกแล้ว
- **WHEN** รันทั้งสองไฟล์
- **THEN** 59 เทสต์ผ่านทั้งหมด

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของสามไฟล์
