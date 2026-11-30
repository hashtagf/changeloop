# repository-quality

## ADDED Requirements

### Requirement: split-proof-advance

เทสต์ proof advance runtime SHALL แยกเป็นสองไฟล์ไม่เกิน 1000 บรรทัด ทั้งสองจบด้วย exit 0 และ assertion รวมเท่าเดิม และ baseline file-size ไม่มีไฟล์นี้

#### Scenario: ผ่านทั้งสอง

- **GIVEN** แยกแล้ว
- **WHEN** รันทั้งสองไฟล์
- **THEN** ทั้งสองพิมพ์ PASS และจบ 0 โดยไม่มีคำเตือน MaxListeners

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของสามไฟล์
