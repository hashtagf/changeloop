# test-runner

## ADDED Requirements

### Requirement: pi-split

selectAffectedSuites SHALL เลือก Pi host adapter และ host capability matrix แต่ไม่เลือก installer smoke เมื่อไฟล์ที่เปลี่ยนคือ Pi adapter (pi-extension) และ SHALL ยังเลือก installer smoke เมื่อไฟล์ติดตั้ง Pi หรือ install-support เปลี่ยน

#### Scenario: แก้ adapter

- **GIVEN** ไฟล์ที่เปลี่ยนคือ .claude/harness/adapters/pi-extension.mjs
- **WHEN** เลือก suite
- **THEN** มี Pi host adapter และ host capability matrix ไม่มี installer smoke

#### Scenario: แก้ไฟล์ติดตั้ง

- **GIVEN** ไฟล์ที่เปลี่ยนคือ .claude/harness/adapters/install-support.sh
- **WHEN** เลือก suite
- **THEN** มี installer smoke
