# repository-quality

## ADDED Requirements

### Requirement: reviewer-host-fixture

สคริปต์ host ปลอมของเทสต์ configured reviewer SHALL อยู่ใน fixtures/configured-reviewer-hosts.mjs, configured-reviewer.test.mjs SHALL ไม่เกิน 1000 บรรทัด และผ่านเหมือนเดิม

#### Scenario: ผ่านเท่าเดิม

- **GIVEN** ย้ายแล้ว
- **WHEN** รัน configured-reviewer.test.mjs
- **THEN** จบ 0 พร้อม assertion เท่าเดิม

#### Scenario: ไม่เกินเพดาน

- **GIVEN** ย้ายแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของไฟล์นี้
