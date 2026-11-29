# Engineering playbook (ภาษาไทย)

quality pyramid (ตามแนวคิดของ Lauren Tan) ในรูปงานที่ทีมทำได้จริง ลงทุนกับชั้นล่างให้มากที่สุด
ยิ่งโค้ดและระบบตรวจบังคับได้มาก ก็ยิ่งไม่ต้องพึ่งให้ agent ทำตามคำสั่ง หรือให้คนมาจับผิดตอน review
`cloop quality readiness --pretty` ให้คะแนนทีละชั้น แต่ละแถวด้านล่างคือเกณฑ์ใน readiness
ฉบับอังกฤษ: `engineering-playbook.md`

หลักการ: ทุกข้อผิดพลาดต้องทำให้ระบบแข็งแรงขึ้น ถามว่าจะกันบั๊กประเภทนี้ในอนาคตอย่างไร ไม่ใช่แค่จะแก้บั๊กนี้อย่างไร

## 1. Codebase: ทำให้เขียนผิดได้ยาก

- **What**: data domain ที่ข้อมูลแต่ละชุดมีเจ้าของเดียว, ขอบเขตโมดูลที่มีทิศทางและไม่ import วนกัน,
  SDK กลางสำหรับ logic สำคัญ (payment ที่บังคับ idempotency key, UI component library),
  feature map ที่ครอบทุกไฟล์, ตัวอย่างอ้างอิง (reference implementation), ฟังก์ชันสั้นและไม่ซับซ้อน
- **Why**: โค้ดคุณภาพต่ำมี defect ราว 15 เท่า และใช้เวลาแก้มากกว่า 124% (Tornhill และ Borg 2022);
  โมเดลส่วนใหญ่แก้โค้ดที่สุขภาพไม่ดีแล้วพังบ่อยกว่า (Borg และคณะ 2026);
  ไฟล์ในและรอบวงจร import ถูกแก้บ่อยกว่า (Oyetoyan และคณะ 2015);
  agent มักเจอไฟล์ถูกแต่เลือกฟังก์ชันผิด (RepoNav 2026)
- **How**: ประกาศ `domains` และ `sdks` ใน `openspec/feature-map.json` (`../references/codebase-guide.md`),
  เปิด lane ของชั้น codebase, บันทึก finding วันนี้เป็น baseline, ค่อยลดหนี้ผ่านงานปกติ
- **Output**: feature map ที่มี domain, invariant, contract, reference และ SDK;
  `quality/foundation-quality.json` ที่มี lane ของชั้น codebase พร้อม baseline
- **Done when**: ทุก domain เป็นเจ้าของข้อมูลของตัวเอง ระบุสัญญา API และตัวอย่างอ้างอิงที่สะอาด;
  ทุก invariant มีเทสต์; ขอบเขตโมดูลมีทิศทางและไม่มีวงจร; ไม่มี lane ที่ตั้งหลวมกว่า floor;
  ไม่มีงานไหนเพิ่ม finding
- **แถวใน readiness**: data-domains, domain-invariants, api-contracts, module-boundaries,
  import-cycles, shared-sdk, feature-map, feature-ownership, dead-code, duplication,
  reference-implementations, ui-tokens, file-size, function-size, cognitive-complexity, nesting-depth
- **Owner**: Tech Lead และ Senior Developer

## 2. Static analysis: จับข้อผิดพลาดอัตโนมัติ

- **What**: formatting, type check, lint และ architecture check ที่รันได้โดยไม่ต้องเปิดแอป
  ข้อความแจ้งต้องบอกทั้งเหตุผลและวิธีแก้
- **Why**: ตัวตรวจที่ agent รันเองได้ แทนการให้ reviewer พูดกฎเดิมซ้ำ
- **How**: หนึ่ง lane ต่อเครื่องมือใน quality config; `cloop quality run` เป็นคำสั่งเดียวทั้งคนและ agent
- **ครอบคลุม**: formatting, secret scan (มีในตัว), ช่องโหว่ใน dependency (npm audit, osv-scanner,
  govulncheck, pip-audit), security pattern (semgrep, gosec, bandit), API ที่เปลี่ยนจน client พัง (oasdiff)
- **Output**: `quality/foundation-quality.json` ที่มี lane ของชั้น static พร้อม baseline
- **Done when**: ทุก lane ของชั้น static ratchet และไม่มี finding ค้าง ไม่มี secret อยู่ในโค้ด
- **แถวใน readiness**: lint, type-check, workaround-comments, formatting, secret-scan,
  dependency-vulnerabilities, security-scan, api-compatibility, ui-a11y-lint
- **Owner**: Tech Lead, Developer และ DevOps

## 3. Verification: พิสูจน์ว่าทำงานจริง

- **What**: test lane ที่เร็วและผลคงที่, verify route ที่เปิดแอปจริง, coverage หรือ CRAP,
  mutation testing, การตรวจ UI ที่ render จริง
- **Why**: การรันเทสต์ช่วย agent มากกว่าการตรวจแบบอื่น; Prove เก็บหลักฐานแทนคำว่า "เสร็จแล้ว"
- **How**: ระบุ critical journey ใน feature map (`features[].journey: { critical, preconditions, outcomes, e2e }`),
  เพิ่ม test environment (docker-compose.test.yml, testcontainers หรือ script test:env) พร้อมข้อมูลทดสอบ,
  และทดสอบ invariant ของแต่ละ domain ด้วย property library (fast-check, hypothesis, rapid, jqwik, proptest)
- **Output**: journey ใน feature map, เทสต์ end-to-end, test environment และ property test ที่ invariant อ้างถึง
- **Done when**: ทุก acceptance criterion มีวิธีตรวจ ทุก critical journey มีเทสต์ end-to-end
  เปิด environment ได้เอง และ Prove ถึง `proven` พร้อม receipt
- **แถวใน readiness**: tests, tests-fast, tests-stable, verify, critical-journeys, test-environment,
  invariant-properties, coverage, mutation, ui-rendered, ui-accessibility
- **Owner**: Tester, Developer, PM และ DevOps

## 4. Prose: สอนสิ่งที่โค้ดบังคับไม่ได้

- **What**: agent guide ที่เป็นแผนที่ ไม่ใช่คู่มือทุกอย่าง; ทุกกฎในนั้นระบุตัวตรวจที่บังคับ หรือเหตุผลที่ตรวจไม่ได้
- **How**: CLAUDE.md/AGENTS.md ไม่เกิน 200 บรรทัด คำสั่งและลิงก์ใช้ได้จริง; ทุก domain ใน feature map มีชื่อและคำอธิบาย;
  บันทึกการตัดสินใจที่ย้อนยากใน docs/adr (หรือ durable decision); เขียน SECURITY.md; มี docs/runbooks สำหรับระบบที่ deploy
- **Output**: agent guide สั้น, ภาษาโดเมน, decision record, SECURITY.md และ runbook
- **Done when**: ไม่มีกฎที่เป็นแค่ข้อความ rule registry ไม่มี issue และเอกสารที่ agent ต้องใช้มีครบและเป็นปัจจุบัน
- **แถวใน readiness**: lessons, guide-rules, guide-map, domain-language, decision-records, security-guide, runbooks, ui-design-doc
- **Owner**: PM, Tech Lead และ Domain Expert

## 5. Human review: ใช้คนกับเรื่องที่สำคัญ

- **What**: คนตัดสินเรื่อง outcome, สถาปัตยกรรม, ความเสี่ยง และ trade-off; Land เป็นด่านเดียวที่ต้องรอคน
- **How**: ตาราง "Risk levels" ใน REVIEW.md (Level | Paths | Approval): low (เอกสาร, UI เล็ก) ผ่านด้วยตัวตรวจและ AI review;
  medium (feature, API) เพิ่ม developer; high (payment, permission, migration) เพิ่ม Tech Lead และ Tester;
  critical (ledger, auth core, production infrastructure) ระบุผู้อนุมัติและแผน rollback
- **Output**: REVIEW.md ที่มีระดับความเสี่ยง และ CODEOWNERS สำหรับ path ที่ critical
- **Done when**: ทุกพื้นที่เสี่ยงมีระดับและการอนุมัติ พื้นที่ critical มีเจ้าของและ rollback งานส่วนใหญ่ผ่าน proof รอบแรก และ bug หลุดน้อย
- **แถวใน readiness**: risk-levels, review-policy, critical-approval, incident-regressions, first-proof-pass, escaped-defects
- **Owner**: Tech Lead, PM, Security และผู้รับผิดชอบระบบ

## 6. Feedback loop: ทุกข้อผิดพลาดกลายเป็น guardrail

- **What**: บทเรียนที่เกิดซ้ำกลายเป็นตัวตรวจ; incident ที่ปิดแล้วระบุ regression test;
  ผล review ที่ซ้ำกลายเป็นกฎ
- **How**: หลังแก้ทุกครั้งถามว่าจะกันบั๊กประเภทนี้อย่างไร; เขียนบทเรียนใน openspec/lessons.md พร้อมตัวตรวจที่บังคับ;
  `cloop lessons --pretty` ร่างตัวตรวจให้แต่ละ finding ที่เกิดซ้ำ
- **Output**: openspec/lessons.md ที่มีคอลัมน์ Enforced by ทุกบทเรียน และ incident ที่ระบุ regression test
- **Done when**: ทุกบทเรียนและ incident ระบุตัวตรวจที่มีอยู่จริง และงานที่ต้องแก้หลัง review น้อยลงตามเวลา
- **แถวใน readiness** (ชั้น 6): lessons, incident-regressions, lesson-enforcement, repeat-mistakes
- **Owner**: ทุกคน; Tech Lead ดูแลบทเรียนให้เป็นปัจจุบัน

## บทบาท

| บทบาท | รับผิดชอบ | ชั้น |
|---|---|---|
| Tech Lead | สถาปัตยกรรม, guardrail, การตัดสินใจทางเทคนิค | 1, 2, 5 |
| Developer | implementation, refactoring, automated test | 1, 2, 3 |
| Tester | กลยุทธ์การตรวจ, scenario, หลักฐาน | 2, 3 |
| PM | outcome, acceptance criteria, business rule | 3, 4, 5 |
| UX/UI | design system, visual verification | 1, 3, 5 |
| DevOps | CI, test environment, security gate | 2, 3 |
