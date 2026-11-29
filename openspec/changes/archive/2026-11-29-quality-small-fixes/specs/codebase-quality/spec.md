# codebase-quality

## ADDED Requirements

### Requirement: cycle-internal-edges

import-cycles lane SHALL ระบุวงจรด้วยสมาชิกและ import ระหว่างสมาชิก เพื่อให้ import ใหม่ที่ปิดวงจรเพิ่มในกลุ่มเดิมเป็น regression

- baseline ที่บันทึกก่อนรูปแบบนี้เทียบไม่ได้ lane ผ่านแบบ reduced และบอกให้บันทึกใหม่

#### Scenario: import ใหม่ในกลุ่มเดิม

- **GIVEN** a และ b import กันอยู่แล้วใน baseline
- **WHEN** เพิ่ม import ใหม่จาก b ไป a อีกไฟล์ในกลุ่มเดิม
- **THEN** ratchet รายงาน regression

#### Scenario: ไม่เปลี่ยน

- **GIVEN** วงจรเหมือน baseline
- **WHEN** รัน ratchet
- **THEN** ผ่าน

#### Scenario: baseline รูปแบบเก่า

- **GIVEN** baseline import-cycles บันทึกก่อนงานนี้
- **WHEN** รัน lane
- **THEN** ผ่านแบบ reduced พร้อมคำแนะนำให้บันทึกใหม่
