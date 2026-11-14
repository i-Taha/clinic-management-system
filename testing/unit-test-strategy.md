# Unit Test Strategy

Tool: Vitest (Jest-compatible API). Owner: Developer (TDD), reviewed by Tester.

## Scope
Pure business logic in module `service` and `validation` layers and shared helpers: password hashing, field encryption, audit hash chain, tax/discount/rounding, appointment conflict and status transitions, stock FEFO and expiry logic, allergy matching, vitals range validation, permission matrix, date helpers.

## Rules
- Test-first (red, green, refactor); one test file per source file next to it (`patient-service.test.ts`).
- Repositories are mocked with in-memory fakes; time is injected (`clock` parameter); randomness via seeded generator.
- Test titles describe behavior and carry a tag: `rejects future birth date @FR-PAT-001`.
- Cover positive, negative, boundary and exception paths; assert error codes, not only messages.
- No network, no real file system except temp dirs; tests run in parallel and < 60 s total.
- Naming: variables camelCase, functions/methods PascalCase.

## Coverage thresholds (constitution)
Services and validation >= 80% lines and branches; security helpers (hashing, encryption, audit chain) >= 95%; failing thresholds fail CI.

## Must-have unit areas (mapped to cases)
| Area | Examples | Cases |
|------|----------|-------|
| Password hashing | salt uniqueness, iterations, timing-safe compare, rehash | TC-AUT (hash case), TC-SEC |
| Field encryption | AES-256-GCM round trip, tamper detection, key missing | US-SET-005 cases |
| Audit chain | hash links, tamper detection | US-AUD-003 cases |
| Money | tax, discount, rounding to cents, no floats | US-BIL-003 cases |
| Dates | DOB limits, expiry today, slot generation | US-PAT-001, US-INV-002 |
| State machines | appointment, note, invoice, refund | US-APT-006, US-VIS-004 |
| Seed generator | determinism, no real identifiers | TS-004 |
| DataProvider | schema validation of data.json | TS-007 |

## Contract tests
Each module exports a public interface; a contract test asserts its signatures and error codes so a breaking change fails a test (`TC-ISO-004`).

## Mutation testing (optional, Sprint 6)
Run Stryker on security and money modules if time allows.
