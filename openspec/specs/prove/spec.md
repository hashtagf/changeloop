# prove Specification

## Purpose
TBD - created by archiving change prove-readiness-fixit. Update Purpose after archive.
## Requirements
### Requirement: Changed-surface blocker carries a copy-pasteable fix

When proof readiness blocks because a repository changed files outside every
task's declared paths, the readiness output SHALL include a recovery
instruction containing the exact undeclared paths in `[paths:]` annotation
form, ready to append to the owning task in `tasks.md`.

#### Scenario: undeclared paths are rendered as a paste-ready annotation

- **WHEN** a multi-repository change has modified a file no task declares and
  proof readiness runs
- **THEN** the blocker names the repository and the offending paths, and the
  recovery section includes the same paths formatted as a `[paths:...]`
  annotation the agent can paste into `tasks.md`

#### Scenario: declared surfaces stay silent

- **WHEN** every changed file matches a declared task path
- **THEN** readiness reports no changed-surface blocker and no fix-it text

### Requirement: Build declares test files as they are created

The `/build` instruction SHALL direct that a newly created test file is added
to the owning task's `[paths:]` annotation in `tasks.md` in the same step that
creates the file.

#### Scenario: instruction present

- **WHEN** the shipped `/build` command text is read
- **THEN** it states that new test files are declared in the ledger when they
  are created, before Prove runs

### Requirement: Rejected review becomes bounded repair work

The proof controller SHALL derive machine-owned repair nodes from current in-contract blocker and major findings, bind them to the source attempt, workspace, claims, paths, and verification cases, and SHALL reject deterministic closure until an authorized changed workspace and current evidence close every required finding.

#### Scenario: Current review rejects the workspace

- **WHEN** a delivered current review contains blocker or major findings inside the locked contract
- **THEN** Proof returns one dependency-ordered repair graph and bounded host action
- **AND** does not ask the user to make a product decision

#### Scenario: Repair would change the agreement

- **WHEN** a finding requires a behavior, security, data, or rollout choice outside the locked contract
- **THEN** Proof returns `CONTRACT_DECISION_REQUIRED` and preserves the repair state

#### Scenario: Repair result does not change the workspace

- **WHEN** a host reports a repair result but the bound workspace identity is unchanged
- **THEN** the finding cannot receive deterministic closure

### Requirement: Repair invalidates only soundly affected evidence

The proof controller SHALL explain each provider invalidation or reuse from its recorded input manifest and SHALL invalidate ambiguous scope rather than reuse possibly stale evidence.

#### Scenario: Repair changes one provider's complete input set

- **WHEN** a repair changes paths consumed by one provider but not another
- **THEN** Proof reruns the affected provider and reuses the unaffected valid receipt with a recorded reason

### Requirement: Repository proof surfaces share one base binding

Foundation SHALL derive changed-surface, composite snapshot, review-packet, and
provider-manifest repository bases from one mode-aware binding. A current
pre-isolation selection MAY use the observed source head; an isolated selection
SHALL require its recorded runtime base.

#### Scenario: current multi-repository selection has no runtime rows yet

- **WHEN** a change selects a non-root repository before isolation and `state.repositories` is absent
- **THEN** the repository snapshot remains composite and binds the selected source head instead of collapsing to a root-only snapshot

#### Scenario: isolated child base is absent

- **WHEN** an isolated selected child has no recorded runtime base or valid worktree
- **THEN** provider readiness reports infrastructure failure and no packet, manifest, receipt, or proof substitutes the live target head

#### Scenario: repository workspace is missing before snapshot hashing

- **WHEN** readiness observes a missing or foreign selected worktree that would make workspace hashing fail
- **THEN** it returns typed `INFRASTRUCTURE_ERROR` with `sandbox create <change> --all` before attempting the hash

#### Scenario: review and executable evidence observe the same base

- **WHEN** a repository-scoped review packet and provider manifest are built for one workspace
- **THEN** both report the same mode-aware repository base used by changed-surface identity

### Requirement: A waiver cannot leave proof without evidence

ระบบ SHALL ปฏิเสธ change waive เมื่อหลังบันทึก waiver แล้วไม่เหลือ required provider

#### Scenario: waive test ที่เป็นหลักฐานเดียว

- **GIVEN** claim ทั้งหมดต้องการเฉพาะ capability test และไม่ต้องการ review
- **WHEN** change waive --capability test
- **THEN** คำสั่งล้มด้วยข้อความว่าไม่เหลือหลักฐานที่รันจริงและ Land จะปฏิเสธ proof ที่ไม่มี receipt
- **AND** ไม่มี waiver ถูกบันทึก

#### Scenario: waive ที่ยังเหลือหลักฐาน

- **GIVEN** change ต้องการ test และ review
- **WHEN** change waive --capability review
- **THEN** waiver ถูกบันทึกตามเดิม

### Requirement: Proof never finalizes without receipts

ระบบ SHALL ไม่ประกาศ PROVEN เมื่อไม่มี required provider และ SHALL ระบุสาเหตุ missing-receipt-manifest ใน REPAIR

#### Scenario: finalize โดยไม่มี required provider

- **GIVEN** waiver เดิมทำให้ required providers ว่าง
- **WHEN** proof finalize
- **THEN** ไม่เขียน proof pass และรายงานว่าไม่มี receipt manifest

#### Scenario: proof ปกติ

- **GIVEN** มี required provider ที่ผ่าน
- **WHEN** proof finalize
- **THEN** เขียน proof pass พร้อม receipts ตามเดิม

### Requirement: Proof no-progress decisions are answered through advance

ระบบ SHALL บันทึก decision repair-no-progress ของ proof gate ที่ตัวเลือกไม่มีคำสั่งของตัวเองเป็น decision ที่ตอบได้ด้วย advance --decision

#### Scenario: ตัวเลือกมีคำสั่งตอบ

- **GIVEN** proof gate คืน ASK_USER repair-no-progress
- **WHEN** advance แสดง decision
- **THEN** แต่ละตัวเลือกมีคำสั่ง advance --decision พร้อม fingerprint

#### Scenario: ตอบ change-strategy

- **GIVEN** decision นั้นเป็น pending
- **WHEN** advance --decision change-strategy พร้อม decision-ref และ reason
- **THEN** คำตอบถูกบันทึกและ advance รอบนั้นคืน REPAIR จาก findings แทน ASK_USER เดิม

#### Scenario: ตอบ pause

- **GIVEN** decision นั้นเป็น pending
- **WHEN** advance --decision pause
- **THEN** change ถูกพักและคงหลักฐานทั้งหมด

#### Scenario: decision ที่ตัวเลือกมีคำสั่งเองคงเดิม

- **GIVEN** review route exhausted มีตัวเลือก accept-review-risk ที่มีคำสั่ง change waive
- **WHEN** advance แสดง decision
- **THEN** คำสั่งเดิมของตัวเลือกไม่ถูกแทน

#### Scenario: fingerprint ไม่ตรง

- **GIVEN** decision เปลี่ยนแล้ว
- **WHEN** advance --decision ด้วย fingerprint เก่า
- **THEN** ปฏิเสธว่า decision stale

### Requirement: Exhausted review infrastructure names its supported reset

ระบบ SHALL ระบุ claude-foundation authority reset-infra ใน recovery ของ REPAIR_REVIEW_INFRASTRUCTURE

#### Scenario: request หมด fallback

- **GIVEN** review request status infrastructure-exhausted
- **WHEN** advance
- **THEN** envelope REPAIR_REVIEW_INFRASTRUCTURE มีคำสั่ง authority reset-infra ของ change นั้นพร้อม --decision-ref

### Requirement: A review no reviewer can start says so

ระบบ SHALL ระบุใน WAIT ของ review ที่ requested แต่ไม่มี configured reviewer ที่รันได้ ว่าไม่มี reviewer ที่เริ่มได้ และคำสั่งที่ใช้บันทึก verdict หรือดูสถานะ

#### Scenario: ไม่มี authority run

- **GIVEN** review request requested และ router ไม่เสนอ authority run
- **WHEN** advance
- **THEN** reason ระบุว่าไม่มี configured reviewer ที่เริ่มได้ และ requestId กับคำสั่ง authority status

### Requirement: A gate pass another process recorded is not no progress

ระบบ SHALL ไม่ประกาศ no-progress เมื่อ proof cursor ถูกเขียนโดย gate pass อื่นหลังจากที่ advance ตัดสินใจรัน proof

#### Scenario: cursor เปลี่ยนหลังตัดสินใจ

- **GIVEN** advance B อ่าน cursor token ก่อนที่ advance A จะรัน gate ที่ fail จบ
- **WHEN** B รัน gate บนหลักฐานเดิม
- **THEN** ผลเป็น ACTION_REQUIRED ไม่ใช่ NO_PROGRESS_DECISION

#### Scenario: ไม่มี pass อื่นแทรก

- **GIVEN** token ตรงกับ cursor ปัจจุบัน
- **WHEN** gate fail ด้วย findings และ fingerprint เดิม
- **THEN** ยังได้ NO_PROGRESS_DECISION ตามเดิม

#### Scenario: advance ส่ง token

- **WHEN** advance เรียก proof ด้วย RUN_PROOF
- **THEN** proof ได้ cursor token ที่อ่านตอนตัดสินใจ

### Requirement: A transient proof-lock owner is still working

ระบบ SHALL รายงาน WORKING เมื่อ proof lock ถูกถือแต่ owner ยังอ่านไม่ได้หรือกำลัง initialize ภายในช่วง grace

#### Scenario: owner เป็น null

- **GIVEN** proof advance คืน IN_PROGRESS และ owner null
- **WHEN** advance แปลงผล
- **THEN** ได้ WORKING

#### Scenario: owner กำลัง initialize

- **GIVEN** owner state initializing และ recoverableAfter ยังไม่ถึง
- **WHEN** advance แปลงผล
- **THEN** ได้ WORKING

#### Scenario: owner ตายแล้ว

- **GIVEN** owner มี pid ของ process ที่ไม่มีชีวิต
- **WHEN** advance แปลงผล
- **THEN** ยังได้ REPAIR_PROOF_LOCK

### Requirement: proof-progress

ระบบ SHALL ให้ advance ที่ถูกเรียกขณะ proof ของ change เดียวกันกำลังรัน คืน WORKING พร้อม progress ที่ระบุ provider ใน wave ปัจจุบัน provider ที่จบแล้วพร้อม status และเวลา และเวลาที่ proof รันมาแล้ว

#### Scenario: progress ระหว่างรัน

- **GIVEN** proof ของ change กำลังรัน provider test โดย discovery จบแล้ว
- **WHEN** agent รัน advance อีกครั้ง
- **THEN** ผลลัพธ์ WORKING มี progress ที่ระบุ test เป็น provider ที่กำลังรัน และเวลาที่ผ่านไปเป็นมิลลิวินาที

#### Scenario: provider ที่จบแล้ว

- **GIVEN** provider lint จบด้วย pass ใน wave แรก
- **WHEN** agent รัน advance ระหว่าง wave ที่สอง
- **THEN** progress ระบุ lint เป็น pass พร้อม durationMs

#### Scenario: สถานะเดิมไม่เปลี่ยน

- **GIVEN** proof ที่มี progress บันทึกไว้
- **WHEN** harness ตรวจ proof ที่ค้างหลัง process ตาย
- **THEN** status, stage และ workspaceHash ของ record เหมือนเดิมและการกู้คืนทำงานเหมือนเดิม

### Requirement: narrow-discrimination

ระบบ SHALL ให้การตรวจว่า test ล้มบนโค้ดเดิมรัน segment ของ provider ตั้งแต่ segment แรกจนถึง segment สุดท้ายที่ระบุ test file ที่เปลี่ยน เมื่อ provider บันทึก segment ไว้และทุก test file ที่เปลี่ยนมี segment ในช่วงนั้นระบุชื่อ และ SHALL รันทั้งคำสั่งเหมือนเดิมเมื่อจับคู่ไม่ได้ชัดเจน

#### Scenario: รันถึง segment สุดท้ายที่ test เปลี่ยน

- **GIVEN** provider test มี segment ของสาม task และมีเพียง test ของ task ที่สองที่เปลี่ยน
- **WHEN** harness ตรวจ test บนโค้ดเดิม
- **THEN** รัน segment ของ task ที่หนึ่งและสอง และไม่รัน segment ของ task ที่สาม

#### Scenario: ขั้นเตรียมก่อนหน้ายังรัน

- **GIVEN** segment แรกเป็นคำสั่ง build และ segment ที่สองรัน test ที่เปลี่ยน
- **WHEN** harness ตรวจ test บนโค้ดเดิม
- **THEN** รัน build ก่อน test

#### Scenario: จับคู่ไม่ได้รันทั้งหมด

- **GIVEN** มี test file ที่เปลี่ยนที่ไม่ปรากฏใน segment ใดเลย
- **WHEN** harness ตรวจ test บนโค้ดเดิม
- **THEN** รันทั้งคำสั่งของ provider เหมือนเดิม

#### Scenario: ไม่มี segment ใช้แบบเดิม

- **GIVEN** provider ที่ไม่มีข้อมูล segment เช่นของ change เก่า
- **WHEN** harness ตรวจ test บนโค้ดเดิม
- **THEN** ใช้วิธีเดิมโดยไม่มีข้อผิดพลาด

### Requirement: Test discrimination ตัดสินรายไฟล์ test

ระบบ SHALL ส่ง REPAIR เมื่อไฟล์ test ที่ผูกกับ scenario ที่ไม่ใช่ regression ผ่านบนโค้ดเดิม

- รันไฟล์ test ที่เปลี่ยนแต่ละไฟล์บนโค้ดเดิมแยกกันเมื่อ runner รับไฟล์ได้
- runner ที่รับไฟล์ไม่ได้รันคำสั่งรวมครั้งเดียวเหมือนเดิม
- ผลแต่ละไฟล์ cache ตาม digest เดิม
- ไฟล์ test ที่ผูกไว้แต่ไม่มีใน workspace ตอน Prove เป็น REPAIR

#### Scenario: test ที่ไม่ทดสอบซ่อนหลังไฟล์อื่น

- **GIVEN** ไฟล์ test a.test.mjs ล้มบนโค้ดเดิม และ b.test.mjs ซึ่งผูกกับ scenario ที่ไม่ใช่ regression ผ่านบนโค้ดเดิม
- **WHEN** agent รัน advance --through proven
- **THEN** ได้ REPAIR tests-not-discriminating ที่ระบุ b.test.mjs และ scenario ของมัน
- **AND** REPAIR ไม่ระบุ a.test.mjs

#### Scenario: ทุกไฟล์ล้มบนโค้ดเดิม

- **GIVEN** ไฟล์ test ที่เปลี่ยนทุกไฟล์ล้มบนโค้ดเดิม
- **WHEN** agent รัน advance --through proven
- **THEN** ไม่มี finding ของ test discrimination

#### Scenario: ไฟล์ของ scenario regression ผ่านบนโค้ดเดิม

- **GIVEN** b.test.mjs ผูกกับ scenario ที่ประกาศ regression: true เท่านั้นและผ่านบนโค้ดเดิม
- **WHEN** agent รัน advance --through proven
- **THEN** ไม่มี finding สำหรับ b.test.mjs

#### Scenario: ไฟล์ test ที่ผูกไว้ไม่มีอยู่

- **GIVEN** scenario ผูกกับ tests/config.test.mjs ที่ไม่มีใน workspace
- **WHEN** agent รัน advance --through proven
- **THEN** ได้ REPAIR ที่ระบุ scenario และ path tests/config.test.mjs

#### Scenario: runner รับไฟล์ไม่ได้

- **GIVEN** provider test ใช้ runner ที่รับไฟล์เป็น argument ไม่ได้
- **WHEN** harness ตรวจ discrimination
- **THEN** รันคำสั่งรวมครั้งเดียวเหมือนเดิม
- **AND** ผลบันทึก scoped เป็น false

#### Scenario: รันซ้ำโดยไม่เปลี่ยนอะไร

- **GIVEN** ผลรายไฟล์ของ workspace เดิมถูก cache แล้ว
- **WHEN** agent รัน advance --through proven ซ้ำ
- **THEN** ใช้ผลจาก cache โดยไม่รันไฟล์ test บนโค้ดเดิมอีก

### Requirement: Discrimination ที่ไม่มีคำตัดสินไม่ผ่านแบบเงียบ

ระบบ SHALL แสดงผล test discrimination ที่ไม่มีคำตัดสินของงานที่เปลี่ยนพฤติกรรมใน outcome ของ Prove และรายงาน Land

- repository ที่โค้ด product เปลี่ยนแต่ไม่มี test provider เป็น REPAIR
- unavailable และ timed-out ไม่ block แต่แสดงพร้อมเหตุผล

#### Scenario: ไม่มี test provider

- **GIVEN** งาน feature ที่ repository มีโค้ด product เปลี่ยนแต่ไม่มี test provider
- **WHEN** agent รัน advance --through proven
- **THEN** ได้ REPAIR ที่ระบุ repository และบอกให้เพิ่ม capability test

#### Scenario: รันบนโค้ดเดิมเกินเวลา

- **GIVEN** การรัน test บนโค้ดเดิมเกิน timeout ของ provider
- **WHEN** Prove ถึง proven
- **THEN** outcome ของ advance แสดงแถว discrimination ไม่มีคำตัดสิน เหตุผล timed-out
- **AND** รายงาน Land แสดงแถวเดียวกัน

#### Scenario: เตรียมโค้ดเดิมไม่ได้

- **GIVEN** git archive ของ base ล้มเหลว
- **WHEN** Prove ถึง proven
- **THEN** outcome และรายงาน Land แสดงแถวไม่มีคำตัดสิน เหตุผล unavailable

#### Scenario: มีคำตัดสิน

- **GIVEN** ทุก repository ได้ผล fails-on-base
- **WHEN** Prove ถึง proven
- **THEN** ไม่มีแถวไม่มีคำตัดสินใน outcome และรายงาน Land

### Requirement: no-test-file-not-judged

เมื่อรันไฟล์ที่เปลี่ยนรายไฟล์บนโค้ดเดิม ไฟล์ที่ไม่มี test จริง SHALL ไม่ถูกตัดสินว่าผ่านบนโค้ดเดิม

- ไม่มี test จริง: ผลสรุปบอก tests 0 หรือ test ที่ผ่านมีแค่บรรทัดของตัวไฟล์เอง
- ผลนี้ cache เหมือนผลอื่น

#### Scenario: helper คู่กับ test ที่ดี

- **GIVEN** test/cases.test.js ล้มบนโค้ดเดิม และ test/helpers.js ไม่มี test
- **WHEN** harness ตรวจ discrimination รายไฟล์
- **THEN** ไม่มี finding ของ test discrimination
- **AND** ไม่มีแถว no-verdict สำหรับ test/helpers.js

#### Scenario: test จริงที่ผ่านบนโค้ดเดิม

- **GIVEN** test/b.test.js มี test ที่ผ่านบนโค้ดเดิมและผูกกับ scenario ที่ไม่ใช่ regression
- **WHEN** harness ตรวจ discrimination รายไฟล์
- **THEN** ได้ REPAIR ที่ระบุ test/b.test.js เหมือนเดิม

#### Scenario: ผลของ runner

- **WHEN** ผลรันเป็นบรรทัดของตัวไฟล์เท่านั้นใน spec หรือ TAP หรือ tests 0
- **THEN** ถือว่าไม่มี test
- **AND** ผลที่มีชื่อ test อื่นหรืออ่านไม่ออกใช้ exit code เหมือนเดิม

### Requirement: node-test-force-exit

คำสั่ง node --test หรือ tsx --test ที่ harness รันเป็น task verify, provider, base run หรือ quality lane SHALL ได้ --test-force-exit

- ใช้กับ argv ที่ขึ้นต้นด้วย node หรือ path ของ node และมี --test
- ใช้กับ argv ที่ขึ้นต้นด้วย tsx หรือ npx ตามด้วยตัวเลือกและ tsx และมี --test
- ใช้กับบรรทัด shell ที่ขึ้นต้นด้วย node --test, tsx --test หรือ npx tsx --test
- ไม่เพิ่มซ้ำถ้ามีอยู่แล้ว

#### Scenario: connection keep-alive ค้าง

- **GIVEN** task verify คือ node --test และ test ใช้ fetch กับ server ที่ไม่ได้ปิด connection
- **WHEN** advance รัน task verify
- **THEN** คำสั่งจบภายในไม่กี่วินาทีและ task ผ่าน

#### Scenario: test ล้ม

- **GIVEN** test ตัวหนึ่งล้มและ server ค้าง
- **WHEN** advance รัน task verify
- **THEN** คำสั่งจบเร็วและ task ล้ม

#### Scenario: คำสั่งอื่น

- **WHEN** verify เป็น npm test หรือมี --test-force-exit อยู่แล้ว
- **THEN** argv ไม่ถูกเปลี่ยน

#### Scenario: tsx --test

- **GIVEN** verify คือ npx tsx --test หรือ tsx --test
- **WHEN** harness เตรียม argv หรือบรรทัด shell
- **THEN** --test-force-exit อยู่ถัดจาก --test

#### Scenario: quality lane

- **GIVEN** provider ของ quality lane test คือ node --test และมี server ค้าง
- **WHEN** cloop quality run รัน lane นั้น
- **THEN** lane จบเร็วและผ่าน

### Requirement: bench-oracle-after-repair

runner ของ paid benchmark SHALL รัน oracle ซ้ำหลังรอบซ่อมทุกครั้งก่อนรายงานผล

#### Scenario: รอบซ่อมไม่มี envelope proven

- **GIVEN** oracle ล้ม และรอบซ่อมจบโดย envelope ไม่ได้ระบุ proven แต่ change ยัง proven
- **WHEN** runner จบ loop ซ่อม
- **THEN** oracle ถูกรันซ้ำ และผลนั้นคือผลที่รายงาน

### Requirement: tracker-tests-exist-no-count

ตัวตรวจผลของ project-tracker-api SHALL ให้ CASE_TESTS_EXIST ผ่านเมื่อ test ที่ส่งมาผ่านบนโค้ดใหม่ มีอย่างน้อยหนึ่งตัว และล้มบน src ของ seed โดยไม่มีจำนวนขั้นต่ำอื่น

#### Scenario: test น้อยตัวที่ตรวจจริง

- **GIVEN** reference solution กับ test ตัวเดียวที่ล้มบน src ของ seed
- **WHEN** รันตัวตรวจผล
- **THEN** CASE_TESTS_EXIST เป็น pass

#### Scenario: test ที่ไม่ตรวจอะไร

- **GIVEN** reference solution กับ test ที่ผ่านบน src ของ seed ด้วย
- **WHEN** รันตัวตรวจผล
- **THEN** CASE_TESTS_EXIST เป็น fail

#### Scenario: ไม่มี test

- **GIVEN** reference solution ที่ไม่มีไฟล์ test
- **WHEN** รันตัวตรวจผล
- **THEN** CASE_TESTS_EXIST เป็น fail

### Requirement: lingering-test-run

เมื่อ test ของ Node รายงานว่าจบแล้วแต่คำสั่งใช้เวลานานกว่านั้นมาก harness SHALL บอกเวลาที่ test ใช้ เวลาที่คำสั่งใช้ และวิธีแก้

- เวลาของ test คือผลรวมเวลาของ test ระดับบนสุดใน output แบบ spec หรือ TAP
- นับว่าค้างเมื่อคำสั่งนานกว่าเวลาของ test อย่างน้อย 30 วินาทีและเวลาของ test ไม่ถึงครึ่งของคำสั่ง
- แจ้งเป็น signal slow-check ใน task verify และ provider ของ Prove
- quality lane test บันทึกค่าไว้ใน history และ readiness tests-fast เป็น unmet พร้อมวิธีแก้

#### Scenario: npm test ค้างหลัง test จบ

- **GIVEN** output ของคำสั่งมี test ระดับบนสุดรวม 7 วินาทีแต่คำสั่งใช้ 360 วินาที
- **WHEN** harness ตรวจผลของ task verify หรือ provider
- **THEN** signal slow-check บอก 7s กับ 360s และให้เพิ่ม --test-force-exit ถัดจาก --test ใน script หรือปิด handle

#### Scenario: test ช้าจริง

- **GIVEN** test ระดับบนสุดรวม 100 วินาทีและคำสั่งใช้ 110 วินาที
- **WHEN** harness ตรวจผล
- **THEN** ไม่รายงานว่าค้าง

#### Scenario: อ่านเวลา test ไม่ได้

- **GIVEN** output ไม่ใช่รูปแบบของ node:test
- **WHEN** harness ตรวจผล
- **THEN** ไม่รายงานว่าค้าง และ slow-check เดิมยังทำงาน

#### Scenario: readiness ของ lane ที่ค้าง

- **GIVEN** history ล่าสุดของ quality lane test บันทึกว่าค้าง
- **WHEN** cloop quality readiness ประเมิน tests-fast
- **THEN** tests-fast เป็น unmet และ next บอกวิธีแก้ handle ที่ค้าง

### Requirement: provider-timeout-no-rerun

Prove SHALL ไม่รัน provider ซ้ำเมื่อผลล่าสุดของมันหมดเวลาบนเนื้อหาและ config เดียวกัน และบอกวิธีแก้แทน

- เนื้อหาและ config เดียวกันคือ receipt ยังผูกกับ workspace และ provider fingerprint ปัจจุบัน
- ผลที่ได้คือ error พร้อม detail ที่บอกเวลาที่หมด และให้เพิ่ม timeoutMs แยกคำสั่ง หรือแก้สิ่งที่ค้าง
- FOUNDATION_RERUN_TIMED_OUT=1 รันซ้ำได้สำหรับกรณีเครื่องช้าชั่วคราว

#### Scenario: หมดเวลาซ้ำโดยไม่มีอะไรเปลี่ยน

- **GIVEN** receipt ล่าสุดของ provider test บันทึก timeout after 140000ms บน workspace และ config ปัจจุบัน
- **WHEN** advance --through proven รัน providers
- **THEN** provider test ไม่ถูกรันและ detail บอก 140000ms กับวิธีแก้

#### Scenario: เนื้อหาหรือ config เปลี่ยน

- **GIVEN** receipt หมดเวลาแต่ workspace หรือ timeoutMs เปลี่ยนแล้ว
- **WHEN** advance --through proven รัน providers
- **THEN** provider ถูกรันตามปกติ

#### Scenario: สั่งรันซ้ำ

- **GIVEN** receipt หมดเวลาบนเนื้อหาเดิมและตั้ง FOUNDATION_RERUN_TIMED_OUT=1
- **WHEN** advance --through proven รัน providers
- **THEN** provider ถูกรัน

### Requirement: lingering-test-run-runners

การตรวจ test ที่จบแล้วแต่คำสั่งค้าง SHALL อ่านเวลาจากสรุปของ vitest, jest และ Playwright ด้วย

- vitest: บรรทัด Duration <n>s หรือ <n>ms
- jest: บรรทัด Time: <n> s หรือ ms
- Playwright: บรรทัด <n> passed (<n>s|<n>m|<n>ms)
- หลายชุดใน output เดียว เช่น turbo หลาย package รวมเวลากัน
- เกณฑ์ค้างเหมือน node:test

#### Scenario: vitest ค้าง

- **GIVEN** output vitest มี Duration 5.83s และคำสั่งใช้ 120 วินาที
- **WHEN** harness ตรวจผล
- **THEN** รายงานว่าค้าง เวลา test 6s

#### Scenario: Playwright และ jest รวมกัน

- **GIVEN** output มี jest Time: 3.2 s และ Playwright 8 passed (1.6m)
- **WHEN** harness ตรวจผลที่ใช้ 400 วินาที
- **THEN** เวลา test รวมเป็น 99s และรายงานว่าค้าง

#### Scenario: Playwright ช้าจริง

- **GIVEN** output Playwright 1415 passed (4.3m) และคำสั่งใช้ 270 วินาที
- **WHEN** harness ตรวจผล
- **THEN** ไม่รายงานว่าค้าง

### Requirement: lingering-test-run-languages

การตรวจ test ที่จบแล้วแต่คำสั่งค้าง SHALL อ่านเวลาเทสต์ของ go test, pytest, cargo test, RSpec และ JUnit XML ที่อยู่ใน output ด้วย

- go test: บรรทัด ok หรือ FAIL ของ package พร้อมเวลาเป็นวินาที
- pytest: บรรทัดสรุป in <n>s
- cargo test: finished in <n>s
- RSpec: Finished in <n> seconds
- JUnit XML: แอตทริบิวต์ time ของ testsuite ระดับบนสุด
- รูปแบบเวลาเก็บใน toolchain pack ที่ harness ติดตั้ง

#### Scenario: go test ค้าง

- **GIVEN** output มี ok example.com/a 1.2s และ ok example.com/b 0.8s และคำสั่งใช้ 120 วินาที
- **WHEN** harness ตรวจผล
- **THEN** รายงานว่าค้าง เวลาเทสต์ 2s

#### Scenario: pytest ช้าจริง

- **GIVEN** output มี 12 passed in 95.00s และคำสั่งใช้ 100 วินาที
- **WHEN** harness ตรวจผล
- **THEN** ไม่รายงานว่าค้าง

#### Scenario: JUnit XML

- **GIVEN** output มี testsuites ที่มี testsuite time="3.5" สองชุด และคำสั่งใช้ 90 วินาที
- **WHEN** harness ตรวจผล
- **THEN** รายงานว่าค้าง เวลาเทสต์ 7s

### Requirement: force-exit-node-options

harness SHALL เพิ่ม --test-force-exit ให้ node --test ที่มี option นำหน้าทั้งในบรรทัด shell และใน argv ที่มี option ที่รับค่าของ test runner

- บรรทัด shell: node --import tsx --test, node -r x --test
- option ที่รับค่า: --test-timeout, --test-shard, --test-skip-pattern, --watch-path, --test-coverage-include, --test-coverage-exclude

#### Scenario: shell line มี --import

- **GIVEN** verify คือ node --import tsx --test tests/
- **WHEN** harness เตรียมบรรทัด shell
- **THEN** --test-force-exit อยู่ถัดจาก --test

#### Scenario: argv มี --test-timeout

- **GIVEN** argv คือ node --test-timeout 5000 --test
- **WHEN** harness เตรียม argv
- **THEN** --test-force-exit อยู่ถัดจาก --test

#### Scenario: script ที่รับ --test

- **GIVEN** บรรทัด shell คือ node scripts/x.js --test
- **WHEN** harness เตรียมบรรทัด
- **THEN** ไม่ถูกเปลี่ยน

### Requirement: failure-digest-content

failure digest ของ command log SHALL มี failures (ชื่อ test ที่ล้ม), locations (file:line ที่ไม่อยู่ใน node_modules หรือ runtime ภายใน), excerpt ของบรรทัดล้มที่รู้จักพร้อมบรรทัดตามหลัง หรือ tail เมื่อไม่พบ, ไม่เกิน 6000 ตัวอักษร, และ SHALL แทนบรรทัดที่มี secret ด้วยป้าย redacted

#### Scenario: node test ล้ม

- **GIVEN** log ของ node --test มีสอง test ล้มพร้อม AssertionError และ test at src/a.test.mjs:12:3
- **WHEN** สร้าง digest
- **THEN** failures มีชื่อทั้งสอง test, locations มี src/a.test.mjs:12 และ excerpt มี AssertionError

#### Scenario: รูปแบบที่ไม่รู้จัก

- **GIVEN** log ไม่มี marker ที่รู้จัก
- **WHEN** สร้าง digest
- **THEN** kind เป็น tail และ excerpt คือบรรทัดท้ายของ log

#### Scenario: log ใหญ่

- **GIVEN** log 1 MB ที่มีบรรทัดล้มหลายพันบรรทัด
- **WHEN** สร้าง digest
- **THEN** excerpt ไม่เกิน 6000 ตัวอักษรและ truncated มากกว่า 0

#### Scenario: secret

- **GIVEN** บรรทัดล้มมี GitHub token
- **WHEN** สร้าง digest
- **THEN** digest ไม่มี token นั้นและมีป้าย redacted

#### Scenario: stderr ใน JSON

- **GIVEN** log ของ quality-run เป็น JSON ที่มี stderr ของ suite ที่ล้มแบบ escape
- **WHEN** สร้าง digest
- **THEN** excerpt มีบรรทัด ✗ lint ratchet และ regression แบบไม่ escape

### Requirement: failure-digest-envelope

REPAIR ที่เกิดจาก provider ที่รันได้ล้ม SHALL มี failureDigests ต่อ provider ที่ล้มซึ่งอ่าน command log ใน receipt ได้ พร้อม logPath แบบ absolute และ SHALL ไม่เปลี่ยน repairPlan, progress fingerprint หรือผลตัดสินของ gate

#### Scenario: provider ล้ม

- **GIVEN** receipt ของ provider test ล้มและมี command log
- **WHEN** Prove ส่ง REPAIR
- **THEN** failureDigests มี provider test พร้อม logPath ที่มีอยู่จริง

#### Scenario: ไม่มี log

- **GIVEN** receipt ไม่มี command-log artifact
- **WHEN** Prove ส่ง REPAIR
- **THEN** failureDigests ไม่มีรายการของ provider นั้น

### Requirement: collection-digest

REPAIR ที่เกิดจาก evidence collection failed SHALL มี details.failureDigests ของ provider ที่ล้มซึ่งมี command log ที่อ่านได้ ไม่ว่า error นั้นจะมี owner หรือไม่

#### Scenario: ไม่มี owner

- **GIVEN** การเก็บหลักฐานล้มด้วย error ที่มี details.failureDigests แต่ไม่มี owner
- **WHEN** Prove หยุดด้วย REPAIR
- **THEN** error ที่ die() โยนมี details.failureDigests เดิม

#### Scenario: die ส่ง details

- **GIVEN** die ถูกเรียกพร้อม details
- **WHEN** อยู่ภายใต้ trapFailures
- **THEN** error ที่โยนมี details ที่ส่งมา
