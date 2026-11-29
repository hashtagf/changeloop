# ผลการพิสูจน์

ผ่านครบทั้ง 4 ด่าน · มี AI review ตรวจแล้ว

## ผลแต่ละด่าน

| ด่านตรวจ | ผล | สิ่งที่ตรวจเห็น | เวลา |
|---|---|---|---|
| จำนวนเทสต์ที่พบ (`discovery`) | ผ่าน | 4 discovered; minimum 1 | 17.8 s |
| AI review (`review`) | ผ่าน | Delta review of the 14 scoped paths found no blocker or major defects. The changes hold together: `configured-reviewer.mjs` imports `REVIEW_FINDING_CODE_INSTRU… | 0.0 s |
| ตรวจคุณภาพโค้ด (`static-analysis`) | ผ่าน | consumer quality reduced; lanes 25; failed 0; unavailable 0; reduced assurance 5; exit 0; 152483ms; readiness observed | 152.5 s |
| เทสต์ของโปรเจกต์ (`test`) | ผ่าน | exit 0; 17824ms; readiness observed; critical cases not declared | 17.8 s |

## สิ่งที่ reviewer ฝากไว้ (ยังไม่ได้ทำ ต้องตัดสินใจใน change ใหม่)

- **A design.md Decisions section that mixes Decision ID blocks with free prose, while change.json has decisions[]** — The tests cover only all-prose and all-block sections, so it is unclear how `durableDecisionProse` treats a partly structured section.
- **An added requirement that differs from a canonical name only in case, spacing, or punctuation** — `addedPreexistingIssues` compares names normalised through `named()`, but the tests use only an exact name, so the normalisation boundary is untested.
- **A finding with code: null, which the schema allows, passed through `normalizeReviewCompletionFindings` and the lessons counting** — Null is the schema's explicit 'no category' value. The new tests check an absent code, an unlisted code, and a malformed code, but not null.

## Advisory

- compatibility: policy-inferred-unwired

## Review

ดู ภาคผนวก: ผล review ใน proposal.md

## บันทึกทางเทคนิค

สรุป proof run ที่ Land ยอมรับ receipt ตัวจริงอยู่ใน proof store ของเครื่อง SHA-256 ใช้ระบุแต่ละตัว

| Proof run | สถานะ | Workspace hash | Contract fingerprint |
|---|---|---|---|
| `proof-1795921586812` | pass | 07b6eac3d823c4808ab6446b52f206229aed4dab1929c224b4f8ebf351c37dc5 | 7684571fd0beac3937e14d3e9883f65d7d406515d3586ba2a9293157e27d6407 |

### Provider

| Provider | Claim | สถานะ | ผลที่สังเกต | คำสั่ง | เวลา | SHA-256 ของ receipt |
|---|---|---|---|---|---|---|
| discovery | review-finding-codes-review-schema, review-finding-codes-lessons, review-finding-codes-review, review-finding-codes-attempt, added-preexisting-at-intake-draft-requirement-docs-added, added-preexisting-at-intake-draft-requirement, lessons-recorded-cloop-lessons, lessons-recorded-scorecard, decisions-prose-at-intake-draft-folder, decisions-prose-at-intake-draft-folder-2, decisions-prose-at-intake-draft-folder-3 | pass | 4 discovered; minimum 1 | sh -c (node --test .claude/harness/tests/review-finding-codes.test.mjs .claude/harness/tests/configured-reviewer.test.mjs .claude/harness/tests/claude-review-operation.test.mjs .claude/harness/tests/review-repair-attempt.test.mjs) && (node --test .claude/harness/tests/draft-intake-contract.test.mjs .claude/harness/tests/draft-folder.test.mjs) && (node --test scripts/quality/test/scorecard.test.mjs .claude/tests/harness/test-registration.test.mjs .claude/tests/harness/test-readme-coverage.test.mjs) && (node --test .claude/harness/tests/draft-intake-contract.test.mjs) | 17.8 s | ac4962deabc91eb408ffb5a0979376941ef0b8a2a9210b6961fa97ae8937a0d5 |
| review | review-finding-codes-review-schema, review-finding-codes-lessons, review-finding-codes-review, review-finding-codes-attempt, added-preexisting-at-intake-draft-requirement-docs-added, added-preexisting-at-intake-draft-requirement, lessons-recorded-cloop-lessons, lessons-recorded-scorecard, decisions-prose-at-intake-draft-folder, decisions-prose-at-intake-draft-folder-2, decisions-prose-at-intake-draft-folder-3 | pass | Delta review of the 14 scoped paths found no blocker or major defects. The changes hold together: `configured-reviewer.mjs` imports `REVIEW_FINDING_CODE_INSTRUCTIONS`, which exists in `review-diff.mjs:395` and ends in "and " so the prompt sentence still reads correctly. The rewritten `review-repair-attempt` tests now check list-only codes: a listed code is kept, while an unlisted kebab-case code or a malformed one is dropped. The new `draft-intake-contract.test.mjs` matches the actual issue messages in `draft-folder.mjs:38` and `added-preexisting.mjs:41`, uses the `tempProject` fixture correctly, and covers the Thai heading and the accepted partitions. Every file named in the four new `lessons.md` rows exists. The `contract-invalid` row comes first, so the code matcher in `lessons-runtime.mjs` (`enforcedBy`) binds to it, and `enforcementKind` marks it as a check. The `test-cannot-fail` row uses the `judgment:` form that `lesson-enforcement.mjs` recognises. The scorecard detail format "N lesson(s), each enforced" fits the `split(" ")[0]` parse. Two minor test gaps remain. The current evidence is stale, and the static-analysis lane failed one lane that this review could not tie to the scoped paths. | — | 0.0 s | e2461c9fae707a4d16c378ddfa2d021a87297809f09b81907d10b314a3a37c4f |
| static-analysis | review-finding-codes-review-schema, review-finding-codes-lessons, review-finding-codes-review, review-finding-codes-attempt, added-preexisting-at-intake-draft-requirement-docs-added, added-preexisting-at-intake-draft-requirement, lessons-recorded-cloop-lessons, lessons-recorded-scorecard, decisions-prose-at-intake-draft-folder, decisions-prose-at-intake-draft-folder-2, decisions-prose-at-intake-draft-folder-3 | pass | consumer quality reduced; lanes 25; failed 0; unavailable 0; reduced assurance 5; exit 0; 152483ms; readiness observed | node .claude/harness/foundation.mjs quality-run --enforce | 152.5 s | 2a7d0c81e0a1df5144dbf61f69839280fb24847176d950e7d21deedda0b456f8 |
| test | review-finding-codes-review-schema, review-finding-codes-lessons, review-finding-codes-review, review-finding-codes-attempt, added-preexisting-at-intake-draft-requirement-docs-added, added-preexisting-at-intake-draft-requirement, lessons-recorded-cloop-lessons, lessons-recorded-scorecard, decisions-prose-at-intake-draft-folder, decisions-prose-at-intake-draft-folder-2, decisions-prose-at-intake-draft-folder-3 | pass | exit 0; 17824ms; readiness observed; critical cases not declared | sh -c (node --test .claude/harness/tests/review-finding-codes.test.mjs .claude/harness/tests/configured-reviewer.test.mjs .claude/harness/tests/claude-review-operation.test.mjs .claude/harness/tests/review-repair-attempt.test.mjs) && (node --test .claude/harness/tests/draft-intake-contract.test.mjs .claude/harness/tests/draft-folder.test.mjs) && (node --test scripts/quality/test/scorecard.test.mjs .claude/tests/harness/test-registration.test.mjs .claude/tests/harness/test-readme-coverage.test.mjs) && (node --test .claude/harness/tests/draft-intake-contract.test.mjs) | 17.8 s | cfd50c1afcdde9e389b8ff8f4ecde2c125922643330775f14bcdd8a84de85abd |
