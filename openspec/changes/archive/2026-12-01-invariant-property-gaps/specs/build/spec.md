# build

## ADDED Requirements

### Requirement: envelope-gaps

EDIT และ REPAIR SHALL มี invariantGaps: สูงสุด 3 รายการ { invariant, statement, tests, library } ของ invariant ใน openspec/feature-map.json ของ workspace ที่ domain มี paths ตรงกับไฟล์ของ task และยังไม่มี test ที่ใช้ property library; ไม่มีรายการเมื่อไม่มี feature map, domain ไม่ตรง หรือทุก invariant มี property test; อ่านไม่ได้ให้รายการว่างพร้อม invariantGapsStatus

#### Scenario: แตะไฟล์ใน domain ที่ขาด

- **GIVEN** domain wallet มี paths src/wallet/** และ invariant balance-never-negative มี test แบบตัวอย่างเดียว
- **WHEN** task ได้ไฟล์ src/wallet/pay.ts
- **THEN** invariantGaps มี wallet/balance-never-negative พร้อม statement และ tests

#### Scenario: มี property test แล้ว

- **GIVEN** invariant มี test ที่ import fast-check
- **WHEN** task แตะไฟล์ใน domain
- **THEN** invariantGaps ว่าง

#### Scenario: ไฟล์นอก domain

- **GIVEN** task ได้ไฟล์ docs/readme.md
- **WHEN** สร้าง envelope
- **THEN** invariantGaps ว่าง

#### Scenario: feature map เสีย

- **GIVEN** openspec/feature-map.json เป็น JSON ไม่ถูกต้อง
- **WHEN** สร้าง envelope
- **THEN** invariantGaps ว่างและ invariantGapsStatus ขึ้นต้นด้วย unavailable

### Requirement: library-hint

library ของแต่ละรายการ SHALL เป็น { name, installed } จาก ecosystem ของ workspace: fast-check (package.json), hypothesis (pyproject.toml/requirements), pgregory.net/rapid (go.mod), proptest (Cargo.toml), jqwik (pom.xml/build.gradle); installed เป็น true เมื่อ manifest อ้างถึง library นั้นแล้ว และ library เป็น null เมื่อไม่รู้ ecosystem

#### Scenario: node ที่ติดตั้งแล้ว

- **GIVEN** package.json มี devDependencies fast-check
- **WHEN** สร้างรายการ
- **THEN** library เป็น { name: fast-check, installed: true }

#### Scenario: python ที่ยังไม่ติดตั้ง

- **GIVEN** มีแค่ pyproject.toml ที่ไม่อ้าง hypothesis
- **WHEN** สร้างรายการ
- **THEN** library เป็น { name: hypothesis, installed: false }

#### Scenario: ไม่รู้ ecosystem

- **GIVEN** ไม่มี manifest ที่รู้จัก
- **WHEN** สร้างรายการ
- **THEN** library เป็น null
