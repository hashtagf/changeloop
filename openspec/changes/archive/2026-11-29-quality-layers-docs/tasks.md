# Tasks

> This is the sole implementation ledger.

- [x] **T001** CONSUMER-QUALITY.md ครอบคลุม 6 ชั้น และเทสต์ว่าทุก lane/criterion มีในเอกสาร [key:runtime-reference] [kind:implementation] [paths:.claude/harness/CONSUMER-QUALITY.md,.claude/harness/tests/consumer-quality-reference.test.mjs,.claude/tests/run-all.sh,.claude/tests/README.md] [claims:runtime-reference-six-layers-capability-findings-capabilities-cr,runtime-reference-six-layers-pyramid-readiness] — verify: `node --test .claude/harness/tests/consumer-quality-reference.test.mjs`
- [x] **T002** SKILL.md และ references ครอบคลุมทุกชั้น [key:onboard-skill] [kind:implementation] [paths:.claude/skills/onboard/**,.claude/harness/tests/codebase-discovery.test.mjs] [claims:onboard-covers-layers-skill-md-references-guides-md,onboard-covers-layers-skill-catalog] — verify: `node --test .claude/tests/docs/skill-catalog.test.mjs .claude/harness/tests/codebase-discovery.test.mjs`
