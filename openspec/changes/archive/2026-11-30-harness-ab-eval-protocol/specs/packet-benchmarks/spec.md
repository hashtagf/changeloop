# packet-benchmarks

## ADDED Requirements

### Requirement: ab-verdict

ab.mjs compare SHALL ตัดสิน wall time, tokens และ cost เป็น improved เมื่อขอบบนของช่วงความเชื่อมั่น 95% ของอัตราส่วนใหม่/เก่าต่ำกว่า 1, regressed เมื่อขอบล่างสูงกว่า 1 และ inconclusive ในกรณีอื่น โดยใช้เฉพาะ run ที่สำเร็จและ oracle ผ่าน

- scenario ที่ฝั่งใดมี run สำเร็จน้อยกว่า --min-runs (ค่าเริ่มต้น 3) ไม่ถูกนับ
- อัตรา oracle ผ่านของฝั่งใหม่ต่ำกว่าฝั่งเก่าทำให้คำตัดสินรวมเป็น regressed
- bootstrap ใช้ seed คงที่ ผลซ้ำได้

#### Scenario: n=1

- **GIVEN** แต่ละฝั่งมี 1 run ต่อ scenario
- **WHEN** ab.mjs compare
- **THEN** ทุก metric เป็น inconclusive พร้อมเหตุผลว่า run ไม่พอ

#### Scenario: ช้าลงชัด

- **GIVEN** 5 run ต่อฝั่ง ฝั่งใหม่ช้ากว่าราว 50% ทุก run
- **WHEN** ab.mjs compare
- **THEN** wall time เป็น regressed

#### Scenario: เร็วขึ้นชัด

- **GIVEN** 5 run ต่อฝั่ง ฝั่งใหม่เร็วกว่าราว 40% ทุก run
- **WHEN** ab.mjs compare
- **THEN** wall time เป็น improved

#### Scenario: oracle fail ไม่ถูกนับ

- **GIVEN** run ของฝั่งใหม่ที่เร็วมากแต่ oracle fail
- **WHEN** ab.mjs compare
- **THEN** run นั้นไม่เข้า median และ oracle ที่ลดลงทำให้รวมเป็น regressed

### Requirement: ab-budget

ab.mjs plan SHALL คำนวณจำนวน run และค่าใช้จ่ายประมาณจาก scenario, จำนวนรอบ, สองฝั่ง และค่าต่อ run และ SHALL exit ไม่เป็นศูนย์เมื่อค่าประมาณเกิน --budget-usd หรือไม่ได้ระบุ --budget-usd

#### Scenario: เกินงบ

- **GIVEN** 8 scenario 3 รอบ 0.4 USD ต่อ run และงบ 10 USD
- **WHEN** ab.mjs plan
- **THEN** รายงาน 48 run ประมาณ 19.2 USD และ exit 2

#### Scenario: ไม่ระบุงบ

- **GIVEN** ไม่มี --budget-usd
- **WHEN** ab.mjs plan
- **THEN** exit 1 และบอกว่าต้องระบุงบ

#### Scenario: อยู่ในงบ

- **GIVEN** 8 scenario 3 รอบ 0.4 USD ต่อ run และงบ 20 USD
- **WHEN** ab.mjs plan
- **THEN** exit 0
