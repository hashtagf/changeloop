# quality-tooling

## ADDED Requirements

### Requirement: baseline-current-workspace

quality baseline --write ภายใน change SHALL ปฏิเสธเมื่อผลวัดที่จะบันทึกมี workspaceDigest ไม่ตรงกับ workspace ปัจจุบันของ repository นั้นใน change โดยระบุ capability และคำสั่ง quality run --change และ SHALL ไม่เขียน baseline หรือ manifest; นอก change ทำงานเหมือนเดิม

#### Scenario: ผลวัดเก่า

- **GIVEN** ผลวัด duplication วัดจาก main
- **WHEN** baseline --write ใน change
- **THEN** ปฏิเสธระบุ duplication และ quality run --change และไม่มีไฟล์ถูกเขียน

#### Scenario: ผลวัดปัจจุบัน

- **GIVEN** ผลวัดวัดจาก workspace ของ change
- **WHEN** baseline --write
- **THEN** บันทึก baseline และ manifest

#### Scenario: นอก change

- **GIVEN** ไม่มี change id
- **WHEN** baseline --write
- **THEN** บันทึกเหมือนเดิม
