# Design

## Work type

feature

## เส้นทางผู้ใช้

task ที่อิสระต่อกันใน repo เดียวทำพร้อมกันได้เมื่อผู้ดูแลเปิดใช้

```mermaid
flowchart TD
  A[agents plan] --> B{parallelSharedWorkspace เปิด?}
  B -- ไม่ --> C[ทุก task ถือ workspace: ทำทีละตัวเหมือนเดิม]
  B -- เปิด --> D{task มี paths เจาะจง ไม่ใช่ repo-wide?}
  D -- ไม่ --> C
  D -- ใช่ --> E[ชนกันเฉพาะ path/contract ที่ทับกัน]
  E --> F{รอบแรกมี task อิสระ >1?}
  F -- ใช่ --> G[spawn-group: lease พร้อมกัน]
  F -- ไม่ --> H[session]
  G --> I[release: ไฟล์ในขอบเขต lease อื่น -> นับให้ task นั้น]
  I --> J[Prove ตรวจทั้ง workspace เหมือนเดิม]
```

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** ไฟล์ที่เปลี่ยนในขอบเขต paths ของ lease อื่นที่ยังถืออยู่ นับเป็นของ lease นั้น ไม่ปฏิเสธ
  - **Why:** workspace ร่วมกันแยกไม่ได้ว่าใครเขียน; Prove ตรวจทั้ง workspace จึงความถูกต้องไม่ขึ้นกับการแบ่งเครดิต
  - **Rejected:** none
  - **Consequences:** worker ที่เขียนข้ามไปในขอบเขตของอีก task จะไม่ถูกปฏิเสธตอน release แต่ Prove และ review ยังจับผลลัพธ์ที่ผิด
- **Decision ID:** DEC-DO-IT
  - **Status:** accepted
  - **Context:** ทดลองให้ task ที่อิสระต่อกันทำพร้อมกัน
  - **Decision:** ทำเลย
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery |
|---|---|---|
| task สองตัวมี paths ทับกัน | อยู่คนละรอบ ทำทีละตัว | ไม่ต้องทำ |
| task เป็น repo-wide หรือไม่มี paths | ถือ workspace ทั้งก้อน ทำทีละตัว | ประกาศ paths ให้เจาะจง |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/core/runtime-environment.mjs`, `.claude/harness/runtime/workflow/authority/agent-planning.mjs`, `.claude/harness/runtime/workflow/authority/lease-runtime.mjs`, `.claude/harness/tests/parallel-shared-workspace.test.mjs` (add), `.claude/harness/README.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── ~ README.md
│   │   ├── runtime/
│   │   │   ├── core/
│   │   │   │   └── ~ runtime-environment.mjs
│   │   │   └── workflow/
│   │   │       └── authority/
│   │   │           ├── ~ agent-planning.mjs
│   │   │           └── ~ lease-runtime.mjs
│   │   └── tests/
│   │       └── + parallel-shared-workspace.test.mjs
│   └── tests/
│       ├── ~ README.md
│       └── ~ run-all.sh
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| เปิดใช้; ค่าเริ่มต้น; paths ทับกัน; lease พร้อมกัน; release ข้างเคียง; workspace ทั้งก้อน | task check | `node --test .claude/harness/tests/parallel-shared-workspace.test.mjs` | T001 |
