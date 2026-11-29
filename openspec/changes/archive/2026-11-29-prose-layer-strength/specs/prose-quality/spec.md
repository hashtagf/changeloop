# ชั้น Prose ของ pyramid readiness

## Purpose

เอกสารที่สอน agent เรื่องที่โค้ดบังคับไม่ได้: agent guide เป็นแผนที่ที่ลิงก์ถูก, ภาษาของโดเมน, เหตุผลของการตัดสินใจ, แนวทางความปลอดภัย และ runbook สำหรับระบบที่ deploy

## ADDED Requirements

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

readiness SHALL นับแถว runbooks ว่าผ่านเมื่อโปรเจกต์ที่ deploy มี runbook และไม่เกี่ยวข้องเมื่อโปรเจกต์ไม่มี config การ deploy

- deploy: Dockerfile, docker-compose.yml, k8s/ หรือ helm chart, terraform, fly.toml, render.yaml, Procfile, หรือ workflow ที่ชื่อมี deploy
- runbook: docs/runbooks/, runbooks/, RUNBOOK.md หรือ docs/runbook.md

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
