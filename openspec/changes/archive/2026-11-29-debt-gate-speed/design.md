# Design

## สมมติฐาน

- scorecard เป็น pure read ของ repo ระหว่างรันเทสต์ ไม่มีเทสต์ใดแก้ไฟล์ repo

## Work type

chore

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** คำนวณ scorecard ครั้งแรกที่มีเทสต์ขอแล้วแช่แข็งผล
  - **Why:** ทุกเทสต์อ่านอย่างเดียว การแช่แข็งทำให้เทสต์ที่เผลอแก้ค่าล้มทันที
  - **Rejected:** none
  - **Consequences:** ถ้าเทสต์ไหนต้องแก้ ต้อง clone เอง
- **Decision ID:** DEC-SCOPE
  - **Status:** accepted
  - **Context:** ข้อ 4 เริ่มจากไหน
  - **Decision:** ชุดเทสต์เร็วกว่า 120 วินาที (และอีก 3 ข้อ)
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery | Covers |
|---|---|---|---|
| แก้ค่าที่ใช้ร่วม | เกิด error | No separate step; the outcome is the handling | scorecard-once |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `scripts/quality/test/scorecard.test.mjs`, `scripts/quality/test/repository-findings.test.mjs` |

`+` add · `~` change · `-` remove

```text
.
└── scripts/
    └── quality/
        └── test/
            ├── ~ repository-findings.test.mjs
            └── ~ scorecard.test.mjs
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| คำนวณครั้งเดียว; แก้ค่าที่ใช้ร่วม | task check | `node --test scripts/quality/test/scorecard.test.mjs scripts/quality/test/repository-findings.test.mjs` | T001 |
