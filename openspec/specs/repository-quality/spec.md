# repository-quality Specification

## Purpose
Test lane ของ repo นี้ไม่รัน mutation suite และไม่คำนวณ suite ที่ถูกเลื่อนขึ้นซ้ำในทุก suite ส่วน mutation suite ย้ายไปเป็น automated-mutation lane ที่มี baseline.
## Requirements
### Requirement: run-all-skip-mutation

run-all.sh --skip-mutation SHALL ตัด suite ที่อยู่ในรายชื่อ MUTATION ออกจาก selection ของ tier ที่เลือก และ child ของแต่ละ suite SHALL ไม่เรียกตัวเลือก suite ที่ถูกเลื่อนขึ้น

- MUTATION คือ land surface mutation, lifecycle safety mutation, shipping boundary mutation และ risk-tiered review mutation
- --mutation-commands พิมพ์ label|command ของ suite ใน MUTATION ตามลำดับตาราง
- phase mutation guard เป็นเทสต์ของ hook ไม่ใช่ mutation testing จึงไม่อยู่ใน MUTATION

#### Scenario: ตัดเฉพาะ mutation

- **WHEN** รัน run-all.sh --skip-mutation --list
- **THEN** ได้รายการ default ที่ไม่มีชื่อใน MUTATION และ suite อื่นครบ

#### Scenario: รายชื่อผิด

- **WHEN** MUTATION มีชื่อที่ไม่มีในตาราง
- **THEN** control test fail พร้อมชื่อนั้น

#### Scenario: child ไม่คำนวณซ้ำ

- **WHEN** รัน suite เดียวผ่าน --suite ขณะที่ไฟล์ที่เปลี่ยนเลื่อน installer smoke ขึ้น
- **THEN** stderr ของ child ไม่มีข้อความ default gate: also running

### Requirement: repository-mutation-report

scripts/quality/repository-mutation.mjs SHALL รัน mutation suite จาก run-all.sh --mutation-commands พร้อมกัน และพิมพ์รายงาน mutant ที่ adapter generic-mutation-json อ่านได้

- id ของ mutant คือ <suite>:<id> เพื่อไม่ซ้ำข้าม suite
- killed ที่ killedBy ตรง expectedKiller เป็น Killed, applied false เป็น Ignored, compiled false เป็น CompileError, นอกนั้น Survived
- suite ที่ไม่เขียนรายงานทำให้สคริปต์ exit 1 พร้อมชื่อ suite

#### Scenario: mutant ถูกฆ่า

- **WHEN** แปลง row result killed killedBy ตรง expectedKiller
- **THEN** status Killed และ killedBy มีชื่อนั้น

#### Scenario: ฆ่าผิดตัว

- **WHEN** แปลง row result killed แต่ killedBy ไม่ตรง expectedKiller
- **THEN** status Survived และ killedBy ว่าง

#### Scenario: ไม่ได้ใส่ fault

- **WHEN** แปลง row applied false
- **THEN** status Ignored

#### Scenario: suite ไม่มีรายงาน

- **WHEN** suite จบโดยไม่เขียนรายงาน
- **THEN** exit 1 และ stderr มีชื่อ suite

### Requirement: repository-quality-lanes

quality/foundation-quality.json ของ repo SHALL ใช้ run-all.sh --skip-mutation เป็น test lane และมี automated-mutation lane ที่ ratchet กับ baseline

- lane ใช้ adapter generic-mutation-json isolation tool และอ่านรายงานจาก stdout
- baseline เขียนจากผลรันที่ mutant ถูกฆ่าทุกตัว

#### Scenario: lane ผ่าน

- **WHEN** รัน quality-run --capability automated-mutation --enforce
- **THEN** lane pass และ ratchet กับ baseline

### Requirement: static-lanes

quality config ของ repo SHALL มี lane dependency-vulnerabilities (npm audit), security-scan (semgrep ด้วย rules ใน repo) และ api-compatibility แบบ ratchet พร้อม baseline

#### Scenario: readiness ชั้น static

- **GIVEN** lane ทั้งสามมี baseline
- **WHEN** quality readiness
- **THEN** แถว no new vulnerable dependency, no new security finding และ no API change breaks a client เป็น met

#### Scenario: semgrep ไม่มี

- **GIVEN** เครื่องไม่มี semgrep
- **WHEN** รัน security-scan
- **THEN** lane เป็น unavailable ไม่ใช่ pass

### Requirement: cli-compatibility

api-compatibility ของ repo SHALL รายงานคำสั่งใน commands.json ที่ถูกลบหรือ usage ที่สูญเสีย flag เมื่อเทียบกับ HEAD เป็น finding

#### Scenario: ลบคำสั่ง

- **GIVEN** HEAD มีคำสั่ง x และ workspace ไม่มี
- **WHEN** รัน api-compatibility
- **THEN** finding cli/removed-command/x

#### Scenario: flag หาย

- **GIVEN** usage ของ x ที่ HEAD มี --y และ workspace ไม่มี
- **WHEN** รัน api-compatibility
- **THEN** finding cli/removed-flag/x/--y

#### Scenario: เพิ่มคำสั่ง

- **GIVEN** workspace มีคำสั่งใหม่
- **WHEN** รัน api-compatibility
- **THEN** ไม่มี finding

#### Scenario: ไม่มี HEAD

- **GIVEN** git ไม่มี commands.json ที่ HEAD
- **WHEN** รัน api-compatibility
- **THEN** ไม่มี finding และไม่ล้ม

### Requirement: invariant-properties

invariant ทั้ง 4 ใน feature map ของ repo SHALL มี property test ด้วย fast-check ที่สุ่ม input จำนวนมาก

#### Scenario: unmeasured ไม่ใช่ pass

- **GIVEN** facts สุ่ม
- **WHEN** pyramidReadiness
- **THEN** layer percent นับเฉพาะ measured และ unmeasured ไม่ถูกนับว่า met

#### Scenario: floor ตั้งหลวม

- **GIVEN** ค่าตั้งที่หลวมกว่า floor แบบสุ่ม
- **WHEN** pyramidReadiness
- **THEN** แถวนั้นไม่ met

#### Scenario: receipt เนื้อหาอื่น

- **GIVEN** receipt ที่ workspace hash ต่างจากปัจจุบันแบบสุ่ม
- **WHEN** receiptValidity
- **THEN** ไม่ valid

#### Scenario: Land drift

- **GIVEN** target ที่ต่างจากทั้ง before และ after แบบสุ่ม
- **WHEN** applyEntry
- **THEN** ปฏิเสธและ target ไม่เปลี่ยน

### Requirement: critical-journeys

feature map ของ repo SHALL ประกาศ critical journey ของการติดตั้ง, change จนถึง archived และการ Land พร้อม outcomes และ e2e test ที่มีอยู่จริง

#### Scenario: journey ครบ

- **GIVEN** 3 journey มี outcomes และ e2e ที่มีไฟล์
- **WHEN** quality readiness
- **THEN** critical-journeys เป็น met

### Requirement: test-environment

repo SHALL มี .devcontainer/devcontainer.json ที่ติดตั้ง Node รุ่นที่รองรับ, jq และ git

#### Scenario: มี devcontainer

- **GIVEN** มี .devcontainer/devcontainer.json
- **WHEN** quality readiness
- **THEN** test-environment เป็น met

### Requirement: fast-test-lane

the default gate SHALL parse every harness module in one process, start its longest suites first, and run run-all's process-control and suite-selection checks as separate suites, without dropping any check it runs

- the under-120-second target is tracked in the code-health debt work

#### Scenario: syntax error still caught

- **GIVEN** a module with a syntax error
- **WHEN** the parse check runs
- **THEN** it reports that module

#### Scenario: same suites

- **GIVEN** the default gate
- **WHEN** run-all.sh --skip-mutation runs
- **THEN** every suite passes and none is dropped

### Requirement: decision-records

repo SHALL มี ADR ใน docs/adr สำหรับการตัดสินใจหลักแต่ละเรื่องพร้อมบริบท ทางเลือก การตัดสินใจ และผลที่ตามมา

#### Scenario: มี ADR

- **GIVEN** docs/adr มี ADR
- **WHEN** quality readiness
- **THEN** decision-records เป็น met

### Requirement: scorecard-once

เทสต์ scorecard ของ repo SHALL คำนวณ scorecard ทั้ง repo ครั้งเดียวต่อไฟล์และใช้ผลที่แช่แข็งร่วมกัน

#### Scenario: คำนวณครั้งเดียว

- **GIVEN** หลายเทสต์อ่าน scorecard ของ repo
- **WHEN** รันไฟล์เทสต์
- **THEN** scorecard ถูกคำนวณครั้งเดียว

#### Scenario: แก้ค่าที่ใช้ร่วม

- **GIVEN** ผลที่ใช้ร่วมถูกแช่แข็ง
- **WHEN** เทสต์พยายามแก้
- **THEN** เกิด error

### Requirement: in-shell-membership

run-all.sh SHALL decide a suite's tier membership without starting a process per check, and list exactly the same suites for every tier, shard, and changed-file promotion

#### Scenario: same listings

- **GIVEN** the default, quick, full, release, and skip-mutation tiers and four full shards
- **WHEN** run-all.sh --list runs
- **THEN** each list matches the one before the change

#### Scenario: label that only prefixes another

- **GIVEN** a list holding 'lint ratchet'
- **WHEN** named_in checks 'lint'
- **THEN** it is not a member

### Requirement: shared-fixture-helpers

contract evidence ของ harness SHALL สร้าง rapid change, provider นับรอบ และติ๊ก tasks ผ่าน helper กลางใน harness-fixture.sh โดยจำนวน assertion ที่ผ่านเท่าเดิม

#### Scenario: assertion เท่าเดิม

- **GIVEN** harness contracts ก่อนและหลังแก้
- **WHEN** รัน evidence-proof
- **THEN** จำนวน PASS เท่ากันและไม่มี FAIL

#### Scenario: provider นับรอบ

- **GIVEN** counting_provider กับไฟล์นับรอบ
- **WHEN** เรียก provider สองครั้ง
- **THEN** ไฟล์นับเป็น 2 และพิมพ์รายงานที่ส่งให้

#### Scenario: ratchet ลดลง

- **GIVEN** baseline duplication ที่บันทึกใหม่
- **WHEN** test-fixture-helpers เทียบ duplication lane กับ baseline
- **THEN** ไม่มี finding เกิน baseline และ evidence-proof.sh ไม่เกิน 3

### Requirement: declared-lane-applies

readiness SHALL ไม่ตัดแถว api-compatibility เป็น not-applicable เมื่อ quality config ของ repository นั้นประกาศ lane api-compatibility

#### Scenario: ไม่มี OpenAPI แต่ประกาศ lane

- **GIVEN** repo ไม่มี OpenAPI และ quality config มี lane api-compatibility
- **WHEN** readiness ประเมิน
- **THEN** แถว api-compatibility ไม่เป็น not-applicable

#### Scenario: ไม่มี OpenAPI และไม่มี lane

- **GIVEN** repo ไม่มี OpenAPI และไม่มี lane
- **WHEN** readiness ประเมิน
- **THEN** แถว api-compatibility เป็น not-applicable เหมือนเดิม

### Requirement: exact-rate

แถว first-proof pass SHALL แสดงร้อยละทศนิยมหนึ่งตำแหน่งเมื่อค่าไม่ลงตัว เพื่อไม่ให้ค่าที่ต่ำกว่าเป้าแสดงเท่าเป้า

#### Scenario: 69.9%

- **GIVEN** 72 จาก 103 งานผ่านรอบแรก
- **WHEN** readiness ประเมิน
- **THEN** detail เป็น 69.9% first-proof pass (target 70%)

#### Scenario: ค่าลงตัว

- **GIVEN** 7 จาก 10
- **WHEN** readiness ประเมิน
- **THEN** detail เป็น 70% first-proof pass

### Requirement: scorecard-matches-readiness

scorecard ของ repo SHALL ประเมินแถว lessons, tests-fast และ coverage จากแหล่งเดียวกับ cloop quality readiness

#### Scenario: ทุกแถวตรงกัน

- **GIVEN** checkout ที่มี .foundation
- **WHEN** เทียบ scorecard กับ readiness
- **THEN** สถานะทุกแถวเท่ากัน

#### Scenario: ไม่มี store

- **GIVEN** checkout ไม่มี .foundation
- **WHEN** scorecard ประเมิน lessons
- **THEN** unmeasured ไม่ใช่ met

### Requirement: runner-test-helpers

เทสต์ benchmark runner SHALL ใช้ตัวช่วยร่วมสำหรับ host ปลอม sandbox CRAP และการรัน CLI แบบ stub โดยจำนวนเทสต์และผลเท่าเดิม และ duplication finding ของไฟล์ไม่เพิ่ม

#### Scenario: เทสต์ผ่านเท่าเดิม

- **GIVEN** refactor แล้ว
- **WHEN** รันไฟล์เทสต์
- **THEN** จำนวนเทสต์ที่ผ่านเท่าก่อน refactor

#### Scenario: ซ้ำลดลง

- **GIVEN** refactor แล้ว
- **WHEN** วัด duplication
- **THEN** finding ของไฟล์น้อยกว่า 18

### Requirement: no-deep-nesting

โค้ดใน repo SHALL ไม่มี block ซ้อนเกิน 5 ชั้น และ baseline nesting-depth SHALL ไม่มี finding

#### Scenario: ไม่มี finding

- **GIVEN** refactor แล้ว
- **WHEN** วัด nesting-depth
- **THEN** ได้ 0 finding

#### Scenario: พฤติกรรมเดิม

- **GIVEN** refactor แล้ว
- **WHEN** รันเทสต์ของไฟล์ที่แตะ
- **THEN** ผ่านเท่าเดิม

### Requirement: split-change-revise-tests

เทสต์ change revise SHALL แยกเป็นไฟล์ละไม่เกิน 1000 บรรทัด โดยจำนวนเทสต์รวมเท่าเดิมและ baseline file-size ไม่มี change-revise.test.mjs

#### Scenario: เทสต์ครบ

- **GIVEN** แยกแล้ว
- **WHEN** รันทั้งสองไฟล์
- **THEN** จำนวนเทสต์รวมเท่าก่อนแยกและผ่านทั้งหมด

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของไฟล์ change-revise

### Requirement: measured-shards

run-all SHALL จัดลำดับ pool และแบ่ง --shard K/N ตามเวลา suite ที่บันทึกใน .claude/tests/suite-durations.tsv (longest-first ลง shard ที่งานรวมน้อยสุด) และ suite ที่ไม่มีเวลาใช้ค่าตั้งต้น; scripts/quality/suite-durations.mjs SHALL สร้างไฟล์นี้จาก log CI

#### Scenario: union เท่าเดิม

- **GIVEN** --full
- **WHEN** list ทุก shard 1..4
- **THEN** ไม่ซ้ำ และรวมกันเท่า --full

#### Scenario: สมดุล

- **GIVEN** ไฟล์เวลา
- **WHEN** แบ่ง 4 shard
- **THEN** สี่ suite ที่นานที่สุดอยู่คนละ shard

#### Scenario: ไม่มีเวลา

- **GIVEN** suite ใหม่ไม่อยู่ในไฟล์
- **WHEN** แบ่ง shard
- **THEN** ยังถูกเลือกในหนึ่ง shard

#### Scenario: ดึงจาก log

- **GIVEN** log CI มีบรรทัด ▶ label (Ns) ซ้ำหลาย shard
- **WHEN** รันสคริปต์
- **THEN** ได้เวลาสูงสุดต่อ label เรียงมากไปน้อย

### Requirement: cross-cutting-default-gate

run-all --affected SHALL select, for a cross-cutting edit, the default gate's suites (no SLOW-tier and no RELEASE_ONLY suite added by the cross-cutting rule); a SLOW suite SHALL still be selected when a rule or its registered runner names a changed file

#### Scenario: cross-cutting

- **GIVEN** a changed file under .claude/tests/lib/
- **WHEN** run-all --affected --list
- **THEN** no SLOW-tier suite is listed unless a rule names it

#### Scenario: owned slow suite

- **GIVEN** a changed file a rule maps to a SLOW suite
- **WHEN** run-all --affected --list
- **THEN** that SLOW suite is listed

### Requirement: eight-shards

CI SHALL รัน deterministic gate เป็น 8 job --shard K/8 ที่ union เท่า --full และไม่ซ้ำกัน

#### Scenario: union 8

- **GIVEN** --full
- **WHEN** list shard 1..8
- **THEN** ไม่ซ้ำ และรวมกันเท่า --full

#### Scenario: workflow

- **GIVEN** workflow-tests.yml
- **WHEN** อ่าน matrix
- **THEN** มี shard 1..8 และรัน --shard K/8

### Requirement: coverage-parts

coverage-ratchet.mjs SHALL วัดส่วน K/N ของไฟล์เทสต์ harness (--part K/N --out <file>) และรวมผลทุกส่วนจากไดเรกทอรี (--merge <dir>) แล้วเทียบ baseline เหมือนวัดครั้งเดียว; การรวม SHALL ล้มเมื่อส่วนใดหาย ซ้ำ หรือไม่มีไฟล์; CI SHALL รัน 4 ส่วนขนานกันและ job รวมผล และ shard SHALL ไม่วัดซ้ำ

#### Scenario: แบ่งไฟล์

- **GIVEN** รายการไฟล์เทสต์
- **WHEN** แบ่ง 1/4..4/4
- **THEN** ไม่ซ้ำและรวมกันครบ

#### Scenario: รวมผล

- **GIVEN** coverage map สองส่วนของไฟล์เดียวกัน
- **WHEN** --merge
- **THEN** บรรทัดที่ส่วนใดครอบคลุมนับว่าครอบคลุม

#### Scenario: ส่วนหาย

- **GIVEN** มีแค่ส่วน 1/4 และ 2/4
- **WHEN** --merge
- **THEN** ล้มโดยระบุ 3/4 และ 4/4 ที่ขาด

#### Scenario: workflow

- **GIVEN** workflow-tests.yml
- **WHEN** อ่าน
- **THEN** shard ตั้ง FOUNDATION_COVERAGE_SPLIT และมี job รวมผลที่ need ทั้ง 4 ส่วน

### Requirement: coverage-env-parity

ทุก job ใน workflow-tests.yml ที่รันเทสต์ harness (deterministic, coverage-part) SHALL เพิ่ม node_modules/.bin ลง GITHUB_PATH และติดตั้ง jq ก่อนรันเทสต์

#### Scenario: parity

- **GIVEN** workflow-tests.yml
- **WHEN** อ่าน job deterministic และ coverage-part
- **THEN** ทั้งสองมี node_modules/.bin ลง GITHUB_PATH และขั้น jq

### Requirement: split-env-survives

run-all.sh SHALL ส่ง FOUNDATION_COVERAGE_SPLIT ต่อให้ suite ที่รัน และยังลบ FOUNDATION_* อื่นที่ไม่อยู่ในรายการ

#### Scenario: split

- **GIVEN** FOUNDATION_COVERAGE_SPLIT=1
- **WHEN** run-all รัน suite harness coverage ratchet
- **THEN** suite พิมพ์ว่าวัดโดย job coverage และจบ 0 โดยไม่วัด

#### Scenario: ตัวอื่นยังถูกลบ

- **GIVEN** FOUNDATION_CHANGE_ID ตั้งไว้
- **WHEN** run-all รัน suite
- **THEN** suite ไม่เห็นค่านั้น

### Requirement: split-two-tests

เทสต์ advance recovery และ sandbox create phases SHALL แยกเป็นไฟล์ละไม่เกิน 1000 บรรทัด โดยจำนวนเทสต์รวมเท่าเดิม และ baseline file-size ไม่มีสองไฟล์นี้

#### Scenario: เทสต์ครบ

- **GIVEN** แยกแล้ว
- **WHEN** รันทั้งสองคู่
- **THEN** จำนวนเทสต์รวมเท่าก่อนแยก (51 และ 50) และผ่านทั้งหมด

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของไฟล์ทั้งสี่

### Requirement: lessons-recorded

openspec/lessons.md SHALL มีแถวสำหรับ authority-required ที่ชี้เทสต์ที่ตรึงการปฏิเสธ และแถว judgment สำหรับ scope-drift, missing-failure-path, docs-drift, data-integrity ที่ระบุ check อัตโนมัติส่วนที่มีและเหตุผล

#### Scenario: lessons

- **GIVEN** lessons.md มีแถวใหม่
- **WHEN** cloop lessons
- **THEN** ทั้งห้า code ไม่อยู่ในสถานะ open

### Requirement: split-two-more-tests

เทสต์ pull request runtime และ advance runtime SHALL แยกเป็นไฟล์ละไม่เกิน 1000 บรรทัด โดยจำนวนเทสต์รวมเท่าเดิม และ baseline file-size ไม่มีสองไฟล์นี้

#### Scenario: เทสต์ครบ

- **GIVEN** แยกแล้ว
- **WHEN** รันทั้งสองคู่
- **THEN** จำนวนเทสต์รวมเท่าก่อนแยก (13 และ 69) และผ่านทั้งหมด

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของไฟล์ทั้งหก

### Requirement: split-atomic-workloads

เทสต์ atomic change start SHALL แยกเป็นสองไฟล์ไม่เกิน 1000 บรรทัด โดยจำนวนเทสต์รวมเท่าเดิม (71) และ baseline file-size ไม่มีไฟล์นี้; openspec-native-workloads แยกในงานอื่น

#### Scenario: เทสต์ครบ

- **GIVEN** แยกแล้ว
- **WHEN** รันทั้งสองไฟล์
- **THEN** 71 เทสต์ผ่านทั้งหมด

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของไฟล์ทั้งสาม

### Requirement: split-semantic-draft

เทสต์ change draft materialization SHALL แยกเป็นไฟล์ละไม่เกิน 1000 บรรทัด โดยจำนวนเทสต์รวมเท่าเดิม (131) และ baseline file-size ไม่มีไฟล์เหล่านี้

#### Scenario: เทสต์ครบ

- **GIVEN** แยกแล้ว
- **WHEN** รันทั้งสี่ไฟล์
- **THEN** 131 เทสต์ผ่านทั้งหมด

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของไฟล์ทั้งห้า

### Requirement: split-proof-advance

เทสต์ proof advance runtime SHALL แยกเป็นสองไฟล์ไม่เกิน 1000 บรรทัด ทั้งสองจบด้วย exit 0 และ assertion รวมเท่าเดิม และ baseline file-size ไม่มีไฟล์นี้

#### Scenario: ผ่านทั้งสอง

- **GIVEN** แยกแล้ว
- **WHEN** รันทั้งสองไฟล์
- **THEN** ทั้งสองพิมพ์ PASS และจบ 0 โดยไม่มีคำเตือน MaxListeners

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของสามไฟล์

### Requirement: split-native-runner

เทสต์ openspec native runner SHALL แยกเป็นสองไฟล์ไม่เกิน 1000 บรรทัด โดยจำนวนเทสต์รวมเท่าเดิม (59) และ baseline file-size ไม่มีไฟล์นี้

#### Scenario: เทสต์ครบ

- **GIVEN** แยกแล้ว
- **WHEN** รันทั้งสองไฟล์
- **THEN** 59 เทสต์ผ่านทั้งหมด

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของสามไฟล์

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

### Requirement: host-stream-module

การอ่าน stream, เครื่องมือ, ค่าใช้จ่าย และบัญชีการรันของ host SHALL อยู่ใน openspec-native/host-stream.mjs, run.mjs SHALL ไม่เกิน 1000 บรรทัด และเทสต์ benchmark SHALL ผ่านเท่าเดิม

#### Scenario: เทสต์ผ่าน

- **GIVEN** แยกแล้ว
- **WHEN** รันเทสต์ runner, cost, lifecycle
- **THEN** ผ่านเท่าก่อนแยก

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของ run.mjs และ host-stream.mjs

### Requirement: split-evidence-proof

shard c ของ evidence/proof contracts SHALL อยู่ใน contracts/evidence-proof-c.sh ที่ evidence-proof.sh source ท้ายไฟล์ ทั้งสองไฟล์ไม่เกิน 1000 บรรทัด และ shard c-browser, c-telemetry, c-waive ผ่านจำนวน assertion เท่าเดิม

#### Scenario: shard c ผ่าน

- **GIVEN** แยกแล้ว
- **WHEN** รัน evidence-proof-c-browser, c-telemetry, c-waive
- **THEN** ผ่านด้วยจำนวน assertion เท่าก่อนแยก

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของสองไฟล์

### Requirement: reviewer-host-fixture

สคริปต์ host ปลอมของเทสต์ configured reviewer SHALL อยู่ใน fixtures/configured-reviewer-hosts.mjs, configured-reviewer.test.mjs SHALL ไม่เกิน 1000 บรรทัด และผ่านเหมือนเดิม

#### Scenario: ผ่านเท่าเดิม

- **GIVEN** ย้ายแล้ว
- **WHEN** รัน configured-reviewer.test.mjs
- **THEN** จบ 0 พร้อม assertion เท่าเดิม

#### Scenario: ไม่เกินเพดาน

- **GIVEN** ย้ายแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของไฟล์นี้

### Requirement: split-installer-tests

เทสต์ installer SHALL แยกเป็น run-installer-tests.sh และ run-installer-host-tests.sh ที่รันเดี่ยวได้ ไม่เกิน 1000 บรรทัดต่อไฟล์ suite installer smoke รันทั้งสอง และจำนวน assertion ที่ผ่านรวมเท่าก่อนแยก

#### Scenario: assertion เท่าเดิม

- **GIVEN** แยกแล้ว
- **WHEN** รันทั้งสองไฟล์
- **THEN** PASS รวมเท่าก่อนแยกและไม่มี FAIL

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของสองไฟล์

### Requirement: split-workloads

เทสต์ benchmark workload oracles SHALL แยกเป็นสองไฟล์ไม่เกิน 1000 บรรทัด suite รันทั้งสอง และจำนวนเทสต์รวมเท่าเดิม

#### Scenario: เทสต์ครบ

- **GIVEN** แยกแล้ว
- **WHEN** รันทั้งสองไฟล์
- **THEN** จำนวนเทสต์รวมเท่าก่อนแยกและผ่านทั้งหมด

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของสามไฟล์

### Requirement: intake-checks-split

intakeIssues SHALL ให้รายการ issue เดิมทุกข้อความและลำดับ สำหรับ intake ใดๆ และ SHALL ไม่มี finding cognitive-complexity หรือ function-size ของ intakeIssues

#### Scenario: ผลเท่าเดิม

- **GIVEN** ชุด intake ตัวอย่างหลายแบบรวมที่ผิดทุกส่วน
- **WHEN** เทียบผลก่อนและหลัง
- **THEN** รายการ issue เท่ากันทุกตัว

#### Scenario: ไม่ซับซ้อน

- **GIVEN** แยกแล้ว
- **WHEN** วัด cognitive-complexity
- **THEN** ไม่มี finding ของ intakeIssues

### Requirement: child-env-isolated

checks-outside-the-change.test.mjs SHALL รัน quality-run ลูกโดยไม่มี FOUNDATION_CHANGE_ID ของผู้เรียก และ SHALL ผ่านไม่ว่าผู้เรียกจะตั้งค่านี้หรือไม่

#### Scenario: ผู้เรียกอยู่ใน change

- **GIVEN** FOUNDATION_CHANGE_ID=x
- **WHEN** รันเทสต์
- **THEN** ผ่าน
