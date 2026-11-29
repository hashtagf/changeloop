# repository-quality

## ADDED Requirements

### Requirement: eight-shards

CI SHALL รัน deterministic gate เป็น 8 job --shard K/8 ที่ union เท่า --full และไม่ซ้ำกัน

#### Scenario: union 8

- **GIVEN** --full
- **WHEN** list shard 1..8
- **THEN** ไม่ซ้ำ และรวมกันเท่า --full

#### Scenario: workflow

- **GIVEN** workflow-tests.yml
- **WHEN** อ่าน matrix
- **THEN** มี shard 1..8 และรัน --shard K/8
