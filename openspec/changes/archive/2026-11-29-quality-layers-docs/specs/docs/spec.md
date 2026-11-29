# docs

## ADDED Requirements

### Requirement: runtime-reference-six-layers

CONSUMER-QUALITY.md SHALL บรรยาย lane, adapter, เกณฑ์ขั้นต่ำ และเกณฑ์ readiness ของทั้ง 6 ชั้นที่ runtime มีจริง

#### Scenario: ทุก lane มีในเอกสาร

- **WHEN** เทียบชื่อ capability ใน FINDINGS_CAPABILITIES และ criterion id ใน CRITERIA กับ CONSUMER-QUALITY.md
- **THEN** ทุกชื่อปรากฏในเอกสาร

#### Scenario: ชั้นที่ 6

- **WHEN** อ่านหัวข้อ Pyramid readiness
- **THEN** มี feedback เป็นชั้นที่ 6

### Requirement: onboard-covers-layers

skill onboard SHALL บอก agent ให้ตั้ง lane ชั้น static, ร่าง journey และ test environment, ร่าง Risk levels ใน REVIEW.md และเติม Enforced by ของบทเรียน

#### Scenario: ขั้นตอนครบ

- **WHEN** อ่าน SKILL.md และ references/guides.md
- **THEN** มีขั้นตอนของ static lanes, journey, test environment, Risk levels, ADR, runbook และ Enforced by

#### Scenario: งบคำ

- **WHEN** รันเทสต์ skill catalog
- **THEN** SKILL.md ไม่เกิน 250 คำและ references รวมไม่เกิน 8500 บรรทัด
