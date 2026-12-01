# test-runner

## ADDED Requirements

### Requirement: text-refs

selectAffectedSuites SHALL เลือก suite ที่ไฟล์ runner ที่ลงทะเบียนไว้มีข้อความ path ของไฟล์ที่เปลี่ยน (โฟลเดอร์สุดท้ายและชื่อไฟล์) ในบรรทัดที่ไม่ใช่ import หรือ export; การ import ไฟล์นั้นอย่างเดียวไม่เลือกเพิ่ม และอ่านไฟล์ runner ไม่ได้ให้ข้ามไฟล์นั้น

#### Scenario: อ่านเป็นข้อความ

- **GIVEN** suite X มี runner ที่มี new URL("../runtime/composition/delivery-wiring.mjs")
- **WHEN** delivery-wiring.mjs เปลี่ยน
- **THEN** เลือก X พร้อมเหตุผลว่าอ้างไฟล์เป็นข้อความ

#### Scenario: import อย่างเดียว

- **GIVEN** runner ของ suite Y มีแค่ import ... from "../runtime/composition/delivery-wiring.mjs"
- **WHEN** delivery-wiring.mjs เปลี่ยน
- **THEN** ไม่เลือก Y จากเหตุนี้

#### Scenario: อ่าน runner ไม่ได้

- **GIVEN** ไฟล์ runner ไม่มีอยู่
- **WHEN** เลือก suite
- **THEN** ข้ามไฟล์นั้นโดยไม่ error
