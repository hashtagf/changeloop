# runtime-observability

## ADDED Requirements

### Requirement: pi-telemetry-import

telemetry import <change> <file> --format pi SHALL นำเข้า assistant message และ usage entry ของ Pi session เป็น event ที่มี token, cost, model, session id และ tool call โดยไม่เก็บข้อความ prompt, ผลลัพธ์ หรือ argument ของ tool

- นำเข้าซ้ำจากไฟล์เดิมแทนแถวเดิมของไฟล์นั้น ไม่นับซ้ำ
- entry ที่เก่ากว่า createdAt ของ change ถูกข้าม
- ข้อความของ user message ใช้เป็นจุดเวลา human transition เท่านั้น

#### Scenario: นำเข้า

- **GIVEN** Pi session มี assistant สองข้อความ usage input 100/200 และ tool call read, bash
- **WHEN** telemetry import --format pi
- **THEN** events มีสองแถว inputTokens 100 และ 200 และ toolCalls มีชื่อ read และ bash

#### Scenario: นำเข้าซ้ำ

- **GIVEN** นำเข้าไฟล์เดิมแล้ว
- **WHEN** telemetry import --format pi อีกครั้ง
- **THEN** จำนวน event ไม่เพิ่ม

#### Scenario: ไม่มี usage

- **GIVEN** ไฟล์มีแต่ user message
- **WHEN** telemetry import --format pi
- **THEN** ปฏิเสธด้วยข้อความ Pi session has no assistant usage

#### Scenario: ไม่เก็บข้อความ

- **GIVEN** user message และ bash argument มีข้อความลับ
- **WHEN** telemetry import --format pi
- **THEN** events.jsonl และ user-transitions.jsonl ไม่มีข้อความนั้น

### Requirement: pi-telemetry-sync

telemetry sync และการ sync อัตโนมัติตอน Land SHALL นำเข้า PI_SESSION_FILE แบบ format pi เมื่อไม่มี Claude transcript และ SHALL รายงาน imported 0 โดยไม่ล้มเมื่ออ่านไฟล์ไม่ได้

#### Scenario: sync ใน Pi

- **GIVEN** PI_SESSION_FILE ชี้ไฟล์ session ที่มี usage และไม่มี Claude transcript
- **WHEN** telemetry sync <change>
- **THEN** นำเข้า event และบอก source pi-session

#### Scenario: ไฟล์หาย

- **GIVEN** PI_SESSION_FILE ชี้ไฟล์ที่ไม่มีอยู่
- **WHEN** telemetry sync <change>
- **THEN** imported 0 และ exit 0

### Requirement: pi-tool-profile

metrics hostToolProfile SHALL นับ tool call จาก event ของ Claude transcript และ Pi session และ SHALL รายงาน durationMsByCategory เป็นผลรวมเวลาที่วัดได้ต่อหมวด หรือ null เมื่อไม่มีเวลา

#### Scenario: เวลา tool

- **GIVEN** tool call bash ที่รัน node --test ใช้ 3000ms และ read ใช้ 10ms
- **WHEN** cloop metrics
- **THEN** durationMsByCategory.testRuns เป็น 3000 และ source เป็น pi-session

#### Scenario: ไม่มีเวลา

- **GIVEN** event ของ Claude ไม่มี durationMs ของ tool
- **WHEN** cloop metrics
- **THEN** durationMsByCategory ทุกหมวดเป็น null
