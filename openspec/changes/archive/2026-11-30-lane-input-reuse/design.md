# Design

## Work type

feature

## เส้นทางผู้ใช้

รอบซ่อมใน Prove ไม่รอ lane ที่ไม่มีอะไรเปลี่ยน

```mermaid
flowchart TD
  A[quality run ใน change] --> B{--full?}
  B -- ใช่ --> R[รันทุก lane]
  B -- ไม่ --> C{lane ประกาศ paths?}
  C -- ไม่ --> R
  C -- ใช่ --> D{change แตะ paths?}
  D -- ไม่ --> N[not-affected เดิม]
  D -- ใช่ --> E[digest: ไฟล์ใน paths + คำสั่ง + config]
  E --> F{ผลล่าสุดของ change นี้ pass และ digest ตรง?}
  F -- ใช่ --> G[assurance reused ไม่รัน]
  F -- ไม่ --> R
  R --> H[บันทึกผลพร้อม digest และ change]
```

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** ใช้ paths ที่ lane ประกาศไว้แล้ว (สัญญาเดียวกับ not-affected) เป็นขอบเขตของ digest
  - **Why:** lane ที่ประกาศ paths ยืนยันแล้วว่าวัดเฉพาะไฟล์เหล่านั้น การเดา dependency ข้ามภาษาไม่ปลอดภัย
  - **Rejected:** none
  - **Consequences:** lane ที่อ่านไฟล์นอก paths ต้องประกาศ paths ให้ครบ หรือปิด reuse
- **Decision ID:** DEC-PLAN
  - **Status:** accepted
  - **Context:** ทำแผน 12 changes ลด Time to Verified Outcome
  - **Decision:** อนุมัติ ทำให้เสร็จทั้งหมด
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user
- **Decision ID:** DEC-IMPACT
  - **Status:** accepted
  - **Context:** change 5 ติด CRAP gate ที่ impact high จะทำอย่างไร
  - **Decision:** เริ่มใหม่เป็น impact medium
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery |
|---|---|---|
| อ่านไฟล์ใน paths ไม่ได้ระหว่างคำนวณ digest | lane รันจริง | ไม่ต้องทำ |
| lane อ่านไฟล์นอก paths ที่ประกาศ | อาจได้ผล reused ที่ไม่ตรง; full run ก่อน Land ยังรันจริง | เพิ่มไฟล์นั้นใน paths หรือตั้ง quality.reuse false |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/quality/lane-reuse.mjs` (add), `.claude/harness/runtime/quality/quality-runtime.mjs`, `.claude/harness/tests/lane-reuse.test.mjs` (add), `.claude/harness/CONSUMER-QUALITY.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── ~ CONSUMER-QUALITY.md
│   │   ├── runtime/
│   │   │   └── quality/
│   │   │       ├── + lane-reuse.mjs
│   │   │       └── ~ quality-runtime.mjs
│   │   └── tests/
│   │       └── + lane-reuse.test.mjs
│   └── tests/
│       ├── ~ README.md
│       └── ~ run-all.sh
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| ไม่มีไฟล์เปลี่ยน; ไฟล์ใน paths เปลี่ยน; เคย fail; --full; change อื่น; ปิด reuse | task check | `node --test .claude/harness/tests/lane-reuse.test.mjs` | T001 |
