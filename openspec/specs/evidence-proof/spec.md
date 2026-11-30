# evidence-proof Specification

## Purpose
คำแนะนำ misplaced sandbox ใน proof readiness ชี้ workspace จริงของ repository ปลายทางจาก state แทนการเขียน path ภายใน .foundation/sandboxes ของ domain workflow เอง; baseline data-domains เหลือ 0.
## Requirements
### Requirement: misplaced-hint-real-path

เมื่องานอยู่ใน root workspace แต่ task ทุกตัวชี้ repository ลูก proof readiness SHALL บอกให้ย้ายไป workspace ของ repository นั้นโดยใช้ workspacePath จริงเมื่อรู้ และ SHALL ไม่เขียน layout .foundation/sandboxes ของ domain workflow

#### Scenario: รู้ path

- **GIVEN** repository api มี workspacePath /w/api
- **WHEN** งานอยู่ใน root
- **THEN** ข้อความระบุ /w/api และไม่มี .foundation/sandboxes

#### Scenario: ไม่รู้ path

- **GIVEN** ไม่มี workspacePath
- **WHEN** งานอยู่ใน root
- **THEN** ข้อความบอกให้ย้ายไป workspace ของ 'api'
