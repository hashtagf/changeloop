# Engineering playbook

The quality pyramid (after Lauren Tan) as work a team can do. Invest most in
the lowest layers: the more the code and the checks enforce, the less depends
on an agent following instructions or a person catching it in review.
`cloop quality readiness --pretty` scores each layer; each row below is a
readiness criterion. Thai: `engineering-playbook.th.md`.

Principle: every mistake should make the system stronger. Ask how to prevent
the class of bug, not only how to fix this one.

## 1. Codebase: make wrong code hard to write

- **What**: data domains with one owner per piece of data; directed module
  boundaries without import cycles; shared SDKs for critical logic (payments
  with an idempotency key, a UI component library); a feature map that owns
  every file; reference implementations; small, simple functions.
- **Why**: low-quality code carries about 15 times the defects and takes 124%
  longer to change (Tornhill and Borg 2022); most models break unhealthy code
  more often when they edit it (Borg et al. 2026); files in and near import
  cycles change more (Oyetoyan et al. 2015); agents often reach the right file
  and pick the wrong function (RepoNav 2026).
- **How**: declare `domains` and `sdks` in `openspec/feature-map.json`
  (`../references/codebase-guide.md`); enable the codebase lanes; record today's findings as
  the baseline; repay debt through ordinary changes.
- **Output**: the feature map with domains, invariants, contracts, references,
  and SDKs; `quality/foundation-quality.json` with the codebase lanes and
  their baselines.
- **Done when**: every domain owns its data and names its API contract and a
  clean reference; every invariant has a test; boundaries have a direction and
  no cycle; no lane is set looser than its floor; no change adds a finding.
- **Readiness rows**: data-domains, domain-invariants, api-contracts,
  module-boundaries, import-cycles, shared-sdk, feature-map,
  feature-ownership, dead-code, duplication, reference-implementations,
  ui-tokens, file-size, function-size, cognitive-complexity, nesting-depth.
- **Owner**: tech lead and senior developers.

## 2. Static analysis: catch mistakes automatically

- **What**: formatting, type checking, lint, a secret scan, dependency
  vulnerabilities, security patterns, and API changes that break clients,
  checked without running the application; every message states the fix.
- **Why**: a check the agent runs itself replaces a reviewer repeating a rule;
  a committed key or a vulnerable package is caught before it ships.
- **How**: one lane per tool in the quality config (prettier/gofmt/ruff, npm
  audit/osv-scanner/govulncheck/pip-audit, semgrep/gosec/bandit, oasdiff); the
  secret scan is built in. `cloop quality run` is the single command.
- **Output**: `quality/foundation-quality.json` with the static lanes and baselines.
- **Done when**: every static lane ratchets with no remaining finding; no
  secret is committed.
- **Readiness rows**: lint, type-check, workaround-comments, formatting,
  secret-scan, dependency-vulnerabilities, security-scan, api-compatibility,
  ui-a11y-lint.
- **Owner**: tech lead, developers, and DevOps.

## 3. Verification: prove the work runs

- **What**: a fast, stable test lane; a verify route that starts the real
  application; coverage or CRAP; mutation testing; rendered UI checks.
- **Why**: running tests helps an agent more than any other check; Prove
  records evidence instead of "it's done".
- **How**: mark each critical journey in the feature map
  (`features[].journey: { critical, preconditions, outcomes, e2e }`), add a
  test environment (docker-compose.test.yml, testcontainers, or a test:env
  script) with seeded data, and test each domain invariant with a property
  library (fast-check, hypothesis, rapid, jqwik, proptest).
- **Output**: journeys in the feature map, end-to-end tests, a test
  environment, and property tests named by the invariants.
- **Done when**: every acceptance criterion has a check, every critical
  journey has an end-to-end test, the environment starts on demand, and Prove
  reaches `proven` with receipts.
- **Readiness rows**: tests, tests-fast, tests-stable, verify,
  critical-journeys, test-environment, invariant-properties, coverage,
  mutation, ui-rendered, ui-accessibility.
- **Owner**: tester, developers, PM, and DevOps.

## 4. Prose: teach what code cannot enforce

- **What**: an agent guide that is a map, not a manual; every rule in it names
  the check that enforces it, or why none can.
- **How**: keep CLAUDE.md/AGENTS.md under 200 lines with commands that exist
  and links that resolve; name and explain every domain in the feature map;
  record hard-to-reverse choices in docs/adr (or as durable decisions); write
  SECURITY.md; and keep docs/runbooks for a system that deploys.
- **Output**: a short agent guide, domain language, decision records,
  SECURITY.md, and runbooks.
- **Done when**: no rule is prose only, the rule registry has no issue, and
  every prose document an agent needs exists and is current.
- **Readiness rows**: lessons, guide-rules, guide-map, domain-language,
  decision-records, security-guide, runbooks, ui-design-doc.
- **Owner**: PM, tech lead, and domain experts.

## 5. Human review: spend people on what matters

- **What**: people decide outcomes, architecture, risk, and trade-offs; Land
  is the one human gate.
- **How**: a "Risk levels" table in REVIEW.md (Level | Paths | Approval):
  low (docs, small UI) passes on checks and AI review; medium (features, APIs)
  adds a developer; high (payments, permissions, migrations) adds the tech lead
  and a tester; critical (ledger, auth core, production infrastructure) names
  its approver and a rollback plan.
- **Output**: REVIEW.md with risk levels, CODEOWNERS for critical paths.
- **Done when**: every risky area has a level and an approval, critical areas
  have an owner and a rollback, most changes pass proof the first time, and
  few defects escape.
- **Readiness rows**: risk-levels, review-policy, critical-approval,
  incident-regressions, first-proof-pass, escaped-defects.
- **Owner**: tech lead, PM, security, and system owners.

## 6. Feedback loop: every mistake becomes a guardrail

- **What**: a recurring lesson becomes a check; a closed incident names its
  regression test; a repeated review finding becomes a rule.
- **How**: after each fix ask how to prevent the class of bug; write the
  lesson in openspec/lessons.md with the check that enforces it;
  `cloop lessons --pretty` drafts a check for each recurring finding.
- **Output**: openspec/lessons.md with an Enforced by cell per lesson,
  incident records with their regression tests.
- **Done when**: every lesson and incident names an existing check, and review
  repairs get rarer across the archived history.
- **Readiness rows** (layer 6): lessons, incident-regressions,
  lesson-enforcement, repeat-mistakes.
- **Owner**: everyone; the tech lead keeps the lessons current.

## Roles

| Role | Owns | Layers |
|---|---|---|
| Tech lead | architecture, guardrails, technical decisions | 1, 2, 5 |
| Developer | implementation, refactoring, automated tests | 1, 2, 3 |
| Tester | verification strategy, scenarios, evidence | 2, 3 |
| PM | outcomes, acceptance criteria, business rules | 3, 4, 5 |
| UX/UI | design system, visual verification | 1, 3, 5 |
| DevOps | CI, test environments, security gates | 2, 3 |
