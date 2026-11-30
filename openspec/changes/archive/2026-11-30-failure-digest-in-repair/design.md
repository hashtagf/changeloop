# Design

## Work type

feature

## เส้นทางผู้ใช้

agent แก้ความล้มเหลวจาก envelope โดยไม่ต้องค้น log เอง

```mermaid
flowchart TD
  A[provider ล้มใน Prove] --> B[อ่าน command log จาก receipt]
  B --> C{พบบรรทัดล้มที่รู้จัก?}
  C -- พบ --> D[excerpt: test, file:line, assertion]
  C -- ไม่พบ --> E[tail 40 บรรทัดสุดท้าย]
  D --> F[ซ่อน secret, จำกัดขนาด]
  E --> F
  F --> G[REPAIR envelope: failureDigests + logPath]
  B -- log หาย --> H[ไม่มี digest; envelope เหมือนเดิม]
```

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** ดึงบรรทัดตาม marker ที่รู้จัก (node test, TAP, jest/vitest, pytest, go test, run-all, ratchet, file:line) พร้อมบรรทัดตามหลัง 4 บรรทัด; ไม่พบให้ใช้ tail
  - **Why:** ทำงานได้ทุกภาษาโดยไม่ต้องมี parser ต่อ runner และไม่ซ่อนข้อมูลเมื่อไม่รู้จักรูปแบบ
  - **Rejected:** none
  - **Consequences:** บางรูปแบบได้แค่ tail; logPath ให้อ่านเต็มได้เสมอ
- **Decision ID:** DEC-PLAN
  - **Status:** accepted
  - **Context:** ทำแผน 12 changes ลด Time to Verified Outcome
  - **Decision:** อนุมัติ ทำให้เสร็จทั้งหมด
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery |
|---|---|---|
| log ใน receipt หายหรืออ่านไม่ได้ | REPAIR เหมือนเดิมไม่มี failureDigests | อ่าน log ตาม receipt เอง |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/evidence/failure-digest.mjs` (add), `.claude/harness/runtime/evidence/proof-execution/repair-stops.mjs`, `.claude/harness/runtime/evidence/proof-execution-steps.mjs`, `.claude/harness/runtime/evidence/proof-execution-runtime.mjs`, `.claude/harness/runtime/workflow/advance/advance-actions.mjs`, `.claude/harness/tests/failure-digest.test.mjs` (add), `.claude/harness/EVIDENCE.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `quality/baselines/lint-ratchet-v1.json`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── ~ EVIDENCE.md
│   │   ├── runtime/
│   │   │   ├── evidence/
│   │   │   │   ├── + failure-digest.mjs
│   │   │   │   ├── ~ proof-execution-runtime.mjs
│   │   │   │   ├── ~ proof-execution-steps.mjs
│   │   │   │   └── proof-execution/
│   │   │   │       └── ~ repair-stops.mjs
│   │   │   └── workflow/
│   │   │       └── advance/
│   │   │           └── ~ advance-actions.mjs
│   │   └── tests/
│   │       └── + failure-digest.test.mjs
│   └── tests/
│       ├── ~ README.md
│       └── ~ run-all.sh
├── ~ CHANGELOG.md
└── quality/
    └── baselines/
        └── ~ lint-ratchet-v1.json
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| node test ล้ม; รูปแบบที่ไม่รู้จัก; log ใหญ่; secret; stderr ใน JSON; provider ล้ม; ไม่มี log | task check | `node --test .claude/harness/tests/failure-digest.test.mjs` | T001 |
