# Design

## สมมติฐาน

- checkout ที่ไม่มี .foundation ไม่มีประวัติ lessons/test lane จึง unmeasured

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | repo นี้: scorecard บอก verification 100%, feedback 75%, static 88% แต่ cloop quality readiness บอก 80%, 50%, 86%; review แสดง '70% first-proof pass (target 70%)' ทั้งที่ค่า 0.699 |
| สาเหตุที่แท้จริง | scorecard ตั้งค่า coverage ratcheting จากไฟล์ baseline, ไม่อ่านประวัติ test lane, ใช้แถวใน lessons.md แทนบทเรียนที่เกิดซ้ำจาก store; readiness ตัด api-compatibility เป็น not-applicable แม้มี lane ประกาศไว้; ร้อยละใช้ Math.round |
| หลักฐาน regression | scorecard.test.mjs เทียบทุกแถวของ scorecard กับ readiness ของ repo; pyramid-readiness.test.mjs: 0.699 ไม่แสดงเป็น 70%; readiness-truth test: lane api-compatibility ที่ประกาศไว้ไม่ถูกตัด |

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** scorecard ใช้ฟังก์ชันเดียวกับ readiness (lessonsValue, lessonFacts, ประวัติ lane) แทนตรรกะของตัวเอง
  - **Why:** สองแหล่งที่ต่างกันทำให้รายงานคะแนนผิด
  - **Rejected:** none
  - **Consequences:** scorecard ใน CI แสดงแถวที่ต้องใช้ประวัติเป็น unmeasured
- **Decision ID:** DEC-DO-IT
  - **Status:** accepted
  - **Context:** แก้ scorecard ไม่ตรงและการปัดเศษ
  - **Decision:** ทำเลย
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery | Covers |
|---|---|---|---|
| 69.9% | detail เป็น 69.9% first-proof pass (target 70%) | No separate step; the outcome is the handling | exact-rate |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/composition/pyramid-readiness-command.mjs`, `.claude/harness/runtime/quality/pyramid-readiness.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/readiness-truth.test.mjs` (add), `CHANGELOG.md` |
| T002 | `scripts/quality/scorecard.mjs`, `scripts/quality/test/scorecard.test.mjs`, `.claude/tests/README.md`, `.claude/tests/run-all.sh` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── runtime/
│   │   │   ├── composition/
│   │   │   │   └── ~ pyramid-readiness-command.mjs
│   │   │   └── quality/
│   │   │       └── ~ pyramid-readiness.mjs
│   │   └── tests/
│   │       ├── ~ pyramid-readiness.test.mjs
│   │       └── + readiness-truth.test.mjs
│   └── tests/
│       ├── ~ README.md
│       └── ~ run-all.sh
├── ~ CHANGELOG.md
└── scripts/
    └── quality/
        ├── ~ scorecard.mjs
        └── test/
            └── ~ scorecard.test.mjs
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| ไม่มี OpenAPI แต่ประกาศ lane; ไม่มี OpenAPI และไม่มี lane; 69.9%; ค่าลงตัว | task check | `node --test .claude/harness/tests/pyramid-readiness.test.mjs .claude/harness/tests/readiness-truth.test.mjs` | T001 |
| ทุกแถวตรงกัน; ไม่มี store | task check | `node --test scripts/quality/test/scorecard.test.mjs` | T002 |
