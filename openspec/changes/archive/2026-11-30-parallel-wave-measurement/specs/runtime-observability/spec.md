# runtime-observability

## ADDED Requirements

### Requirement: build-parallelism

cloop outcomes SHALL รายงาน buildParallelism ต่อ change ที่ archived เป็น maxReadyTasks และ serializedWaves (จำนวนรอบที่ readyNodes มากกว่า executedNodes นับรอบละครั้ง) จาก schedulerEvents ของ build-task-plan และ SHALL เสนอ proposal area parallelism เมื่อ serializedWaves มากกว่าศูนย์ในอย่างน้อย 5 change

#### Scenario: รอบถูกทำทีละตัว

- **GIVEN** change มี event wave 1 ready 2 executed 1 บันทึกสามครั้ง และ wave 2 ready 1 executed 1
- **WHEN** cloop outcomes
- **THEN** buildParallelism เป็น maxReadyTasks 2 serializedWaves 1

#### Scenario: ไม่มี event

- **GIVEN** change ไม่มี schedulerEvents
- **WHEN** cloop outcomes
- **THEN** buildParallelism เป็น null

#### Scenario: เกณฑ์ proposal

- **GIVEN** 5 change มี serializedWaves 1 และอีก 1 change ไม่มี
- **WHEN** คำนวณ proposals
- **THEN** มี proposal parallelism ที่ evidence.changes เป็น 5
