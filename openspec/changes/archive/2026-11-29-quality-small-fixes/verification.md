# ผลการพิสูจน์

ผ่านครบทั้ง 4 ด่าน · มี AI review ตรวจแล้ว

## ผลแต่ละด่าน

| ด่านตรวจ | ผล | สิ่งที่ตรวจเห็น | เวลา |
|---|---|---|---|
| จำนวนเทสต์ที่พบ (`discovery`) | ผ่าน | 11 discovered; minimum 1 | 3.3 s |
| AI review (`review`) | ผ่าน | I found no blocker or major defects in the dispatched hunks. - **Glob scan:** `globFiles` now starts at the pattern's fixed folder. Existence checks stop at th… | 0.0 s |
| ตรวจคุณภาพโค้ด (`static-analysis`) | ผ่าน | consumer quality reduced; lanes 25; failed 0; unavailable 0; reduced assurance 5; exit 0; 150234ms; readiness observed | 150.2 s |
| เทสต์ของโปรเจกต์ (`test`) | ผ่าน | exit 0; 3328ms; readiness observed; critical cases not declared | 3.3 s |

## สิ่งที่ reviewer ฝากไว้ (ยังไม่ได้ทำ ต้องตัดสินใจใน change ใหม่)

- **An import inside an existing cycle is removed, or a file in the cycle is renamed, while the cycle remains** — Keying the rule on file-level internal imports makes these look like new findings to the ratchet. The agreement names only added imports and unchanged cycles.
- **invariant-properties and risk-levels go unmeasured when their glob passes the scan limit** — The requirement says the rule applies to these rows, but none of the listed scenarios covers them.
- **A glob in the feature map or REVIEW.md starts with ../ or points outside the repository** — The walk now starts at the pattern's fixed folder, so the agreement should say whether such patterns are rejected or resolved.
- **A subdirectory cannot be read during a glob walk** — `entriesOf` treats it as empty, so the result may be 'no such file' instead of unmeasured.

## Advisory

ไม่มี

## Review

ดู ภาคผนวก: ผล review ใน proposal.md

## บันทึกทางเทคนิค

สรุป proof run ที่ Land ยอมรับ receipt ตัวจริงอยู่ใน proof store ของเครื่อง SHA-256 ใช้ระบุแต่ละตัว

| Proof run | สถานะ | Workspace hash | Contract fingerprint |
|---|---|---|---|
| `proof-1795925139652` | pass | e1a64d700c2fcae3c10a5de563f726a7f0e7a9e68dcd6f3e681b48f7a459005f | 9058eff63743f7a321937c63f2c02ef36d6e2325156b9bb748107b731a2e4dd2 |

### Provider

| Provider | Claim | สถานะ | ผลที่สังเกต | คำสั่ง | เวลา | SHA-256 ของ receipt |
|---|---|---|---|---|---|---|
| discovery | glob-scan-limit-glob-tests-e2e, glob-scan-limit-readiness-critical-journeys, glob-scan-limit-readiness, cycle-internal-edges-import-b-a, cycle-internal-edges-ratchet, cycle-internal-edges-lane, dotted-link-names-1, dotted-link-names-2, runbooks-readiness, runbooks-readiness-2, runbooks-readiness-3, runbooks-readiness-4, runbooks-readiness-5 | pass | 11 discovered; minimum 1 | sh -c (node --test .claude/harness/tests/verification-readiness.test.mjs .claude/harness/tests/review-readiness.test.mjs) && (node --test .claude/harness/tests/import-graph.test.mjs .claude/harness/tests/findings-ratchet.test.mjs) && (node --test .claude/harness/tests/prose-readiness.test.mjs) | 3.3 s | 71410ffba8e45824351ae75693d0da9afc9be9c7c879b0f4eed3cd29c24687ec |
| review | glob-scan-limit-glob-tests-e2e, glob-scan-limit-readiness-critical-journeys, glob-scan-limit-readiness, cycle-internal-edges-import-b-a, cycle-internal-edges-ratchet, cycle-internal-edges-lane, dotted-link-names-1, dotted-link-names-2, runbooks-readiness, runbooks-readiness-2, runbooks-readiness-3, runbooks-readiness-4, runbooks-readiness-5 | pass | I found no blocker or major defects in the dispatched hunks.  - **Glob scan:** `globFiles` now starts at the pattern's fixed folder. Existence checks stop at the first match. A scan past the entry limit throws `glob-scan-limit`. `attempt()` catches that error and records the reason against critical-journeys, invariant-properties and risk-levels (plus review-policy and critical-approval). `criterionRow` then turns those rows into unmeasured with the reason. - **Import cycles:** the cycle digest now covers the members and their internal imports, and a `cycles: internal-imports` config marker makes older baselines pass as reduced and ask to be recorded again. - **Links:** only a `..` or `../` normalized path counts as leaving the repo. - **Runbooks:** `charts/` counts as a deploy only when it holds `charts/<name>/Chart.yaml`.  There are five minor findings: 1. Because the digest includes file paths, removing one of a cycle's imports or renaming a file in a cycle now looks like a new finding to the ratchet. 2. The scan-limit-to-unmeasured path for invariant-properties and risk-levels has no test. 3. A glob with `../` now walks outside the repository. 4. Two scenarios (Dockerfile without a runbook → unmet; small repo → met as before) can't be confirmed from the diff alone. 5. The Helm-charts test checks only the `runbookFacts` result, not the readiness row status. | — | 0.0 s | f4d4684be85447bc6eabc82bfa6f3ff064aec354cf166b6de3587d3f26be09db |
| static-analysis | glob-scan-limit-glob-tests-e2e, glob-scan-limit-readiness-critical-journeys, glob-scan-limit-readiness, cycle-internal-edges-import-b-a, cycle-internal-edges-ratchet, cycle-internal-edges-lane, dotted-link-names-1, dotted-link-names-2, runbooks-readiness, runbooks-readiness-2, runbooks-readiness-3, runbooks-readiness-4, runbooks-readiness-5 | pass | consumer quality reduced; lanes 25; failed 0; unavailable 0; reduced assurance 5; exit 0; 150234ms; readiness observed | node .claude/harness/foundation.mjs quality-run --enforce | 150.2 s | ae08131fa35ab46ae6e25dd99e474a27fb70791abd9e1fcc8525c4efe499744b |
| test | glob-scan-limit-glob-tests-e2e, glob-scan-limit-readiness-critical-journeys, glob-scan-limit-readiness, cycle-internal-edges-import-b-a, cycle-internal-edges-ratchet, cycle-internal-edges-lane, dotted-link-names-1, dotted-link-names-2, runbooks-readiness, runbooks-readiness-2, runbooks-readiness-3, runbooks-readiness-4, runbooks-readiness-5 | pass | exit 0; 3328ms; readiness observed; critical cases not declared | sh -c (node --test .claude/harness/tests/verification-readiness.test.mjs .claude/harness/tests/review-readiness.test.mjs) && (node --test .claude/harness/tests/import-graph.test.mjs .claude/harness/tests/findings-ratchet.test.mjs) && (node --test .claude/harness/tests/prose-readiness.test.mjs) | 3.3 s | ef106248405163b164c845f989418b5d48cff26eb59dfc96dca797e955f660e9 |
