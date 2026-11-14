# Module report - M9 AUD (Audit & Compliance)

Developer agent. Folder: `src/modules/audit`.

## Story status
| Story | Status | Evidence |
|-------|--------|----------|
| US-AUD-001 AuditPort, hash chain | Done | `audit-writer.test.ts` (chain, genesis, HMAC key, rollback = no orphan, fail closed, serialised writes, clipping, triggers block UPDATE/DELETE, no write routes); `audit-contract.test.ts` (`provides.audit`) |
| US-AUD-002 Viewer API + UI + status panel | Done (API tested; UI type-checked and linted only, not rendered/browser-tested) | `audit-viewer-export-api.test.ts` (filters, keyset paging 120 rows no dup/gap, 50 per page, empty state, self-audit, validation, RBAC 401/403); UI in `ui/` |
| US-AUD-003 Verify, first bad seq, event, banner info, head hash | Done | `audit-verifier.test.ts` (clean 2500 rows, empty, single, modified column, forged hash, deleted middle/first row, sub-range, wrong key, API, `AuditIntegrityFailed` published, banner state unknown/ok/failed persisted) |
| US-AUD-004 CSV export | Done | export tests: permission 403, reason required (400 field error `query.reason`), export audited with reason before streaming, filters honoured, PHI-minimal columns (no IP/hashes), CSV formula neutralisation |

Mapping to TC-AUD-001..014: 004, 007, 008, 009, 010, 011, 012, 013, 014 covered by module tests. TC-AUD-001/002/003/005 (login/patient/edit events, no passwords) need other modules and are for QA integration; module tests prove only that the port stores what it is given.

## Endpoints (all GET, under /api/v1)
| Path | Permission | Notes |
|------|-----------|-------|
| `/audit` | audit.read | filters userId, action, entityType, entityId, outcome, from, to; `after` cursor (seq), `limit` (default 50, max 200); response `{items, nextAfter}`; the view is audited |
| `/audit/integrity-status` | audit.read | extra endpoint: `{state, lastVerifiedAt, lastChecked, firstBadSeq, headSeq, headHash, totalEntries}` for the persistent banner |
| `/audit/verify` | audit.verify | `?fromSeq&toSeq` -> `{ok, checked, firstBadSeq?, firstBadId?, reason?}`; run is audited; failure publishes the event |
| `/audit/export` | audit.export | filters + required `reason` (1..500) -> CSV attachment; audited |

No POST/PUT/PATCH/DELETE exist (tested: 404).

## Events
Emitted: `AuditIntegrityFailed { firstBadSeq }` (after the verify audit row is committed). Consumed: none.

## Files created (all in `src/modules/audit`)
types/audit-types.ts; service/hash-chain.ts, audit-writer.ts, audit-verifier.ts, audit-query-service.ts, audit-exporter.ts, csv.ts; repository/audit-repository.ts; validation/audit-schemas.ts; routes/audit-routes.ts; index.ts; README.md; ui/module-ui.tsx, audit-viewer-page.tsx, audit-filters.tsx, integrity-panel.tsx, export-dialog.tsx, use-audit-rows.ts, audit-api.ts, audit.css; tests/audit-writer.test.ts, audit-verifier.test.ts, audit-viewer-export-api.test.ts, audit-contract.test.ts, tests/helpers/audit-test-kit.ts (reusable kit: `CreateHarness`, `BuildAuditApp`, `TamperColumn`, `TamperWithTriggersOff`). `module.manifest.json` unchanged. `.gitkeep` files removed.

## Commands run (real results)
- `npx vitest run src/modules/audit` : 4 files, 50 tests, all pass.
- Coverage on `src/modules/audit/service/**`: 98.4% statements, 87.4% branches, 100% functions, 99.1% lines.
- `npx eslint src/modules/audit` : 0 errors, 0 warnings (after refactors).
- `npx tsc --noEmit -p .` : no errors in audit files.
- `npx depcruise src/modules/audit --config .dependency-cruiser.cjs` : no violations.
- `npx vitest run src/app` (one run): 36 pass, 2 fail in `application.test.ts` (PAT `_status` placeholder returns 400; `/auth/login` placeholder returns 401 instead of 501). These assert skeleton behaviour of other modules (PAT, AUT) that are being replaced in parallel; not caused by AUD (AUD's placeholder `/audit/_status` route was removed, and that test only checks PAT).

## Design notes / deviations
1. **No seed step.** `SeedContext` does not expose the audit HMAC key, so a seed cannot write valid chained rows without bypassing the writer. Demo audit data will appear naturally from other modules' seeds/actions via the port. No `database/seeds` edits made.
2. **No new migration** for banner state (migrations require editing `specs/database-schema.sql`, which is off-limits): state is persisted as `audit.verify` rows in `audit_log` itself.
3. `index.ts` additionally exports `VerifyChain` and `HeadHash` (component-design lists `Verify(range?)`/`HeadHash()` as the public interface; `ClinicModule` has no slot for them so they are pure functions over `db` + key, usable by SET Restore).
4. Hash input fixed as HMAC(key, prev_hash || canonicalJson(13 fields)); `seq` is excluded.
5. Export omits `source_ip`, hashes and `username` (PHI-minimal); includes user_id, role_id, summary and reason. Export is capped at 100,000 rows (422 `AUD-EXPORT-LIMIT`), request filters are the same as the viewer's.
6. Viewer requests are audited per page (`audit.read`, filter names only).
7. The `AuditPort.Record` outside any transaction opens its own transaction; inside a caller transaction it appends in it.
8. The page shows the integrity banner inside the Audit page only.

## Defects found
- Low: none in kernel. Observation: the in-app fallback audit sink (`InMemoryAuditFallback`) is replaced only when the composition root registers `provides.audit`; `src/app/*` code assumed to do this from `ClinicModule.provides` (not verified end to end, see below).

## Needs from others
- **Shell (src/app/ui-shell):** a global persistent integrity banner for Admin users on every page should poll `GET /audit/integrity-status` (permission audit.read) and show an error banner when `state === 'failed'`. AUD only shows it on its own page.
- **Composition root:** confirm `provides.audit` is registered with the port registry at startup and that AUD is loaded before modules that audit during seeding.
- **SET (restore):** may import `VerifyChain`/`HeadHash` from `modules/audit` (`index.ts`), key = `ctx.crypto.keys.auditChainKey`.
- **QA:** TC-AUD-001/002/003/005 require integration with AUT/PAT; an e2e/UI check of the viewer was not performed. Also consider remembering the head hash externally (backup manifest) to detect deletion of the newest rows.
- **Kernel (optional):** expose the audit key in `SeedContext` if an audit seed is wanted.

## Open questions
- BR-AUD-05 retention (>= 6 years, configurable): no purge exists by design (append-only); archival/retention handling is not implemented and needs a human/legal decision.
- A17 (fail closed on audit failure) implemented as assumed: `Record` throws, callers' transactions roll back.
