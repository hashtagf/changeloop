# repository-quality

## ADDED Requirements

### Requirement: split-evidence-proof

shard c ของ evidence/proof contracts SHALL อยู่ใน contracts/evidence-proof-c.sh ที่ evidence-proof.sh source ท้ายไฟล์ ทั้งสองไฟล์ไม่เกิน 1000 บรรทัด และ shard c-browser, c-telemetry, c-waive ผ่านจำนวน assertion เท่าเดิม

#### Scenario: shard c ผ่าน

- **GIVEN** แยกแล้ว
- **WHEN** รัน evidence-proof-c-browser, c-telemetry, c-waive
- **THEN** ผ่านด้วยจำนวน assertion เท่าก่อนแยก

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของสองไฟล์
