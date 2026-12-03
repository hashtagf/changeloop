# requirement-completeness Specification

## Purpose
Requirement completeness: the PRD and UX/UI templates read as a checklist of what a change's requirements owe, so a project without PRD.md or uxui.md still drafts complete OpenSpec. It is advisory: it never refuses a draft or blocks Build.
## Requirements
### Requirement: completeness-from-typed-data

The system SHALL decide which items a draft owes (goal-kpi, pain-points, solution, stories, acceptance-failure, glossary, business-rules, state-model, nfr-measured, data-privacy, permission-matrix, error-messages, open-questions, ui-states, microcopy, visual-design, responsive, user-flow, navigation, design-objective, personas, information-architecture, user-journey, components, accessibility, input-validation, motion) only from typed draft data: `workType`, `riskSignals`, `impact`, task paths, and the advisory risk level. It SHALL NOT read prose.

#### Scenario: UI feature owes screen items

- **WHEN** a feature draft has a task path ending in `.tsx`
- **THEN** ui-states, microcopy, and user-flow are owed

#### Scenario: UI work owes its looks and screen sizes

- **WHEN** a draft with work type `feature` or `ui` has a UI task path
- **THEN** visual-design and responsive are owed; visual-design is satisfied by a design system or prototype reference, or by colours, typography, and spacing, and responsive by rows with a viewport and a layout

#### Scenario: access control owes a permission matrix

- **WHEN** the draft carries the `access-control` risk signal
- **THEN** permission-matrix is owed and is satisfied only by rows with an action, an allow or deny role, and a scenario cover

#### Scenario: feature work owes every item at every level

- **WHEN** a draft with work type `feature` has level L1 or no level
- **THEN** pain-points, solution, goal-kpi, glossary, business-rules, nfr-measured, and open-questions are owed; pain-points and solution are satisfied by the typed fields or by authored proposal prose under their headings

#### Scenario: UI work owes its UX/UI spec items

- **WHEN** a draft with work type `feature` or `ui` has a UI task path
- **THEN** design-objective, personas, information-architecture, user-journey, components, accessibility, input-validation, and motion are owed; personas, information-architecture, and user-journey are met by the project's uxui.md, visual-design by its DESIGN.md or design-system HTML, and input-validation or motion by an explicit empty list

### Requirement: new-screens-are-briefed-and-designed-before-start

For a screen the change creates (a `uiStates` row with `new: true`, or a literal page file a task names that the project lacks), inspection SHALL return one `ASK_USER` of kind `ux-brief` with the screen-size and style questions the draft and project leave open, and only those; once none is open, a new screen without a bound HTML design SHALL return an agent `EDIT` to design it with the project's design system and bind it in `prototypeSelection`.

#### Scenario: sizes and style asked once

- **GIVEN** a draft whose task adds a page file the project does not have yet, with no `responsive`, no `visualDesign`, and no project DESIGN.md
- **WHEN** the draft is inspected
- **THEN** the action is `ASK_USER` with the `screen-sizes` and `visual-style` items, and no screen-design `EDIT` yet

#### Scenario: design system decides the style

- **GIVEN** the same draft in a project with DESIGN.md and a `responsive` list
- **WHEN** the draft is inspected
- **THEN** no question is asked and the agent `EDIT` asks for the bound HTML design

### Requirement: level-gated-items-never-counted-as-met

For work that is not `feature`, items owed only at L3 or above (goal-kpi, glossary, business-rules, nfr-measured, open-questions) SHALL be `undetermined` when the level cannot be determined (the caller passes none and the classifier returns none), and an undetermined item SHALL be counted neither as satisfied nor as missing.

#### Scenario: no level

- **WHEN** the classifier returns no level for a draft
- **THEN** level-gated items are reported `undetermined`

### Requirement: completeness-is-advisory

`change start` SHALL print a `requirement completeness` NOTE listing each missing item with its PRD/UX source and a copyable JSON example of the missing fields, and an empty line when nothing is owed. The approval package SHALL carry the section as ids, sources, and statuses only when an item is owed or a cover issue exists; a draft that owes nothing keeps the package it had before. Unknown `covers` names in the new rows SHALL be reported when the draft names its requirement keys. Neither SHALL refuse the draft or add a gate.

#### Scenario: missing items do not block

- **WHEN** a draft omits owed items
- **THEN** `change start` succeeds and prints the NOTE with a copyable example

#### Scenario: draft without the new fields is unchanged

- **WHEN** a draft uses none of the new fields and no REVIEW.md level table exists
- **THEN** the compiled proposal.md, contract fingerprint, and approval package JSON are identical to those before this feature, apart from the advisory section
