# Design

## Work type

docs

## Decisions

- **Decision ID:** DEC-UPDATE-DOCS
  - **Status:** accepted
  - **Context:** อัปเดตเอกสารและ skill ที่ขาด
  - **Decision:** อัปเดตเลย
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/CONSUMER-QUALITY.md`, `.claude/harness/tests/consumer-quality-reference.test.mjs` (add), `.claude/tests/run-all.sh`, `.claude/tests/README.md` |
| T002 | `.claude/skills/onboard/`, `.claude/harness/tests/codebase-discovery.test.mjs` |

`+` add · `~` change · `-` remove

```text
.
└── .claude/
    ├── harness/
    │   ├── ~ CONSUMER-QUALITY.md
    │   └── tests/
    │       ├── ~ codebase-discovery.test.mjs
    │       └── + consumer-quality-reference.test.mjs
    ├── skills/
    │   └── ~ onboard/
    └── tests/
        ├── ~ README.md
        └── ~ run-all.sh
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| ทุก lane มีในเอกสาร; ชั้นที่ 6 | task check | `node --test .claude/harness/tests/consumer-quality-reference.test.mjs` | T001 |
| ขั้นตอนครบ; งบคำ | task check | `node --test .claude/tests/docs/skill-catalog.test.mjs .claude/harness/tests/codebase-discovery.test.mjs` | T002 |
