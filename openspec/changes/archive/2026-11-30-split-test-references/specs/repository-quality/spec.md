# repository-quality

## ADDED Requirements

### Requirement: split-references

ทุกคำสั่งเทสต์ใน run-lifecycle-safety-mutation.mjs, .claude/tests/evals/cases/*.json และ quality/rule-enforcement.json ที่อ้างไฟล์เทสต์ซึ่งมีไฟล์คู่ <name>-N.test.mjs SHALL อ้างไฟล์คู่ทุกไฟล์ด้วย

#### Scenario: อ้างครบ

- **GIVEN** repo หลังแก้
- **WHEN** รันเทสต์อ้างอิง
- **THEN** ไม่มี reference ที่ขาดไฟล์คู่

#### Scenario: ขาดไฟล์คู่

- **GIVEN** คำสั่งรัน semantic-draft.test.mjs อย่างเดียว
- **WHEN** รันเทสต์อ้างอิง
- **THEN** ล้มระบุไฟล์และที่อ้าง
