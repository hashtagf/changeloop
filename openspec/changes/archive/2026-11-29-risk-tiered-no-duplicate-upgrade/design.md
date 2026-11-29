# Design

## สมมติฐาน

- รัน wrapper ตรงโดยไม่ผ่าน run-all (ไม่มี FOUNDATION_RUN_ALL_TIER) ยังรันทุกเคส

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | CI run 46237178156 และ 46227300840: ✗ risk-tiered review contract (timed out after 300s) หลัง PASS: CASE-PROOF-ONE-SHOT |
| สาเหตุที่แท้จริง | deferredInTier เลื่อนเคส slow เฉพาะ tier fast และ affected; ใน full เคส upgrade compat (~130 วินาทีใน CI) รันในนั้นด้วยทั้งที่ run-all มี suite upgrade compatibility ที่รันสคริปต์เดียวกัน |
| หลักฐาน regression | risk-tiered-review-tier.test.mjs: ใน tier full เคส upgrade compat เป็น deferred และ suite upgrade compatibility ยังอยู่ในรายการ --full |

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** suite upgrade compatibility เป็นเจ้าของการรัน upgrade compat ใน run-all
  - **Why:** สคริปต์เดียวกันรันสองครั้งใน --full เสียเวลาราว 130 วินาทีต่อ shard และดัน suite เกิน timeout
  - **Rejected:** none
  - **Consequences:** ผลของ CASE-UPGRADE-COMPAT ใน run-all มาจาก suite upgrade compatibility
- **Decision ID:** DEC-LAND-ALL
  - **Status:** accepted
  - **Context:** Land/push งานใหม่
  - **Decision:** Land และ push main ทุกงาน
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/tests/harness/run-risk-tiered-review-tests.mjs`, `.claude/tests/harness/risk-tiered-review-tier.test.mjs`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── tests/
│       ├── harness/
│       │   ├── ~ risk-tiered-review-tier.test.mjs
│       │   └── ~ run-risk-tiered-review-tests.mjs
│       ├── ~ README.md
│       └── ~ run-all.sh
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| tier ค่าเริ่มต้น; tier full; รัน wrapper ตรง | task check | `node --test .claude/tests/harness/risk-tiered-review-tier.test.mjs` | T001 |
