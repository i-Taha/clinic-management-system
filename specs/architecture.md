# Architecture Specification

Status: DRAFT v0.1 · Gate 3 · Owner: Solution Architect · Reviewers: Security Expert, Reviewer
Related: ADR-001…ADR-010, `component-design.md`, `api-specification.md`, `security-design.md`, `data-model.md`.

## 1. Context and goals
A single outpatient clinic runs the system on **one Windows 10/11 machine** (≈4 cores, 8 GB RAM, offline). Several staff log in from the **same machine's browser** (or, if the human later approves, other browsers on the LAN — out of MVP). Goals, in priority order: (1) protect PHI and satisfy the constitution/guardrails, (2) one-action start, (3) lightweight and smooth, (4) modular fault isolation, (5) testability. Non-goals: cloud, multi-clinic, mobile, HL7/FHIR, real payments.

```
 ┌──────────── Windows machine ───────────────────────────────────────────┐
 │  start-clinic.bat ──► node (ONE process, bound to 127.0.0.1:4173)      │
 │                       ├─ HTTP server (Express)                         │
 │                       │   ├─ static UI (built React bundles)           │
 │                       │   └─ /api/v1/* REST (module routers)           │
 │                       ├─ module loader + in-process event bus          │
 │                       └─ SQLite file (better-sqlite3, WAL)             │
 │  Browser (Chrome/Edge) ──► http://127.0.0.1:4173                       │
 │  data/  db/clinic.db · keys/ · logs/   ·   Documents\ClinicBackups\    │
 └────────────────────────────────────────────────────────────────────────┘
```
"Not client-server" interpretation (CQ-003, Master Prompt §2.1): there is **one launched process**, no separate DB server, no separate frontend dev server, no extra terminals. HTTP on loopback is the browser↔app transport only.

## 2. Architecture style
**Modular monolith**, layered per module: `routes (controller) → service (business rules, transaction owner) → repository (SQL + field crypto)`. Business rules live only in services (SDD deck: "keep business rules in the service layer"). The UI is a React SPA with per-module lazy chunks that talks only to `/api/v1`.

## 3. Runtime view

### 3.1 Request flow (every `/api/v1` call)
1. TCP accept on `127.0.0.1` (non-loopback rejected).
2. Middleware chain: `requestId` → `securityHeaders (helmet, CSP)` → `bodyLimit (1 MB)` → `rateLimit (login, sensitive)` → `sessionAuth` (cookie → `sessions` lookup, idle/absolute expiry, sliding update) → `csrf` (state-changing methods) → `moduleGate` (module enabled & healthy, else `503 MODULE_DISABLED/DEGRADED`) → `authorize(permission)` (deny by default) → `validate(zodSchema)`.
3. Controller maps DTO → service call. Service opens a **single SQLite transaction**, applies business rules, calls repositories (field encryption/decryption in repository via `FieldCipher`), writes the **audit row in the same transaction** (`AuditPort.Record`), commits.
4. After commit the service publishes domain events (section 3.2). Response is built by the DTO mapper (masking by role/permission, G-03) in the `{ success, data, error }` envelope.
5. Errors: typed `AppError` → mapped status/code; unknown → `500 INTERNAL_ERROR` + `requestId` (no stack, no PHI, G-06). Denied/failed attempts are audited (separate transaction).

### 3.2 Event flow (post-commit, in-process)
Typed event bus in `shared/events`. Events are published **after commit**, delivered synchronously per subscriber inside `try/catch` (a failing subscriber is logged and flagged, never rolls back the publisher; handlers must be **idempotent**). No event carries PHI beyond IDs.

| Event | Emitted by | Consumed by | Effect |
|-------|-----------|-------------|--------|
| `PatientRegistered`, `PatientUpdated`, `PatientDeactivated` | PAT | RPT cache invalidation | counters/dashboards refresh |
| `AppointmentBooked / Cancelled / CheckedIn` | APT | RPT | dashboards |
| `VisitStarted` | VIS | APT | appointment → `in_consultation` |
| `VisitCompleted` | VIS | BIL, APT | BIL creates **draft invoice** shell; APT → `completed` |
| `NoteSigned` | VIS | — (audit only) | — |
| `PrescriptionIssued` | RX | INV (dispense queue refresh) | pharmacist worklist |
| `DispensationRecorded` | INV | RX | updates `prescription_lines.dispensed_quantity` and prescription status via RX public interface |
| `StockLow`, `StockNearExpiry` | INV | RPT | alerts widget |
| `InvoiceIssued`, `PaymentRecorded`, `RefundApproved` | BIL | RPT | revenue dashboards |
| `ModuleStateChanged` | SET/loader | all UI | banners |
| `UserDeactivated` | AUT | AUT sessions | revoke sessions |

### 3.3 Startup sequence (`scripts/start-clinic.bat` → `node dist/app/launcher.js`)
1. Load config (defaults → `config/*.json` → `.env` → settings table overrides for non-secret values); validate with Zod; refuse to start on invalid config.
2. Single-instance guard (lock file in `data/`); if another instance is healthy, just open the browser.
3. Pick port (4173; if busy, scan upward, print and record in `data/runtime.json`).
4. Open DB (`journal_mode=WAL`, `foreign_keys=ON`, `busy_timeout`); `PRAGMA integrity_check` quick check.
5. Load keys (`KeyProvider`, ADR-003). Missing key + existing encrypted data ⇒ **fail closed** with clear message.
6. Safety backup if pending migrations; run migrations in dependency order (`AUD, AUT, SET, PAT, APT, VIS, INV, RX, BIL`), each module in its own transaction; a failed module migration marks **that module** unavailable and the app continues in degraded mode (core AUT/AUD failure = fatal).
7. Register modules via the loader (each inside try/catch), mount routers, serve static UI, start session reaper timer.
8. Health check `GET /api/health` returns `{ status, version, modules: {code: ok|degraded|disabled} }`; launcher waits until healthy (timeout 20 s) then opens the default browser. Stop script: graceful shutdown (drain, WAL checkpoint, release lock).

## 4. Module map and dependency matrix
Modules are layered; a module may depend only on the same or lower layer, via **public interfaces** (`index.ts`) or **ports** (section 5). No cycles (dependency-cruiser, CI).

| Layer | Modules |
|-------|---------|
| L0 Shared kernel | config, logger, db, crypto (`FieldCipher`, `KeyProvider`), auth middleware (RBAC), event bus, errors, ui-kit |
| L1 | AUD (M9), AUT (M1), SET (M10) |
| L2 | PAT (M2) |
| L3 | APT (M3), INV (M7) |
| L4 | VIS (M4) |
| L5 | RX (M5), BIL (M6) |
| L6 | RPT (M8) (read-only query ports on all) |

Dependency matrix (row **uses** column; `I` = public interface import, `P` = port/contract only, `E` = events only, `–` = none):

| ↓ uses / → | AUD | AUT | SET | PAT | APT | VIS | INV | RX | BIL | RPT |
|---|---|---|---|---|---|---|---|---|---|---|
| **AUD** | – | – | – | – | – | – | – | – | – | – |
| **AUT** | I | – | P | – | – | – | – | – | – | – |
| **SET** | I | I | – | – | – | – | – | – | – | – |
| **PAT** | I | – | P | – | – | – | – | – | – | – |
| **APT** | I | I (staff) | P | I | – | E | – | – | – | – |
| **VIS** | I | I (staff) | P | I | I | – | – | – | – | – |
| **INV** | I | – | P | – | – | – | – | P | – | – |
| **RX** | I | – | P | I | – | I | I (catalogue) | – | – | – |
| **BIL** | I | – | P | I | – | I | – | – | – | – |
| **RPT** | I | – | P | I | I | I | I | I | I | – |

Notes: (a) `INV → RX` is **port-only** (`PrescriptionReaderPort` in `shared/contracts`, implemented by RX and injected by the composition root) to avoid the RX↔INV cycle created by "RX looks up drugs" and "INV dispenses against prescriptions". (b) `SET` is consulted through `SettingsReaderPort` (read-only) so modules never import `SET`. (c) Every module uses the AUD interface only to write audit events; AUD depends on nothing. (d) APT reacts to VIS only through events.

## 5. Ports and the composition root
`src/app/compose.ts` wires implementations: `AuditPort`, `SettingsReaderPort`, `PrescriptionReaderPort`, `PrescriptionDispenseCallbackPort`, `ReportQueryPorts[]`, `ClockPort`, `IdPort`. Modules receive dependencies by constructor injection (testable with fakes). Contract tests per port guard the interfaces.

## 6. Failure isolation (module fault-isolation design, ADR-004)
| Failure | Containment |
|---------|-------------|
| Module throws while loading/migrating | Loader catches, marks `degraded`, logs, mounts a stub router returning `503 MODULE_DEGRADED`; other modules unaffected |
| Exception inside a request handler | Express async wrapper → central error handler; process keeps running; per-module error counter; ≥N errors in M minutes ⇒ module flagged `degraded` (circuit breaker, auto-retry after cooldown) |
| Event subscriber fails | Logged and counted; publisher unaffected; retry via idempotent re-delivery on next trigger |
| Admin disables a module (US-SET-002) | Router gate returns `503 MODULE_DISABLED`; UI hides nav item and shows banner; dependents degrade gracefully (e.g. BIL without VIS still lists invoices) |
| Frontend chunk crash | Per-module React error boundary + lazy loading; shell and other modules remain usable |
| DB locked/corrupt | `busy_timeout` + retry; startup integrity check; restore flow (US-SET-004) |
| Unhandled rejection / uncaught exception in core | Logged, graceful shutdown with non-zero code; launcher offers restart (`restart-on-fail` loop, max 3) |
AUD and AUT are **core**: if they cannot start the application refuses to serve PHI (fail closed).

## 7. Performance budget and how it is met (Master Prompt §2.3; human approves at Gate 3)

| Budget | Target | Design measures |
|--------|--------|-----------------|
| Cold start to login page | < 5 s | No heavy ORM, synchronous `better-sqlite3`, lazy UI chunks, migrations skipped when up to date (checksum compare), no external calls |
| Idle RAM | < 250 MB (≤ 500 MB under load) | One Node process, no Chromium/Electron, small dependency set (see §9), streaming for backups/exports |
| API p95 | < 300 ms typical, < 500 ms search/report at 25 users | Indexed queries, blind-index search, pagination (default 25), cached dashboard aggregates (30 s TTL), prepared statements, WAL |
| Bundle | < 300 KB gzip initial | Route-level code splitting, plain CSS, no UI framework runtime, system fonts, icons as inline SVG sprite |
| Error rate under load | < 1% | `busy_timeout`, bounded request body, rate limits, backpressure |
| Capacity | 50k patients / 500k visit+invoice lines | Indexes (data-model §5), `EXPLAIN` tests, keyset pagination for large lists |
Crypto cost: AES-GCM field decryption is microseconds per field; list pages decrypt ≤ 25 rows. PBKDF2 (≥600k iterations) ≈ 0.3–0.5 s per login, executed on the libuv thread pool (non-blocking), login rate limited.

## 8. Deployment view (local)
`scripts/setup-clinic.bat` (once: checks Node, installs deps, builds UI, migrates, seeds) → `scripts/start-clinic.bat` (single entry) → `stop-clinic.bat`. Runtime data under `<app>\data\` (gitignored): `db/clinic.db`, `keys/`, `logs/`, `runtime.json`; backups default `Documents\ClinicBackups`. Binding is `127.0.0.1` only (G-16); no outbound network calls at runtime.

## 9. Technology and dependency budget
Runtime deps (target ≤ 15 direct): `express`, `better-sqlite3`, `zod`, `helmet`, `express-rate-limit`, `pino` (or minimal logger), `cookie`(parse), `react`, `react-dom`, `react-router-dom`, optional small `date-fns`. Dev: `typescript`, `vite`, `vitest`, `supertest`, `eslint` (+ naming/security plugins), `prettier`, `dependency-cruiser`, `@playwright/test`, `@axe-core/playwright`. Every new dependency needs a one-line justification in `docs/technical-documentation.md` (constitution principle: lightweight first).

## 10. Folder structure of `src/`
```
src/
  shared/
    config/            ConfigLoader, schema
    logger/            structured logger with redaction
    db/                connection, transaction helper (WithTransaction), migration runner
    crypto/            FieldCipher, KeyProvider, BlindIndex, PasswordHasher (used by AUT)
    events/            EventBus, event type map
    contracts/         ports (AuditPort, SettingsReaderPort, PrescriptionReaderPort, ...)
    http/              middleware: requestId, headers, session, csrf, authorize, validate, errors
    ui-kit/            design-system React components (Button, Table, Modal, Toast...)
  modules/
    auth/ audit/ settings/ patients/ appointments/ visits/ prescriptions/ billing/ inventory/ reports/
      index.ts                 PUBLIC interface (only import target for others)
      module.manifest.json     name, version, dependencies, permissions, events
      routes/ service/ repository/ validation/ types/ events/
      migrations/              (copied to database/migrations/<module>/ at build)
      ui/                      pages, components, api client, lazy entry
      tests/                   unit, contract
      README.md
  app/
    launcher.ts        start/stop, single-instance, port pick, open browser
    compose.ts         composition root (ports wiring)
    moduleLoader.ts    registration with fault boundaries, health registry
    server.ts          Express app assembly
    ui-shell/          React shell: login, navigation, error boundaries, module host
database/migrations/<module>/NNN-name.sql      database/seeds/*.ts
testing/…  scripts/…  docs/…
```
Naming per constitution: files kebab-case (`patient-service.ts`), functions PascalCase (`RegisterPatient`), variables camelCase. One responsibility per file (≈300 lines max).

## 11. Cross-cutting decisions
Time: UTC in storage, clinic local time in UI (`clinic.timezone` setting). IDs: UUID v4. Pagination: `page/pageSize` (offset) for small lists, keyset (`after`) for audit and large tables. API versioning `/api/v1`. i18n: English only (MVP). Observability: structured JSON logs (rotation 10×10 MB), `/api/health`, per-module counters. Configuration: Zod-validated; secrets only in untracked `.env`/key files.

## 12. Architecture risks (also in `planning/risk-register.md`)
SQLite single-writer under heavy write load (mitigation: short transactions, WAL, measured by NBomber); native module build friction for `better-sqlite3` on Windows (mitigation: prebuilt binaries for Node LTS, documented install, fallback ADR-002 alternative `node:sqlite` once stable); PBKDF2 cost on weak CPUs (configurable, measured); key loss ⇒ data unrecoverable (recovery key procedure, ADR-003/009).
