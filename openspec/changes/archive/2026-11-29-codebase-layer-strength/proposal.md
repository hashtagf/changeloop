# Change: ชั้น Codebase วัดจาก data domain ถึงฟังก์ชัน และโกงไม่ได้

- **Change:** `codebase-layer-strength` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-28

## สรุป

คะแนนชั้น Codebase ของ quality readiness จะเชื่อได้: วัดตั้งแต่ data domain, ทิศทางสถาปัตยกรรม, เจ้าของฟีเจอร์ จนถึงฟังก์ชัน และตั้งเกณฑ์หลวมเพื่อเอาคะแนนไม่ได้อีก

## เหตุผล

[Data] ตอนนี้ชั้น Codebase นับผ่านเมื่อไม่แย่กว่า baseline: ทดลองแล้วได้ 100% โดยไม่ดูเพดานเลย และวัดแค่ระดับไฟล์ ไม่มี data domain และขอบเขตโมดูลที่ร่างให้ผู้ใช้อนุญาตทุกทิศรวมทั้งวงจร
[Data] งานวิจัย: โค้ดสุขภาพต่ำมี defect 15 เท่าและใช้เวลาแก้ +124% (Code Red); AI refactor โค้ดสุขภาพต่ำพังบ่อยกว่า 8.6–15 จุดใน 5/7 โมเดล; วงจร dependency เพิ่มการเปลี่ยนแปลงรอบข้าง; 44–58% ของความผิดพลาดของ agent คือเจอไฟล์ถูกแต่เลือกฟังก์ชันผิด
[Assumption] ประโยชน์ต่อความเร็วและความถูกของ agent ใน Change Loop จะวัดหลังส่งมอบด้วย cloop outcomes

## User story

- **P1** ในฐานะ ผู้ดูแลโปรเจกต์ ฉันต้องการ คะแนนชั้น Codebase ที่ตั้งค่าหลวมเพื่อเอาคะแนนไม่ได้ เพื่อ เชื่อคะแนนได้ Requirement: codebase-floors, golden-fixture.
- **P1** ในฐานะ coding agent ฉันต้องการ รู้ว่าข้อมูลและโค้ดของฟีเจอร์อยู่ domain ไหน เพื่อ แก้ถูกที่และไม่แตะข้อมูลข้าม domain Requirement: data-domains, feature-ownership, ordered-codebase-layer, domain-invariants, api-contracts, reference-implementations, shared-sdk.
- **P2** ในฐานะ coding agent ฉันต้องการ เห็นวงจร import ฟังก์ชันที่ยาวหรือซับซ้อน dead code และโค้ดซ้ำ เพื่อ โค้ดใหม่ไม่เพิ่มหนี้ Requirement: directed-architecture, function-metrics, dead-code, type2-duplication, approximate-languages.
- **P3** ในฐานะ ผู้ดูแล Change Loop ฉันต้องการ repo นี้ใช้มาตรฐานเดียวกับผู้ใช้ เพื่อ เครื่องมือพิสูจน์ตัวเอง Requirement: repository-scope.

## เกณฑ์ความสำเร็จ

- golden fixture: ใส่ข้อบกพร่องทีละชั้นย่อยแล้วคะแนนลดเฉพาะข้อของชั้นนั้น ครบทุกข้อของชั้น Codebase
- ตั้งเพดานหลวมกว่า floor ข้อใดข้อหนึ่ง readiness รายงานข้อนั้นเป็น unmet
- repo นี้ผ่าน default gate และ readiness ชั้น Codebase แสดงค่าจริงหลังขยายขอบเขต โดยหนี้เดิมอยู่ใน baseline
- หลังส่งมอบ cloop outcomes เทียบ first-proof pass และ repair rounds เมื่อมีงานฝั่งละ ≥3 งาน

## ขอบเขต

- ร่างนี้ครอบ 5 ช่องว่างที่ผู้ใช้เลือก และ data domain, architecture, code architecture
- หนี้เดิมเข้า baseline ไม่บล็อกงาน; โค้ดใหม่ที่แย่ลงทำให้ Prove ไม่ผ่านแบบ ratchet เดิม

- **อยู่ในขอบเขต (`codebase-quality`):** feature map รับ domains (ข้อมูลที่เป็นเจ้าของ, API สาธารณะ, ฟีเจอร์ในโดเมน); lane ใหม่: data-domains, import-cycles, feature-ownership, function-size, cognitive-complexity, dead-code; duplication จับ Type-2 (เปลี่ยนชื่อตัวแปร/ค่าคงที่); readiness ตรวจเกณฑ์ขั้นต่ำและเรียงชั้น Codebase เป็นลำดับย่อย; repo นี้ตรวจ scripts/ และไฟล์เทสต์ด้วย; golden fixture พิสูจน์คะแนนต่อชั้น; feature map domains รับ invariants, contract, references และ sdks; lane domain-invariants, api-contracts, reference-implementations, shared-sdk
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยนชั้น static, verification, prose, review
- ไม่บังคับติดตั้งเครื่องมือภายนอก
- ไม่ล้างหนี้เดิมในงานนี้ หนี้เดิมเข้า baseline
- ไม่ใช้ parser เต็มรูปของแต่ละภาษา การวัดในตัวเป็นค่าประมาณ

## ผลกระทบและความเสี่ยง

- โปรเจกต์ที่ตั้งเพดานหลวมกว่า floor จะเห็นคะแนน Codebase ลด นี่คือพฤติกรรมที่ตั้งใจ และ next step บอกวิธีแก้
- ตัววัดในตัวเป็นค่าประมาณ อาจมี false positive; baseline ดูดซับของเดิม และ adapter เครื่องมือภาษาใช้แทนได้

ความเสี่ยงปานกลาง: แตะส่วนที่ฟีเจอร์อื่นใช้ร่วม จึงต้องตรวจส่วนนั้นด้วย

- **Impact:** medium
- **Coupling:** coupled
- **Affected surfaces:** code
- **Security triggers:** none detected

## สิ่งที่ต้องตัดสินใจและคำถามที่ยังเปิด

- **tests-first-stays:** ข้อเทสต์ 4 ข้อ (มีเทสต์, verify, เสถียร, เร็ว) ยังเป็น next step แรกเมื่อยังไม่ผ่าน ส่วนในชั้นอื่นทั้งหมด ชั้น Codebase มาก่อนและเรียงตามลำดับย่อย — หลักฐานเดิมว่าการรันเทสต์ช่วย agent มากที่สุด; Codebase เป็นฐานของทุกชั้นอื่น. ผลที่ตามมา: โปรเจกต์ที่ยังไม่มีเทสต์จะเห็น next เป็นเรื่องเทสต์ก่อนเรื่อง domain

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

quality readiness วัดชั้น Codebase ตามลำดับ data domain → architecture → code architecture → code พร้อมเกณฑ์ขั้นต่ำที่ตั้งหลวมกว่าไม่ได้ และ lane ใหม่: domain, cycles, feature ownership, function size, cognitive complexity, dead code และโค้ดซ้ำแบบเปลี่ยนชื่อ; domains ใน feature map ประกาศกฎธุรกิจ (invariants) ที่ต้องมีเทสต์, สัญญา API, ตัวอย่างอ้างอิง และ SDK กลางที่ห้ามข้าม

## วิธีตรวจด้วยตัวเอง

- รัน npm run quality:scorecard แล้วดูชั้น codebase แสดงเกณฑ์ใหม่ตามลำดับ
- แก้ ceiling ของ lane file-size เป็น 5000 แล้วรัน cloop quality readiness --pretty: ข้อ file-size ต้องไม่ผ่าน

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/quality/pyramid-readiness.mjs`, `.claude/harness/runtime/quality/quality-policy.mjs`, `.claude/harness/runtime/composition/pyramid-readiness-command.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/codebase-floors.test.mjs`, `.claude/harness/runtime/workflow/validation/project-feature-map.mjs`, … +38 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| codebase-floors | เพดานเข้มกว่า floor | success | T001 | test: `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/codebase-floors.test.mjs` | — |
|  | เพดานเท่า floor | boundary | T001 |  |  |
|  | เพดานหลวมกว่า floor | failure | T001 |  |  |
|  | duplication window กว้างกว่า floor | failure | T001 |  |  |
| ordered-codebase-layer | domain ยังไม่ผ่านแต่ไฟล์ใหญ่ด้วย | success | T001, T014 | test: `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/codebase-floors.test.mjs` | — |
|  | ข้อเทสต์ยังไม่ผ่าน | boundary | T001, T014 |  |  |
| data-domains | import ผ่าน API | success | T002, T014 | test: `.claude/harness/tests/data-domains.test.mjs` | — |
|  | ไม่มี domains | boundary | T002, T014 |  |  |
|  | import ส่วนภายใน | failure | T002, T014 |  |  |
|  | อ้างตารางของ domain อื่น | failure | T002, T014 |  |  |
|  | ข้อมูลมีสองเจ้าของ | failure | T002, T014 |  |  |
| directed-architecture | วงจรใน Python | success | T003 | test: `.claude/harness/tests/import-graph.test.mjs` | — |
|  | ภาษาไม่รู้จัก | boundary | T003 |  |  |
|  | โมดูลวนกัน | failure | T003 |  |  |
|  | allow ทุกทิศ | failure | T003 |  |  |
| feature-ownership | ไฟล์เทสต์ | boundary | T004 | test: `.claude/harness/tests/feature-ownership.test.mjs` | — |
|  | ไฟล์ไม่มีเจ้าของ | failure | T004 |  |  |
| function-metrics | ยาวพอดีเกณฑ์ | boundary | T005 | test: `.claude/harness/tests/function-metrics.test.mjs` | — |
|  | object literal ไม่ใช่ฟังก์ชัน | boundary | T005 |  |  |
|  | ฟังก์ชันยาว | failure | T005 |  |  |
|  | ซับซ้อนเกิน | failure | T005 |  |  |
| dead-code | ผลจาก knip | success | T006 | test: `.claude/harness/tests/dead-code.test.mjs` | — |
|  | entry point | boundary | T006 |  |  |
|  | ไฟล์ไม่มีใครใช้ | failure | T006 |  |  |
| type2-duplication | โครงสร้างต่าง | boundary | T007 | test: `.claude/harness/tests/code-health-findings.test.mjs`, `.claude/harness/tests/type2-duplication.test.mjs` | — |
|  | เปลี่ยนชื่อตัวแปร | failure | T007 |  |  |
| approximate-languages | มี knip ใน devDependencies | success | T008 | test: `.claude/harness/tests/codebase-discovery.test.mjs` | — |
|  | ไม่มีเครื่องมือ | boundary | T008 |  |  |
| repository-scope | readiness ของ repo | success | T013 | test: `scripts/quality/test/repository-findings.test.mjs`, `scripts/quality/test/scorecard.test.mjs` | — |
|  | ไฟล์ใน scripts โตเกิน | failure | T013 |  |  |
| golden-fixture | fixture สะอาด | success | T012 | test: `.claude/harness/tests/fixtures/codebase-golden/**`, `.claude/harness/tests/codebase-golden.test.mjs` | — |
|  | ใส่วงจร | failure | T012 |  |  |
|  | ใส่ไฟล์ไม่มีเจ้าของ | failure | T012 |  |  |
| domain-invariants | กฎมีเทสต์ | success | T009 | test: `.claude/harness/tests/domain-declarations.test.mjs` | — |
|  | กฎไม่มีเทสต์ | failure | T009 |  |  |
|  | เทสต์ที่อ้างไม่มีอยู่ | failure | T009 |  |  |
| api-contracts | มี OpenAPI | success | T009 | test: `.claude/harness/tests/domain-declarations.test.mjs` | — |
|  | ไม่มีสัญญา | failure | T009 |  |  |
|  | สัญญาชี้ไฟล์หาย | failure | T009 |  |  |
| reference-implementations | reference สะอาด | success | T010 | test: `.claude/harness/tests/reference-implementations.test.mjs` | — |
|  | reference มีหนี้ | failure | T010 |  |  |
|  | reference หาย | failure | T010 |  |  |
| shared-sdk | เรียกผ่าน SDK | success | T011 | test: `.claude/harness/tests/shared-sdk.test.mjs` | — |
|  | ภายใน SDK | boundary | T011 |  |  |
|  | เรียก driver ตรง | failure | T011 |  |  |
|  | Go import ตรง | failure | T011 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (46).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, configured model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: การสืบค้น

- **ID:** codebase-layer-strength
- **ผลลัพธ์:** ready-for-change
- **สรุป:** ชั้น Codebase ตอนนี้วัดแค่ 'ไม่แย่ลง' ระดับไฟล์ ไม่มี data domain และ module boundary ที่ร่างให้ผู้ใช้อนุญาตทุกทิศรวมถึงวงจร งานวิจัยรองรับว่าโค้ดสุขภาพดีลด defect ~15 เท่าและทำให้ AI แก้ได้ถูกกว่า วงจร dependency เพิ่มการเปลี่ยนแปลงรอบข้าง และ agent พลาดบ่อยที่การเลือกฟังก์ชัน แนะนำทางเลือก A: จัดชั้น codebase ใหม่เป็นลำดับ data domain → architecture → code architecture → code พร้อม floor ที่โกงไม่ได้ และ golden fixture เป็นตัวพิสูจน์ ประโยชน์ต่อความเร็ว/ความถูกของ agent ยังพิสูจน์ล่วงหน้าไม่ได้ ต้องวัดหลังส่งมอบด้วย cloop outcomes (first-proof pass, repair rounds) อย่างน้อย 3 งานต่อฝั่ง
- **เจตนาของ change:** ชั้น Codebase ของ pyramid readiness วัดตามลำดับ data domain → architecture → code architecture → code: โปรเจกต์ประกาศ data domain และข้อมูลที่แต่ละ domain เป็นเจ้าของ, module boundary ต้องมีทิศทางและไม่มีวงจร, ทุกไฟล์ source มี feature เป็นเจ้าของ, วัดความยาวและ cognitive complexity ระดับฟังก์ชัน, dead code และ Type-2 duplication, เกณฑ์ทุกข้อมี floor ที่ตั้งหลวมกว่าไม่ได้, repo นี้ขยายการตรวจไป scripts/ และไฟล์เทสต์ และมี golden fixture repo ที่ใส่ข้อบกพร่องทีละชั้นแล้วคะแนนลดตรงชั้นนั้น
- **State:** .foundation/investigations/codebase-layer-strength.json @ 6a53a83ef39425c644f93f5e97b970f5385b1db84a4da95722e8ebaf48217ba1
- **Sources:** sha256:4b3856ab5cc27e50cf714b2058a7213a6ca276b9aabe60a1ca46e39a3631512e

เป้าหมาย: ชั้น Codebase วัดจากบนลงล่าง: data domain → architecture → code architecture → โค้ดระดับไฟล์/ฟังก์ชัน ด้วยเกณฑ์ที่มีหลักฐานวิจัยรองรับ และโกงด้วยการตั้งค่าหลวมไม่ได้

ผลลัพธ์ที่ต้องการ: ข้อเสนองานเดียว (change) ที่ครอบ 5 ช่องว่างเดิม + data domain + architecture พร้อม repo ตัวอย่างที่รู้คำตอบล่วงหน้าเป็นตัวพิสูจน์

### ขอบเขตและผู้เกี่ยวข้อง

- pyramid readiness codebase criteria
- findings ratchet lanes
- module-boundaries lane
- feature map
- onboard skill
- repository-findings scope
- golden fixture repository
- maintainer
- consumer agent
- consumer project owner

### ความครบของ requirement

| Source | Requirement | สถานะ | Targets | รายละเอียด |
|---|---|---|---|---|
| r1@1 | เกณฑ์ codebase ต้องมีค่าขั้นต่ำ (floor) ที่โปรเจกต์ตั้งหลวมกว่าไม่ได้ ถ้าหลวมกว่า ข้อนั้นเป็น unmet ไม่ใช่ met | behavior / stated / user | requirement: codebase-floors | — |
| r2@1 | วัดระดับฟังก์ชัน (ความยาว, cognitive complexity), วงจร import ระหว่างโมดูล และโค้ดที่ไม่มีใครใช้ | behavior / stated / user | requirement: function-metrics; requirement: directed-architecture; requirement: dead-code | — |
| r3@1 | ทุกไฟล์ source ต้องมี feature เป็นเจ้าของใน feature map | behavior / stated / user | requirement: feature-ownership | — |
| r4@1 | repo นี้ตรวจ scripts/ และไฟล์เทสต์ด้วย หนี้เดิมเข้า baseline | behavior / stated / user | requirement: repository-scope | — |
| r5@1 | หาโค้ดซ้ำแบบ Type-2 (เปลี่ยนชื่อตัวแปร/ค่าคงที่) และมี golden fixture repo ที่ใส่ข้อบกพร่องทีละชั้นแล้วคะแนนต้องลดตรงชั้นนั้น | behavior / stated / user | requirement: type2-duplication; requirement: golden-fixture | — |
| r6@1 | มีแนวคิด data domain: แต่ละ domain เป็นเจ้าของข้อมูล (entity/table/collection/schema) ของตัวเอง โมดูลอื่นเข้าผ่าน API ของ domain นั้นเท่านั้น และตรวจได้ | behavior / stated / user | requirement: data-domains | — |
| r7@1 | architecture ถูกวัดก่อน code architecture: มี module boundary ที่มีทิศทาง (ไม่ใช่ allow ทุกทิศ) และไม่มีวงจรระหว่างโมดูล | behavior / stated / user | requirement: directed-architecture; requirement: ordered-codebase-layer | — |

ลิงก์นี้ตรวจความครบเชิงโครงสร้าง Agent ต้องตรวจความหมายกับต้นทางก่อนเสนออนุมัติ spec

### สาระจากบทสนทนา

- u-scope [user]: ทำครบทั้ง 5 ข้อ; ต้องมี concept ของ data domain ที่ดี มี architecture ที่ดี ตามด้วย code architecture ที่ดี และหา research เพิ่มในการพัฒนา software (answer to question 3e9d8a2d)
- u-design [user]: data domain เพิ่มใน feature map; ทุกภาษาแบบประมาณ + ใช้เครื่องมือถ้ามี; floor ชุดมาตรฐาน (ไฟล์ ≤1000, ฟังก์ชัน ≤80, cognitive ≤15, nesting ≤5, duplication window ≤8, ไม่มีวงจร); บังคับแบบ ratchet เหมือน lane เดิม (answer to question 291faa27)

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | codebase-floors, ordered-codebase-layer |  |  |
| compatibility | covered | codebase-floors, data-domains |  |  |
| non-goals | covered | approximate-languages |  |  |
| input-boundary | covered | codebase-floors, data-domains |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (23); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for codebase-floors, ordered-codebase-layer, data-domains, directed-architecture, feature-ownership, function-metrics, dead-code, type2-duplication, approximate-languages, repository-scope, golden-fixture, domain-invariants, api-contracts, reference-implementations, shared-sdk.

## ภาคผนวก: ประวัติการแก้ไข

- Revision 5 (2026-11-28): Build found that openspec/feature-map.json is generated from docs/feature-map.json by scripts/docs/feature-map.mjs, so the repository's domains, ownership globs, and ignore list must pass through the generator; T013 needs that script and its test in its paths. No behavior or requirement changes.
- Revision 6 (2026-11-28): Prove's default gate found two gaps in the agreed scope: every new test file must be registered in .claude/tests/run-all.sh with a .claude/tests/README.md row, and repository-onboarding.test.mjs counts the codebase criteria a newly onboarded repository meets, which grew with the new lanes. No behavior or requirement changes.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: The data-domains criterion only turns unmet when `facts.featureMap` is truthy with `domains === 0`. In two realistic cases it falls through to `lane("data-domains").evaluate`, which returns met whenever the lane ratchets (data-domains has no floor, and the lane's `scanned` counts source files, not domains). Case 1: the project has no openspec/feature-map.json, so readProjectFeatureMap returns null (pyramid-readiness-command.mjs:111). Case 2: every per-repository row, because repositoryRows passes `featureMap: undefined` (pyramid-readiness-command.mjs:147). In both, data-domains reads met with zero domains declared. That breaks the requirement that no domains means unmet with the onboarding next step, never met, and lets a repository buy the top codebase sublayer. The existing test (data-domains.test.mjs:71) only covers a root map with `domains: []`. Fix: judge from the domain count itself, for example have the data-domains lane report measured/domains, or treat a null or absent featureMap as unmet with DOMAINS_NEXT for this row. Add regressions for a missing map and for a per-repository row. (root/.claude/harness/runtime/quality/pyramid-readiness.mjs:216) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | F2: A domain with no `api` is skipped entirely (`!list(target.api).length`), so any outside import of its internals is never a domain/private-import finding. contractFindings also skips domains without `api`. Dropping `api` from a domain therefore silences both private-import and api-contracts. The requirement bullet says an import of a path inside another domain that is not in `api` is a finding. (root/.claude/harness/runtime/quality/data-domains.mjs:64) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F3: Cycle findings use rule `import-cycle`, not the `import-cycle/<modules>` the requirement names. The ratchet keys on path+rule (findings-ratchet.mjs:337). Breaking one cycle and closing a different one whose first edge sits in the same file leaves the count unchanged, so the new cycle passes the ratchet. (root/.claude/harness/runtime/quality/import-graph.mjs:292) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F4: Every unnamed function (`<anonymous>`) and every function sharing a name in one file collapse into one `function/size/<name>` or `function/cognitive/<name>` rule. The ratchet keeps only the largest value per path+rule, so a new long anonymous callback shorter than an existing one in the same file is not a regression. (root/.claude/harness/runtime/quality/function-metrics.mjs:409) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F5: parseEslintFunctionJson takes the first number anywhere in the message as the value. For a function named with digits, the value is wrong: "Function 'parse2' has a complexity of 16" gives value 2. Take the number after the quoted name, or use the rule-specific message shape. (root/.claude/harness/runtime/quality/function-metrics.mjs:430) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F6: laneThreshold returns Number(declared) without validating it. A non-numeric threshold declared on a command or tool lane, where the built-in lane's own validation never runs, becomes NaN. `NaN > floor.limit` is false, so floorVerdict reports the row met instead of unmet or an error. (root/.claude/harness/runtime/quality/quality-policy.mjs:62) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F7: The import-cycles floor names a `maxCycles` setting that the import-cycles lane never reads, and that is not in the configDigest `later` list. It is a speculative option: declaring it changes only the readiness row, not the lane. (root/.claude/harness/runtime/quality/quality-policy.mjs:51) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | D1: The per-repository regression requested in F1 does not tell the fix apart from the old code. It only checks that the svc codebase layer percent is not 100. The test's laneStates include only the `data-domains` lane, so every other codebase lane (file-size, nesting-depth, module-boundaries, and so on) resolves to `no-lane` and is unmet. The percent stays below 100 even if data-domains reads met, so this test also passes on the pre-fix code. The code fix at pyramid-readiness-command.mjs:148 is correct when read, but no test proves it for repository rows. Fix: assert the data-domains verdict directly, for example by calling pyramidReadiness with `featureMap: undefined, domains: 0`, or by making every other codebase lane ratchet so that only data-domains can keep the percent below 100. (root/.claude/harness/tests/data-domains.test.mjs:94) | minor | ยืนยันการแก้ในรอบ 6 | claude-opus |
| 2 | D2: The count-based gate counts raw `map.domains` entries (pyramid-readiness-command.mjs:113) whether or not they are valid. A placeholder such as `domains: [{}]` makes the count 1, so the row falls through to the lane verdict. That lane ratchets with no findings because the domain has no paths or data, so the row reads met. At root, the feature-map row still catches the validation issues. On a repository row, featureMap is undefined, so feature-map reads unmeasured and nothing catches the empty domain. Count only domains that pass validation (for example ones with an id, paths, and data), or carry the domain issue count into the repository facts. (root/.claude/harness/runtime/quality/pyramid-readiness.mjs:218) | minor | ยืนยันการแก้ในรอบ 6 | claude-opus |
| 3 | R1: Every cycle gets the same rule, plain `import-cycle`, at the first file of its edges. The spec asks for `import-cycle/<modules>`, one finding per cycle. The ratchet keys findings by path and rule (findings-ratchet.mjs:337), and Tarjan grouping merges every cycle that shares a node into one group. Failure case: the baseline has a<->b, and someone adds c with a->c->a. The group becomes {a,b,c}, still one finding, still on a's import. The count stays 1 and the ratchet reports no regression, so a new cycle lands unseen. Fix: put the sorted member list (or a digest of it) in the rule, for example `import-cycle/a,b`. A grown or new cycle then gets a new key. (root/.claude/harness/runtime/quality/import-graph.mjs:292) | major | ยืนยันการแก้ในรอบ 5 | claude-opus |
| 3 | R2: Discovery drafts `python -m vulture .` for the vulture-text lane. Vulture exits 3 when it finds dead code, but quality-runtime.mjs:133 only lets a findings lane exit 0 or 1. So every Python project with vulture installed and at least one dead symbol gets a lane result of `fail`, reason 'provider exited 3', and the vulture report is never read. The knip command passes `--no-exit-code`; the vulture command has no equivalent. Fix: allow exit 3 for vulture-text, for example with a per-adapter list of exit codes that still mean findings, or wrap the command. Add a test that runs the drafted provider with exit 3. (root/.claude/harness/runtime/quality/quality-discovery.mjs:252) | major | ยืนยันการแก้ในรอบ 5 | claude-opus |
| 3 | R3: The requirement says a reference is unclean if it has a finding from any codebase lane, and lists boundary and cycles by name. fileFindings plus the shared checks cover file-size, nesting, markers, function size and complexity, duplication, data-domains, and shared-sdk. They never check module-boundaries or import-cycles, nor dead-code or feature-ownership. Failure case: a reference file that crosses a forbidden module boundary or sits in an import cycle reads clean, and agents are told to copy it. Fix: include moduleBoundaryFindings and importCycleFindings for each reference path, and dead-code and feature-ownership as well to meet 'any lane'. (root/.claude/harness/runtime/quality/reference-implementations.mjs:26) | major | แก้แล้วในรอบ 5 | claude-opus |
| 3 | R4: Any test entry containing `*` or `?` skips the existence check (`!/[*?]/.test(test) && !existsSync(...)`). An invariant declared with `tests: ["test/never-*.test.js"]` matches no file and still produces no finding. That is the 'path does not exist' case the requirement makes a finding, and it is an easy way around a lane meant to be hard to cheat. Fix: expand the glob over the repository's files, for example with sourceFiles and pathMatches, and report `domain/invariant-missing-test` when it matches nothing. (root/.claude/harness/runtime/quality/domain-declarations.mjs:28) | major | ยืนยันการแก้ในรอบ 5 | claude-opus |
| 3 | R5: The resolver only follows a bare specifier through `provider.aliases`. Discovery (codebaseProviders) turns on the built-in dead-code lane for every application profile but never reads tsconfig/jsconfig `paths` into `aliases`, and the onboard guide never mentions them. In a Next.js, Vite, or Nuxt project where code imports `@/lib/x` or `~/lib/x`, the target file is never reached, so dead-code reports `dead/file` for files that are imported. That breaks the dead-code requirement: report only files that nothing imports. Once the baseline is recorded, every new alias-imported file is a new dead/file finding and blocks the ratchet. The same gap hides cycles and private imports that go through aliases. Fix: read compilerOptions.paths and baseUrl from tsconfig/jsconfig in discovery or in the graph, or default common aliases. Add a dead-code test for an alias import. (root/.claude/harness/runtime/quality/import-graph.mjs:147) | major | แก้แล้วในรอบ 5 | claude-opus |
| 3 | m1: Imports are read from unmasked text, so `// import './old'`, block comments, and strings that contain import statements become edges. One commented-out import keeps a dead file 'reached' and can create false cycles. The new maskCode in function-metrics.mjs already blanks comments and strings; reuse it before matching JS, Go, and JVM imports. (root/.claude/harness/runtime/quality/import-graph.mjs:34) | minor | แก้แล้วในรอบ 7 | claude-opus |
| 3 | m2: Functions are keyed by name, and every unnamed callback is named `<anonymous>`. All unnamed functions in a file therefore share one key, `function/size/<anonymous>` (and likewise for cognitive), and the ratchet compares only the largest value. Once a 200-line anonymous handler is in the baseline, new anonymous functions up to 200 lines in that file pass without a regression. Fix: tell them apart, for example `<anonymous>@<ordinal>`, or `<anonymous>` plus the enclosing call's name. (root/.claude/harness/runtime/quality/function-metrics.mjs:409) | minor | แก้แล้วในรอบ 7 | claude-opus |
| 3 | m3: The 'at least half distinct' filter runs after Type-2 normalization. Many real blocks normalize to repeated shapes such as `const I = I.I.I;` or `I.I(I);`, so a copied 8-line block in which 5 lines share a shape is skipped as 'data'. That weakens the Type-2 guarantee. The filter also applies to `clones: 1`, which changes the old Type-1 results that scripts/lint/ratchet.mjs relies on. (root/.claude/harness/runtime/quality/code-health-findings.mjs:234) | minor | แก้แล้วในรอบ 7 | claude-opus |
| 5 | D1: R3 is still open, for two reasons. (a) importCycleFindings puts each cycle on one file only: the first edge after sorting by file and line (import-graph.mjs:315-321). The reference check keeps only findings whose `path` equals the reference's path. So with src/orders/create-order.ts <-> src/orders/helper.ts, a reference to helper.ts reads clean even though it sits in the cycle. The new test passes only because it picks create-order.ts, which sorts first. Fix: check whether the reference is a member of any cycle group, not just the file the finding sits on. (b) Boundary findings reach the check only through `provider.modules` on the reference-implementations lane (findings-ratchet.mjs:326-327). Discovery drafts that lane as a bare builtin (quality-discovery.mjs:259-260). The module-boundaries lane's own `modules`/`allow` are never read, and the onboard guide never tells users to copy `modules` onto this lane. So in a real configured project, a reference that crosses a forbidden boundary still reads clean, which is the exact failure R3 named. The adapter test supplies `modules` by hand, so it does not show the real setup working. Fix: read the repository's module-boundaries provider when running the reference lane, or have discovery and onboarding fill it in. (root/.claude/harness/runtime/quality/reference-implementations.mjs:61) | major | ยืนยันการแก้ในรอบ 6 | claude-opus |
| 5 | D2: R5 is still open for the most common Next.js setup. create-next-app without a src directory writes `"paths": { "@/*": ["./*"] }`. In configAliases, target `./` becomes `posix.normalize(posix.join('.', './'))` = `./`, and stripping the leading `./` leaves ``. The `*` branch then appends a slash, so `aliases['@/'] = '/'`. aliasTarget then turns `@/lib/x` into `posix.join('/', 'lib/x')` = `/lib/x`, an absolute path. firstKnown never matches it, because scanned files are relative (`lib/x.ts`). Every file imported only through `@/` is still reported as `dead/file`, and aliased cycles are still missed. configAliases also ignores `extends`. Nuxt (`extends: ./.nuxt/tsconfig.json`, where `~/*` and `@/*` live) and SvelteKit (`$lib`) are named in R5 and still get no aliases. The one test uses `["src/*"]`, which avoids both cases. Fix: map an empty target to the root (no leading slash), follow `extends` to the file that defines paths, and add tests for `["./*"]` and for an `extends` chain. (root/.claude/harness/runtime/quality/import-graph.mjs:142) | major | ยืนยันการแก้ในรอบ 6 | claude-opus |
| 5 | m1: configAliases strips comments with a regex that treats `/*` inside a JSON string as the start of a block comment. If the config has a real `/* ... */` comment after the paths (Vite's tsconfig.app.json has comments like `/* Bundler mode */`), the match runs from `"@/*"` to that comment's `*/`. The JSON then fails to parse, and the catch silently drops every alias. This repeats R5's symptom without any error. (root/.claude/harness/runtime/quality/import-graph.mjs:131) | minor | แก้แล้วในรอบ 7 | claude-opus |
| 5 | m2: The cycle key comes from the strongly connected group's members, not from its edges. A new cycle among files that are already in one existing group (for example adding b->a when a->b->c->a is in the baseline) keeps the same key and count, so the ratchet sees nothing new. This is acceptable as a group-level guarantee, but it is weaker than the spec's 'one finding per cycle'. (root/.claude/harness/runtime/quality/import-graph.mjs:320) | minor | แก้แล้วในรอบ 7 | claude-opus |
| 5 | m3: The vulture fix is checked only by matching the command string with a regex. No test runs the drafted wrapper with a stub that exits 3 to show the lane result is a report rather than a failure, which R2 asked for. The shell logic is simple, so this is non-blocking. (root/.claude/harness/tests/codebase-discovery.test.mjs:43) | minor | แก้แล้วในรอบ 7 | claude-opus |
| 6 | m1: When the reference lane has its own `modules` (a path the adapter supports, `findings-ratchet.mjs:342`), `importCycleFindings(root, provider, …)` groups cycles by module, so `finding.members` holds module names such as ['billing','orders'], not file paths. `inCycle` compares those names with `row.path` and `dirname(row.path)`, so it never matches. Example: orders and billing import each other, the closing import sorts to `src/billing/a.ts`, and the reference is `src/orders/create-order.ts`. The reference reads clean of the cycle unless a boundary rule happens to forbid one of the two directions. The default setup (bare lane plus the repository's boundary lane) is not affected, because cycles there are per file. Fix: in module mode, map the reference to its module and check that name against `members`. Separately, `members.includes(dirname(row.path))` is meant for Go packages but applies to every language. (root/.claude/harness/runtime/quality/reference-implementations.mjs:73) | minor | แก้แล้วในรอบ 7 | claude-opus |
| 6 | m2: `.replace(/^\.\/?/, "")` runs before the `startsWith("..")` guard and removes the first dot of any path starting with a dot. A target of `../shared/*` becomes `./shared/`, gets past the guard meant to drop paths outside the repository, and resolves to the root-level `shared/`, which is the wrong file. A hidden-folder target like `.storybook/*` becomes `storybook/`. Strip only an exact `./` or `.`, and do it after the `..` check. (root/.claude/harness/runtime/quality/import-graph.mjs:167) | minor | แก้แล้วในรอบ 7 | claude-opus |
| 6 | m3: An exact alias such as `"@config": ["src/config/index.ts"]` maps to the full file path, but `aliasTarget` adds `/index` whenever the rest of the import is empty. The result is `src/config/index.ts/index`, which matches no file. That file is then reported as `dead/file`, and cycles through it are missed. Try the mapped value itself before appending `index`. (root/.claude/harness/runtime/quality/import-graph.mjs:122) | minor | แก้แล้วในรอบ 7 | claude-opus |
