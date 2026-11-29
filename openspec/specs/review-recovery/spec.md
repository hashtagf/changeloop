# review-recovery Specification

## Purpose
Review ที่ตัดสิน workspace เก่าไม่บล็อก review ใหม่.
## Requirements
### Requirement: superseded-response-unblocks

การตรวจ response ที่ยังไม่มี receipt SHALL ไม่นับ AI attempt ล่าสุดที่ workspace ไม่ตรงกับ workspace ปัจจุบันของ provider เพราะ verdict นั้นบันทึกไม่ได้

#### Scenario: workspace ถูกแก้หลัง review

- **GIVEN** AI attempt ล่าสุดจบบน workspace-1 ไม่มี receipt และ workspace ปัจจุบันคือ workspace-2
- **WHEN** ตรวจ unrecorded response
- **THEN** ไม่มี response ที่รอบันทึก

#### Scenario: workspace เดิม

- **GIVEN** AI attempt ล่าสุดจบบน workspace ปัจจุบันและไม่มี receipt
- **WHEN** ตรวจ unrecorded response
- **THEN** ได้ attempt นั้นว่ารอบันทึก
