# Design

## Work type

feature

## เส้นทางผู้ใช้

agent เห็นกฎที่ขาด property test ตอนแตะโค้ดบริเวณนั้น

```mermaid
flowchart TD
  A[advance ส่ง EDIT/REPAIR] --> B{อ่าน openspec/feature-map.json ได้?}
  B -- ไม่ได้ --> X[invariantGaps ว่าง + invariantGapsStatus unavailable]
  B -- ได้ --> C[domain ที่ paths ตรงไฟล์ของ task]
  C --> D{invariant ไม่มี test ที่ใช้ property library?}
  D -- ไม่มี --> E[invariantGaps ว่าง]
  D -- มี --> F[สูงสุด 3 ข้อ พร้อม library ตาม ecosystem]
```

## Decisions

- **Decision ID:** DEC-DO
  - **Status:** accepted
  - **Context:** ให้ harness ช่วยสร้าง property test จาก invariant ที่ประกาศไว้
  - **Decision:** ทำ 1 2
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery | Covers |
|---|---|---|---|
| feature map เสีย | invariantGaps ว่างและ invariantGapsStatus ขึ้นต้นด้วย unavailable | No separate step; the outcome is the handling | envelope-gaps |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/quality/invariant-gaps.mjs` (add), `.claude/harness/runtime/composition/delivery-wiring.mjs`, `.claude/harness/tests/invariant-gaps.test.mjs` (add), `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `.claude/harness/lifecycle/change.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── lifecycle/
│   │   │   └── ~ change.md
│   │   ├── runtime/
│   │   │   ├── composition/
│   │   │   │   └── ~ delivery-wiring.mjs
│   │   │   └── quality/
│   │   │       └── + invariant-gaps.mjs
│   │   └── tests/
│   │       └── + invariant-gaps.test.mjs
│   └── tests/
│       ├── ~ README.md
│       └── ~ run-all.sh
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| แตะไฟล์ใน domain ที่ขาด; มี property test แล้ว; ไฟล์นอก domain; feature map เสีย; node ที่ติดตั้งแล้ว; python ที่ยังไม่ติดตั้ง; ไม่รู้ ecosystem | task check | `node --test .claude/harness/tests/invariant-gaps.test.mjs` | T001 |
