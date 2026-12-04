# Test Cases - Audit & Compliance (M9)

Format (master prompt 12.2): ID, requirement/story, title, type (Pos/Neg/Bnd/Sec/A11y), priority, preconditions + **data.json reference**, steps, expected result, automation target, last result.

Rules: all data comes from `testing/automation/testdata/data.json` (keys shown); messages are referenced by key under `messages.*` (text lives only in data.json). Last result is `Not run` until execution. AC mapping: `AC-<MOD>-NNN-1` = main success, `-2` = negative, `-3` = boundary/exception (to be reconciled with `specs/ba/acceptance-criteria.md` at Gate 2).


### US-AUD-001 - Record audit events for every PHI/auth action

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-AUD-001 | US-AUD-001 / FR-AUD-001 | Login success and failure are audited | Pos | P1 | users.admin ; invalidCredentials.wrongPassword | Log in OK; log in bad; read audit | Two events with user, time, outcome | API | Passed (unit 2026-12-04) |
| TC-AUD-002 | US-AUD-001 / FR-AUD-001 | Patient read creates an audit event | Pos | P1 | patients.valid[0] ; users.doctor | Open patient chart; read audit | READ event with user, role, entity id, time | API | Passed (unit 2026-12-04) |
| TC-AUD-003 | US-AUD-001 / FR-AUD-001 | Edit stores before/after summary without raw PHI | Pos | P1 | patients.valid[0] | Edit phone number; read audit event | Event lists changed field names; values masked or hashed per spec | API | Passed (E2E 2026-12-04) |
| TC-AUD-004 | US-AUD-001 / FR-AUD-001 | Audit entries cannot be edited or deleted | Neg | P1 | - | Attempt PUT/DELETE on audit API; attempt UPDATE/DELETE on table | No such endpoints (404/405); DB trigger blocks changes | API | Passed (unit 2026-12-04) |
| TC-AUD-005 | US-AUD-001 / FR-AUD-001 | No passwords or tokens appear in audit data | Sec | P1 | users.* | Search audit rows for known demo password strings | No matches | API | Passed (E2E 2026-12-04) |
| TC-AUD-015 | US-AUD-001 / FR-AUD-001 | Failed audit write rejects the PHI action | Neg | P1 | patients.valid[0] ; test hook forcing the audit write to fail | Force the audit write to fail; open a patient record | Action rejected; no PHI returned; no unaudited PHI access occurs | API | Passed (unit 2026-12-04) |

### US-AUD-002 - Audit viewer with filters

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-AUD-006 | US-AUD-002 / FR-AUD-002 | Admin filters by user, action and date | Pos | P1 | users.admin | Apply each filter | Only matching rows; count shown | UI | Passed (E2E 2026-12-04) |
| TC-AUD-007 | US-AUD-002 / FR-AUD-002 | Non-admin cannot open audit viewer | Neg | P1 | users.nurse | Open route and call API | Denied (403 / access-denied page) | UI+API | Passed (E2E 2026-12-04) |
| TC-AUD-008 | US-AUD-002 / FR-AUD-002 | Empty result shows empty state | Bnd | P2 | - | Filter to a range with no events | Empty-state message; no error | UI | Passed (E2E 2026-12-04) |
| TC-AUD-016 | US-AUD-002 / FR-AUD-002 | Opening the audit viewer is itself audited | Pos | P2 | users.admin | Open the audit viewer; read the newest audit entries | An entry for the Admin viewing the audit log exists | UI+API | Passed (unit 2026-12-04) |

### US-AUD-003 - Audit integrity verification (hash chain)

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-AUD-009 | US-AUD-003 / FR-AUD-003 | Integrity check passes on untouched log | Pos | P1 | users.admin | Run Verify Integrity | Result OK with number of rows verified | UI+API | Passed (E2E 2026-12-04) |
| TC-AUD-010 | US-AUD-003 / FR-AUD-003 | Tampered row is detected | Neg | P1 | test tamper hook | Modify one row directly in test DB; run verify | FAILED; first broken row id reported | API | Passed (unit 2026-12-04) |
| TC-AUD-011 | US-AUD-003 / FR-AUD-003 | Verification on empty or single-row log | Bnd | P2 | - | Verify on fresh DB | OK without error | API | Passed (unit 2026-12-04) |

### US-AUD-004 - Audit export (permission-gated, audited)

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-AUD-012 | US-AUD-004 / FR-AUD-004 | Admin exports audit log and the export is audited | Pos | P2 | users.admin ; exportReason.valid | Export with reason | File downloads; EXPORT event recorded | UI+API | Passed (E2E 2026-12-04) |
| TC-AUD-013 | US-AUD-004 / FR-AUD-004 | Non-admin export denied | Neg | P2 | users.doctor | Call export API | 403 | API | Passed (E2E 2026-12-04) |
| TC-AUD-014 | US-AUD-004 / FR-AUD-004 | Export without reason rejected | Neg | P2 | - | Export with empty reason | messages.export.reasonRequired | API | Passed (E2E 2026-12-04) |
