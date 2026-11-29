# Design

## สมมติฐาน

- ผลวัดทุกตัวมี workspaceDigest ตั้งแต่ quality run บันทึก

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | debt-test-duplication-2: FOUNDATION_CHANGE_ID=<id> cloop quality baseline --capability duplication --write คัดลอกผลวัดล่าสุดที่วัดบน main (426 finding) ลง baseline ของ change ทั้งที่ workspace มี 418; review จับได้ (data-integrity) |
| สาเหตุที่แท้จริง | baseline() อ่าน .foundation/quality/results ล่าสุดโดยไม่ตรวจว่าวัดจาก workspace ไหน |
| หลักฐาน regression | quality-baseline.test.mjs: ผลวัดที่ workspaceDigest ไม่ตรง workspace ของ change ถูกปฏิเสธและไม่มีไฟล์ถูกเขียน |

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** ปฏิเสธทั้งชุดเมื่อมีผลวัดใดไม่ตรง
  - **Why:** baseline ครึ่งเดียวจากคนละเนื้อหาคือข้อมูลผิด
  - **Rejected:** none
  - **Consequences:** ต้องรัน quality run --change ก่อนทุกครั้ง
- **Decision ID:** DEC-DEBT
  - **Status:** accepted
  - **Context:** ทำหนี้ที่ค้าง
  - **Decision:** ทำหนี้ที่ค้าง
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery |
|---|---|---|
| ผลวัดไม่มี workspaceDigest | ปฏิเสธ ระบุ capability และคำสั่งวัดใหม่ | cloop quality run --change <id> --capability <c> |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/quality/quality-runtime.mjs`, `.claude/harness/runtime/quality/quality-baseline.mjs` (add), `.claude/harness/tests/quality-baseline.test.mjs` (add), `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `.claude/harness/CONSUMER-QUALITY.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── ~ CONSUMER-QUALITY.md
│   │   ├── runtime/
│   │   │   └── quality/
│   │   │       ├── + quality-baseline.mjs
│   │   │       └── ~ quality-runtime.mjs
│   │   └── tests/
│   │       └── + quality-baseline.test.mjs
│   └── tests/
│       ├── ~ README.md
│       └── ~ run-all.sh
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| ผลวัดเก่า; ผลวัดปัจจุบัน; นอก change | task check | `node --test .claude/harness/tests/quality-baseline.test.mjs` | T001 |
