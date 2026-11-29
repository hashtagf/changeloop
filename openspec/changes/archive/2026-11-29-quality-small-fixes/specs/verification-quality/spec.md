# verification-quality

## ADDED Requirements

### Requirement: glob-scan-limit

การตรวจ path แบบ glob ใน readiness SHALL ไม่ตัดผลเงียบ: สแกนเริ่มจากโฟลเดอร์คงที่ของ pattern, การถามว่ามีไฟล์หรือไม่หยุดที่ไฟล์แรก และสแกนเกินขีดโดยยังไม่ได้คำตอบทำให้แถวนั้น unmeasured

- ใช้กับ critical-journeys (e2e), invariant-properties (tests) และ risk-levels (paths ใน REVIEW.md)

#### Scenario: ไฟล์อยู่ลึกหลังขีด

- **GIVEN** repo มี entry เกินขีดนอกโฟลเดอร์ tests/e2e และมี tests/e2e/a.spec.ts
- **WHEN** ตรวจ glob tests/e2e/**
- **THEN** เจอไฟล์

#### Scenario: เกินขีดและยังไม่เจอ

- **GIVEN** pattern **/*.spec.ts และ repo มี entry เกินขีดโดยไม่มีไฟล์ที่ตรง
- **WHEN** readiness ประเมิน critical-journeys
- **THEN** unmeasured พร้อมเหตุผลว่าสแกนเกินขีด

#### Scenario: repo ปกติ

- **GIVEN** repo เล็กมี e2e test ตาม journey
- **WHEN** readiness ประเมิน
- **THEN** met เหมือนเดิม
