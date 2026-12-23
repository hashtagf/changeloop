---
title: Quality gate ของโปรเจกต์
description: เพิ่ม changed-code CRAP, mutation testing, language profile, baseline และ quality debt ให้ repository เดียวหรือหลายตัว
---

<!-- docs-audience: project-maintainers -->
**ผู้อ่าน:** ผู้ดูแลโปรเจกต์และ agent ที่ได้รับอนุญาตให้ตั้งค่า หากต้องการใช้งานตามปกติ เริ่มที่ [เริ่มใช้งาน](/docs/th/quickstart/)

## ทำไมควรเปิดใช้

test ที่ผ่านไม่ได้บอกว่า code ที่ change แตะนั้นดูแลยากหรือไม่ และ test จะจับ bug จริงได้หรือเปล่า
Quality gate เพิ่มสองการตรวจเฉพาะ code ที่เปลี่ยน: **complexity เทียบกับ coverage** และ
**mutation testing** ซึ่งถามว่า test จะ fail หรือไม่เมื่อจงใจทำ code ให้พัง
ถ้าไม่มี change หนึ่งอาจ "proven" ได้ด้วย test ที่อ่อน

**ควรเปิดเมื่อ** โปรเจกต์มี test suite ที่ใช้งานได้ กำลังจะอนุมัติ change ที่เสี่ยงสูง
(security, data, logic ที่ใช้ร่วมกัน) หรืออยากได้บันทึก quality debt ที่ตรวจสอบได้
ไม่จำเป็นสำหรับ prototype ที่ทิ้งได้

**สิ่งที่คุณจะเห็น:** ตอนแรกไม่มีอะไรบล็อกคุณ Feature นี้เป็น opt-in และเริ่มต้นแบบ
**report-only** agent รัน check และ [receipt](/docs/th/glossary/) แต่ละใบบันทึกผลกับ assurance
ที่ลดลง คุณตัดสินใจเองว่าเมื่อไรจะอนุมัติ baseline และเมื่อไรจะ enforce

Change Loop orchestrate quality tool ที่โปรเจกต์เป็นเจ้าของ โดยไม่สมมติว่า metric เดียวเหมาะกับทุกภาษา
คุณตัดสินใจแค่สองเรื่อง: จะเปิดหรือไม่ และเมื่อไรจะเปลี่ยนจาก report เป็น enforce

```text
discover → preview config → ตรวจ tool → pilot report → อนุมัติ baseline → enforce
```

Quality finding เป็นหลักฐาน ไม่ใช่อำนาจแก้ code หากคะแนนสูงอยู่นอก Change ที่อนุมัติ ให้บันทึกเป็น debt โดยไม่ขยาย task หรือ repository scope

## สำหรับ agent และ integrator: check และ command

ส่วนที่เหลืออธิบายสิ่งที่ gate วัดและ command ที่ใช้รัน change ใดต้องมีหลักฐานคุณภาพ
กำหนดด้วย `quality.changeGate` ใน [`foundation.json`](/docs/th/foundation-config/)
ส่วนแต่ละ repository สร้างหลักฐานอย่างไร กำหนดใน `quality/foundation-quality.json`

## Gate วัดอะไร

**CRAP Score** รวม cyclomatic complexity กับ coverage ระดับ function:

```text
CRAP = complexity² × (1 − coverage/100)³ + complexity
```

Change Loop คำนวณคะแนนใหม่เอง ไม่เชื่อค่าที่ provider ส่งมาโดยตรง ค่าเริ่มต้นกำหนด coverage ของ changed unit code ที่ 80%, integration 70% และ critical journey 50% Function ใหม่ fail เมื่อ CRAP ตั้งแต่ 30 ขึ้นไป Function เดิม fail เมื่อแย่กว่า compatible baseline และ changed complexity เกิน 30 จะ fail เช่นกัน

ระหว่าง Change เกณฑ์ coverage และ complexity ใช้กับฟังก์ชันที่ Change แก้บรรทัดจริงและฟังก์ชันใหม่เท่านั้น ฟังก์ชันเดิมในไฟล์ที่แก้แต่ไม่ได้แตะ ซึ่งต่ำกว่าเกณฑ์อยู่แล้วและไม่แย่ลง จะแสดงใน `cloop quality debt` แทนที่จะทำให้ Change ตก agent จึงไม่ต้องไปเขียนเทสต์ให้โค้ดเก่าที่ไม่ได้แตะ ส่วนฟังก์ชันที่แย่ลงยังตกแม้ไม่ได้แตะ (เช่น เทสต์ถูกลบ) ถ้าใช้ `--full`, sandbox แบบ copy หรืออ่าน diff ไม่ได้ จะตรวจทุกฟังก์ชันของไฟล์ที่แก้

ถือว่าแย่ลงเมื่อคะแนนเพิ่มเกิน `max(1 คะแนน, 10% ของ baseline)` หรือเพิ่มจนข้าม `policy.crap.warning` (20) การแกว่งเล็กน้อยอย่าง 1 → 1.02 จึงไม่ตก ปรับได้ที่ `policy.crap.regressionTolerance` (`{ "points": 1, "percent": 10 }`) ฟังก์ชันที่ชื่อมีเลขบรรทัด (`anonymous@83`) หรือชื่อซ้ำในไฟล์ (`map()`) จะจับคู่กับ baseline ตามลำดับในไฟล์ การย้ายโค้ดจึงไม่ทำให้ตกผิด และเมื่อ CRAP lane ตก ข้อความจะระบุชื่อฟังก์ชัน บรรทัด และเหตุผล

**ตรวจตั้งแต่ตอน Build ไม่ต้องรอ Prove** `cloop quality run --change <id> --touched` รัน findings, CRAP และเทสต์ที่ได้รับผลกับไฟล์ที่แก้ แล้วบันทึกผลไว้ ถ้าสิ่งที่ lane เหล่านั้นอ่านไม่เปลี่ยน Prove จะใช้ผลเดิม (assurance `reused`, 0 ms) ไม่รันซ้ำ ถ้าตกหลายด่าน ข้อความจะเรียงตามลำดับการพึ่งพา ให้ agent แก้ที่ต้นเหตุก่อน

**ด่านที่แพงรันครั้งเดียว ไม่ต้องรันทุกรอบ** ใส่ `"schedule": "land"` ให้ด่านที่ช้า (mutation หรือ integration ที่ยาว) แล้ว Prove จะเลื่อนด่านนี้ไป ด่านก่อน Land จะรันครั้งเดียวบนเนื้อหาที่ผ่าน Prove แล้ว ก่อน apply อะไร ส่วนด่าน CRAP ใส่ `"after": "test"` พร้อมคำสั่ง `"standalone"` แล้วจะอ่าน coverage ที่ด่าน test เพิ่งเขียนไว้ ไม่ต้องรันเทสต์ซ้ำ ถ้ารอบนั้นด่าน test ไม่ได้รัน คำสั่ง standalone จะเก็บ coverage เอง `cloop quality doctor` แนะนำทั้งสองอย่างจากเวลาที่บันทึกไว้ของแต่ละด่าน

**รอบซ่อมข้ามสิ่งที่ผลไม่เปลี่ยน** ภายใน change ด่านที่ประกาศ `paths` จะใช้ผลเดิม (assurance `reused`) ตราบที่ไฟล์ที่ด่านอ่าน baseline และ policy ยังเหมือนเดิม จึงต้องระบุทุกไฟล์ที่ด่านนั้นอ่าน ด่านที่เฉลี่ย 60 วินาทีขึ้นไปจะรันท้ายสุด ถ้าด่านที่เร็วกว่าทำให้รอบนั้นหยุดแล้ว ด่านหนักจะรอหลังซ่อม และรายงานว่ายังไม่ได้รัน ไม่ใช่ผ่าน `cloop quality doctor` จะบอกชื่อด่านช้าที่ไม่มี `paths`

**ชั้นสถาปัตยกรรม** `module-boundaries` อ่าน import ของ JavaScript/TypeScript, Go, Python, JVM, PHP และ Ruby เพิ่ม `layers: { template: "hexagonal" | "clean" | "layered", module: "<glob>/*" }` แล้วทุกโมดูลจะ import ได้เฉพาะทิศเข้าหาแกน (hexagonal คือ domain ← port ← application ← adapter) ทุก finding บอกวิธีแก้ `forbidden` กันชั้นในไม่ให้ใช้ package ที่ระบุ และ onboard เสนอแม่แบบให้เมื่อโครงโฟลเดอร์ตรงอยู่แล้ว

**Risk level L1–L5 (แนวทาง ไม่บังคับ)** ตาราง `## Risk levels` ใน `REVIEW.md` (Level | ระดับ | นิยาม | Paths | Approval | Controls) ให้ level กับแต่ละ change เป็นค่าที่สูงกว่าระหว่าง level ของ path กับ impact ใน draft หน้าอนุมัติแสดง level พร้อมบอกว่า control ของ level นั้นข้อไหนมีแล้วหรือยังขาด ไม่มีอะไรหยุดงานเพราะ level

**requirement ครบแม้ไม่มี PRD** template PRD และ UX/UI ถูกใช้เป็น checklist เมื่อ work type, risk signal, impact, path ที่เป็น UI หรือ level ของ draft บ่งว่าต้องมี KPI, business rules, state model, permission matrix, ข้อความ error, สถานะหน้าจอ, microcopy หรือ flow แล้ว draft ยังไม่มี `change start` จะบอกรายการที่ขาดพร้อม JSON ให้ copy และหน้าอนุมัติแสดงเหมือนกัน ไม่ block งาน

**Automated mutation** ตรวจว่า test ปกติแยกแยะการเปลี่ยน code เล็ก ๆ ได้หรือไม่ เฉพาะ killed mutant ที่นับว่าผ่าน ส่วน survived, no-coverage, timeout, compile error, runtime error และ unavailable ไม่นับเป็น kill ระบบไม่สมมติว่า skipped mutant คือ equivalent การ suppress equivalent ต้องมีเหตุผลชัดเจนหรือ exception แคบที่ได้รับอนุมัติ

**Semantic mutation** ใช้ fault ที่ตรง domain เช่น ลบ tenant filter, ข้าม transaction, ไม่จัดการ returned error หรือทำ keyboard focus พัง โดยมี kill-rate threshold แยกจาก automated mutation รวม

## เริ่มอย่างปลอดภัย

Discovery อ่าน manifest กับชื่อไฟล์ แต่ไม่รัน command ของโปรเจกต์:

```bash
cloop quality discover
cloop quality init
cloop quality init --write --ci github
cloop quality doctor
```

`quality init` เป็น preview จนกว่าจะใส่ `--write` และจะสร้าง `quality/foundation-quality.json` เมื่อใช้ `--ci github` จะติดตั้ง:

- workflow changed-code แบบ reusable/manual;
- nightly inventory แบบสี่ shard; และ
- release workflow ที่ enforce full inventory

สำหรับ JavaScript/TypeScript การ discovery รองรับ package script ที่ project เป็นเจ้าของทั้ง `foundation:quality:crap` และ alias `quality:crap` โดย command ต้องสร้าง `foundation-crap-v1` ที่ `.foundation/quality/crap.json` หากไม่มี script หรือ provider ที่ตั้งค่าไว้ CRAP จะมีสถานะว่ายังไม่ได้วัด

Reusable workflow ไม่ได้มี `pull_request` trigger ในตัว ต้องเรียกจาก PR workflow เดิมของ repository และส่ง Change ID เข้าไป เพิ่มขั้น setup runtime/tool ของแต่ละภาษาก่อน `quality doctor` เพราะ Change Loop ไม่ติดตั้ง runtime หรือ quality tool ให้

รัน pilot ใน isolated workspace ของ Change:

```bash
cloop quality run --change <change-id>
cloop quality report
cloop quality run --change <change-id> --enforce
```

เมื่อ commit quality config แล้ว evidence bootstrap สามารถต่อ enforced run เป็น provider `static-analysis` Receipt จะบันทึก aggregate assurance และเก็บ per-repository report ไว้ใน command log

## Onboard โดยไม่ติดตั้ง

repo ที่ยังไม่เคยรัน `cloop init` ก็ onboard ได้ ใน repo นั้น `cloop quality discover|init|doctor|run|report|readiness|baseline` และ `cloop features` ใช้ runtime ของ CLI เองกับ Git top level โดยเขียนแค่ `quality/`, `openspec/feature-map.json` และ guide ที่คุณยืนยัน กับสถานะการรันใต้ `.foundation/` ซึ่ง ignore ตัวเอง ไม่ติดตั้งอะไรใต้ `.claude/` และไม่แตะ `.gitignore` คำสั่งอื่นยังขอให้ `cloop init` ก่อน ระหว่างนั้นไม่มีอะไรบังคับ lane ตอนทำ change ให้รัน `cloop quality run --enforce` ใน CI เมื่อ `cloop init` ภายหลังจะใช้ไฟล์ชุดเดิมต่อ ถ้าอยากให้ agent มี skill `onboard` โดยไม่ติดตั้ง ให้ link ตัวที่มากับ Homebrew: `ln -s "$(brew --prefix)/opt/cloop/libexec/.claude/skills/onboard" ~/.claude/skills/onboard`

## โปรเจกต์พร้อมแค่ไหน

`cloop quality readiness --pretty` ให้คะแนนโปรเจกต์ตาม pyramid โดยเริ่มจากชั้นที่แข็งที่สุด: **ตัวโค้ด** ซึ่งวัดจากบนลงล่าง 4 ขั้น: data domain (แต่ละ domain เป็นเจ้าของข้อมูลของตัวเอง กฎธุรกิจมีเทสต์ และ API มีสัญญา), สถาปัตยกรรม (ขอบเขตโมดูลมีทิศทาง ไม่มี import วนกัน ไม่มีโค้ดที่ข้าม SDK กลาง), สถาปัตยกรรมของโค้ด (ทุกไฟล์อยู่ใน feature map ไม่มีไฟล์ที่ไม่มีใครใช้ ไม่มีโค้ดซ้ำรวมถึงที่ copy แล้วเปลี่ยนชื่อ และไฟล์ตัวอย่างอ้างอิงสะอาด) และตัวโค้ด (ความยาวไฟล์และฟังก์ชัน, cognitive complexity, การซ้อน); ทุก lane ของชั้นนี้มีเกณฑ์ขั้นต่ำ (ไฟล์ 1000 บรรทัด, ฟังก์ชัน 80 บรรทัด, cognitive complexity 15, ซ้อน 5 ชั้น, ช่วงตรวจโค้ดซ้ำ 8 บรรทัด, ไม่มีวงจร) lane ที่ตั้งหลวมกว่าเกณฑ์จะไม่นับ, **ตัวตรวจอัตโนมัติ** (lint, type, คอมเมนต์แก้ขัด, formatting, ตัวสแกน secret ในตัว, dependency ที่มีช่องโหว่, security finding และ API ที่เปลี่ยนจน client พัง; secret ที่อยู่ในโค้ดทำให้ชั้นนี้ไม่ถึง 100% จนกว่าจะลบ), **เทสต์** (มีเทสต์, critical journey ทุกตัวใน feature map มีเทสต์ end-to-end, test environment ที่เปิดซ้ำได้, property test ของ invariant ใน domain, CRAP หรือ coverage, mutation), **เอกสาร** (agent guide ไม่เกิน 200 บรรทัดที่คำสั่งและลิงก์ใช้ได้, ทุก data domain มีชื่อและคำอธิบาย, decision record, SECURITY.md, runbook สำหรับระบบที่ deploy, กฎใน `quality/rule-enforcement.json` มีตัวตรวจจริง และทุกประโยค must/never/always ใน `CLAUDE.md`/`AGENTS.md` มีแถวใน registry) และ **คนรีวิว** (ตาราง Risk levels ใน REVIEW.md ที่ระบุ path เสี่ยงและการอนุมัติของแต่ละระดับ พร้อมผู้อนุมัติและแผน rollback ของพื้นที่ critical; และเมื่อมี change ที่ archived แล้วอย่างน้อยสามตัว change ส่วนใหญ่ผ่าน proof รอบแรกและบั๊กหลุดน้อย) และ **วงจรเรียนรู้** (ทุกบทเรียนใน `openspec/lessons.md` ระบุตัวตรวจที่มีอยู่จริง, บทเรียนที่เกิดซ้ำมีตัวตรวจ, incident ที่ปิดแล้วทุกตัวระบุเทสต์ regression ที่มีอยู่จริง, และงานที่ต้องแก้หลัง review น้อยลงตามเวลา) แต่ละ lane นับสองครั้ง: ครั้งแรกคือหยุดไม่ให้เพิ่ม ครั้งที่สองคือเคลียร์ของเดิมหมด สิ่งที่ยังวัดไม่ได้จะแสดงว่ายังไม่วัด ไม่นับเป็นศูนย์หรือผ่าน `cloop doctor` แสดงเปอร์เซ็นต์เดียวกันพร้อมขั้นต่อไปของชั้นที่อ่อนที่สุด และ skill `onboard` ร่างส่วนที่ขาดให้ ทุกแถวจะบอกด้วยภาษาธรรมดาด้วยว่าช่วยงานอย่างไร ถ้าโปรเจกต์ยังไม่มี quality config จะเหลือขั้นตอนเดียวคือเรียก skill `onboard` agent จะตั้งค่าตัวตรวจทั้งหมดให้ และขอให้คุณยืนยันแค่ baseline กับร่างที่เสนอ test lane นับผ่านเฉพาะตอนที่รันล่าสุดผ่าน จบภายใน 2 นาที และโค้ดเดิมให้ผลเหมือนเดิมทุกครั้ง และโปรเจกต์ควรมีวิธี verify ของจริง (skill verify, ชุดเทส e2e หรือ smoke) ให้ agent รันของจริงได้ ถ้าขาดข้อใดข้อหนึ่งในนี้ ระบบจะแนะนำให้ทำก่อน lint หรือ static check อื่น readiness บอกได้แค่ว่ามีตัวตรวจครบ ไม่ได้บอกว่างานดีขึ้น ส่วน `cloop outcomes` จะเปรียบเทียบ change ที่ archive แล้วก่อนและหลัง onboard (ผ่าน proof รอบแรก, จำนวนรอบแก้, การตัดสินใจของคุณ, เวลาทำงาน, ค่าใช้จ่าย, bug ที่หลุด) และรายงานความต่างเมื่อแต่ละฝั่งมีอย่างน้อยสาม change แล้วเท่านั้น พร้อมบอกสาเหตุที่ proof รอบแรกไม่ผ่านของแต่ละงาน และตัวตรวจที่รันแค่ฝั่งเดียว พร้อมอัตราผ่านที่นับเฉพาะตัวตรวจที่รันทั้งสองฝั่ง ถ้า test lane ประกาศคำสั่ง `affected` ทุกรอบ Prove จะรันเฉพาะเทสต์ที่ได้รับผลจากไฟล์ที่แก้ และรันชุดเต็มครั้งเดียวก่อน Land รอบแก้งานจึงสั้น และไม่มีงานไหน Land โดยไม่ผ่านชุดเต็ม ถ้ามีหลาย repo ให้ onboard ทีละไม่กี่ตัว: skill `onboard` อ่านรายการ `candidates` ที่จัดอันดับแล้วจาก `cloop quality readiness` (repo ที่มีงานผ่านมาก่อน ตามด้วยส่วนที่อ่อนไหวอย่าง auth หรือ payment แล้วจึงเป็น repo ที่มีเครื่องมือ lint หรือ type อยู่แล้ว) ถามคุณว่าจะ onboard ตัวไหน แล้วรัน `cloop quality init --write --repo <id>,...` repo ที่ยังไม่ onboard จะแสดงว่ายังไม่ onboard แทนที่จะทำให้ change ไม่ผ่าน readiness แสดงคะแนนแต่ละ repo ที่ onboard แล้ว พร้อมเกณฑ์ UI ที่อ่านจากไฟล์ของ repo นั้นเอง และ `cloop outcomes` เทียบผลก่อน/หลังของแต่ละ repo ตามวันที่ onboard ของ repo นั้น Change Loop ให้คะแนน repo ตัวเองด้วยเกณฑ์เดียวกัน โปรเจกต์ที่มีหน้าจอจะได้เกณฑ์ UI เพิ่ม 5 ข้อ: design token (ตัวโค้ด; ผ่านเมื่อไม่มี stylesheet ไหนเขียนค่าสีตรงๆ นอก token), lint ด้าน accessibility (ตัวตรวจอัตโนมัติ), ตรวจหน้าจอจริงในเบราว์เซอร์และตรวจ accessibility บนหน้าจอจริง (เทสต์), และ `DESIGN.md` ไฟล์เดียว (เอกสาร) โปรเจกต์ที่ไม่มีหน้าจอจะไม่เห็นเกณฑ์เหล่านี้

## Language profile

| Surface | Profile | Control ที่เหมาะสม |
|---|---|---|
| JavaScript / TypeScript | `application-js-ts` | test, static, Istanbul + complexity, automated/semantic mutation |
| Go | `application-go` | `go test`, `go vet`, gocyclo + cover, mutation, compatibility, resilience |
| Python | `application-python` | pytest, static, Radon + coverage.py, mutation |
| PHP | `application-php` | Composer/PHPUnit, Clover, mutation |
| Bash | `script-bash` | test, ShellCheck/static, state identity, semantic fault |
| SQL | `database-sql` | isolated integration, compatibility, migration, performance, semantic fault |
| MongoDB | `database-mongodb` | isolated data fixture และ schema/query/migration fault |
| HTML | `web-markup` | validation, browser, accessibility evidence |
| CSS / Sass | `web-style` | lint/build, browser, accessibility, responsive evidence |

Change Loop ตั้งใจ **ไม่สร้าง CRAP ปลอม** ให้ Bash, SQL, MongoDB, HTML, CSS หรือ Sass และสถานะ unsupported, unavailable หรือ unmapped จะไม่กลายเป็นศูนย์หรือ pass

**Findings ratchet** ครอบคลุม lint, type-check, ขนาดไฟล์, ขอบเขตโมดูล, คอมเมนต์แก้ขัด, โค้ดที่ copy ซ้ำ และความลึกของการซ้อนโค้ด ระบบบันทึก finding ต่อไฟล์และต่อกฎ finding ที่มีอยู่เดิมกลายเป็น baseline ที่ลดได้อย่างเดียว finding ใหม่, ไฟล์ที่ติดตามอยู่แล้วโตขึ้น หรือไฟล์ใหม่ที่ยาวเกิน `policy.findings.fileSizeCeiling` (ค่าเริ่มต้น 1000 บรรทัด) จะ fail ก่อนมี baseline lane จะผ่านแบบ reduced assurance และบอกให้รัน `cloop quality baseline --write` การเปิด ratchet จึงไม่ทำให้ finding เดิมทั้งหมด fail พร้อมกัน ขอบเขตโมดูลประกาศว่าโฟลเดอร์ไหน import โฟลเดอร์ไหนได้ import แบบ relative ระหว่างโมดูลที่ `allow` ไม่ได้ระบุจะเป็น finding พร้อมข้อความบอกว่าโค้ดที่ใช้ร่วมกันควรย้ายไปไว้ที่ไหน:

```json
"module-boundaries": {
  "kind": "builtin", "adapter": "module-boundaries", "isolation": "read-only",
  "modules": [
    { "name": "ui", "paths": ["src/ui/**"] },
    { "name": "data", "paths": ["src/data/**"] },
    { "name": "shared", "paths": ["src/shared/**"] }
  ],
  "allow": { "ui": ["data", "shared"], "data": ["shared"] }
}
```

`workaround-comments` บันทึกคอมเมนต์ทุกบรรทัดที่มี `TODO`, `FIXME`, `HACK` หรือ `XXX` ตัวพิมพ์ใหญ่ (หรือคำว่า workaround) และ `duplication` บันทึกทุกช่วงโค้ดอย่างน้อย 8 บรรทัดที่มีเนื้อหา (`window`) ซึ่ง copy มาจากโค้ดก่อนหน้า และ `nesting-depth` บันทึกไฟล์ที่บรรทัดลึกสุดซ้อนเกิน 5 ชั้น (`maxDepth`; สแกนรายบรรทัดแบบหยาบ ไม่ใช่ parser) ทั้งหมดไม่ต้องใช้เครื่องมือของโปรเจกต์ และของที่มีอยู่เดิมเข้า baseline ได้

Discovery เพิ่ม `file-size`, `workaround-comments`, `duplication` และ `nesting-depth` ให้ทุก application profile เพิ่ม `type-check` (`tsc --noEmit`) เมื่อโปรเจกต์มี TypeScript และ `tsconfig.json` และเพิ่ม `lint` (`eslint -f json`) เมื่อมี ESLint สำหรับ Go จะเพิ่ม `type-check` ผ่าน `go vet` และเพิ่ม `lint` (golangci-lint JSON) เมื่อมีไฟล์ config `.golangci.*` สำหรับ Python จะเพิ่ม `pytest`, `ruff` และ `mypy` ก็ต่อเมื่อโปรเจกต์ประกาศไว้ในไฟล์ config, section ของ config หรือ dependency เท่านั้น สคริปต์ที่วางไว้ลอยๆ จะไม่ถูกนับเป็น test lane คำสั่ง Python จะใช้ `python` หรือใช้ `python3` ถ้าเครื่องมีแค่ตัวนั้น และเขียน bytecode ไว้ใต้ `.foundation/` การรันจึงไม่ทำให้ `git status` เปลี่ยน สำหรับ JavaScript และ TypeScript นั้น discovery จะร่าง `proposals.module-boundaries` จาก import จริงของโปรเจกต์ด้วย รวมถึง path alias อย่าง `~/` หรือ `@/` จาก `paths` ใน tsconfig (ถ้าไม่มี จะเดาจากโครงสร้างโปรเจกต์แล้วให้คุณยืนยัน) และ component ของ Vue, Svelte หรือ Astro: แต่ละโฟลเดอร์ใต้ source root นับเป็นหนึ่งโมดูล (ไม่นับเทสต์และโฟลเดอร์ซ่อน) ทิศทาง import ที่โค้ดมีอยู่แล้วทั้งหมดได้รับอนุญาต lane จึงเริ่มต้นแบบไม่มี finding และจะ fail เฉพาะทิศทางใหม่ ส่วน import ที่วนเป็นวงจะถูกแสดงเป็นรายการให้คุณตัดสินใจ `quality init` ไม่เขียนร่างนี้ลงไฟล์ skill `onboard` จะเพิ่มให้หลังจากคุณตกลงแล้ว exit code 1 ของเครื่องมือเหล่านี้คือการรายงาน finding ตัวที่ตัดสิน lane คือ ratchet ไม่ใช่ exit code

## Provider และ built-in normalizer

โปรเจกต์เป็นเจ้าของทุก command และ tool version ที่ pin ไว้ Provider แบบ `command` ส่ง Change Loop protocol ผ่าน stdout หรือ output file ส่วน `builtin` รัน command ของโปรเจกต์แล้ว normalize native report ด้วย adapter เหล่านี้:

- `javascript-istanbul`
- `go-complexity-cover`
- `python-radon-coverage`
- `php-clover`
- `canonical-functions`
- `generic-mutation-json`
- `eslint-json`, `tsc-text`, `ruff-json`, `mypy-text`, `golangci-json`, `go-vet-text`, `file-size`, `module-boundaries`, `workaround-comments`, `duplication`, `nesting-depth` และ `generic-findings-json` (`foundation-findings-v1`) สำหรับ findings ratchet ถ้าใส่ input path เป็น `-` จะอ่านจาก stdout ของ command

CRAP และ mutation report ผูกกับ repository ID, commit, workspace digest, language, tool version, adapter version และ configuration digest Report จาก workspace อื่นหรือ tool config ที่ไม่ตรงจึงใช้เป็น baseline ของรอบปัจจุบันไม่ได้เงียบ ๆ

## Baseline, debt และ exception

ตรวจ pilot finding ก่อนสร้าง baseline:

```bash
cloop quality baseline
cloop quality baseline --write \
  --decision-ref ADR-42 --reason "approved pilot baseline"
```

Baseline แยก version ตาม repository และ capability การเปรียบเทียบ mutation จะ scope baseline ให้ตรง affected path ปัจจุบัน จึงไม่เอา mutant set จาก Change เก่ามาเทียบกับ Change ที่ไม่เกี่ยวกัน

สร้าง full inventory และ debt โดยไม่ขยาย Change ปัจจุบัน:

```bash
cloop quality run --full
cloop quality debt
```

Inventory ใหญ่แบ่งด้วย `--shard-index <เริ่มจากศูนย์>` และ `--shard-count <n>` Lane ถูกเลือกแบบ deterministic และ failed repository จะไม่ถูกค่าเฉลี่ยกลบ

Exception ต้องระบุ function หรือ mutant เดียว ห้าม glob และต้องมี owner, approver, risk, compensating evidence, tracking issue กับวันหมดอายุไม่เกิน 90 วัน

## ความปลอดภัยและ rollout

- Mutation ใช้ tool isolation หรือ Change sandbox; provider แบบ `harness-sandbox` ที่ไม่มี `--change` จะ unavailable
- Change Loop เปรียบเทียบ Git status ก่อนและหลัง provider หากคืน workspace ไม่เหมือนเดิม lane จะ fail
- SQL/MongoDB provider ต้องใช้ database แยกต่อ run ห้ามใช้ shared หรือ production database
- Repository ที่ถูกเลือกแต่ไม่มี quality config จะ fail closed
- Capability ที่ขาดจะลด assurance และยังแสดงอยู่ แม้ policy อนุญาต compensating evidence

คง `policy.mode` เป็น `report` อย่างน้อยสามรอบที่เป็นตัวแทน ตรวจ function/path mapping กับ false positive อนุมัติ baseline เริ่มต้น แล้วค่อยเปิด enforcement ใน PR caller ให้ nightly ดูแล full debt inventory และ release ดูแล full enforced gate
