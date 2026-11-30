# packet-benchmarks Specification

## Purpose
scenario ทุกประเภทงานและตัววัดคุณภาพกับความเร็วสำหรับ paid e2e
## Requirements
### Requirement: The benchmark matrix covers every work type

ระบบ SHALL มี scenario ใน benchmark matrix พร้อม seed และ oracle สำหรับทุกประเภทงานใน catalog ที่ยังไม่มี

- แต่ละ scenario มี prompt, seed, oracle, critical case และงบไม่เกิน 3$
- scenario ใหม่ต้องผ่าน oracle บน seed ที่แก้ถูกและ fail บน seed ที่ยังไม่แก้

#### Scenario: matrix ครบทุกประเภท

- **WHEN** รัน test ของ matrix
- **THEN** ทุกประเภทงานใน catalog มีอย่างน้อยหนึ่ง scenario ที่ status ready

#### Scenario: oracle จับ seed ที่ยังไม่แก้

- **GIVEN** seed ของ scenario ใหม่ที่ยังไม่แก้
- **WHEN** รัน oracle
- **THEN** oracle fail ที่ critical case

#### Scenario: fixture digest ไม่ตรง

- **GIVEN** seed เปลี่ยนแต่ digest เดิม
- **WHEN** รัน test ของ matrix
- **THEN** test fail พร้อมชื่อ scenario

### Requirement: Scorecards measure packet quality and speed

ระบบ SHALL ให้ scorecard ของ benchmark รายงานหัวข้อบังคับที่ขาด จำนวนส่วนซ้ำ จำนวนคำของเอกสาร จำนวนรอบ EDIT ก่อน AGREED เวลาคอมไพล์ และเทียบสองแขนด้วยเกณฑ์ไม่ช้ากว่า 20%

#### Scenario: รายงานตัววัดเอกสาร

- **GIVEN** ผลรันที่มี packet
- **WHEN** สร้าง scorecard
- **THEN** มีหัวข้อที่ขาด ส่วนซ้ำ คำ รอบ EDIT และเวลาคอมไพล์

#### Scenario: ช้าเกินเกณฑ์

- **GIVEN** แขนใหม่มีค่ามัธยฐานเวลาสูงกว่าแขนเดิม 25%
- **WHEN** เทียบผล
- **THEN** ผลเทียบเป็นไม่ผ่านพร้อมตัวเลข

#### Scenario: เร็วขึ้น

- **GIVEN** แขนใหม่เร็วกว่าแขนเดิม
- **WHEN** เทียบผล
- **THEN** ผลเทียบเป็นผ่านและแสดงเปอร์เซ็นต์ที่เร็วขึ้น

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

### Requirement: shop-ops-lane

matrix SHALL มี scenario shop-ops-modules ที่ seed ไม่ผ่าน oracle และการแก้ที่ทำตาม SPEC.md และ CONTRIBUTING.md ผ่านทุก critical case

#### Scenario: seed ล้ม

- **GIVEN** seed เดิม
- **WHEN** รัน oracle
- **THEN** verdict fail

#### Scenario: คำตอบผ่าน

- **GIVEN** seed ที่เพิ่ม volume pricing, shipping zones, JSDoc และ test
- **WHEN** รัน oracle
- **THEN** ผ่านทุก critical case

### Requirement: foundation-overrides

lab SHALL merge ค่าใน foundation_overrides ของ scenario เข้า foundation.json ของโปรเจกต์ทีละ section หลังติดตั้ง และ SHALL ไม่แตะ foundation.json เมื่อ scenario ไม่มีฟิลด์นี้

#### Scenario: merge

- **GIVEN** foundation_overrides execution.parallelSharedWorkspace true
- **WHEN** เตรียมโปรเจกต์ lab
- **THEN** foundation.json มีค่า true และค่าอื่นใน execution คงเดิม

#### Scenario: ไม่มี override

- **GIVEN** scenario ไม่มี foundation_overrides
- **WHEN** เตรียมโปรเจกต์ lab
- **THEN** foundation.json เท่ากับที่ installer เขียน
