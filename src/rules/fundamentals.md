# Rule: Fundamentals router

This always-on file detects which one skill to load. Skill bodies hold the
procedure; do not preload them.

## Conduct

- State consequential assumptions; investigate genuinely ambiguous
  direction.
- Put user decisions through the host's structured question tool
  (AskUserQuestion) when the session provides one, options with your
  recommendation first; otherwise ask in plain text. Verify every open
  decision was asked; record the answers in the change packet, not chat.
- Prefer no code, then stdlib/platform, installed dependencies, and finally the
  smallest new implementation.
- Keep every changed line traceable to the request. Do not bundle cleanup.
- Define a checkable outcome and continue until it is met.
- For a standard change, surface material NFRs in requirements and evidence;
  use Grounding v3 only for decisions the compiler cannot derive.
- The compiled OpenSpec agreement is the behavioral source of truth. Code and
  tests provide evidence; discoveries that change the agreement use one
  semantic amendment before implementation continues.
- Choose the faster of equally safe paths. Never cut security, error/data-loss
  handling, accessibility, evidence, regression contracts, or Land guards.
- Be terse but complete. Durable intent belongs in OpenSpec; machine status
  belongs in `.foundation/`.
- Skills supply judgment and procedures; the harness owns lifecycle, authority,
  evidence execution, receipts, budgets, and Land. Never create parallel state
  or treat a skill checklist as proof.
- Author one semantic draft or amendment with meaningful keys. The compiler
  owns artifact selection, stable IDs, cross-links, defaults, and validation;
  after Change, use `advance` instead of composing lifecycle primitives.

Load `coding-discipline` for a bug fix or Build edit whose scope,
assumptions, or diff size this digest does not settle.

## Skills

Only the Change Loop phase skills are offered automatically. The others
(engineering, design, delivery, catalog) stay out of every request: when one
applies, read `.claude/skills/<name>/SKILL.md`, and a user may invoke
`/<name>`. Catalog: `ls .claude/skills`. For a bug with an unknown cause load `debug-fundamentals` first;
for a refactor, `refactoring-fundamentals` first. Otherwise load one primary
construction skill for the task's hardest decision (for example local logic,
types, module boundary, abstraction depth → `programming-fundamentals`), and add
`security-fundamentals` only for a trust boundary and
`observability-fundamentals` only for a changed runtime failure surface. Read a
skill reference only when its named decision is active.

Catalog maintenance uses `skill-suite-auditor`; observed skill/description
comparisons use `skill-evaluation`. Neither a static audit nor a worker summary
creates proof. Author approved edits through `skill-creator`.
