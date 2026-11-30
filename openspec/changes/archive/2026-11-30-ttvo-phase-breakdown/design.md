# Design

## สมมติฐาน

- operations.jsonl มี startedAt/finishedAt และ phaseSpans ที่มีเวลาเริ่ม-จบ

## Work type

feature

## เส้นทางผู้ใช้

ผู้ดูแลดูว่าเวลาของ change หายไปไหน

```mermaid
flowchart TD
  A[cloop metrics change] --> B{มี operations.jsonl?}
  B -- ไม่มี --> C[ttvo.measurement unavailable, categories null]
  B -- มี --> D[ตัดช่วงซ้อนตามลำดับหมวด]
  D --> E{proof pass?}
  E -- ไม่ --> F[timeToProvenMs null]
  E -- ใช่ --> G[timeToProvenMs, หมวด, provider ช้าสุด]
```

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** ช่วงที่ซ้อนกันนับให้หมวดที่มีลำดับสูงกว่า: user-wait > prove > land > build > change > agent-checks > harness-other; ที่เหลือคือ between-commands
  - **Why:** ผลรวมหมวดต้องเท่ากับ wall time จึงเทียบสัดส่วนได้
  - **Rejected:** none
  - **Consequences:** เวลา agent ที่รันคำสั่งเองระหว่าง Prove ถูกนับเป็น prove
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
| change ยังไม่ถึง proven | timeToProvenMs เป็น null | ไม่ต้องทำอะไร ค่าเติมเมื่อ proof ผ่าน |
| ไม่มี operations.jsonl | ttvo.categories เป็น null และ measurement unavailable | ไม่มี; change เก่าที่ไม่มี log |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/observability/ttvo-breakdown.mjs` (add), `.claude/harness/runtime/observability/metrics-runtime.mjs`, `.claude/harness/runtime/observability/outcomes-runtime.mjs`, `.claude/harness/tests/ttvo-breakdown.test.mjs` (add), `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `.claude/harness/README.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── ~ README.md
│   │   ├── runtime/
│   │   │   └── observability/
│   │   │       ├── ~ metrics-runtime.mjs
│   │   │       ├── ~ outcomes-runtime.mjs
│   │   │       └── + ttvo-breakdown.mjs
│   │   └── tests/
│   │       └── + ttvo-breakdown.test.mjs
│   └── tests/
│       ├── ~ README.md
│       └── ~ run-all.sh
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| ช่วงซ้อนกัน; ยังไม่ proven; archived; ไม่มี log; cohort mean | task check | `node --test .claude/harness/tests/ttvo-breakdown.test.mjs` | T001 |
