# Integration Test Strategy

Tools: Vitest + real SQLite (temp file per test file) + Supertest where HTTP is involved.

## Scope
1. **Repository to database:** migrations apply cleanly (up and, where defined, down), constraints and foreign keys enforced, indexes exist, parameterized queries only.
2. **Schema sync:** a test compares `specs/database-schema.sql`, `specs/erd.mmd` entity list and the migrated DB (tables, columns, types, FKs) and fails on drift.
3. **Transactions:** multi-step operations (book appointment, dispense stock, record payment, sign note) roll back fully on failure; no partial data.
4. **Module events:** `VisitCompleted` -> Billing draft invoice; `PrescriptionCreated` -> Inventory pending-dispense; handlers are idempotent; a failing subscriber does not break the publisher.
5. **Encryption at rest:** PHI columns are ciphertext in the file; app reads transparently; missing key aborts startup.
6. **Audit:** every PHI-touching service call writes an audit row in the same transaction or a guaranteed follow-up; chain verifies.
7. **Backup/restore:** backup -> modify -> restore round trip; tamper and wrong key detection.
8. **Concurrency:** two parallel bookings / dispenses leave consistent data (SQLite WAL + transactions).
9. **Contracts:** each module public interface contract test.

## Setup rules
- Each test file creates its own DB from migrations and the deterministic seed, deleted afterward.
- Clock and key material injected; no shared state between files.
- Test-only hooks (tamper DB, fault injection) are compiled only when `NODE_ENV=test`.

## Mapping
US-AUD-001/003, US-SET-003/004/005, US-APT-004, US-INV-004, US-BIL-002/004, TC-ISO-001..005, TS-002.

## Pass criteria
All P1 integration cases pass; no flaky results in 10 consecutive runs; schema-sync test green.
