# repository-quality

## ADDED Requirements

### Requirement: coverage-parts

coverage-ratchet.mjs SHALL วัดส่วน K/N ของไฟล์เทสต์ harness (--part K/N --out <file>) และรวมผลทุกส่วนจากไดเรกทอรี (--merge <dir>) แล้วเทียบ baseline เหมือนวัดครั้งเดียว; การรวม SHALL ล้มเมื่อส่วนใดหาย ซ้ำ หรือไม่มีไฟล์; CI SHALL รัน 4 ส่วนขนานกันและ job รวมผล และ shard SHALL ไม่วัดซ้ำ

#### Scenario: แบ่งไฟล์

- **GIVEN** รายการไฟล์เทสต์
- **WHEN** แบ่ง 1/4..4/4
- **THEN** ไม่ซ้ำและรวมกันครบ

#### Scenario: รวมผล

- **GIVEN** coverage map สองส่วนของไฟล์เดียวกัน
- **WHEN** --merge
- **THEN** บรรทัดที่ส่วนใดครอบคลุมนับว่าครอบคลุม

#### Scenario: ส่วนหาย

- **GIVEN** มีแค่ส่วน 1/4 และ 2/4
- **WHEN** --merge
- **THEN** ล้มโดยระบุ 3/4 และ 4/4 ที่ขาด

#### Scenario: workflow

- **GIVEN** workflow-tests.yml
- **WHEN** อ่าน
- **THEN** shard ตั้ง FOUNDATION_COVERAGE_SPLIT และมี job รวมผลที่ need ทั้ง 4 ส่วน
