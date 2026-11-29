# ผลการพิสูจน์

ผ่านครบทั้ง 4 ด่าน · มี AI review ตรวจแล้ว

## ผลแต่ละด่าน

| ด่านตรวจ | ผล | สิ่งที่ตรวจเห็น | เวลา |
|---|---|---|---|
| จำนวนเทสต์ที่พบ (`discovery`) | ผ่าน | 8 discovered; minimum 1 | 7.6 s |
| AI review (`review`) | ผ่าน | F1 is closed. `listing()` at quality-discovery.mjs:254-256 now runs the tool's `--version` probe first. If the probe fails, the wrapper writes "formatter not i… | 0.0 s |
| ตรวจคุณภาพโค้ด (`static-analysis`) | ผ่าน | consumer quality reduced; lanes 25; failed 0; unavailable 0; reduced assurance 6; exit 0; 149276ms; readiness observed | 149.3 s |
| เทสต์ของโปรเจกต์ (`test`) | ผ่าน | exit 0; 7614ms; readiness observed; critical cases not declared | 7.6 s |

## สิ่งที่ reviewer ฝากไว้ (ยังไม่ได้ทำ ต้องตัดสินใจใน change ใหม่)

- **The formatter is installed but `prettier .` matches no files (prettier exits 2, "No files matching the pattern").** — The lane errors instead of reporting clean or unmeasured. The agreement does not say which outcome readiness should show.
- **The formatter is declared and installed but cannot parse a file (prettier or ruff exits 2).** — The wrapper passes exit 2 through as a lane error. The agreement does not say whether a parse error should be a lane failure or a per-file finding.

## Advisory

ไม่มี

## Review

ดู ภาคผนวก: ผล review ใน proposal.md

## บันทึกทางเทคนิค

สรุป proof run ที่ Land ยอมรับ receipt ตัวจริงอยู่ใน proof store ของเครื่อง SHA-256 ใช้ระบุแต่ละตัว

| Proof run | สถานะ | Workspace hash | Contract fingerprint |
|---|---|---|---|
| `proof-1795890494520` | pass | 280fe5c0e5c0029e9e0442f29b9f00655fe2828f4d7cd088f3c89fe707544a35 | d48ab19c6949eaef7c07e71bad2ccd918db6e27050259354eecab7ddf7fe3454 |

### Provider

| Provider | Claim | สถานะ | ผลที่สังเกต | คำสั่ง | เวลา | SHA-256 ของ receipt |
|---|---|---|---|---|---|---|
| discovery | secret-scan-lane-secret-scan, secret-scan-lane-secret-scan-2, secret-scan-adapter-gitleaks-json, dependency-vulnerabilities-adapter-npm-audit-json, dependency-vulnerabilities-adapter-govulncheck-json, dependency-vulnerabilities-adapter, security-scan-adapter-semgrep-json, security-scan-adapter-bandit-json, formatting-adapter-format-list, formatting-adapter-format-list-2, api-compatibility, static-readiness-readiness-static, static-readiness-readiness, static-readiness-readiness-2 | pass | 8 discovered; minimum 1 | sh -c (node --test .claude/harness/tests/secret-scan.test.mjs) && (node --test .claude/harness/tests/static-adapters.test.mjs) && (node --test .claude/harness/tests/static-readiness.test.mjs .claude/harness/tests/pyramid-readiness.test.mjs .claude/harness/tests/repository-onboarding.test.mjs) && (node --test scripts/quality/test/repository-findings.test.mjs .claude/tests/harness/test-registration.test.mjs .claude/tests/harness/test-readme-coverage.test.mjs) | 7.6 s | 7b6b53c1c4da1fd3f0f4cf65156e10b0d35ef5910a4c29e2d225c8a622ca2467 |
| review | secret-scan-lane-secret-scan, secret-scan-lane-secret-scan-2, secret-scan-adapter-gitleaks-json, dependency-vulnerabilities-adapter-npm-audit-json, dependency-vulnerabilities-adapter-govulncheck-json, dependency-vulnerabilities-adapter, security-scan-adapter-semgrep-json, security-scan-adapter-bandit-json, formatting-adapter-format-list, formatting-adapter-format-list-2, api-compatibility, static-readiness-readiness-static, static-readiness-readiness, static-readiness-readiness-2 | pass | F1 is closed. `listing()` at quality-discovery.mjs:254-256 now runs the tool's `--version` probe first. If the probe fails, the wrapper writes "formatter not installed" to stderr and exits 2, before it runs the listing or prints the marker. A missing tool is exactly the case that exits 1 (`npx --no-install prettier` with no node_modules, or `python -m ruff` with no module), so it now fails the lane instead of producing a clean marker-only report. Once the probe passes, exit 1 from `prettier --list-different` or `ruff format --check` means only "files differ", and both tools use exit 2 for real errors, which the wrapper passes through. The gofmt branch is unchanged and still correct. static-readiness.test.mjs:46-61 adds the regression F1 asked for: a stub `python`/`python3` on PATH exits 1 with "No module named ruff", the test runs the drafted command, and it asserts exit 2, no done marker, and the stderr message. The prettier/npx form is covered only by a check on the command string, not by running it. It uses the same wrapper, so that gap is minor. The OpenAPI detection repair (now column-0 YAML keys and a top-level JSON key check over 8 KB and up to 5000 files, with likely spec names ranked first) narrows the false positives from the earlier minor finding. It still has a bounded window. | — | 0.0 s | 7393dbe15c787f3d6b48d8c0a6cb39c895c888219d31b6a2aeb81af18f9daefc |
| static-analysis | secret-scan-lane-secret-scan, secret-scan-lane-secret-scan-2, secret-scan-adapter-gitleaks-json, dependency-vulnerabilities-adapter-npm-audit-json, dependency-vulnerabilities-adapter-govulncheck-json, dependency-vulnerabilities-adapter, security-scan-adapter-semgrep-json, security-scan-adapter-bandit-json, formatting-adapter-format-list, formatting-adapter-format-list-2, api-compatibility, static-readiness-readiness-static, static-readiness-readiness, static-readiness-readiness-2 | pass | consumer quality reduced; lanes 25; failed 0; unavailable 0; reduced assurance 6; exit 0; 149276ms; readiness observed | node .claude/harness/foundation.mjs quality-run --enforce | 149.3 s | 37226e3b31bc93a19c609b10c2398ce8ac5fc5912c5e734a5eb12fa6450f078c |
| test | secret-scan-lane-secret-scan, secret-scan-lane-secret-scan-2, secret-scan-adapter-gitleaks-json, dependency-vulnerabilities-adapter-npm-audit-json, dependency-vulnerabilities-adapter-govulncheck-json, dependency-vulnerabilities-adapter, security-scan-adapter-semgrep-json, security-scan-adapter-bandit-json, formatting-adapter-format-list, formatting-adapter-format-list-2, api-compatibility, static-readiness-readiness-static, static-readiness-readiness, static-readiness-readiness-2 | pass | exit 0; 7614ms; readiness observed; critical cases not declared | sh -c (node --test .claude/harness/tests/secret-scan.test.mjs) && (node --test .claude/harness/tests/static-adapters.test.mjs) && (node --test .claude/harness/tests/static-readiness.test.mjs .claude/harness/tests/pyramid-readiness.test.mjs .claude/harness/tests/repository-onboarding.test.mjs) && (node --test scripts/quality/test/repository-findings.test.mjs .claude/tests/harness/test-registration.test.mjs .claude/tests/harness/test-readme-coverage.test.mjs) | 7.6 s | 94fa69295feab2fe60563cb79e94bd33b798c9bfe1e8c475785b99d3d8760203 |
