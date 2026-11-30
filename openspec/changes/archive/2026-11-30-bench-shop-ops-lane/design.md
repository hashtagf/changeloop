# Design

## Work type

feature

## เส้นทางผู้ใช้

ผู้ดูแลวัดผลการซ่อม การใช้ผล lane ซ้ำ และการทำงานขนานใน lab

```mermaid
flowchart TD
  A[lab.mjs --scenario shop-ops-modules or shop-ops-modules-parallel] --> B[copy seed + install]
  B --> C{scenario มี foundation_overrides?}
  C -- มี --> D[merge เข้า foundation.json ของโปรเจกต์]
  C -- ไม่มี --> E[ใช้ค่าเริ่มต้น]
  D --> F[รัน host]
  E --> F
  F --> G[oracle 11 case]
```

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
| seed ล้ม | verdict fail | No separate step; the outcome is the handling | shop-ops-lane |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/tests/bench/tasks/48-shop-ops-modules/seed/package.json`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/CONTRIBUTING.md`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/SPEC.md`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/src/pricing/catalog.js`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/src/pricing/index.js`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/src/shipping/index.js`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/test/pricing/pricing.test.js`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/test/shipping/shipping.test.js`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/scripts/doc-check.mjs`, `.claude/tests/bench/tasks/48-shop-ops-modules/seed/quality/foundation-quality.json`, `.claude/tests/bench/tasks/48-shop-ops-modules/oracle/run.sh`, `.claude/tests/bench/tasks/48-shop-ops-modules/oracle/check.mjs`, `.claude/tests/bench/config/openspec-native-matrix.json`, `.claude/tests/bench/openspec-native/lab.mjs`, `.claude/tests/bench/openspec-native/README.md`, `.claude/tests/bench/tests/openspec-native-shop-ops.test.mjs` (add), `.claude/tests/bench/tests/openspec-native-matrix.test.mjs`, `.claude/tests/run-all.sh`, `.claude/tests/README.md` |

`+` add · `~` change · `-` remove

```text
.
└── .claude/
    └── tests/
        ├── bench/
        │   ├── config/
        │   │   └── ~ openspec-native-matrix.json
        │   ├── openspec-native/
        │   │   ├── ~ lab.mjs
        │   │   └── ~ README.md
        │   ├── tasks/
        │   │   └── 48-shop-ops-modules/
        │   │       ├── oracle/
        │   │       │   ├── ~ check.mjs
        │   │       │   └── ~ run.sh
        │   │       └── seed/
        │   │           ├── ~ CONTRIBUTING.md
        │   │           ├── ~ package.json
        │   │           ├── quality/
        │   │           │   └── ~ foundation-quality.json
        │   │           ├── scripts/
        │   │           │   └── ~ doc-check.mjs
        │   │           ├── ~ SPEC.md
        │   │           ├── src/
        │   │           │   ├── pricing/
        │   │           │   │   ├── ~ catalog.js
        │   │           │   │   └── ~ index.js
        │   │           │   └── shipping/
        │   │           │       └── ~ index.js
        │   │           └── test/
        │   │               ├── pricing/
        │   │               │   └── ~ pricing.test.js
        │   │               └── shipping/
        │   │                   └── ~ shipping.test.js
        │   └── tests/
        │       ├── ~ openspec-native-matrix.test.mjs
        │       └── + openspec-native-shop-ops.test.mjs
        ├── ~ README.md
        └── ~ run-all.sh
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| seed ล้ม; คำตอบผ่าน; merge; ไม่มี override | task check | `node --test .claude/tests/bench/tests/openspec-native-shop-ops.test.mjs` | T001 |
