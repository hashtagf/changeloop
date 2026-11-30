# Design

## สมมติฐาน

- selectedRepositories ให้ workspacePath ของแต่ละ repository

## Work type

refactor

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** ใช้ workspacePath จาก selectedRepositories
  - **Why:** ชี้ปลายทางจริงและไม่ผูก evidence กับ layout ของ workflow
  - **Rejected:** none
  - **Consequences:** เมื่อไม่รู้ path ข้อความบอกแค่ repository
- **Decision ID:** DEC-DEBT
  - **Status:** accepted
  - **Context:** ทำหนี้ที่ค้าง
  - **Decision:** ทำหนี้ที่ค้าง
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/evidence/proof-readiness.mjs`, `.claude/tests/harness/run-proof-fixit-tests.mjs`, `quality/baselines/root/data-domains-v1.json`, `quality/baselines/manifest.json`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   └── runtime/
│   │       └── evidence/
│   │           └── ~ proof-readiness.mjs
│   └── tests/
│       └── harness/
│           └── ~ run-proof-fixit-tests.mjs
├── ~ CHANGELOG.md
└── quality/
    └── baselines/
        ├── ~ manifest.json
        └── root/
            └── ~ data-domains-v1.json
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| รู้ path; ไม่รู้ path | task check | `node --test .claude/tests/harness/run-proof-fixit-tests.mjs` | T001 |
