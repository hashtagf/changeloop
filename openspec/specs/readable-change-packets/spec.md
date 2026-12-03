# readable-change-packets Specification

## Purpose

เอกสาร change (proposal, design, tasks และ spec delta) ที่คอมไพล์แล้วต้องเรียงลำดับให้คนอ่าน ครบทุกส่วนที่ผู้เขียนให้ไว้ และไม่มีเนื้อหาซ้ำ
## Requirements
### Requirement: Amendments update the investigation agreement in place

ระบบ SHALL แทนที่ส่วน investigation agreement ของ proposal เมื่อ amend แทนการต่อท้ายส่วนใหม่

- ประวัติการ amend: revision, เหตุผล และวันที่
- proposal ที่มีส่วนซ้ำจากรุ่นก่อนถูกรวมเหลือชุดเดียวในการ amend ครั้งถัดไป

#### Scenario: amend สามครั้งเหลือชุดเดียว

- **GIVEN** change ที่มาจาก investigation
- **WHEN** amend สามครั้ง
- **THEN** proposal มีส่วน investigation agreement หนึ่งชุด
- **AND** ประวัติการ amend มีสามบรรทัด

#### Scenario: รวมส่วนซ้ำจากรุ่นก่อน

- **GIVEN** proposal มีส่วน Latest amended investigation agreement สามชุด
- **WHEN** amend อีกครั้ง
- **THEN** proposal เหลือส่วนเดียวที่เป็นปัจจุบัน

#### Scenario: amend ที่ไม่เกี่ยวกับ investigation

- **GIVEN** change ที่ไม่มี investigation
- **WHEN** amend
- **THEN** ไม่มีส่วน investigation agreement เกิดขึ้น

### Requirement: Proposals put reader decisions before reference material

ระบบ SHALL เรียง proposal ให้เนื้อหาสำหรับการตัดสินใจอยู่ก่อนข้อมูลอ้างอิงและข้อมูลสำหรับเครื่อง

#### Scenario: ไม่มี appendix ก่อนเนื้อหาหลัก

- **WHEN** compile draft ที่มีทุกส่วน
- **THEN** appendix ทุกอันอยู่ท้าย proposal หลังทุกส่วนที่ไม่ใช่ appendix

#### Scenario: ส่วนที่ไม่มีข้อมูลไม่แสดง

- **GIVEN** draft ไม่มี constraints และไม่มี investigation
- **WHEN** compile
- **THEN** ไม่มีหัวข้อข้อจำกัดหรือ appendix investigation

### Requirement: Packet sections follow the PRD template's outline, numbered in order

ระบบ SHALL เรียงหัวข้อของ proposal และ design ตามลำดับ 18 หัวข้อของ template PRD (proposal: §1–§6, §13, §18; design: §7–§12, §14–§17) แล้วจึงตามด้วยหัวข้อที่ PRD ไม่มีเลข แสดงเฉพาะหัวข้อที่มีเนื้อหา และใส่เลข 1, 2, 3 ต่อเนื่องให้หัวข้อที่แสดงในแต่ละไฟล์ หัวข้อย่อยที่หัวข้อแม่แสดงอยู่ได้เลข x.1, x.2 ส่วนภาคผนวกไม่มีเลข เลขไม่ใช่ส่วนหนึ่งของชื่อหัวข้อ: draft, ตัวอ่าน และ amendment หาหัวข้อโดยไม่สนเลข และ amendment เรียงเลขใหม่ให้ packet ที่มีเลข Draft v5 SHALL เขียนหัวข้อเรียงลำดับใดก็ได้ และหัวข้อที่รุ่นก่อนใช้ (เช่น Summary, Why, Failure matrix, Decisions) ยังระบุ section เดิมได้ ส่วน packet ที่ compile ด้วยรุ่นก่อนยังอ่าน, amend และเปิด PR ได้

#### Scenario: เลขต่อเนื่องตามหัวข้อที่แสดง

- **WHEN** compile draft ที่มี goal, KPI, why, pain, solution, user story, scope และคำถามที่ยังเปิด
- **THEN** proposal มีหัวข้อ 1. Goal, 1.1 Success targets (KPI), 2. Problem and goal (Why), 3. Pain points, 4. Solution and output, 4.1 Definition of done, 5. User stories, 6. Acceptance criteria, 7. Scope and out of scope และ 8. Open questions and decisions to ratify ตามลำดับนี้ โดยไม่มีเลขข้าม

#### Scenario: amend เพิ่มหัวข้อ

- **GIVEN** packet ที่มีหัวข้อเป็นเลข
- **WHEN** amend เพิ่ม section ที่ยังไม่มี
- **THEN** หัวข้อทั้งไฟล์ถูกเรียงเลขใหม่ต่อเนื่อง

#### Scenario: หัวข้อเดิมใน draft

- **GIVEN** design.md ของ draft เขียน `## Risks` ก่อน `## Overview` และใช้หัวข้อ `## Failure matrix`
- **WHEN** compile
- **THEN** ไม่มี EDIT และ design.md ของ packet แสดงเนื้อหานั้นใต้หัวข้อ Error handling ตามลำดับ outline

#### Scenario: Feature mapping จาก covers

- **GIVEN** draft มี business rule หรือ user story ที่ `covers` requirement
- **WHEN** compile
- **THEN** design.md มีหัวข้อ Feature mapping ที่แต่ละ requirement มีแถวบอก story, rule, scenario และ task ที่โยงถึง และฟีเจอร์ใน `feature-map.json` ที่ path ของ task แตะ

### Requirement: A change with UI work has its own UX/UI spec

ระบบ SHALL เขียน `uxui.md` ใน packet ของ change แบบ standard ที่มีงาน UI (workType `ui`, มี field ด้าน UX หรือเป็น feature ที่ task แตะไฟล์ UI) เรียงตาม template uxui ของ skill `ux-design` และใส่เลขแบบเดียวกับไฟล์อื่น: เอกสาร UX/UI ของโปรเจกต์ที่อ้างอิง (ระบุชื่อ ไม่คัดลอก), design objective, persona, information architecture, user journey, flow, รายการหน้าจอ, ขนาดหน้าจอ, design system, component พร้อมสถานะ, แบบหน้าจอ, accessibility, การตรวจข้อมูลที่กรอก, motion และ microcopy ส่วน flow, หน้าจอ, หน้าตา, prototype และ microcopy ของงาน UI SHALL อยู่ใน `uxui.md` ที่เดียว ไม่ซ้ำใน design.md

#### Scenario: งาน UI ได้ uxui.md

- **GIVEN** draft standard ที่มี uiStates, responsive และ microcopy
- **WHEN** compile
- **THEN** packet มี `uxui.md` ที่มีหัวข้อรายการหน้าจอ ขนาดหน้าจอ และ microcopy
- **AND** design.md ไม่มีหัวข้อ UI contract และ Microcopy

#### Scenario: งานที่ไม่มี UI

- **GIVEN** draft standard ของ API ที่ไม่มี field ด้าน UX
- **WHEN** compile
- **THEN** packet ไม่มี `uxui.md`

#### Scenario: อ้างเอกสารของโปรเจกต์

- **GIVEN** โปรเจกต์มี `DESIGN.md`
- **WHEN** compile change ที่มีงาน UI
- **THEN** `uxui.md` ระบุ `DESIGN.md` ว่าเป็น design system ที่ change นี้ใช้ตาม โดยไม่คัดลอกเนื้อหา

### Requirement: Investigation context appears once in one appendix

ระบบ SHALL แสดงข้อมูลจาก investigation ใน appendix เดียวโดยแต่ละรายการปรากฏครั้งเดียว

#### Scenario: ไม่มีรายการซ้ำ

- **GIVEN** change มาจาก investigation ที่มี 6 requirement
- **WHEN** compile
- **THEN** ข้อความของแต่ละ requirement ปรากฏครั้งเดียวใน proposal

#### Scenario: คำตอบครบ

- **GIVEN** investigation มีคำตอบ ตัวอย่าง และ history gap
- **WHEN** compile
- **THEN** ทุกคำตอบ ตัวอย่าง และ history gap ปรากฏใน appendix

### Requirement: Acceptance traceability uses scenario names grouped by requirement

ระบบ SHALL แสดงตารางเกณฑ์ผ่าน (หัวข้อ Acceptance criteria ของ proposal) ด้วยชื่อ scenario จัดกลุ่มตาม requirement เรียง success, boundary แล้ว failure พร้อมชนิด access task check และ decision ที่อ้าง

#### Scenario: ใช้ชื่อ scenario

- **WHEN** compile draft ที่ scenario มีชื่อ
- **THEN** ตารางแสดงชื่อ scenario และไม่แสดง claim id

#### Scenario: เรียงตามชนิด

- **GIVEN** requirement มี failure, success และ boundary
- **WHEN** compile
- **THEN** แถวเรียง success, boundary แล้ว failure

#### Scenario: check ไม่ซ้ำทุกแถว

- **GIVEN** requirement มีห้า scenario ที่ใช้ check ชุดเดียวกัน
- **WHEN** compile
- **THEN** check ปรากฏครั้งเดียวสำหรับ requirement นั้น

### Requirement: Derived file maps state each task's responsibility once

ระบบ SHALL แสดงไฟล์ของ task ในกลุ่มเดียวต่อ task ใน file map ที่ derive โดยอ้าง task ด้วย id และไม่คัดลอก outcome ซึ่งอยู่ที่ tasks.md

#### Scenario: อ้าง task ด้วย id

- **GIVEN** task หนึ่งมี 9 path
- **WHEN** compile
- **THEN** file map แสดง id ของ task กับทั้ง 9 path ครั้งเดียว และ outcome ของ task ไม่ปรากฏใน design.md

#### Scenario: file map ที่ผู้เขียนให้มา

- **GIVEN** draft มี fileMap เอง
- **WHEN** compile
- **THEN** file map แสดงตามที่ผู้เขียนให้มา

### Requirement: Discovery appendix shows authored rows and summarizes derived ones

ระบบ SHALL แสดงแถว discovery coverage ที่ผู้เขียนให้มาเต็ม และสรุปแถวที่ derive เป็นรายชื่อ dimension บรรทัดเดียว

#### Scenario: สรุปแถว derive

- **GIVEN** coverage มี 9 แถว derive และ 2 แถวที่ผู้เขียนให้มา
- **WHEN** compile
- **THEN** ตารางมี 2 แถวและบรรทัดสรุประบุชื่อ dimension ทั้ง 9

### Requirement: Proposal headers carry only stable facts

ระบบ SHALL ให้ส่วนหัวของ proposal แสดงเฉพาะข้อเท็จจริงที่ไม่เปลี่ยนหลังอนุมัติ

#### Scenario: ไม่มี Status ตายตัว

- **WHEN** compile
- **THEN** ส่วนหัวไม่มีบรรทัด Status ที่เป็นข้อความคำสั่ง

#### Scenario: lane ไม่มีวงเล็บซ้อน

- **WHEN** compile change แบบ standard
- **THEN** บรรทัด Lane มีเหตุผลหนึ่งวลีโดยไม่มีวงเล็บซ้อน

### Requirement: User stories use the document language frame

ระบบ SHALL ใช้กรอบ user story และหัวข้อตามภาษาของเอกสาร โดยภาษาไทยใช้ ในฐานะ … ฉันต้องการ … เพื่อ …

#### Scenario: ภาษาไทย

- **GIVEN** draft language th
- **WHEN** compile
- **THEN** story แสดงเป็นประโยคเดียวแบบ ในฐานะ ผู้อนุมัติ ฉันต้องการ อ่านขอบเขต เพื่อ อนุมัติได้เร็ว

#### Scenario: ภาษาอื่นคงเดิม

- **GIVEN** draft language en หรือไม่ระบุ
- **WHEN** compile
- **THEN** story ใช้กรอบ As …, I want … so that …

### Requirement: Compiled packets keep every authored item

ระบบ SHALL มี test ที่ยืนยันว่าเนื้อหาทุกชิ้นจาก draft v4 และ v5 ปรากฏใน packet อย่างน้อยหนึ่งครั้ง

#### Scenario: ทุกชิ้นปรากฏ

- **GIVEN** draft fixture ที่มีทุก field และ investigation
- **WHEN** compile
- **THEN** ทุก requirement, scenario, decision, constraint, non-goal, story และคำตอบปรากฏใน packet

#### Scenario: เนื้อหาหายถูกจับ

- **GIVEN** renderer ทำ non-goal หาย
- **WHEN** รัน test ความครบ
- **THEN** test fail และระบุชิ้นที่หาย

### Requirement: Document budgets favor completeness over trimming

ระบบ SHALL ใช้ soft budget 1200/2000/1200 คำสำหรับงานเล็กและ 2400/3600/2400 คำสำหรับงานอื่น และคำเตือนที่ให้ย้ายส่วนซ้ำหรือข้อมูลสำหรับเครื่องไป appendix แทนการตัดเนื้อหา

#### Scenario: budget ใหม่

- **GIVEN** change ขนาดกลาง
- **WHEN** validate
- **THEN** budget เป็น 2400/3600/2400

#### Scenario: ข้อความเตือนใหม่

- **GIVEN** proposal ยาวเกิน budget
- **WHEN** validate
- **THEN** คำเตือนบอกให้ย้ายส่วนซ้ำหรือข้อมูลสำหรับเครื่องไป appendix

### Requirement: Change ids stay meaningful for non-Latin intents

ระบบ SHALL สร้าง change id จาก capability และ key ของ requirement แรกเมื่อ draft ไม่มี id และ intent สร้าง slug ได้น้อยกว่าสามคำ

#### Scenario: intent ภาษาไทย

- **GIVEN** draft ไม่มี id, intent ภาษาไทย, capability readable-change-packets และ requirement แรก amendment-replaces
- **WHEN** change start
- **THEN** id เป็น readable-change-packets-amendment-replaces

#### Scenario: draft มี id

- **GIVEN** draft มี id my-change
- **WHEN** change start
- **THEN** id เป็น my-change

### Requirement: The start template guides reader-sized writing and v5 layout

ระบบ SHALL ให้ change start --template มีคำแนะนำการเขียนสำหรับคนอ่าน ตัวอย่าง field ของทุกประเภทงาน และโครงโฟลเดอร์ v5

#### Scenario: template มีคำแนะนำ

- **WHEN** เรียก change start --template
- **THEN** ผลลัพธ์มีคำแนะนำการเขียน ตัวอย่างของทุกประเภทงาน และโครงโฟลเดอร์ v5

### Requirement: Proposals state repository scope from selected repositories

proposal SHALL สรุปขอบเขต repo โดยไม่แจกแจงชื่อ repo ที่ไม่ได้เลือก

#### Scenario: เลือกบาง repo จากหลายร้อย repo

- **GIVEN** โปรเจกต์มี 821 repo และ change เลือก 1 repo
- **WHEN** สร้าง proposal
- **THEN** Scope แสดงชื่อ repo ที่เลือกและบอกว่า repo อื่นอยู่นอกขอบเขตโดยไม่แสดงชื่อ repo เหล่านั้น
- **AND** ข้อจำกัดเรื่อง path และ Non-goals ยังคงอยู่

#### Scenario: เลือกหลาย repo ครบทั้งโปรเจกต์

- **GIVEN** change เลือกครบทุก repo ในโปรเจกต์หลาย repo
- **WHEN** สร้าง proposal
- **THEN** Scope แสดง repo ที่เลือกทั้งหมดโดยไม่อ้างว่ามี repo อื่นอยู่นอกขอบเขต

#### Scenario: โปรเจกต์ repo เดียว

- **GIVEN** โปรเจกต์ใช้ repo เดียว
- **WHEN** สร้าง proposal
- **THEN** Scope ไม่เพิ่มบรรทัดสรุป repo
