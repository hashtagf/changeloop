# repository-quality

## ADDED Requirements

### Requirement: host-stream-module

การอ่าน stream, เครื่องมือ, ค่าใช้จ่าย และบัญชีการรันของ host SHALL อยู่ใน openspec-native/host-stream.mjs, run.mjs SHALL ไม่เกิน 1000 บรรทัด และเทสต์ benchmark SHALL ผ่านเท่าเดิม

#### Scenario: เทสต์ผ่าน

- **GIVEN** แยกแล้ว
- **WHEN** รันเทสต์ runner, cost, lifecycle
- **THEN** ผ่านเท่าก่อนแยก

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของ run.mjs และ host-stream.mjs
