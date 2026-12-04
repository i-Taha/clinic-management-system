# Security Design

Status: DRAFT v0.1 · Gate 5 · Owner: Security Expert (with Solution Architect) · Reviewer: independent Reviewer
Related: `threat-model.md`, `compliance-matrix.md`, ADR-003/005/007/009/010, guardrails G-01…G-25 (master prompt §7.2; `specs/guardrails.md`). Verify cited standards online during implementation (OWASP, NIST).

## 1. Security objectives
Confidentiality of PHI (encryption, minimum necessary), integrity of clinical/financial/audit records, availability on a single machine (backup/restore), accountability (unique users, immutable audit), and safe defaults (deny by default, localhost only). Targets: OWASP ASVS 4.x Level 2 (where applicable to a local single-user-host app), OWASP Top 10 review each sprint.

## 2. Trust boundaries
(1) Browser ↔ localhost HTTP (untrusted client input; any local OS user/process could reach the port ⇒ authentication is mandatory, no "trusted localhost"). (2) App process ↔ file system (DB, keys, logs, backups; protected by OS permissions + encryption). (3) App ↔ OS shell (launcher scripts only; no user-controlled command execution). There are **no** outbound network connections at runtime (G-16).

## 3. Authentication (AUT, ADR-005, ADR-007)
- **Credentials:** unique username + password. No shared accounts (§164.312(a)(2)(i)).
- **Password storage (human requirement: SHA-256):** `PBKDF2-HMAC-SHA256`, per-user 16-byte random salt, 32-byte derived key, iterations **≥ 600,000** (OWASP Password Storage Cheat Sheet value for PBKDF2-HMAC-SHA256; **re-verify the live page at implementation**), stored as `pbkdf2-sha256$<iter>$<saltB64>$<hashB64>`, Node `crypto.pbkdf2` (async, thread pool), `crypto.timingSafeEqual`. Unknown username ⇒ verify against a dummy hash (timing equalization). If stored iterations < current setting, **rehash on next successful login**. Plain/unsalted SHA-256 is never used (it is fast to brute-force); the salted/iterated construction is how the SHA-256 requirement is met — flagged for human approval.
- **Policy (US-AUT-004):** min length 12 (`security.passwordMinLength`), max 128, all Unicode allowed, no composition rules (NIST SP 800-63B guidance), reject top-common-passwords list (local file, ≥10k entries), reject username/clinic name/previous 5 passwords. *Demo exception:* seeded demo passwords exist only via seed scripts; see Open Decision OD-1 on `Admin@123456` (11 chars).
- **Lockout (US-AUT-005):** 5 failed attempts ⇒ `locked_until = now + 15 min`; counters reset on success; generic error message `Invalid username or password`; lockout and failures audited. Admin can unlock via reset. Login endpoint additionally rate-limited per IP+username (5/min).
- **MFA-ready design:** the login pipeline has a second-factor hook (`AuthFactor` interface, TOTP possible later) because the 2025 HIPAA Security Rule NPRM proposes mandatory MFA (still a proposal, final action reported ~2027); MFA is **not** in the MVP scope.
- **First login:** `must_change_password` honored when `security.forcePasswordChangeOnFirstLogin=true` (default false only for demo, G-17).

## 4. Authorization (RBAC, G-13)
Server-side, deny by default: every route declares `Authorize('<permission>')`; routes without a declaration fail the startup self-check (CI test `TC-SEC-RBAC-COVERAGE`). Permissions are seeded into `permissions`/`role_permissions` from `database/seeds/permissions.ts`. UI hiding is cosmetic only.

### 4.1 Permission matrix (✔ = granted)
Roles: **A**dmin, **D**octor, **N**urse, **R**eceptionist, **B**illingClerk, **P**harmacist.

| Permission | A | D | N | R | B | P | Notes |
|---|---|---|---|---|---|---|---|
| users.read / users.manage | ✔ | | | | | | |
| breakglass.use | | ✔ | ✔ | | | | time-boxed, reason, audited |
| breakglass.review | ✔ | | | | | | |
| audit.read / audit.verify / audit.export | ✔ | | | | | | |
| settings.manage / modules.manage / backup.manage | ✔ | | | | | | |
| patients.read (masked demographics, no clinical) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | minimum necessary |
| patients.read_full (unmasked demographics) | | ✔ | ✔ | ✔ | | | |
| patients.create | | | | ✔ | | | |
| patients.update | | | ✔ | ✔ | | | |
| patients.deactivate | ✔ | | | | | | |
| allergies.read | | ✔ | ✔ | | | ✔ | pharmacist safety check |
| allergies.manage | | ✔ | ✔ | | | | also conditions |
| consents.manage | | | | ✔ | | | |
| appointments.read | ✔ | ✔ | ✔ | ✔ | | | |
| appointments.book / appointments.cancel | ✔(cancel) | | | ✔ | | | |
| schedules.manage | ✔ | | | | | | |
| queue.manage | | | ✔ | ✔ | | | check-in, walk-in, no-show |
| visits.read | | ✔ | ✔ | | | | |
| visits.start | | ✔ | ✔ | | | | create/open a visit |
| visits.write | | ✔ | | | | | edit/complete visit content |
| vitals.write | | ✔ | ✔ | | | | |
| diagnoses.write / notes.write / notes.sign / notes.addendum | | ✔ | | | | | doctors only (G-12: clinical content) |
| rx.read | | ✔ | ✔ | | | ✔ | |
| rx.write / lab.order | | ✔ | | | | | |
| rx.print | | ✔ | | | | ✔ | audited |
| lab.read | | ✔ | ✔ | | | | |
| lab.result | | | ✔ | | | | |
| billing.read | ✔ | | | | ✔ | | |
| catalogue.manage | ✔ | | | | ✔ | | |
| invoices.create / invoices.issue | | | | | ✔ | | |
| invoices.void | ✔ | | | | ✔ | | |
| payments.record / refunds.request / billing.print | | | | | ✔ | | billing.print also A |
| refunds.approve | ✔ | | | | | | approver ≠ requester |
| inventory.read | ✔ | ✔ | | | | ✔ | doctors: catalogue lookup |
| inventory.manage / inventory.dispense | | | | | | ✔ | |
| reports.view | ✔ | ✔ | | ✔ | ✔ | ✔ | role-scoped widgets |
| reports.export | ✔ | | | | | | reason required, audited |

(Total 50 permissions. The Admin intentionally has **no clinical content permissions** — minimum necessary. Any matrix change = change request + `compliance-matrix.md` update; the matrix is covered by `TC-SEC-RBAC-*` data-driven tests in `data.json`.)

### 4.2 Break-glass (US-AUT-006)
Doctor/Nurse may open a patient chart they would otherwise not be allowed to (e.g. outside their assigned context) by giving a reason (≥15 chars) ⇒ time-boxed grant (30 min), banner shown, every access tagged with `break_glass_id`, event queued for Admin review, outcomes recorded. Corresponds to §164.312(a)(2)(ii) emergency access procedure.

### 4.3 PHI masking (US-PAT-008, G-03)
Without `patients.read_full`: phone → last 4 digits, email → `a***@d***.com`, address/DOB/emergency contact omitted (age band only), notes omitted. Applied in the DTO mapper so no endpoint can forget it.

### 4.5 Demo showcase role (exception)
**What:** a seventh role `showcase` (name "Showcase", description "Demo presenter: every permission, for demonstrations only") that holds **every** permission of the matrix, with the seeded user `demo` ("Demo Presenter"). It is an explicit, labelled exception to least privilege (G-13) requested by the owner so one presenter can show every module and function to clients and investors without switching accounts. It is tracked as CHG-014 (pending owner approval) and KI-23.

**Safeguards**
- Off by default: environment flag `DEMO_SHOWCASE_ENABLED` (default `false`). The flag is OFF by default in the application and in tests; the one-click demo launcher (`START-CLINIC-DEMO.bat`) turns it ON; running the application any other way (`start-clinic.bat`, `npm start`, the test suites) keeps it off. While false: sign-in as a showcase user returns the same generic 401 "Invalid username or password." as any bad login and is audited (`auth.login.failed`, summary "showcase role disabled", no password stored); an already open showcase session stops resolving; the role is hidden from `GET /roles` and the user admin screens; it cannot be assigned (create or update returns "Unknown role"); showcase users are left out of user lists and doctor lists and are not found by id (`GET /users/:id`, update, activate, deactivate and password reset answer 404); the F-16 default-password notice ignores the account.
- The role lives outside the six real roles; the matrix of the six roles is unchanged. Every permission added to the matrix is granted to `showcase` automatically (seed mapping), so the role can never lag behind.
- The `/auth/me` and login responses carry the banner "Showcase account: has every permission, for demonstration only", shown by the existing banner mechanism on every screen.
- Everything the showcase user does is audited exactly as for other users (user id, username, role id `showcase`); no PHI in logs or audit summaries.
- Separation-of-duty rules are enforced in the services, not by role, and still apply: a refund must be approved by a user other than the requester; a signed note is immutable (addenda only); only the author of a note signs it; Admin has no clinical content in the six real roles. To demonstrate them use two users (for example `demo` plus `billing1` or `admin` for refunds, `demo` plus `doctor1` for signing).
- The role is for local demonstrations with synthetic data only. Never enable the flag where real patient data exists (the demo launcher enables it for the presenter's local demo only; it logs a startup line naming the flag). A production or real-clinic deployment keeps the flag false and should deactivate the `demo` user.
- The password policy was not weakened: `Showcase@2026` is 13 characters, is not on the blocklist and does not contain the username.

## 5. Session management (ADR-007)
256-bit random token in cookie `cms_session` (`HttpOnly; SameSite=Strict; Path=/`; `Secure` added automatically when HTTPS is enabled); DB stores only `SHA-256(token)`. Idle timeout 15 min (`security.sessionTimeoutMinutes`), absolute max 8 h; sliding refresh at most once per minute; UI warns 60 s before expiry. Logout, password change, deactivation, admin revoke ⇒ revoke. Reaper job removes expired rows. New session id on login (fixation). Concurrent sessions allowed (max 3/user, configurable). Session cookie is not readable by scripts.

## 6. CSRF, headers, input handling
- **CSRF:** synchronizer token bound to session (hash in `sessions.csrf_token_hash`), sent in `X-CSRF-Token` for POST/PUT/PATCH/DELETE; plus `SameSite=Strict`; `Origin`/`Host` header check must equal `http://127.0.0.1:<port>` or `http://localhost:<port>` (also defends against DNS rebinding).
- **Headers (helmet):** `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy/Resource-Policy: same-origin`, `Cache-Control: no-store` on all API and PHI pages, `Permissions-Policy` minimal. No inline scripts/styles (CSP-friendly build).
- **CORS:** disabled (same-origin only).
- **Validation:** Zod schemas on every request (body, query, params), unknown keys rejected, string length caps, enumerations; output encoding by React (no `dangerouslySetInnerHTML`); printable views use template escaping; **SQL: parameterized prepared statements only**, lint rule bans string-built SQL.
- **Payment data guard:** requests are scanned for PAN-like digit sequences (Luhn) in free-text fields and rejected (BR-BIL, no card data).
- **Request limits:** body 1 MB, rate limits (login 5/min, general 300/min/session), upload endpoints none in MVP.

## 7. Encryption at rest (ADR-003)
- **Scope:** all `*_enc` columns (PHI classes C1/C2) and backups. Data classification in `data-model.md` §2.
- **Algorithm:** AES-256-GCM, random 96-bit IV per value, 128-bit tag, **AAD = `table.column.rowId`** (ciphertext cannot be moved between rows/columns). Envelope `v1.<keyId>.<iv>.<tag>.<ciphertext>` (base64url).
- **Key hierarchy:** one 256-bit **master key** (random, generated at setup by `crypto.randomBytes`) ⇒ HKDF-SHA256 derives independent subkeys with distinct `info` labels: `phi-enc-v1` (field encryption), `blind-index-v1` (HMAC for blind indexes), `audit-chain-v1` (audit HMAC), `note-mac-v1` (clinical note integrity MAC). Compromise of one subkey does not reveal another.
- **Key storage:** `data/keys/master.key`, never in the repository or backups-in-the-clear. Protection options (ADR-003): (1) default — file wrapped with **Windows DPAPI** (`CurrentUser` scope) via a short PowerShell/.NET call at startup, so the file is useless on another machine/user account; (2) fallback — raw file with NTFS ACL restricted to the current user via `icacls` (set by `setup-clinic.bat`). The app refuses to start (fail closed) if encrypted data exists but the key is missing.
- **Recovery key:** setup prints a one-time **recovery phrase/key file** (the master key encrypted under an Admin-chosen recovery passphrase, PBKDF2-SHA256) for offline storage; documented in `docs/backup-restore-guide.md`. Without the key or recovery key, data is unrecoverable (explicitly warned).
- **Rotation:** `keyId` in the envelope allows adding key v2; a CLI re-encryption job (post-MVP, designed now) rewrites rows in batches. Compromise procedure: `docs/breach-response-procedure.md`.
- **Blind indexes:** `HMAC-SHA256(blindKey, normalized)`; trade-off documented: equality/prefix leakage only (frequency analysis possible on small domains such as sex/state — those are not indexed).
- **Host disk encryption:** BitLocker/Device Encryption recommended as defense in depth (organizational control, not enforceable by the app).

## 8. Audit hash chain (ADR-010, US-AUD-001/003)
Every audit row: `row_hash = HMAC-SHA256(auditKey, prev_hash || canonicalJson({id,occurredAt,userId,username,roleId,action,entityType,entityId,outcome,summary,reason,sourceIp,breakGlassId}))`; first row's `prev_hash` is 64 zeros. Writes are serialized inside the same SQLite transaction as the business change (rollback ⇒ no orphan audit row). Triggers forbid UPDATE/DELETE. **Verification** (`GET /audit/verify`) recomputes the chain; a break reports the first bad `seq`, raises `AuditIntegrityFailed` and shows a persistent banner for Admins. The **head hash** is recorded at each backup (manifest) and shown on the Audit page so the Admin can store it externally (anchoring). Limit: tamper-*evident*, not tamper-*proof*: someone holding the key and the DB file can rewrite history; the head-hash anchoring and backups detect that. Audited events (non-exhaustive): login success/fail/lockout/logout, password change/reset, user changes, **patient.read/create/update/deactivate**, allergy/consent changes, appointment actions, visit/vitals/note read/write/sign/addendum, prescription create/issue/print, lab order/result, invoice/payment/refund, dispense, stock adjust, report/audit export, settings/module change, backup/restore, break-glass begin/end/review, RBAC denials, CSRF failures. `summary` is PHI-free (IDs and field *names* only, G-06). Retention ≥ 6 years.

## 9. Backup and restore cryptography (ADR-009, US-SET-003/004)
Backup = SQLite online backup snapshot → gzip → AES-256-GCM with key = PBKDF2-HMAC-SHA256(admin **backup passphrase**, random salt, ≥600k iterations); file header `CMSBK1 | salt | iv | iterations`; encrypted payload contains `manifest.json` (appVersion, per-module schema versions, createdAt, dbSha256, auditHeadHash). File SHA-256 stored in `backups_registry` and shown to the Admin. The passphrase is **not** stored; field-level encryption keys are included only inside the encrypted payload (so a backup restores on a new machine given the passphrase). **Restore:** maintenance mode → checksum → decrypt to temp → `PRAGMA integrity_check` + schema version check + audit chain verification → automatic safety backup of current DB → atomic swap → restart modules → audit. Failure at any step leaves the current DB untouched. Backup folder default `Documents\ClinicBackups` (recommend a second copy on external media — organizational control). Quarterly restore drill documented (`TC-SET-RESTORE`).

## 10. Secrets management (G-19)
`.env.example` committed with placeholders only; real `.env`, `data/`, `keys/`, backups, `*.db` in `.gitignore`. No secrets in settings table, logs, or error messages. Pre-commit + CI secret scan (gitleaks). Session secret/keys generated per installation by `setup-clinic.bat`; none have default values in code (startup refuses placeholder values outside demo flag).

## 11. Logging and error handling (G-06)
Structured JSON logs (`data/logs/app-YYYY-MM-DD.log`, rotated). Logged: timestamp, level, module, requestId, userId (UUID), route, status, duration, error code. **Never logged:** passwords, tokens/cookies, key material, request/response bodies containing PHI, `*_enc` values, names/DOB/phones. Redaction filter + unit test with canaries. Client errors show generic messages with `requestId`; stack traces only in server logs at `error` level. Security events go to audit as well as logs. Log files contain no PHI, so are not covered by field encryption, but are still access-restricted by OS ACLs.

## 12. Secure development and supply chain
Pinned lockfile, `npm audit --omit=dev` gate (no high/critical without approved exception, G-18), ESLint security rules, `dependency-cruiser`, minimal dependencies, no postinstall scripts from unknown packages (`--ignore-scripts` except allow-listed `better-sqlite3`), SBOM optional, Node LTS only. Code review checklist includes security items; Security Expert sign-off per sprint touching auth/PHI and at release.

## 12a. Synthetic data and test safety (G-01)
Seed and load-test generators produce fictional people (reserved phone ranges 555-01xx, example.com emails). A repository scan test fails the build if SSN-like or real-looking identifiers appear outside the synthetic markers.

## 13. Security test mapping (TC-SEC-*)
Password hashing format/iterations/timing; lockout; session fixation/expiry/idle; CSRF; headers/CSP; RBAC matrix per endpoint (data-driven); masking by role; SQLi/XSS probes; audit completeness and chain tamper detection; encryption at rest (DB file scan finds no plaintext canary); key-missing fail-closed; backup restore with wrong passphrase; log redaction canaries; module fault isolation.

## 14. Open security decisions for the human
- **OD-1 (RESOLVED 2026-11-14):** demo passwords were 11 characters (`Admin@12345`), shorter than the 12-char policy. Resolved with option (a): demo passwords lengthened to 12 characters (`Admin@123456`, etc.) in `docs/credentials.md`, `data.json` and the master prompt. Policy unchanged.
- **OD-2:** HTTPS on localhost (self-signed) is optional; recommended off in MVP (loopback only) — approve.
- **OD-3:** Audit chain uses HMAC-SHA256 (keyed) instead of plain SHA-256 chaining as in registry D10 — approve (ADR-010).
