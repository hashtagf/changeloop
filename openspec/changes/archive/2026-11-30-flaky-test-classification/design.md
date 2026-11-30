# Design

## Work type

feature

## เส้นทางผู้ใช้

test ที่ล้มแบบสุ่มไม่ทำให้ agent เสียรอบซ่อมกับโค้ดที่ไม่ผิด

```mermaid
flowchart TD
  A[lane ล้ม] --> B{history มี pass บน workspaceDigest เดียวกัน?}
  B -- ไม่มี --> F[fail ปกติ]
  B -- มี --> C[รัน lane ซ้ำ 1 ครั้ง]
  C --> D{ผ่าน?}
  D -- ผ่าน --> E[pass + flaky: ผลทั้งสองรอบ, บันทึก flaky.jsonl]
  D -- ล้ม --> G[fail + nondeterministic note: เคยผ่านบนโค้ดเดียวกัน]
```

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** รันซ้ำเฉพาะเมื่อ history ของ lane มี pass บน workspaceDigest เดียวกันกับรอบนี้
  - **Why:** workspace เดียวกันหมายถึงโค้ดเดียวกันทุกไฟล์ ผลต่างจึงมาจากความไม่แน่นอนไม่ใช่จาก change และไม่ต้องเดา dependency
  - **Rejected:** none
  - **Consequences:** flaky ที่เกิดบนโค้ดที่เพิ่งแก้ยังเป็น fail จนกว่าจะมีรอบที่ผ่านบนโค้ดนั้น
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
| รอบซ้ำล้มอีก | fail พร้อม nondeterministic: เคยผ่านบน workspace เดียวกันเมื่อ <เวลา> | ตรวจสภาพแวดล้อมหรือ test ที่ไม่เสถียร |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/quality/flaky-lanes.mjs` (add), `.claude/harness/runtime/quality/quality-runtime.mjs`, `.claude/harness/tests/flaky-lanes.test.mjs` (add), `.claude/harness/CONSUMER-QUALITY.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── ~ CONSUMER-QUALITY.md
│   │   ├── runtime/
│   │   │   └── quality/
│   │   │       ├── + flaky-lanes.mjs
│   │   │       └── ~ quality-runtime.mjs
│   │   └── tests/
│   │       └── + flaky-lanes.test.mjs
│   └── tests/
│       ├── ~ README.md
│       └── ~ run-all.sh
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| ล้มแล้วผ่าน; ล้มสองครั้ง; โค้ดใหม่; บันทึก | task check | `node --test .claude/harness/tests/flaky-lanes.test.mjs` | T001 |
