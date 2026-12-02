# 0008. Module boundaries understand architecture layers

**Status:** Accepted

## Context

The module-boundaries lane judged which module may import which, so a backend
built as domain, port, application, and adapter inside every module could not
express "inward only". Agents then put code in the wrong layer and the lane
could not say so; allow-all baselines hid existing wrong-way imports.

## Decision

A `layers` option on the lane names a template (`hexagonal`, `clean`,
`layered`) or an ordered layer list plus a module glob. Inside a module a
layer may import itself and inner layers; across modules only the template's
cross-module edges are allowed; `shared` and `outer` have their own rules;
`pure` layers may not import `forbidden` frameworks. Edges come from the
import graph, so every language it reads is judged the same way. Each finding
names the fix (for example, declare an interface in the port and inject it).
`layerOf(path, config)` exposes where a file belongs. The `architecture-map`
prose criterion checks that a document states the layers, the direction, and
where code goes, and that every named layer has real paths.

## Consequences

- Wrong-way imports fail with a fix; existing ones are baselined, not allowed.
- Lanes without `layers` keep their digest and results.
- A project must declare its layers; the harness does not guess them.

## Alternatives considered

- **Language-specific architecture tests only:** repeat the same rule per stack.
- **Guidance in prose only:** not enforced, so agents drift.
