# quality-tooling

## ADDED Requirements

### Requirement: affected-lane-config

quality config SHALL รับ field affected ใน test lane เป็นคำสั่ง (argv) ที่รันเฉพาะเทสต์ที่ได้รับผลจากไฟล์ที่เปลี่ยน

- affected ต้องเป็น array ของ string ที่ไม่ว่าง
- lane ได้รายชื่อไฟล์ที่เปลี่ยนใน FOUNDATION_QUALITY_CHANGED_FILES เหมือน lane อื่น

#### Scenario: affected ผิดรูป

- **GIVEN** test lane มี affected เป็น string
- **WHEN** ตรวจ quality config
- **THEN** มี issue ว่า affected ต้องเป็น array ของ string

#### Scenario: affected ถูกต้อง

- **GIVEN** test lane มี affected เป็น array
- **WHEN** ตรวจ quality config
- **THEN** ผ่าน

### Requirement: affected-preflight

ก่อน Prove, advance SHALL รันคำสั่ง affected ของ test lane หลัง findings lane สำหรับเนื้อหาที่ยังไม่เคยตรวจ และคืน REPAIR ที่ระบุชุดที่ล้มเมื่อไม่ผ่าน

- ผลผ่านจำคู่กับ hash ของเนื้อหาเดียวกับ findings preflight
- ผล affected ไม่บันทึกเป็นสถานะหรือประวัติของ test lane
- marker บันทึกเวลาที่ใช้ของแต่ละ lane
- Prove ยังรันชุดเต็ม

#### Scenario: เทสต์พัง

- **GIVEN** test lane ประกาศ affected และคำสั่งนั้น exit 1 พร้อมบรรทัด ✗ suite
- **WHEN** advance --through proven
- **THEN** ได้ REPAIR ที่มีชื่อ suite และ Prove ไม่เริ่ม

#### Scenario: ผ่าน

- **GIVEN** คำสั่ง affected exit 0
- **WHEN** advance --through proven
- **THEN** Prove รันและ marker บันทึกว่าผ่านพร้อมเวลา

#### Scenario: เนื้อหาเดิม

- **GIVEN** เนื้อหานี้ผ่าน preflight แล้ว
- **WHEN** advance อีกครั้ง
- **THEN** ไม่รัน affected ซ้ำ

#### Scenario: ไม่ประกาศ affected

- **GIVEN** test lane ไม่มี affected
- **WHEN** advance --through proven
- **THEN** ไม่รันเทสต์ก่อน Prove

#### Scenario: ประวัติ lane เต็มไม่เปลี่ยน

- **GIVEN** test lane มีประวัติ
- **WHEN** preflight รัน affected
- **THEN** ไฟล์สถานะของ test lane เหมือนเดิม

### Requirement: comparable-outcomes

cloop outcomes SHALL รายงานสาเหตุที่ proof รอบแรกไม่ผ่านของแต่ละงาน, provider ที่ชุดการรันเปลี่ยนระหว่างก่อน/หลัง onboarding และอัตราผ่านรอบแรกที่นับเฉพาะ review repair กับ provider ที่รันทั้งสองฝั่ง

- สาเหตุ: review, provider:<name> หรือทั้งสอง
- provider เปลี่ยนชุดเมื่อรันในไม่ถึงครึ่งของงานฝั่งหนึ่งแต่อย่างน้อยครึ่งของอีกฝั่ง
- --pretty แสดงบรรทัดชุด provider ที่เปลี่ยนและอัตราที่เทียบได้

#### Scenario: provider ใหม่หลัง onboarding

- **GIVEN** ฝั่งก่อน 4 งานไม่รัน static-analysis ฝั่งหลัง 4 งานรันและล้ม 2
- **WHEN** รัน outcomes
- **THEN** static-analysis อยู่ในรายการ provider ที่เปลี่ยนชุด และอัตราที่เทียบได้ของฝั่งหลังไม่นับ 2 งานนั้นว่าไม่ผ่าน

#### Scenario: สาเหตุต่องาน

- **GIVEN** งานมี review repair 1 รอบและ test provider ล้มในรอบแรก
- **WHEN** รัน outcomes
- **THEN** สาเหตุคือ review และ provider:test

#### Scenario: ไม่มีข้อมูลรอบแรก

- **GIVEN** งานไม่มี artifacts
- **WHEN** รัน outcomes
- **THEN** สาเหตุเป็น null ไม่ใช่ pass
