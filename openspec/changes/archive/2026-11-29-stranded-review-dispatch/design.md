# Design

## สมมติฐาน

- ประวัติ review ที่ว่าง (empty, ไม่มี attempt) หรือไม่มี chainHead (missing/null) ไม่มี live dispatch เหมือนเดิม
- สายประวัติที่เสีย (corrupt) หรือ older shape ยังถูกปฏิเสธโดยการตรวจ reviewHistoryChainValid เดิมก่อนถึงการตรวจนี้
- attempt number ที่ไม่ใช่ตัวเลข (wrong type) หรือสายยาวเกิน limit 1000 ใช้การเดินสายของ reviewAttempts เดิม หัวสายคือ attempt ล่าสุดที่เดินถึง

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | change codebase-layer-strength: AI review รอบ 4 ถูกปฏิเสธเพราะ finding นอก scope จึงค้างสถานะ dispatched รอบ 5 ถูก dispatch ต่อท้าย; authority abort ยกเลิก request ได้แต่ปิด attempt ไม่ได้ และ authority extend-review ถูกปฏิเสธว่า 'an AI review attempt is still dispatched' ทุกครั้ง |
| สาเหตุที่แท้จริง | ตัวตรวจ live dispatch ใน review-attempt-store (extend-review, reset-infra, base-move reset, auto release) นับทุก AI attempt ที่สถานะ dispatched ในสาย แทนที่จะนับเฉพาะ attempt ที่เป็นหัวสาย ซึ่งเป็นนิยามเดียวกับที่ abort ใช้ (attemptIsCurrent) |
| หลักฐาน regression | test ใน review-guard-reconciliation สร้าง attempt ที่ถูกทับแล้วขอ extend-review สำเร็จ และ attempt หัวสายที่ dispatched ยังบล็อก |

## Decisions

- **Decision ID:** DEC-FIX-FIRST
  - **Status:** accepted
  - **Context:** รอบ review เพิ่มติดบั๊ก จะทำอย่างไร
  - **Decision:** แก้บั๊กเป็นงานแยก แล้วค่อยขอรอบเพิ่ม
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery | Covers |
|---|---|---|---|
| attempt หัวสายยังรันอยู่ | ถูกปฏิเสธด้วยข้อความ still dispatched พร้อมคำสั่ง abort ของ request นั้น | No separate step; the outcome is the handling | superseded-dispatch-not-live |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/evidence/review-attempt-store.mjs`, `.claude/harness/tests/review-guard-reconciliation.test.mjs`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── harness/
│       ├── runtime/
│       │   └── evidence/
│       │       └── ~ review-attempt-store.mjs
│       └── tests/
│           └── ~ review-guard-reconciliation.test.mjs
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| attempt ถูกทับแล้วขอรอบเพิ่ม; attempt หัวสายยังรันอยู่; reset-infra ข้าม attempt ที่ถูกทับ | task check | `node --test .claude/harness/tests/review-guard-reconciliation.test.mjs` | T001 |
