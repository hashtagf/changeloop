# ผลการพิสูจน์

ผ่านครบทั้ง 4 ด่าน · มี AI review ตรวจแล้ว

## ผลแต่ละด่าน

| ด่านตรวจ | ผล | สิ่งที่ตรวจเห็น | เวลา |
|---|---|---|---|
| จำนวนเทสต์ที่พบ (`discovery`) | ผ่าน | 8 discovered; minimum 1 | 0.6 s |
| AI review (`review`) | ผ่าน | The coverage-part job now adds node_modules/.bin to GITHUB_PATH and has an Ensure jq step, matching the deterministic job. The new test asserts both for both j… | 0.0 s |
| ตรวจคุณภาพโค้ด (`static-analysis`) | ผ่าน | consumer quality reduced; lanes 28; failed 0; unavailable 0; reduced assurance 5; exit 0; 38246ms; readiness observed | 38.2 s |
| เทสต์ของโปรเจกต์ (`test`) | ผ่าน | exit 0; 568ms; readiness observed; critical cases not declared | 0.6 s |

## Advisory

- deployment: policy-inferred-unwired

## Review

ดู ภาคผนวก: ผล review ใน proposal.md

## บันทึกทางเทคนิค

สรุป proof run ที่ Land ยอมรับ receipt ตัวจริงอยู่ใน proof store ของเครื่อง SHA-256 ใช้ระบุแต่ละตัว

| Proof run | สถานะ | Workspace hash | Contract fingerprint |
|---|---|---|---|
| `proof-1795973269482` | pass | 3405b51a312fce30d6238de2acdd8cec5eb4b33e26dc777ddc4e16f864dd1a6e | b7fb86ad84f0c84ee76bc7881d6343e82037f50984255162fef0578088bef558 |

### Provider

| Provider | Claim | สถานะ | ผลที่สังเกต | คำสั่ง | เวลา | SHA-256 ของ receipt |
|---|---|---|---|---|---|---|
| discovery | coverage-env-parity | pass | 8 discovered; minimum 1 | sh -c node --test scripts/quality/test/coverage-ratchet.test.mjs | 0.6 s | cf7150c91c1e15ff77f2a1b2ccfaa7f57bfed4d7b354093cdc1bf9c4cc6f65c2 |
| review | coverage-env-parity | pass | The coverage-part job now adds node_modules/.bin to GITHUB_PATH and has an Ensure jq step, matching the deterministic job. The new test asserts both for both jobs and would have failed before the change. No defects found in the diff. The test's jq assertion only matches the step name text, which is minor and not filed. No test, static-analysis or discovery evidence was supplied, so this rests on reading the diff. | — | 0.0 s | 4213d1920d927b712dddc188cc7999a2540795d87ce054794923392dab75de7f |
| static-analysis | coverage-env-parity | pass | consumer quality reduced; lanes 28; failed 0; unavailable 0; reduced assurance 5; exit 0; 38246ms; readiness observed | node .claude/harness/foundation.mjs quality-run --enforce | 38.2 s | 263b752359221638aaef894d7aaf37c3fd3b9c2b77dd2e0aa182561509e9064f |
| test | coverage-env-parity | pass | exit 0; 568ms; readiness observed; critical cases not declared | sh -c node --test scripts/quality/test/coverage-ratchet.test.mjs | 0.6 s | 0437c99bb524686e3472f92e3b6b0767e14f706204df4b618ce9b7402a656a21 |
