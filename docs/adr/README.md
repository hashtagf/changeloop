# Architecture decision records

Each record states one durable decision about how Change Loop works: the
context that forced it, the choice, what it costs, and what was rejected.
A record is not changed after it is accepted; a later decision supersedes it
with a new record that links back. The contracts themselves live in
[WORKFLOW.md](../../WORKFLOW.md), the [lifecycle phases](../../.claude/harness/lifecycle/),
[EVIDENCE.md](../../.claude/harness/EVIDENCE.md), and
[CONSUMER-QUALITY.md](../../.claude/harness/CONSUMER-QUALITY.md); a record
explains why, not what.

| Record | Decision | Status |
|---|---|---|
| [0001](0001-openspec-is-the-agreement.md) | The compiled OpenSpec packet is the agreement | Accepted |
| [0002](0002-land-is-the-single-hard-gate.md) | Land is the single hard gate, and it never commits | Accepted |
| [0003](0003-isolated-build-and-uncommitted-land.md) | Build in an isolated workspace; Land applies uncommitted diffs | Accepted |
| [0004](0004-guards-advise.md) | Live guards advise rather than refuse | Accepted |
| [0005](0005-ratchets-with-floors.md) | Quality is enforced by ratchets with floors | Accepted |
| [0006](0006-six-layer-quality-with-feedback.md) | Six quality layers, ending in a feedback loop | Accepted |
