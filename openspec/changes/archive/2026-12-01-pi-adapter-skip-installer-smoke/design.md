# Design

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | change affected-text-refs-pi-session-env แก้ pi-extension.mjs; Prove รัน installer smoke ~3.5 นาทีจาก test:affected 160 วิ ทั้งที่ run-installer-tests.sh และ run-installer-host-tests.sh ไม่มีกรณี Pi |
| สาเหตุที่แท้จริง | rule เดียวใน affected-suite-selector จับ pi-extension\|install-pi\|install-support\|host-capabilities แล้วเลือก installer smoke ทั้งหมด |
| หลักฐาน regression | affected-suite-selector.test.mjs: pi-extension ไม่เลือก installer smoke; install-pi และ install-support ยังเลือก |

## Decisions

- **Decision ID:** DEC-DO
  - **Status:** accepted
  - **Context:** ให้ระบบรัน installer smoke เฉพาะส่วนที่เกี่ยว
  - **Decision:** ทำ
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/tests/affected-suite-selector.mjs`, `.claude/tests/harness/affected-suite-selector.test.mjs`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── tests/
│       ├── ~ affected-suite-selector.mjs
│       └── harness/
│           └── ~ affected-suite-selector.test.mjs
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| แก้ adapter; แก้ไฟล์ติดตั้ง | task check | `node --test .claude/tests/harness/affected-suite-selector.test.mjs` | T001 |
