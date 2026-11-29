# codebase-quality

## Purpose

The new property test found that a -clear codebase row was met at zero findings counted under a limit looser than its floor, which the codebase-floors requirement forbids; the fix is shipped runtime, so the non-goal is lifted for that one bug. The project feature map is generated from docs/feature-map.json, whose generator now passes journeys through. semgrep is a contributor requirement.

## MODIFIED Requirements

### Requirement: codebase-floors

readiness SHALL นับเกณฑ์ชั้น Codebase เป็น met เฉพาะเมื่อ lane ratchet และค่าที่ตั้งไม่หลวมกว่า floor ของ policy

- floor: ไฟล์ 1000 บรรทัด, ฟังก์ชัน 80 บรรทัด, cognitive complexity 15, nesting 5 ชั้น, duplication window 8 บรรทัด, วงจร import 0
- โปรเจกต์ตั้งเข้มกว่า floor ได้
- ค่าที่ตั้งไม่ใช่ตัวเลขที่ถูกต้องยังเป็น error เดิมของ lane
- แถว clear ที่ไม่มี finding แต่วัดด้วยค่าที่หลวมกว่า floor เป็น unmet เพราะไม่บอกอะไรเกี่ยวกับช่วงระหว่าง floor กับค่านั้น

#### Scenario: เพดานหลวมกว่า floor

- **GIVEN** lane file-size ratchet และตั้ง ceiling 5000
- **WHEN** quality readiness ประเมิน file-size
- **THEN** ข้อ file-size เป็น unmet, detail บอกค่าที่ตั้งและ floor 1000, next บอกให้ลดเพดานลงไม่เกิน floor

#### Scenario: เพดานเท่า floor

- **GIVEN** lane file-size ratchet และตั้ง ceiling 1000
- **WHEN** quality readiness ประเมิน file-size
- **THEN** ข้อ file-size เป็น met

#### Scenario: เพดานเข้มกว่า floor

- **GIVEN** lane nesting-depth ratchet และตั้ง maxDepth 4
- **WHEN** quality readiness ประเมิน nesting-depth
- **THEN** ข้อ nesting-depth เป็น met

#### Scenario: duplication window กว้างกว่า floor

- **GIVEN** lane duplication ratchet และตั้ง window 20
- **WHEN** quality readiness ประเมิน duplication
- **THEN** ข้อ duplication เป็น unmet

#### Scenario: แถว clear กับเพดานหลวม

- **GIVEN** lane file-size ตั้ง ceiling 1001 และไม่มี finding
- **WHEN** quality readiness ประเมิน file-size-clear
- **THEN** ข้อ file-size-clear เป็น unmet
