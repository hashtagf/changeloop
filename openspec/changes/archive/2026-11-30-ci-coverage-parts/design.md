# Design

## สมมติฐาน

- c8 json reporter ให้ map ต่อไฟล์ที่รวมกันได้ด้วย istanbul-lib-coverage ที่มากับ c8 (pin ใน lockfile)

## Work type

feature

## เส้นทางผู้ใช้

push แล้ว CI วัด coverage ขนานกัน

```mermaid
flowchart LR
  A["push"] --> B["coverage part 1..4"]
  A --> S["8 shard (ไม่วัด coverage ซ้ำ)"]
  B --> M["รวมผลแล้วเทียบ baseline"]
  M -->|ส่วนหาย/ซ้ำ หรือ coverage ตก| F["ล้ม ระบุสาเหตุ"]
  M -->|ผ่าน| P["CI ผ่าน"]
```

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** แต่ละส่วนเก็บ coverage-final.json (กรองตาม include แล้ว) ไม่ใช่ raw V8
  - **Why:** raw V8 ทุก process ใหญ่หลายร้อย MB
  - **Rejected:** none
  - **Consequences:** รวมผลด้วย istanbul-lib-coverage
- **Decision ID:** DEC-002
  - **Status:** accepted
  - **Decision:** shard ตั้ง FOUNDATION_COVERAGE_SPLIT=1 แล้ว suite บอกว่าวัดใน job แยก
  - **Why:** run-all.sh ใกล้เพดาน 1000 บรรทัด
  - **Rejected:** none
  - **Consequences:** เทสต์ยืนยันว่า workflow มี job รวมผลทุกครั้งที่ตั้ง env นี้
- **Decision ID:** DEC-SPEED
  - **Status:** accepted
  - **Context:** ลด CI ต่อด้วยการแยก coverage
  - **Decision:** ทำต่อเลย
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery |
|---|---|---|
| ส่วนหนึ่งหายหรือซ้ำ | coverage ratchet ล้ม ระบุส่วนที่ขาด | rerun job ที่ล้ม |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `scripts/quality/coverage-ratchet.mjs`, `scripts/quality/test/coverage-ratchet.test.mjs`, `.github/workflows/workflow-tests.yml`, `.claude/tests/README.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── tests/
│       └── ~ README.md
├── .github/
│   └── workflows/
│       └── ~ workflow-tests.yml
├── ~ CHANGELOG.md
└── scripts/
    └── quality/
        ├── ~ coverage-ratchet.mjs
        └── test/
            └── ~ coverage-ratchet.test.mjs
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| แบ่งไฟล์; รวมผล; ส่วนหาย; workflow | task check | `node --test scripts/quality/test/coverage-ratchet.test.mjs` | T001 |
