# API Test Strategy

Tool: Supertest (app instantiated in-process on an ephemeral port) or Playwright API request context for flows shared with UI tests. Data from `data.json` via `DataProvider`.

## What is verified
| Aspect | Checks |
|--------|--------|
| Status codes | 200/201/204 success; 400 validation; 401 unauthenticated; 403 forbidden; 404 not found; 409 conflict; 422 business rule; 429 rate limit; 500 generic |
| Envelope | `{ success, data, error }` on every response; `error.code`, `error.message`, `fieldErrors` where relevant |
| Schemas | Response shapes validated with the same Zod schemas as the contract (`specs/api-specification.md`) |
| Validation | Required, type, length, range, format, boundary values; unknown fields rejected |
| Authentication | Missing/expired/invalid session -> 401; login lockout; logout invalidates session |
| Authorization | Role x endpoint matrix from `specs/security-design.md`: allowed roles succeed, every other role gets 403; deny-by-default route inventory test |
| Errors | No stack traces/SQL; correlation id present; consistent messages |
| Side effects | Audit event written; DB state correct; events emitted |
| Idempotency/concurrency | Parallel booking/dispense; duplicate submissions |
| Security payloads | SQLi, XSS, CSV formula, oversized body, wrong content type |

## Structure
```
testing/automation/src/api/        typed API clients per module (PascalCase methods)
testing/automation/tests/api/      one spec per module: patients.api.spec.ts ...
```
Shared helper `LoginAs(role)` returns an authenticated client from `data.json.users`. Test-only seeding endpoint creates preconditions.

## Mapping
All cases with automation `API` or `UI+API` in `testing/test-cases/*`.

## Pass criteria
100% of P1 API cases pass; every endpoint in the API spec has at least one positive and one authorization-negative test (checked by script that diffs route table and tests).
