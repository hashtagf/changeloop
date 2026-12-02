# Codebase layer guide

Readiness judges the codebase top down; draft in this order: **domain** (each domain owns its data, invariants have tests, APIs have contracts), **architecture** (directed boundaries, no import cycles, no SDK bypass), **code architecture** (every file in the feature map, no dead files or copies, clean references), **code** (file and function size, cognitive complexity, nesting).

Lanes: `cloop quality discover` drafts `function-size`, `cognitive-complexity`, `import-cycles`, `dead-code` (knip or vulture when installed) and, with a feature map, `feature-ownership`; once domains exist, rerun it for `data-domains`, `domain-invariants`, `api-contracts`, `shared-sdk`, `reference-implementations`. Floors: file 1000 lines (`ceiling`), function 80 (`maxLines`), cognitive 15 (`maxComplexity`), nesting 5 (`maxDepth`), copy window 8 (`window`), cycles 0. Stricter is fine; a looser or undeclared setting leaves the row unmet. Today's findings become the baseline after the user's decision. Add `proposals.module-boundaries` with intended directions only. When folders already follow `<modules>/<name>/{domain,port,application,adapter}` (or clean/layered names) the proposal carries `layers` (template + module glob, plus `shared`/`outer` globs for kernel/platform and `forbidden` specifiers for domain purity) instead of allow-all; wrong directions already in the code are baselined, never allowed. Static and verification: built-in `secret-scan` needs no tool; add formatting, vulnerability, security, and API lanes only over tools the project has (discovery drafts them). Mark critical journeys (`features[].journey.critical`, outcomes, e2e), propose a test environment (docker-compose.test.yml or testcontainers) with seeded data, and a property-based test per invariant; never invent a test path.

Draft in `openspec/feature-map.json`, from the code and data stores; the user confirms each domain:

```json
{ "domains": [{ "id": "wallet", "name": "Wallet", "paths": ["internal/wallet/**"],
    "api": ["internal/wallet/service.go"], "contract": ["contracts/wallet.yaml"],
    "data": [{ "name": "wallet_balances" }, { "name": "ledger", "match": "LEDGER_\\w+" }],
    "invariants": [{ "id": "balance-never-negative", "statement": "A balance never goes below zero", "tests": ["internal/wallet/balance_test.go"] }],
    "references": [{ "pattern": "a use case with a transaction", "path": "internal/wallet/withdraw.go" }] }],
  "sdks": [{ "id": "payments", "paths": ["packages/payments/**"], "forbids": ["stripe"], "reason": "every transfer needs an idempotency key" }],
  "ignore": ["tools/**"] }
```

- `data`: what only this domain reads and writes; code elsewhere naming it in a string or as a property is a finding. One owner per name.
- `api`: the only files others may import (omit to leave the domain open); with `api`, name a `contract` inside the domain or under `contracts/`.
- `invariants`: rules that must never break, each with the test that fails when broken; propose rules, never invent test paths.
- `references`: the file to copy for a pattern, clean under every check; one per domain. `sdks.forbids`: imports only the SDK may use.
- `features[].journey: { critical, preconditions, outcomes, e2e }` marks a critical user journey and its end-to-end test (verification layer).
- `features[].domain` links a feature to its domain; `ignore` lists files no feature owns on purpose.

`cloop features --strict` checks the shape. The team playbook is `../playbook/engineering-playbook.md` (Thai `../playbook/engineering-playbook.th.md`).
