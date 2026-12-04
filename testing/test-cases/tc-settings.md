# Test Cases - Settings & Backup (M10)

Format (master prompt 12.2): ID, requirement/story, title, type (Pos/Neg/Bnd/Sec/A11y), priority, preconditions + **data.json reference**, steps, expected result, automation target, last result.

Rules: all data comes from `testing/automation/testdata/data.json` (keys shown); messages are referenced by key under `messages.*` (text lives only in data.json). Last result is `Not run` until execution. AC mapping: `AC-<MOD>-NNN-1` = main success, `-2` = negative, `-3` = boundary/exception (to be reconciled with `specs/ba/acceptance-criteria.md` at Gate 2).


### US-SET-001 - Clinic profile and operational settings

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-SET-001 | US-SET-001 / FR-SET-001 | Admin updates clinic profile and settings | Pos | P1 | settings.clinicProfile | Edit; save | Saved; shown on printouts | UI | Passed (E2E 2026-12-04) |
| TC-SET-002 | US-SET-001 / FR-SET-001 | Tax rate 0 and 100 accepted; -1 and 101 rejected | Bnd | P1 | boundaries.taxRatePercent | Submit | As described | API | Passed (unit 2026-12-04) |
| TC-SET-003 | US-SET-001 / FR-SET-001 | Non-admin cannot change settings | Neg | P1 | users.billingClerk | Call endpoint | 403 | API | Passed (E2E 2026-12-04) |

### US-SET-002 - Enable/disable modules

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-SET-004 | US-SET-002 / FR-SET-002 | Admin disables then enables a module | Pos | P2 | settings.modules | Disable Inventory; use other modules; enable | Others unaffected (see TC-ISO); module returns | UI | Passed (E2E 2026-12-04) |
| TC-SET-005 | US-SET-002 / FR-SET-002 | Authentication and Audit modules cannot be disabled | Neg | P2 | - | Try | Rejected messages.settings.coreModule | API | Passed (E2E 2026-12-04) |

### US-SET-003 - Encrypted local backup

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-SET-006 | US-SET-003 / FR-SET-003 | One-click backup creates encrypted archive with checksum | Pos | P1 | backup.folder | Click Backup | File created; manifest has SHA-256; event audited | UI+API | Passed (E2E 2026-12-04) |
| TC-SET-007 | US-SET-003 / FR-SET-003 | Missing or read-only backup folder gives clear error | Neg | P1 | backup.invalidFolder | Run backup | messages.backup.folderError; app stays healthy | API | Passed (unit 2026-12-04) |
| TC-SET-008 | US-SET-003 / FR-SET-003 | Backup file is not plaintext (no SQLite header, no patient names) | Sec | P1 | patients.valid[0] | Inspect bytes | No readable PHI | API | Passed (unit 2026-12-04) |

### US-SET-004 - Restore from backup with verification

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-SET-009 | US-SET-004 / FR-SET-004 | Restore returns data to backup state | Pos | P1 | backup.folder ; patients.valid[0] | Backup; change data; restore | Data matches backup; integrity check OK | UI+API | Passed (unit 2026-12-04) |
| TC-SET-010 | US-SET-004 / FR-SET-004 | Tampered or truncated backup rejected before restore | Neg | P1 | backup.tampered | Restore damaged file | messages.backup.checksumFailed; live DB untouched | API | Passed (unit 2026-12-04) |
| TC-SET-011 | US-SET-004 / FR-SET-004 | Wrong key rejected | Neg | P2 | - | Restore with other key file | Rejected clearly | API | Passed (E2E 2026-12-04) |
| TC-SET-012 | US-SET-004 / FR-SET-004 | Pre-restore safety copy created | Pos | P2 | - | Restore | Safety copy exists | API | Passed (unit 2026-12-04) |

### US-SET-005 - PHI encryption at rest

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-SET-013 | US-SET-005 / FR-SET-005 | PHI columns are ciphertext in the DB file | Pos | P1 | patients.valid[0] | Read DB file with SQLite tool | Name/phone/address unreadable | API | Passed (unit 2026-12-04) |
| TC-SET-014 | US-SET-005 / FR-SET-005 | App reads and writes PHI transparently | Pos | P1 | patients.valid[0] | Create and read via UI | Values correct | UI | Passed (E2E 2026-12-04) |
| TC-SET-015 | US-SET-005 / FR-SET-005 | Missing key file stops startup with clear message | Neg | P1 | - | Remove key; start | App refuses to start; messages.startup.keyMissing; no data loss | API | Passed (unit 2026-12-04) |
| TC-SET-016 | US-SET-005 / FR-SET-005 | Tampered ciphertext detected (GCM auth tag) | Sec | P1 | - | Modify stored bytes | Read fails safely, event logged | Unit | Passed (unit 2026-12-04) |

### US-SET-006 - Retention settings

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-SET-017 | US-SET-006 / FR-SET-006 | Admin sets retention period | Pos | P2 | settings.retentionYears | Update | Saved | UI | Passed (E2E 2026-12-04) |
| TC-SET-018 | US-SET-006 / FR-SET-006 | Audit retention below 6 years rejected, 6 accepted | Bnd | P2 | boundaries.auditRetentionYears | Submit 5 and 6 | 5 rejected; 6 accepted | API | Passed (E2E 2026-12-04) |
| TC-SET-019 | US-SET-006 / FR-SET-006 | No automatic purge occurs in the MVP | Pos | P2 | settings.retentionYears | Set retention; age test records past the period (clock or test data); run start-up and scheduled jobs | No records purged. Note: AC does not say how elapsed time is simulated | API | Passed in part (no aged record or scheduled job in the test) |
