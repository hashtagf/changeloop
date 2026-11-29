# ผลการพิสูจน์

ผ่านครบทั้ง 4 ด่าน · มี AI review ตรวจแล้ว

## ผลแต่ละด่าน

| ด่านตรวจ | ผล | สิ่งที่ตรวจเห็น | เวลา |
|---|---|---|---|
| จำนวนเทสต์ที่พบ (`discovery`) | ผ่าน | 5 discovered; minimum 1 | 0.1 s |
| AI review (`review`) | ผ่าน | I found no blocker, major or minor defects. The bug: the review attempt kept a finding's code but the receipt dropped it, so their digests never matched. Now b… | 0.0 s |
| ตรวจคุณภาพโค้ด (`static-analysis`) | ผ่าน | consumer quality reduced; lanes 25; failed 0; unavailable 0; reduced assurance 5; exit 0; 152176ms; readiness observed | 152.2 s |
| เทสต์ของโปรเจกต์ (`test`) | ผ่าน | exit 0; 111ms; readiness observed; reused Build task check T001 (same command, cwd, environment, content); critical cases not declared | 0.1 s |

## สิ่งที่ reviewer ฝากไว้ (ยังไม่ได้ทำ ต้องตัดสินใจใน change ใหม่)

- **Record a full receipt through receipt-runtime `reviewFindings` with a coded finding against a stored version-3 attempt, and check that the attempt-validity check accepts it** — The new test checks the two normalizers directly. It does not run the actual Prove path where the original error appeared, so a future change in how `flags.findings` is passed (for example, stripping `code`) would not be caught.
- **Unknown keys on raw findings (for example `bindingSource`) reaching either normalizer** — Both normalizers currently whitelist the same keys. Nothing guards against one side adding a field the other lacks, which would recreate this digest mismatch.

## Advisory

- compatibility: policy-inferred-unwired

## Review

ดู ภาคผนวก: ผล review ใน proposal.md

## บันทึกทางเทคนิค

สรุป proof run ที่ Land ยอมรับ receipt ตัวจริงอยู่ใน proof store ของเครื่อง SHA-256 ใช้ระบุแต่ละตัว

| Proof run | สถานะ | Workspace hash | Contract fingerprint |
|---|---|---|---|
| `proof-1795924748636` | pass | c1629c21141c1d874268a28fd5af711385dadc0bd665dbbe0382bcd2aa9c420e | 03764d54a4d8c1026a0365beb549adeeaef2c746d4b31da35ab4536c3cbb6c3f |

### Provider

| Provider | Claim | สถานะ | ผลที่สังเกต | คำสั่ง | เวลา | SHA-256 ของ receipt |
|---|---|---|---|---|---|---|
| discovery | receipt-finding-code-normalize-attempt-receipt, receipt-finding-code-normalize-receipt, receipt-finding-code-normalize | pass | 5 discovered; minimum 1 | sh -c node --test .claude/harness/tests/review-finding-codes.test.mjs | 0.1 s | 17f61ef17a143b8538b9dc2af5206ff5ba5f9e33fa27d087037d0b21e9ea294b |
| review | receipt-finding-code-normalize-attempt-receipt, receipt-finding-code-normalize-receipt, receipt-finding-code-normalize | pass | I found no blocker, major or minor defects. The bug: the review attempt kept a finding's code but the receipt dropped it, so their digests never matched. Now both sides go through one rule, `findingCodeField` (review-finding-codes.mjs:13). It keeps `{ code }` only when the value is a string on the fixed list; otherwise it adds no key. Both normalizers build rows with the same key order (review-attempt-values.mjs:101-115 and review-closure-receipts.mjs:31-46). That matters because `stableHash` is plain `JSON.stringify`, so key order affects the digest. The rows are then compared by `version23FindingsMatch` → `digestValuesEqual(attempt.findings, findings.items)` (review-protocol.mjs:184-193). Removing the old pattern and 64-character length checks changes nothing, because the list lookup already rejects anything those checks rejected. Other inputs were checked: null, undefined, a number, uppercase or padded strings ("Made Up"), and unlisted codes ("made-up", "flaky"). Both sides drop all of them the same way, so the digests still match. Stored receipts and attempts are compared as saved, not re-normalized, so older uncoded records keep their digests. The new test would fail without the receipt change: for "missing-failure-path", `deepEqual` would see a missing `code` key on the receipt row. The test's local `stableHash` copy matches the harness's (state-runtime.mjs:285). The CHANGELOG entry quotes an error message that really exists in receipt-runtime.mjs. No tests were run for this review, and the packet's test evidence is marked missing, so this verdict comes from reading the code only. | — | 0.0 s | c654ad013f921339b19c4b53d471ad0515dace6a41a21c4c386462e4235178ce |
| static-analysis | receipt-finding-code-normalize-attempt-receipt, receipt-finding-code-normalize-receipt, receipt-finding-code-normalize | pass | consumer quality reduced; lanes 25; failed 0; unavailable 0; reduced assurance 5; exit 0; 152176ms; readiness observed | node .claude/harness/foundation.mjs quality-run --enforce | 152.2 s | 5482c2bd8cc5e0f9be75c6b5c5fa25531595767d81ba52b6a00b69012b800517 |
| test | receipt-finding-code-normalize-attempt-receipt, receipt-finding-code-normalize-receipt, receipt-finding-code-normalize | pass | exit 0; 111ms; readiness observed; reused Build task check T001 (same command, cwd, environment, content); critical cases not declared | sh -c node --test .claude/harness/tests/review-finding-codes.test.mjs | 0.1 s | 65e3c41eaf252bdb2006559ca802d016f00dbfb998c45b16a8263e920514625c |
