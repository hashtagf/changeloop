# Design

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | default gate จาก Pi session ที่ยังพิมพ์อยู่: harness contracts (evidence telemetry) ล้ม 4 ข้อ เช่น watchdog accumulates known request tokens expected 162 got 2383; รัน suite เดี่ยวตอน session เงียบผ่าน; lab shop-ops-modules ทั้ง 3 arm ล้ม CASE_TESTS_EXIST แม้เพิ่ม test ในไฟล์เดิม |
| สาเหตุที่แท้จริง | pi-host-telemetry-import ทำให้ telemetry sync อ่าน PI_SESSION_FILE แต่ run-all.sh และ .claude/tests/lib/assert.sh ไม่ล้างตัวแปรนี้ fixture จึงนำ entry ใหม่ของ session จริงเข้า; oracle ใหม่นับไฟล์ test เกิน 2 |
| หลักฐาน regression | run-run-all-control-tests.sh: PI_SESSION_FILE ไม่เหลือหลังโหลด test library และใน suite ที่ run-all เรียก; openspec-native-shop-ops.test.mjs: test ที่เพิ่มในไฟล์เดิมผ่าน CASE_TESTS_EXIST และ test ที่ไม่ทดสอบพฤติกรรมใหม่ไม่ผ่าน |

## Decisions

- **Decision ID:** DEC-MEASURE
  - **Status:** accepted
  - **Context:** วัดผลบน lane ที่มีรอบซ่อมและประกาศ paths
  - **Decision:** ทำทั้ง 2 ทาง
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery | Covers |
|---|---|---|---|
| test library | ไม่มี PI_SESSION_FILE ใน env | No separate step; the outcome is the handling | runner-pi-isolation |
| test ที่ไม่ทดสอบของใหม่ | CASE_TESTS_EXIST fail | No separate step; the outcome is the handling | shop-ops-tests-oracle |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/tests/run-all.sh`, `.claude/tests/lib/assert.sh`, `.claude/tests/harness/run-run-all-control-tests.sh`, `.claude/tests/bench/tasks/48-shop-ops-modules/oracle/check.mjs`, `.claude/tests/bench/tests/openspec-native-shop-ops.test.mjs`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── tests/
│       ├── bench/
│       │   ├── tasks/
│       │   │   └── 48-shop-ops-modules/
│       │   │       └── oracle/
│       │   │           └── ~ check.mjs
│       │   └── tests/
│       │       └── ~ openspec-native-shop-ops.test.mjs
│       ├── harness/
│       │   └── ~ run-run-all-control-tests.sh
│       ├── lib/
│       │   └── ~ assert.sh
│       └── ~ run-all.sh
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| test library; run-all; test ในไฟล์เดิม; test ที่ไม่ทดสอบของใหม่ | task check | `sh .claude/tests/harness/run-run-all-control-tests.sh && node --test .claude/tests/bench/tests/openspec-native-shop-ops.test.mjs` | T001 |
