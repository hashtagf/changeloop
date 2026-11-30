# Design

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | finance-company มี script test:env:up ที่เปิด Supabase local แต่ readiness รายงาน 'no docker-compose.test.yml, testcontainers, devcontainer, or test:env script' |
| สาเหตุที่แท้จริง | ENVIRONMENT_SCRIPTS ใน verification-readiness.mjs เทียบชื่อ script แบบตรงตัว test:env:up จึงไม่ผ่าน และไม่รู้จัก supabase/config.toml |
| หลักฐาน regression | verification-properties.test.mjs: test:env:up, db:test:start และ supabase/config.toml เป็น test environment; test:envx ไม่ใช่ |

## Decisions

- **Decision ID:** DEC-DO
  - **Status:** accepted
  - **Context:** แก้การตรวจ test environment
  - **Decision:** ทำ 1 2
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery | Covers |
|---|---|---|---|
| ชื่อใกล้เคียงแต่ไม่ใช่ | ไม่มี test environment | No separate step; the outcome is the handling | env-variants |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/quality/verification-readiness.mjs`, `.claude/harness/runtime/quality/pyramid-readiness.mjs`, `.claude/harness/tests/verification-properties.test.mjs`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── harness/
│       ├── runtime/
│       │   └── quality/
│       │       ├── ~ pyramid-readiness.mjs
│       │       └── ~ verification-readiness.mjs
│       └── tests/
│           └── ~ verification-properties.test.mjs
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| script มีคำต่อท้าย; Supabase local; ชื่อใกล้เคียงแต่ไม่ใช่ | task check | `node --test .claude/harness/tests/verification-properties.test.mjs` | T001 |
