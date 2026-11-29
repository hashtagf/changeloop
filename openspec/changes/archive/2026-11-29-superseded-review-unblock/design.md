# Design

## สมมติฐาน

- attempt ที่ไม่มี workspaceHash (migrated) ยังใช้กฎเดิม

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | proof-speed-preflight: review รอบแรกจบแต่บันทึก receipt ไม่ได้ (บั๊ก code ที่แก้แล้ว), แก้โค้ดตาม finding, advance ได้ REPAIR 'a completed AI response has no matching recorded receipt' ซ้ำ และ authority record ตอบ 'judged a superseded workspace' |
| สาเหตุที่แท้จริง | unrecordedDeliveredAiResponse นับ attempt ล่าสุดที่ไม่มี receipt ว่ารอบันทึกโดยไม่ดูว่า workspace ของมันยังเป็นปัจจุบัน ขณะที่ recordAuthorityRequest ไม่ยอมบันทึก workspace เก่า |
| หลักฐาน regression | review-guard-reconciliation.test.mjs: attempt ที่ workspace ถูกแทนแล้วไม่ถูกนับว่า unrecorded |

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** ใช้กฎเดียวกับ authority record: verdict ของ workspace เก่าบันทึกไม่ได้จึงไม่รอ receipt
  - **Why:** สองทางต้องตัดสินเหมือนกัน ไม่งั้นค้างถาวร
  - **Rejected:** none
  - **Consequences:** review ใหม่ใช้ attempt หนึ่งครั้งตามงบเดิม
- **Decision ID:** DEC-LAND-ALL
  - **Status:** accepted
  - **Context:** Land/push งานใหม่
  - **Decision:** Land และ push main ทุกงาน
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery | Covers |
|---|---|---|---|
| workspace ถูกแก้หลัง review | ไม่มี response ที่รอบันทึก | No separate step; the outcome is the handling | superseded-response-unblocks |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/workflow/authority/authority-runtime.mjs`, `.claude/harness/tests/review-guard-reconciliation.test.mjs`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── harness/
│       ├── runtime/
│       │   └── workflow/
│       │       └── authority/
│       │           └── ~ authority-runtime.mjs
│       └── tests/
│           └── ~ review-guard-reconciliation.test.mjs
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| workspace ถูกแก้หลัง review; workspace เดิม | task check | `node .claude/harness/tests/review-guard-reconciliation.test.mjs` | T001 |
