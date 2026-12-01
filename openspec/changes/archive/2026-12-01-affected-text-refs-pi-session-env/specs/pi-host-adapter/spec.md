# pi-host-adapter

## ADDED Requirements

### Requirement: pi-session-env

bash tool และคำสั่ง ! ของ Pi adapter SHALL ได้ PI_SESSION_FILE เป็นไฟล์ session ปัจจุบันเมื่อ Pi มีไฟล์ session และไม่ตั้งเมื่อ session เป็นแบบ ephemeral

#### Scenario: มีไฟล์ session

- **GIVEN** ctx.sessionManager.getSessionFile() คืน /s.jsonl
- **WHEN** รัน bash
- **THEN** env.PI_SESSION_FILE เป็น /s.jsonl

#### Scenario: ephemeral

- **GIVEN** getSessionFile คืน undefined
- **WHEN** รัน bash
- **THEN** ไม่มี PI_SESSION_FILE จาก adapter
