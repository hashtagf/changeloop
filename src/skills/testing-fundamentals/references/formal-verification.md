# Formal verification

Use it where a bug costs the most and tests reach the least: races and
interleavings, retries and crash recovery, state machines with many paths,
parsers, protocols, and unsafe or memory-level code.

## Pick the property, then the cheapest tool that can break it

Write the property as one sentence a user would care about. Safety: "two
workers never own the same job." Liveness: "every accepted request
eventually completes or fails." Then climb only as far as needed:

1. Property-based tests or fuzzing (fast-check, Hypothesis, QuickCheck,
   cargo-fuzz).
2. Model checking the code itself (loom for Rust interleavings, Kani, CBMC).
3. Model checking a specification (TLA+ with TLC or Apalache, Alloy, P).
4. Proof (Lean 4, Dafny, Coq, Verus).

Stop at the first rung that can find the bug you fear.

## Make the check discriminate

- Seed a known bug (the past incident, a removed lock, a skipped retry guard).
  The checker must report it with a counterexample. Restore the code and
  confirm it passes. A checker that never failed proves nothing.
- State the bounds beside every result: actors, retries, lost messages, depth.
  "Holds for 3 workers and 2 crashes" is not "correct".
- For a proof, list every axiom, `sorry`, `admit`, `native_decide`, and trusted
  external function. An unproven gap is reported, never hidden.

## Keep the model true to the code

- In the model's header, map each action to the code path it abstracts.
- When verified code changes, update the model to describe the code as it is
  now, rerun, and classify each failure as drift in the model or a bug in the
  code. Never weaken the property to make a run pass.
- Turn each counterexample into the shortest trace, then into a regression
  test at the lowest level that reproduces it.
- For review, draw the model as a Mermaid state diagram with the violating
  path marked; owners can check behavior without reading the specification.

## Harness

With Change Loop, the checker runs as a project provider bound to a claim, so
its result is a receipt; a model, diagram, or narrative is not proof. Long or
paid runs need the user's budget. Otherwise CI output is proof.
