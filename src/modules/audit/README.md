# Audit & Compliance (AUD)

Status: implemented (US-AUD-001..004). Layer 1, core module. Supports (does not guarantee) the HIPAA audit-control safeguard (see specs/compliance-matrix.md).

- Public interface: `index.ts` (`CreateModule(ctx)`, `manifest`, plus pure helpers `VerifyChain(db, auditKey, range?)` and `HeadHash(db)` for the restore flow)
- Provides the `audit` port: `Record(event, db?)`, synchronous, appends one row in the caller's transaction.
- API (all GET, no write/delete routes exist): `/audit`, `/audit/integrity-status`, `/audit/verify`, `/audit/export`
- Permissions: `audit.read`, `audit.verify`, `audit.export`
- Events emitted: `AuditIntegrityFailed { firstBadSeq }`; consumed: none

## Hash chain
`row_hash = HMAC-SHA256(auditChainKey, prev_hash || canonicalJson(row))`. The first `prev_hash` is 64 zeros. Canonical JSON = fixed key order (id, occurredAt, userId, username, roleId, action, entityType, entityId, outcome, summary, reason, sourceIp, breakGlassId), absent values as `null`, no whitespace. `seq`, `prev_hash` and `row_hash` are not part of the hashed JSON (prev_hash is part of the HMAC input). Writes are serialized by the single synchronous SQLite connection; the head is read from the table on every write (no cache), so a rolled-back caller transaction leaves no gap. A write failure throws (fail closed, BR-AUD-07).

Limitation: deleting the NEWEST rows cannot be detected by the chain alone; compare `headHash` (shown in the integrity panel) with a value stored outside the database.

## Integrity banner state
Persisted without a new table: every full verification writes an `audit.verify` row (`outcome` success/failure, summary `checked=N` / `firstBadSeq=M`). `GET /audit/integrity-status` derives `unknown | ok | failed` from the latest such row, plus head hash and entry count. Partial-range runs are recorded as `audit.verify.range` and do not change the banner state.

## Folders
routes/ service/ repository/ validation/ types/ ui/ tests/ (`tests/helpers/audit-test-kit.ts` is the reusable test kit: in-memory DB with the real migration, fake context, tamper hook that drops the triggers).
