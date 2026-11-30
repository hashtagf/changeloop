# Design

## สมมติฐาน

- Pi session format v3 ตาม docs/session-format.md ของ Pi 1.6

## Work type

feature

## เส้นทางผู้ใช้

นำ telemetry ของ Pi เข้า change

```mermaid
flowchart TD
  A[telemetry sync หรือ Land ใน Pi] --> B{มี Claude transcript?}
  B -- มี --> C[นำเข้าแบบ Claude เดิม]
  B -- ไม่มี --> D{PI_SESSION_FILE อ่านได้?}
  D -- ไม่ได้ --> E[imported 0 ไม่ล้ม]
  D -- ได้ --> F[แปลง entry: usage, tool call, เวลา]
  F --> G[แทนแถวเดิมของไฟล์เดียวกัน ไม่นับซ้ำ]
  G --> H[metrics: token, cost, hostToolProfile]
```

## Decisions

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
| ไฟล์ไม่มี assistant usage | telemetry import ปฏิเสธ: Pi session has no assistant usage | ระบุไฟล์ session ที่ถูกต้อง |
| PI_SESSION_FILE หายหรืออ่านไม่ได้ระหว่าง Land | imported 0; Land ไม่ล้ม | ไม่ต้องทำ |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/observability/pi-telemetry-source.mjs` (add), `.claude/harness/runtime/observability/telemetry-runtime.mjs`, `.claude/harness/runtime/observability/telemetry.mjs`, `.claude/harness/runtime/observability/metrics-runtime.mjs`, `.claude/harness/commands.json`, `.claude/harness/tests/pi-telemetry.test.mjs` (add), `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `.claude/harness/README.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── ~ commands.json
│   │   ├── ~ README.md
│   │   ├── runtime/
│   │   │   └── observability/
│   │   │       ├── ~ metrics-runtime.mjs
│   │   │       ├── + pi-telemetry-source.mjs
│   │   │       ├── ~ telemetry-runtime.mjs
│   │   │       └── ~ telemetry.mjs
│   │   └── tests/
│   │       └── + pi-telemetry.test.mjs
│   └── tests/
│       ├── ~ README.md
│       └── ~ run-all.sh
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| นำเข้า; นำเข้าซ้ำ; ไม่มี usage; ไม่เก็บข้อความ; sync ใน Pi; ไฟล์หาย; เวลา tool; ไม่มีเวลา | task check | `node --test .claude/harness/tests/pi-telemetry.test.mjs` | T001 |
