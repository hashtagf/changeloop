# repository-quality

## ADDED Requirements

### Requirement: split-workloads

เทสต์ benchmark workload oracles SHALL แยกเป็นสองไฟล์ไม่เกิน 1000 บรรทัด suite รันทั้งสอง และจำนวนเทสต์รวมเท่าเดิม

#### Scenario: เทสต์ครบ

- **GIVEN** แยกแล้ว
- **WHEN** รันทั้งสองไฟล์
- **THEN** จำนวนเทสต์รวมเท่าก่อนแยกและผ่านทั้งหมด

#### Scenario: ไม่เกินเพดาน

- **GIVEN** แยกแล้ว
- **WHEN** วัด file-size
- **THEN** ไม่มี finding ของสามไฟล์
