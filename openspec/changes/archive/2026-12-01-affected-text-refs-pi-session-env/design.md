# Design

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | change invariant-property-gaps แก้ delivery-wiring.mjs; repair-memory.test.mjs อ่านไฟล์นั้นเป็นข้อความแต่ affected run ไม่เลือก suite 'advance lifecycle outcomes' จึงล้มที่ full gate ก่อน Land ใช้เวลาเพิ่ม ~15 นาที; ใน session Pi นี้ env ไม่มี PI_SESSION_FILE และ logs ของ change ไม่มี user-transitions จึง user-wait เป็น 0 |
| สาเหตุที่แท้จริง | affected-suite-selector เลือกจาก rule และชื่อ runner เท่านั้น ไม่อ่านเนื้อหา test; pi-extension.mjs เรียก createBashTool(...).execute(id, args, signal, onUpdate) โดยไม่ส่ง ctx Pi จึงไม่ฉีด PI_SESSION_FILE |
| หลักฐาน regression | affected-suite-selector.test.mjs: test ที่อ่าน path เป็นข้อความถูกเลือก แต่ import ธรรมดาไม่เพิ่ม; pi-extension.test.mjs: bash ได้ PI_SESSION_FILE ของ session |

## Decisions

- **Decision ID:** DEC-DO
  - **Status:** accepted
  - **Context:** แก้ harness 2 ข้อที่ทำให้งานช้า
  - **Decision:** แก้เลย
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery | Covers |
|---|---|---|---|
| อ่าน runner ไม่ได้ | ข้ามไฟล์นั้นโดยไม่ error | No separate step; the outcome is the handling | text-refs |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/tests/affected-suite-selector.mjs`, `.claude/tests/harness/affected-suite-selector.test.mjs` |
| T001; T002 | `CHANGELOG.md` |
| T002 | `.claude/harness/adapters/pi-extension.mjs`, `.claude/harness/tests/pi-extension.test.mjs` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── adapters/
│   │   │   └── ~ pi-extension.mjs
│   │   └── tests/
│   │       └── ~ pi-extension.test.mjs
│   └── tests/
│       ├── ~ affected-suite-selector.mjs
│       └── harness/
│           └── ~ affected-suite-selector.test.mjs
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| อ่านเป็นข้อความ; import อย่างเดียว; อ่าน runner ไม่ได้ | task check | `node --test .claude/tests/harness/affected-suite-selector.test.mjs` | T001 |
| มีไฟล์ session; ephemeral | task check | `FOUNDATION_UPDATE_CHECK=0 node --test .claude/harness/tests/pi-extension.test.mjs` | T002 |
