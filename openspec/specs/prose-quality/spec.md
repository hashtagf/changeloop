# prose-quality Specification

## Purpose
เอกสารที่สอน agent เรื่องที่โค้ดบังคับไม่ได้: agent guide เป็นแผนที่ที่ลิงก์ถูก, ภาษาของโดเมน, เหตุผลของการตัดสินใจ, แนวทางความปลอดภัย และ runbook สำหรับระบบที่ deploy
## Requirements
### Requirement: guide-map

readiness SHALL นับแถว guide-map ว่าผ่านเมื่อ agent guide ทุกไฟล์ไม่เกิน 200 บรรทัด, ไม่อ้าง script ที่ไม่มี และ path ในเครื่องที่ลิงก์ไว้มีอยู่จริง

#### Scenario: guide สั้นและลิงก์ถูก

- **GIVEN** CLAUDE.md 50 บรรทัดลิงก์ docs/architecture.md ที่มี
- **WHEN** readiness ประเมิน
- **THEN** แถว guide-map met

#### Scenario: ลิงก์เสีย

- **GIVEN** CLAUDE.md ลิงก์ docs/gone.md
- **WHEN** readiness ประเมิน
- **THEN** แถว unmet และ detail ชื่อ docs/gone.md

#### Scenario: guide ยาวเกิน

- **GIVEN** AGENTS.md 250 บรรทัด
- **WHEN** readiness ประเมิน
- **THEN** แถว unmet

#### Scenario: ไม่มี guide

- **GIVEN** ไม่มี CLAUDE.md และ AGENTS.md
- **WHEN** readiness ประเมิน
- **THEN** แถว unmet พร้อม next ให้ใช้ skill claude-md

### Requirement: domain-language

readiness SHALL นับแถว domain-language ว่าผ่านเมื่อทุก domain ใน feature map มี name และ summary

#### Scenario: ทุก domain มีคำอธิบาย

- **GIVEN** domain orders มี name และ summary
- **WHEN** readiness ประเมิน
- **THEN** met

#### Scenario: domain ไม่มี summary

- **GIVEN** domain billing ไม่มี summary
- **WHEN** readiness ประเมิน
- **THEN** unmet และ detail ชื่อ billing

#### Scenario: ไม่มี domain

- **GIVEN** feature map ไม่มี domains
- **WHEN** readiness ประเมิน
- **THEN** unmeasured

### Requirement: decision-records

readiness SHALL นับแถว decision-records ว่าผ่านเมื่อโปรเจกต์มี ADR ใน docs/adr หรือ docs/decisions หรือ spec ของ OpenSpec ที่มี Rationale

#### Scenario: มี ADR

- **GIVEN** repo มี docs/adr/0001-use-postgres.md
- **WHEN** readiness ประเมิน
- **THEN** met

#### Scenario: มี rationale ใน spec

- **GIVEN** openspec/specs/x/spec.md มีหัวข้อ Rationale
- **WHEN** readiness ประเมิน
- **THEN** met

#### Scenario: ไม่มีเลย

- **GIVEN** ไม่มี ADR และไม่มี Rationale
- **WHEN** readiness ประเมิน
- **THEN** unmet พร้อม next

### Requirement: security-guide

readiness SHALL นับแถว security-guide ว่าผ่านเมื่อ SECURITY.md มีเนื้อหาเกินหัวข้อ

#### Scenario: มี SECURITY.md

- **GIVEN** SECURITY.md มีวิธีรายงานช่องโหว่
- **WHEN** readiness ประเมิน
- **THEN** met

#### Scenario: มีแต่หัวข้อ

- **GIVEN** SECURITY.md มีแค่ # Security
- **WHEN** readiness ประเมิน
- **THEN** unmet

### Requirement: runbooks

readiness SHALL นับแถว runbooks ว่าผ่านเมื่อโปรเจกต์ที่ deploy หรือ release มี runbook และไม่เกี่ยวข้องเมื่อโปรเจกต์ไม่มี config การ deploy

- deploy: Dockerfile, docker-compose.yml/.yaml, compose.yaml, fly.toml, render.yaml, Procfile, app.yaml, serverless.yml, vercel.json, netlify.toml, Chart.yaml, โฟลเดอร์ k8s/ kubernetes/ helm/ terraform/ infra/ deploy/ deployment/, charts/ ที่มี Chart.yaml ข้างใน หรือ workflow ที่ชื่อมี deploy, release หรือ cd
- runbook: docs/runbooks/, runbooks/, docs/runbook/, ops/runbooks/ ที่มี markdown หรือ RUNBOOK.md, docs/runbook.md, docs/RUNBOOK.md, OPERATIONS.md, RELEASING.md

#### Scenario: deploy และมี runbook

- **GIVEN** repo มี Dockerfile และ docs/runbooks/db.md
- **WHEN** readiness ประเมิน
- **THEN** met

#### Scenario: deploy แต่ไม่มี runbook

- **GIVEN** repo มี Dockerfile
- **WHEN** readiness ประเมิน
- **THEN** unmet

#### Scenario: ไม่ deploy

- **GIVEN** repo ไม่มี config deploy
- **WHEN** readiness ประเมิน
- **THEN** not-applicable

#### Scenario: charts ที่ไม่ใช่ helm

- **GIVEN** repo มี src/charts/ และ charts/ ที่ไม่มี Chart.yaml
- **WHEN** readiness ประเมิน
- **THEN** not-applicable

#### Scenario: release ด้วย RELEASING.md

- **GIVEN** repo มี workflow release.yml และ RELEASING.md
- **WHEN** readiness ประเมิน
- **THEN** met

### Requirement: dotted-link-names

การตรวจลิงก์ใน agent guide SHALL ถือว่าลิงก์เสียเฉพาะเมื่อปลายทางไม่มีอยู่หรือออกนอก repo ด้วย ../ ไม่ใช่เพราะชื่อไฟล์ขึ้นต้นด้วยจุดสองจุด

#### Scenario: ชื่อขึ้นต้นด้วยจุด

- **GIVEN** CLAUDE.md ลิงก์ไป ..notes.md ที่มีอยู่
- **WHEN** ตรวจลิงก์
- **THEN** ไม่เสีย

#### Scenario: ออกนอก repo

- **GIVEN** CLAUDE.md ลิงก์ไป ../other/README.md
- **WHEN** ตรวจลิงก์
- **THEN** เสีย
