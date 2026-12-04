# Configuration Guide

Status: DRAFT (planning). Config is read from environment variables (`.env`, untracked) and from the `settings` table (admin-editable, per clinic). Secrets never go in Git; `.env.example` shows keys only.

## 1. Environment variables (`.env`)
| Key | Default | Description |
|-----|---------|-------------|
| NODE_ENV | development | `development`, `test`, `production` (production-like local) |
| HOST | 127.0.0.1 | Bind address. **Must stay 127.0.0.1** (guardrail G-16) |
| PORT | 4173 | Preferred port; launcher picks a free one if busy and prints it |
| DB_PATH | ./data/clinic.db | SQLite file |
| ENCRYPTION_KEY_PATH | ./data/keys/clinic.key | AES-256-GCM key file for PHI and backups |
| SESSION_SECRET | (generated at setup) | Signs session cookies; never commit |
| SESSION_TIMEOUT_MINUTES | 15 | Inactivity logout |
| MAX_LOGIN_ATTEMPTS | 5 | Lockout threshold |
| LOCKOUT_MINUTES | 15 | Lockout duration |
| FORCE_PASSWORD_CHANGE_ON_FIRST_LOGIN | false | **true for any real use** |
| DEMO_SHOWCASE_ENABLED | false | **DEMO ONLY.** `true` lets the `showcase` role (user `demo`, every permission) sign in, appear in role lists and be assigned. Keep `false` for any real use. Off by default in the app and in tests; `START-CLINIC-DEMO.bat` sets it to `true`; any other way of starting keeps it off. See security-design 4.5 |
| BACKUP_DIR | ./data/backups | Default is changed to `Documents\ClinicBackups` by setup |
| RECORD_RETENTION_YEARS | 10 | Until the clinic's US state is known |
| AUDIT_RETENTION_YEARS | 10 | Minimum 6 |
| LOG_LEVEL | info | `error`, `warn`, `info`, `debug` (no PHI is logged at any level) |

## 2. Admin-editable settings (Settings module, M10)
Clinic profile, working hours, slot length, tax rate (%), currency (USD), module enable/disable (Auth and Audit cannot be disabled), near-expiry window (days), retention periods, backup folder.

## 3. Environments
| Env | Database | Notes |
|-----|----------|-------|
| development | `./data/clinic.db` | Hot reload for developers |
| test | temp DB per test run | Test hooks enabled only here; short lockout/inactivity values |
| production-like local | `./data/clinic.db` | Built UI, encrypted columns, synthetic data only until legal review |

## 4. Test configuration
Test values (base URL, timeouts, short lockout) live in `testing/automation/testdata/data.json` -> `environment`; the app reads test overrides from `NODE_ENV=test` env vars set by the test runner.

## 5. Rules
- Never commit `.env`, key files, databases or backups.
- Changing a security setting is audited.
- Any new setting must be documented here and in `.env.example` in the same change.
