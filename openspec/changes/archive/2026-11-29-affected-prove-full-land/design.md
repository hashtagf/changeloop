# Design

## สมมติฐาน

- ผล test lane แบบ affected เก็บใต้ key test:affected จึงไม่ปนประวัติเวลาของ test lane เต็ม
- marker ของ gate ก่อน Land ที่ corrupt หรือรูปแบบเก่าทำให้รันใหม่

## Work type

feature

## เส้นทางผู้ใช้

รอบแก้เร็ว ชุดเต็มครั้งเดียวก่อน Land

```mermaid
flowchart LR
  A["แก้งาน"] --> B["Prove: findings + เทสต์ affected"]
  B -->|review แก้| A
  B -->|proven| C["Land: ชุดเทสต์เต็มครั้งเดียว"]
  C -->|ล้ม| D["REPAIR พร้อมชุดที่ล้ม"]
  D --> A
  C -->|ผ่าน| E["Apply"]
```

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** ชุดเต็มรันเป็น gate ก่อน Apply ไม่ใช่ receipt ใหม่
  - **Why:** ไม่เปลี่ยนความหมายของ receipt และ proof ที่มีอยู่
  - **Rejected:** none
  - **Consequences:** receipt static-analysis ของ change ที่ประกาศ affected หมายถึงผลแบบ affected; Land คือจุดที่ชุดเต็มต้องผ่าน
- **Decision ID:** DEC-002
  - **Status:** accepted
  - **Decision:** preflight ไม่รันเทสต์ affected อีก
  - **Why:** Prove รันเทสต์ affected เองแล้ว การรันก่อน Prove ซ้ำเวลาเท่าตัว
  - **Rejected:** none
  - **Consequences:** เทสต์ที่พังเจอใน Prove รอบเดียวกันที่ review รันขนาน
- **Decision ID:** DEC-B
  - **Status:** accepted
  - **Context:** ทำให้ทุกรอบพิสูจน์ไม่เกิน 2 นาที
  - **Decision:** B: affected ระหว่างทาง ชุดเต็มรอบสุดท้าย
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery | Covers |
|---|---|---|---|
| ชุดเต็มล้ม | REPAIR ระบุ suite x และไม่ apply | No separate step; the outcome is the handling | full-gate-before-land |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/quality/quality-lanes.mjs`, `.claude/harness/runtime/quality/quality-runtime.mjs`, `.claude/harness/tests/quality-preflight.test.mjs` |
| T001; T002 | `.claude/harness/runtime/quality/quality-preflight.mjs`, `.claude/harness/tests/affected-prove-full-land.test.mjs` (add) |
| T002 | `.claude/harness/runtime/composition/delivery-wiring.mjs`, `.claude/harness/CONSUMER-QUALITY.md`, `.claude/harness/lifecycle/prove.md`, `.claude/harness/lifecycle/land.md`, `CHANGELOG.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `website/docs/src/content/docs/consumer-quality.md`, `website/docs/src/content/docs/th/consumer-quality.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── ~ CONSUMER-QUALITY.md
│   │   ├── lifecycle/
│   │   │   ├── ~ land.md
│   │   │   └── ~ prove.md
│   │   ├── runtime/
│   │   │   ├── composition/
│   │   │   │   └── ~ delivery-wiring.mjs
│   │   │   └── quality/
│   │   │       ├── ~ quality-lanes.mjs
│   │   │       ├── ~ quality-preflight.mjs
│   │   │       └── ~ quality-runtime.mjs
│   │   └── tests/
│   │       ├── + affected-prove-full-land.test.mjs
│   │       └── ~ quality-preflight.test.mjs
│   └── tests/
│       ├── ~ README.md
│       └── ~ run-all.sh
├── ~ CHANGELOG.md
└── website/
    └── docs/
        └── src/
            └── content/
                └── docs/
                    ├── ~ consumer-quality.md
                    └── th/
                        └── ~ consumer-quality.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| lane ประกาศ affected; ไม่ประกาศ affected; --full; preflight | task check | `node --test .claude/harness/tests/quality-preflight.test.mjs .claude/harness/tests/affected-prove-full-land.test.mjs` | T001 |
| ชุดเต็มล้ม; ชุดเต็มผ่าน; เนื้อหาเดิม; ไม่ประกาศ affected | task check | `node --test .claude/harness/tests/affected-prove-full-land.test.mjs` | T002 |
