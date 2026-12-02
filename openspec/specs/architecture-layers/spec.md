# architecture-layers Specification

## Purpose
Layer-aware module boundaries: a template (hexagonal, clean, layered) or an explicit layer list names the layers of each module, and the module-boundaries lane judges every import edge the import graph reads, in any language, with a fix hint per finding.
## Requirements
### Requirement: layers-config-validated

The `layers` option of a module-boundaries lane SHALL accept `template` (`hexagonal`, `clean`, `layered`) or `layers` (at least two unique names, innermost first), a `module` glob, optional `crossModule`, `pure`, `shared`, `outer`, and `forbidden`. An unknown template, a missing module glob, or an undeclared layer name in `crossModule` or `pure` SHALL be rejected with an error.

#### Scenario: unknown template

- **WHEN** `layers.template` is `onion`
- **THEN** validation fails naming the supported templates

### Requirement: inward-only-imports

Inside one module a layer SHALL import only itself and inner layers. Across modules only the template's `crossModule` edges SHALL be allowed (hexagonal: adapter to domain and port). `shared` SHALL import only `shared`; `outer` SHALL be importable only by the outermost layer and SHALL NOT import modules. Every violation SHALL be a finding `boundary/<from>-><to>` (or `boundary/cross-module/...`) whose message carries a fix hint.

#### Scenario: domain imports adapter

- **WHEN** a domain file imports an adapter file of the same module
- **THEN** a `boundary/domain->adapter` finding is reported and its message says to declare an interface in port and inject it

#### Scenario: adapter imports another module's domain

- **WHEN** hexagonal modules are declared and an adapter imports another module's domain
- **THEN** no finding is reported

### Requirement: pure-layers-forbid-frameworks

Imports that leave the scanned files and match `forbidden` SHALL be findings `purity/<layer>` when the importing file is in a `pure` layer; other layers SHALL be unaffected.

#### Scenario: domain imports an ORM

- **WHEN** a domain file imports a specifier matching `forbidden`
- **THEN** a `purity/domain` finding is reported

### Requirement: layer-of-lookup

`layerOf(path, config)` SHALL return `{ module, layer, mayImport, mayImportOtherModules }` for a path inside a layer and null otherwise, so other surfaces can state where a file belongs.

#### Scenario: path outside any module

- **WHEN** `layerOf` is called with a path outside the module glob
- **THEN** it returns null
