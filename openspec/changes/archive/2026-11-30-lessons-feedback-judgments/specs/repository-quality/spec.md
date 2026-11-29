# repository-quality

## ADDED Requirements

### Requirement: lessons-recorded

openspec/lessons.md SHALL มีแถวสำหรับ authority-required ที่ชี้เทสต์ที่ตรึงการปฏิเสธ และแถว judgment สำหรับ scope-drift, missing-failure-path, docs-drift, data-integrity ที่ระบุ check อัตโนมัติส่วนที่มีและเหตุผล

#### Scenario: lessons

- **GIVEN** lessons.md มีแถวใหม่
- **WHEN** cloop lessons
- **THEN** ทั้งห้า code ไม่อยู่ในสถานะ open
