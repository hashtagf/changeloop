# Review rules

These rules are **advisory**. Change Loop sends this file to the AI reviewer
as guidance for what to look for and how to report it. They never change
whether a review passes; Change Loop's review contract decides that.

Owner: <name or team who maintains these rules>

This project owns this file: edit it freely. Change Loop creates it only when
it is missing and never overwrites it. Keep it under 32 KiB; a larger file is
not sent to the reviewer. An empty file counts as absent. Editing this file
makes existing reviews stale, so the next Prove reviews again.

## Passes

Review in this order, against the change's agreement rather than personal
preference.

1. **Correctness.** Every promised behavior holds, including error, empty,
   boundary, and permission paths, not only the happy path.
2. **Tests and evidence.** Each behavior change has a test at the lowest level
   that would catch its failure. No check was weakened to make it pass.
3. **Security and secrets.** No secret, token, or personal data is logged,
   committed, or exposed. Untrusted input is validated.
4. **Compatibility and migrations.** Public APIs, stored data, and config keep
   working for existing users, or the change states the migration.
5. **Documentation.** User-facing docs and examples match the new behavior.

## Risk levels

<!-- Advisory. A change's level is the higher of the level of the paths it touches and the level its draft declares; the approval page shows it with a checklist. Fill Paths with this project's areas (onboard drafts them from sensitive paths). Legacy low/medium/high/critical tables still work. -->

| Level | ระดับ | นิยาม | Paths | Approval | Controls |
|---|---|---|---|---|---|
| L1 | Minimal Risk | งานที่ผิดแล้วกระทบน้อยมาก แก้กลับง่าย เช่น ข้อความ สีปุ่ม เอกสาร | `docs/**` | Self Review: AI Review + Self Review ไม่ต้องให้ Lead อนุมัติ | AI Review, Self Review, automated test ที่เกี่ยวข้อง |
| L2 | Low Risk | งานที่กระทบจำกัดในจุดเดียว เช่น filter, layout, bug ทั่วไป | `<ordinary app paths>` | Peer Review: AI Review + Peer Review | AI Review, Peer Review, Functional Test (ไม่ต้อง solution review) |
| L3 | Moderate Risk | งานที่เพิ่มหรือเปลี่ยนพฤติกรรมของระบบ เช่น feature ใหม่, API, dashboard, business logic | `<feature and API paths>` | Lead Review: Team Lead อนุมัติ | Requirement review, Solution review ก่อนลงมือ, Code review, Integration test |
| L4 | High Risk | งานที่กระทบเงิน สิทธิ์ หรือข้อมูล เช่น payment, permission, DB migration, สูตรเงิน | `<payments, auth, or data paths>` | Expert Review: Team Lead + Domain Expert อนุมัติ @<domain-expert> | Solution approval ก่อนลงมือ, Architecture review, Security review, Regression test, Rollback plan |
| L5 | Critical Risk | งานแกนของระบบที่ผิดแล้วธุรกิจเสียหายวงกว้าง เช่น wallet engine, core platform, authentication, core finance | `<core platform or finance paths>` | Governance Review: ผู้มีอำนาจรับความเสี่ยง (risk-acceptance authority) อนุมัติ @<risk-owner> | Business impact analysis, Architecture approval, Cross-team review, Security และ Failure scenario test, Recovery plan, Controlled deployment |

## Severity

| Severity | Meaning |
|---|---|
| blocker | Wrong behavior would ship, data could be lost, or a secret is exposed |
| major | A realistic scenario fails or a contract drifts |
| minor | Correct but harder to maintain or read |
| nit | Style or wording only |

Report at most 3 nits per review. Name the file, line, and a concrete failure
scenario for every blocker and major finding.

## Exclusions

Do not review or request changes to:

- generated files and build output;
- lockfiles;
- vendored or third-party code;
- <add project-specific exclusions>.
