# quality-tooling

## ADDED Requirements

### Requirement: untouched-declared-path

quality run ภายใน change SHALL รายงาน scope fail สำหรับทุก path ที่ไม่มี glob ใน [paths:] ของ task ที่ทำเสร็จแล้ว ซึ่งไม่อยู่ใน changed surface ของ repository ของ task นั้น โดยระบุ path และบอกให้แก้ไฟล์หรือเอาออกด้วย change amend; path แบบ glob และ task ที่ยังไม่เสร็จ SHALL ไม่ถูกตรวจ

#### Scenario: ไม่ได้แตะ

- **GIVEN** task เสร็จแล้ว paths มี quality/x.json ที่ diff ไม่มี
- **WHEN** quality run --change
- **THEN** scope fail ระบุ quality/x.json และ change amend

#### Scenario: แตะแล้ว

- **GIVEN** ทุก path ระบุไฟล์อยู่ใน diff
- **WHEN** quality run --change
- **THEN** ไม่มี finding นี้

#### Scenario: glob และยังไม่เสร็จ

- **GIVEN** path src/** และ task ที่ยังไม่ติ๊ก
- **WHEN** quality run --change
- **THEN** ไม่มี finding นี้
