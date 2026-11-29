# prose-quality

## ADDED Requirements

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

## MODIFIED Requirements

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
