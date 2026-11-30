# Design

## Work type

feature

## เส้นทางผู้ใช้

ตัดสินว่า harness ใหม่เร็วขึ้นจริงไหม

```mermaid
flowchart TD
  A[ab.mjs plan] --> B{งบพอ?}
  B -- ไม่พอ --> C[ปฏิเสธ บอกจำนวน run และค่าประมาณ]
  B -- พอ --> D[รัน lab ตามที่ได้รับอนุญาต]
  D --> E[ab.mjs compare --old --new]
  E --> F{แต่ละ scenario มี run สำเร็จ >= 3 ทั้งสองฝั่ง?}
  F -- ไม่ --> G[inconclusive พร้อมเหตุผล]
  F -- ใช่ --> H{oracle ฝั่งใหม่ต่ำกว่า?}
  H -- ใช่ --> I[regressed]
  H -- ไม่ --> J[bootstrap CI ของอัตราส่วน -> improved/regressed/inconclusive]
```

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** median ข้าม scenario ของอัตราส่วน median ใหม่/เก่า ต่อ scenario พร้อม bootstrap 95% แบบ seed คงที่
  - **Why:** scenario ต่างขนาดกันมาก อัตราส่วนต่อ scenario ทำให้เทียบกันได้ และ seed คงที่ทำให้ผลซ้ำได้
  - **Rejected:** none
  - **Consequences:** ต้องมีอย่างน้อย 3 run สำเร็จต่อ scenario ต่อฝั่ง
- **Decision ID:** DEC-PLAN
  - **Status:** accepted
  - **Context:** ทำแผน 12 changes ลด Time to Verified Outcome
  - **Decision:** อนุมัติ ทำให้เสร็จทั้งหมด
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery | Covers |
|---|---|---|---|
| ช้าลงชัด | wall time เป็น regressed | No separate step; the outcome is the handling | ab-verdict |
| เกินงบ | รายงาน 48 run ประมาณ 19.2 USD และ exit 2 | No separate step; the outcome is the handling | ab-budget |
| ไม่ระบุงบ | exit 1 และบอกว่าต้องระบุงบ | No separate step; the outcome is the handling | ab-budget |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/tests/bench/openspec-native/ab.mjs` (add), `.claude/tests/bench/tests/openspec-native-ab.test.mjs` (add), `.claude/tests/bench/openspec-native/README.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `package.json`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── tests/
│       ├── bench/
│       │   ├── openspec-native/
│       │   │   ├── + ab.mjs
│       │   │   └── ~ README.md
│       │   └── tests/
│       │       └── + openspec-native-ab.test.mjs
│       ├── ~ README.md
│       └── ~ run-all.sh
├── ~ CHANGELOG.md
└── ~ package.json
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| n=1; ช้าลงชัด; เร็วขึ้นชัด; oracle fail ไม่ถูกนับ; เกินงบ; ไม่ระบุงบ; อยู่ในงบ | task check | `node --test .claude/tests/bench/tests/openspec-native-ab.test.mjs` | T001 |
