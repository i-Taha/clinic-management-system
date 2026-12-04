# Requirements Traceability Matrix (RTM)

Chain: **requirement (FR) -> user story -> acceptance criteria (AC) -> test case (TC) -> automated test -> last result -> defect.** Built by script from `specs/ba/requirements.md`, `user-stories.md`, `acceptance-criteria.md`, `testing/test-cases/tc-*.md`, `testing/automation/tests/**/*.spec.ts`, `bugs/bug-log.md`, and cross-checked against `testing/traceability-matrix.md` (see `coverage-summary.md`). Machine-readable twin: `rtm.csv` (one row per test case).

## 1. Key figures

| Item | Value |
|---|---|
| Functional requirements | 65 |
| User stories (58 US + 7 TS) | 65 |
| Acceptance criteria | 210 |
| Test cases (clinic) | 249 |
| of which linked to a story / requirement | 214 |
| of which cross-cutting (story column is a guardrail or NFR, no FR) | 35 |
| Playwright spec files / `test()` titles found | 17 / 145 (static count; loops generate more at run time, the E2E-1 report counts 211 executed) |
| Test cases whose ID appears in a Playwright test title | 117 of 249 |
| Last result recorded in the case files | Not run: 132, Passed: 114, Skipped: 1, Passed in part: 1, Defect-linked: 1 |

**Result evidence.** "Last result" is copied from the case files, which record the E2E-1 Playwright run of 2026-11-15 (UI suite only; unit, API, security, performance and isolation cases were not executed in that report). The three defects found in that run (BUG-004, BUG-005, BUG-006) are marked **Fixed (2026-11-15)** in `bugs/bug-log.md` and their `test.fixme` markers were removed (FIX-1), but **no re-run result is recorded** in the case files; the cases that were defect-linked are therefore shown with their recorded result and flagged. A newer result is "not measured".

## 2. Legend and ID conventions

- `AC-<MOD>-NNN-n`: acceptance criterion n of story `US-<MOD>-NNN`. In the AC column of section 4, an asterisk (`*`) marks an AC that names this TC ID but belongs to a **different** story (ID drift, see section 5).
- Test cases are linked to stories by the **"Story / Req" column of the case file** (authoritative). The AC-to-TC link comes from the TC ID printed in each AC; where it is wrong or missing, the story-level link still holds.
- "Automated" = the TC ID appears in a Playwright `test(...)` title (spec file shown). "Unit/API" = the ID is mentioned in a Vitest file under `src/` (file-level mention only).
- Result values: Passed, Passed in part, Skipped, Defect-linked, Not run (as recorded).

## 3. Requirement-level matrix (65 rows)

### M1 Authentication & Users

| FR | Story | Pri | Pts | ACs (count) | Test cases | Automated (Playwright) | Last result | Defects (status) |
|---|---|---|---|---|---|---|---|---|
| FR-AUT-001 | US-AUT-001 | P1 | 3 | AC-AUT-001-1..4 (4) | TC-AUT-001, TC-AUT-002, TC-AUT-003, TC-AUT-004, TC-AUT-005 | 5 of 5 | 5 Passed | BUG-004: Fixed (2026-11-15) |
| FR-AUT-002 | US-AUT-002 | P1 | 5 | AC-AUT-002-1..5 (5) | TC-AUT-006, TC-AUT-007, TC-AUT-008, TC-AUT-009 | 4 of 4 | 3 Passed, 1 Passed in part | BUG-005: Fixed (2026-11-15) |
| FR-AUT-003 | US-AUT-003 | P1 | 5 | AC-AUT-003-1..5 (5) | TC-AUT-010, TC-AUT-011, TC-AUT-012, TC-AUT-013, TC-AUT-014, TC-AUT-015 | 6 of 6 | 5 Passed, 1 Defect-linked | BUG-005: Fixed (2026-11-15) |
| FR-AUT-004 | US-AUT-004 | P1 | 3 | AC-AUT-004-1..5 (5) | TC-AUT-016, TC-AUT-017, TC-AUT-018, TC-AUT-019, TC-AUT-020 | 4 of 5 | 4 Passed, 1 Not run | - |
| FR-AUT-005 | US-AUT-005 | P1 | 3 | AC-AUT-005-1..4 (4) | TC-AUT-021, TC-AUT-022, TC-AUT-023, TC-AUT-024 | 2 of 4 | 2 Passed, 2 Not run | - |
| FR-AUT-006 | US-AUT-006 | P2 | 3 | AC-AUT-006-1..4 (4) | TC-AUT-025, TC-AUT-026, TC-AUT-027, TC-AUT-028 | 0 of 4 | 4 Not run | - |

### M2 Patients

| FR | Story | Pri | Pts | ACs (count) | Test cases | Automated (Playwright) | Last result | Defects (status) |
|---|---|---|---|---|---|---|---|---|
| FR-PAT-001 | US-PAT-001 | P1 | 5 | AC-PAT-001-1..4 (4) | TC-PAT-001, TC-PAT-002, TC-PAT-003, TC-PAT-004, TC-PAT-005 | 4 of 5 | 4 Passed, 1 Not run | - |
| FR-PAT-002 | US-PAT-002 | P1 | 3 | AC-PAT-002-1..5 (5) | TC-PAT-006, TC-PAT-007, TC-PAT-008, TC-PAT-009 | 3 of 4 | 3 Passed, 1 Not run | - |
| FR-PAT-003 | US-PAT-003 | P1 | 3 | AC-PAT-003-1..3 (3) | TC-PAT-010, TC-PAT-011, TC-PAT-012 | 1 of 3 | 2 Not run, 1 Passed | - |
| FR-PAT-004 | US-PAT-004 | P1 | 3 | AC-PAT-004-1..3 (3) | TC-PAT-013, TC-PAT-014, TC-PAT-015 | 2 of 3 | 2 Passed, 1 Not run | - |
| FR-PAT-005 | US-PAT-005 | P1 | 3 | AC-PAT-005-1..4 (4) | TC-PAT-016, TC-PAT-017, TC-PAT-018, TC-PAT-019 | 3 of 4 | 3 Passed, 1 Not run | - |
| FR-PAT-006 | US-PAT-006 | P2 | 2 | AC-PAT-006-1..4 (4) | TC-PAT-020, TC-PAT-021, TC-PAT-022 | 1 of 3 | 2 Not run, 1 Passed | - |
| FR-PAT-007 | US-PAT-007 | P1 | 2 | AC-PAT-007-1..2 (2) | TC-PAT-023, TC-PAT-024 | 0 of 2 | 2 Not run | - |
| FR-PAT-008 | US-PAT-008 | P1 | 3 | AC-PAT-008-1..3 (3) | TC-PAT-025, TC-PAT-026, TC-PAT-027 | 2 of 3 | 2 Passed, 1 Not run | - |

### M3 Appointments

| FR | Story | Pri | Pts | ACs (count) | Test cases | Automated (Playwright) | Last result | Defects (status) |
|---|---|---|---|---|---|---|---|---|
| FR-APT-001 | US-APT-001 | P1 | 5 | AC-APT-001-1..3 (3) | TC-APT-001, TC-APT-002, TC-APT-003, TC-APT-004 | 1 of 4 | 3 Not run, 1 Passed | - |
| FR-APT-002 | US-APT-002 | P1 | 5 | AC-APT-002-1..4 (4) | TC-APT-005, TC-APT-006, TC-APT-007, TC-APT-008 | 1 of 4 | 3 Not run, 1 Passed | - |
| FR-APT-003 | US-APT-003 | P1 | 3 | AC-APT-003-1..3 (3) | TC-APT-009, TC-APT-010, TC-APT-011, TC-APT-012 | 3 of 4 | 3 Passed, 1 Not run | - |
| FR-APT-004 | US-APT-004 | P1 | 3 | AC-APT-004-1..3 (3) | TC-APT-013, TC-APT-014, TC-APT-015 | 1 of 3 | 2 Not run, 1 Passed | - |
| FR-APT-005 | US-APT-005 | P1 | 5 | AC-APT-005-1..4 (4) | TC-APT-016, TC-APT-017, TC-APT-018, TC-APT-019 | 2 of 4 | 2 Not run, 1 Skipped, 1 Passed | - |
| FR-APT-006 | US-APT-006 | P2 | 2 | AC-APT-006-1..4 (4) | TC-APT-020, TC-APT-021, TC-APT-022 | 0 of 3 | 3 Not run | - |

### M4 Clinical Visits

| FR | Story | Pri | Pts | ACs (count) | Test cases | Automated (Playwright) | Last result | Defects (status) |
|---|---|---|---|---|---|---|---|---|
| FR-VIS-001 | US-VIS-001 | P1 | 5 | AC-VIS-001-1..3 (3) | TC-VIS-001, TC-VIS-002, TC-VIS-003, TC-VIS-004 | 3 of 4 | 3 Passed, 1 Not run | - |
| FR-VIS-002 | US-VIS-002 | P1 | 3 | AC-VIS-002-1..3 (3) | TC-VIS-005, TC-VIS-006, TC-VIS-007 | 1 of 3 | 2 Not run, 1 Passed | - |
| FR-VIS-003 | US-VIS-003 | P1 | 3 | AC-VIS-003-1..3 (3) | TC-VIS-008, TC-VIS-009, TC-VIS-010 | 1 of 3 | 2 Not run, 1 Passed | - |
| FR-VIS-004 | US-VIS-004 | P1 | 3 | AC-VIS-004-1..3 (3) | TC-VIS-011, TC-VIS-012, TC-VIS-013 | 3 of 3 | 3 Passed | BUG-006: Fixed (2026-11-15) |
| FR-VIS-005 | US-VIS-005 | P1 | 3 | AC-VIS-005-1..3 (3) | TC-VIS-014, TC-VIS-015, TC-VIS-016 | 2 of 3 | 2 Passed, 1 Not run | - |
| FR-VIS-006 | US-VIS-006 | P2 | 2 | AC-VIS-006-1..2 (2) | TC-VIS-017, TC-VIS-018 | 1 of 2 | 1 Not run, 1 Passed | - |

### M5 Prescriptions & Lab orders

| FR | Story | Pri | Pts | ACs (count) | Test cases | Automated (Playwright) | Last result | Defects (status) |
|---|---|---|---|---|---|---|---|---|
| FR-RX-001 | US-RX-001 | P1 | 5 | AC-RX-001-1..4 (4) | TC-RX-001, TC-RX-002, TC-RX-003, TC-RX-004 | 4 of 4 | 4 Passed | - |
| FR-RX-002 | US-RX-002 | P1 | 3 | AC-RX-002-1..3 (3) | TC-RX-005, TC-RX-006, TC-RX-007, TC-RX-008 | 2 of 4 | 2 Passed, 2 Not run | - |
| FR-RX-003 | US-RX-003 | P2 | 2 | AC-RX-003-1..2 (2) | TC-RX-009, TC-RX-010 | 2 of 2 | 2 Passed | - |
| FR-RX-004 | US-RX-004 | P2 | 3 | AC-RX-004-1..2 (2) | TC-RX-011, TC-RX-012 | 1 of 2 | 1 Passed, 1 Not run | - |
| FR-RX-005 | US-RX-005 | P2 | 3 | AC-RX-005-1..3 (3) | TC-RX-013, TC-RX-014, TC-RX-015 | 1 of 3 | 2 Not run, 1 Passed | - |

### M6 Billing & Invoicing

| FR | Story | Pri | Pts | ACs (count) | Test cases | Automated (Playwright) | Last result | Defects (status) |
|---|---|---|---|---|---|---|---|---|
| FR-BIL-001 | US-BIL-001 | P1 | 3 | AC-BIL-001-1..4 (4) | TC-BIL-001, TC-BIL-002, TC-BIL-003, TC-BIL-004, TC-BIL-005 | 3 of 5 | 3 Passed, 2 Not run | - |
| FR-BIL-002 | US-BIL-002 | P1 | 5 | AC-BIL-002-1..4 (4) | TC-BIL-006, TC-BIL-007, TC-BIL-008, TC-BIL-009 | 3 of 4 | 3 Passed, 1 Not run | - |
| FR-BIL-003 | US-BIL-003 | P1 | 3 | AC-BIL-003-1..4 (4) | TC-BIL-010, TC-BIL-011, TC-BIL-012, TC-BIL-013 | 0 of 4 | 4 Not run | - |
| FR-BIL-004 | US-BIL-004 | P1 | 5 | AC-BIL-004-1..4 (4) | TC-BIL-014, TC-BIL-015, TC-BIL-016, TC-BIL-017 | 4 of 4 | 4 Passed | - |
| FR-BIL-005 | US-BIL-005 | P1 | 3 | AC-BIL-005-1..3 (3) | TC-BIL-018, TC-BIL-019, TC-BIL-020 | 2 of 3 | 2 Passed, 1 Not run | - |
| FR-BIL-006 | US-BIL-006 | P2 | 3 | AC-BIL-006-1..3 (3) | TC-BIL-021, TC-BIL-022, TC-BIL-023 | 3 of 3 | 3 Passed | - |
| FR-BIL-007 | US-BIL-007 | P2 | 2 | AC-BIL-007-1..2 (2) | TC-BIL-024, TC-BIL-025 | 1 of 2 | 1 Passed, 1 Not run | - |

### M7 Inventory / Pharmacy

| FR | Story | Pri | Pts | ACs (count) | Test cases | Automated (Playwright) | Last result | Defects (status) |
|---|---|---|---|---|---|---|---|---|
| FR-INV-001 | US-INV-001 | P1 | 3 | AC-INV-001-1..3 (3) | TC-INV-001, TC-INV-002, TC-INV-003 | 3 of 3 | 3 Passed | - |
| FR-INV-002 | US-INV-002 | P1 | 3 | AC-INV-002-1..3 (3) | TC-INV-004, TC-INV-005, TC-INV-006 | 2 of 3 | 2 Passed, 1 Not run | - |
| FR-INV-003 | US-INV-003 | P1 | 3 | AC-INV-003-1..3 (3) | TC-INV-007, TC-INV-008, TC-INV-009 | 3 of 3 | 3 Passed | - |
| FR-INV-004 | US-INV-004 | P1 | 5 | AC-INV-004-1..5 (5) | TC-INV-010, TC-INV-011, TC-INV-012, TC-INV-013, TC-INV-014, TC-INV-015 | 3 of 6 | 3 Passed, 3 Not run | - |
| FR-INV-005 | US-INV-005 | P2 | 3 | AC-INV-005-1..3 (3) | TC-INV-016, TC-INV-017, TC-INV-018 | 2 of 3 | 2 Passed, 1 Not run | - |

### M8 Reports & Dashboard

| FR | Story | Pri | Pts | ACs (count) | Test cases | Automated (Playwright) | Last result | Defects (status) |
|---|---|---|---|---|---|---|---|---|
| FR-RPT-001 | US-RPT-001 | P1 | 5 | AC-RPT-001-1..3 (3) | TC-RPT-001, TC-RPT-002 | 2 of 2 | 2 Passed | - |
| FR-RPT-002 | US-RPT-002 | P2 | 3 | AC-RPT-002-1..2 (2) | TC-RPT-003, TC-RPT-004 | 0 of 2 | 2 Not run | - |
| FR-RPT-003 | US-RPT-003 | P2 | 3 | AC-RPT-003-1..2 (2) | TC-RPT-005, TC-RPT-006, TC-RPT-007 | 1 of 3 | 2 Not run, 1 Passed | - |
| FR-RPT-004 | US-RPT-004 | P2 | 2 | AC-RPT-004-1 (1) | TC-RPT-008 | 0 of 1 | 1 Not run | - |
| FR-RPT-005 | US-RPT-005 | P3 | 2 | AC-RPT-005-1..3 (3) | TC-RPT-009, TC-RPT-010, TC-RPT-011 | 2 of 3 | 2 Passed, 1 Not run | - |

### M9 Audit & Compliance

| FR | Story | Pri | Pts | ACs (count) | Test cases | Automated (Playwright) | Last result | Defects (status) |
|---|---|---|---|---|---|---|---|---|
| FR-AUD-001 | US-AUD-001 | P1 | 5 | AC-AUD-001-1..5 (5) | TC-AUD-001, TC-AUD-002, TC-AUD-003, TC-AUD-004, TC-AUD-005 | 1 of 5 | 4 Not run, 1 Passed | - |
| FR-AUD-002 | US-AUD-002 | P1 | 3 | AC-AUD-002-1..4 (4) | TC-AUD-006, TC-AUD-007, TC-AUD-008 | 3 of 3 | 3 Passed | - |
| FR-AUD-003 | US-AUD-003 | P1 | 3 | AC-AUD-003-1..3 (3) | TC-AUD-009, TC-AUD-010, TC-AUD-011 | 1 of 3 | 2 Not run, 1 Passed | - |
| FR-AUD-004 | US-AUD-004 | P2 | 2 | AC-AUD-004-1..3 (3) | TC-AUD-012, TC-AUD-013, TC-AUD-014 | 3 of 3 | 3 Passed | - |

### M10 Settings & Backup

| FR | Story | Pri | Pts | ACs (count) | Test cases | Automated (Playwright) | Last result | Defects (status) |
|---|---|---|---|---|---|---|---|---|
| FR-SET-001 | US-SET-001 | P1 | 3 | AC-SET-001-1..3 (3) | TC-SET-001, TC-SET-002, TC-SET-003 | 2 of 3 | 2 Passed, 1 Not run | - |
| FR-SET-002 | US-SET-002 | P2 | 3 | AC-SET-002-1..2 (2) | TC-SET-004, TC-SET-005 | 2 of 2 | 2 Passed | - |
| FR-SET-003 | US-SET-003 | P1 | 5 | AC-SET-003-1..3 (3) | TC-SET-006, TC-SET-007, TC-SET-008 | 1 of 3 | 2 Not run, 1 Passed | - |
| FR-SET-004 | US-SET-004 | P1 | 5 | AC-SET-004-1..3 (3) | TC-SET-009, TC-SET-010, TC-SET-011, TC-SET-012 | 1 of 4 | 3 Not run, 1 Passed | - |
| FR-SET-005 | US-SET-005 | P1 | 8 | AC-SET-005-1..3 (3) | TC-SET-013, TC-SET-014, TC-SET-015, TC-SET-016 | 0 of 4 | 4 Not run | - |
| FR-SET-006 | US-SET-006 | P2 | 2 | AC-SET-006-1..3 (3) | TC-SET-017, TC-SET-018 | 1 of 2 | 1 Not run, 1 Passed | - |

### Technical stories (TS)

| FR | Story | Pri | Pts | ACs (count) | Test cases | Automated (Playwright) | Last result | Defects (status) |
|---|---|---|---|---|---|---|---|---|
| FR-TS-001 | TS-001 | P1 | 5 | AC-TS-001-1..3 (3) | TC-TS-001, TC-TS-002, TC-TS-003 | 0 of 3 | 3 Not run | - |
| FR-TS-002 | TS-002 | P1 | 5 | AC-TS-002-1..3 (3) | TC-TS-004, TC-TS-005 | 0 of 2 | 2 Not run | - |
| FR-TS-003 | TS-003 | P1 | 5 | AC-TS-003-1..3 (3) | TC-TS-006, TC-TS-007, TC-TS-008 | 0 of 3 | 3 Not run | - |
| FR-TS-004 | TS-004 | P1 | 3 | AC-TS-004-1..2 (2) | TC-TS-009, TC-TS-010 | 0 of 2 | 2 Not run | - |
| FR-TS-005 | TS-005 | P2 | 3 | AC-TS-005-1..2 (2) | TC-TS-011, TC-TS-012 | 0 of 2 | 2 Not run | - |
| FR-TS-006 | TS-006 | P1 | 5 | AC-TS-006-1..3 (3) | TC-TS-013, TC-TS-014, TC-TS-015 | 0 of 3 | 3 Not run | - |
| FR-TS-007 | TS-007 | P1 | 5 | AC-TS-007-1..3 (3) | TC-TS-016, TC-TS-017, TC-TS-018 | 0 of 3 | 3 Not run | - |

## 4. Test-case-level matrix (249 rows)

Columns: TC, short title, type, priority, story (FR is the same number), ACs that name this TC, the Playwright spec file and the first matching test title, last result, defects named in the result.

### M1 Authentication & Users

| TC | Title | Type | Pri | Story | ACs naming the TC | Automated test | Result | Defects |
|---|---|---|---|---|---|---|---|---|
| TC-AUT-001 | Valid login lands on the role home for every demo role | Pos | P1 | US-AUT-001 | AC-AUT-001-1 | `auth.spec.ts`: TC-AUT-001 valid login lands on the role home with the display name... | Passed | - |
| TC-AUT-002 | Wrong password shows generic error | Neg | P1 | US-AUT-001 | AC-AUT-001-2 | `auth.spec.ts`: TC-AUT-002 wrong password shows the generic error and stays on the... | Passed | - |
| TC-AUT-003 | Unknown username shows the same generic error (no user en... | Neg | P1 | US-AUT-001 | AC-AUT-001-3 | `auth.spec.ts`: TC-AUT-003 unknown username shows the same generic error (no user e... | Passed | - |
| TC-AUT-004 | Logout ends the session | Pos | P1 | US-AUT-001 | AC-AUT-001-4 | `auth.spec.ts`: TC-AUT-004 logout ends the session; protected pages need a new logi... | Passed | - |
| TC-AUT-005 | Empty username or password shows field validation | Bnd | P2 | US-AUT-001 | AC-AUT-002-1* | `auth.spec.ts`: TC-AUT-005 empty username and password are rejected before any requ... | Passed | - |
| TC-AUT-006 | Each role sees only permitted navigation items | Pos | P1 | US-AUT-002 | AC-AUT-002-2 | `rbac.spec.ts`: TC-AUT-006 ${user.role} sees exactly the permitted navigation items... | Passed | - |
| TC-AUT-007 | Receptionist calling user-management API gets 403 | Neg | P1 | US-AUT-002 | AC-AUT-002-3 | `rbac.spec.ts`: TC-AUT-007 a receptionist calling the user-management API is refuse... | Passed | - |
| TC-AUT-008 | Direct URL to a forbidden page shows access denied | Neg | P1 | US-AUT-002 | AC-AUT-002-4 | `rbac.spec.ts`: TC-AUT-008 ${user.role} opening ${route} by URL sees the restricted... | Passed in part | BUG-005: Fixed (2026-11-15) |
| TC-AUT-009 | Unauthenticated API call returns 401 on every protected e... | Sec | P1 | US-AUT-002 | AC-AUT-002-5 | `rbac.spec.ts`: TC-AUT-009 every protected endpoint answers 401 without a session @... | Passed | - |
| TC-AUT-010 | Admin creates a user | Pos | P1 | US-AUT-003 | AC-AUT-003-1 | `users.spec.ts`: TC-AUT-010 the admin creates a user through the form and the new us... | Passed | - |
| TC-AUT-011 | Duplicate username rejected | Neg | P1 | US-AUT-003 | AC-AUT-003-2 | `users.spec.ts`: TC-AUT-011 a duplicate username is refused @regression | Passed | - |
| TC-AUT-012 | Deactivated user cannot log in | Pos | P1 | US-AUT-003 | AC-AUT-003-3 | `auth.spec.ts`: TC-AUT-012 a deactivated user can no longer sign in and the open se... (+1 more) | Passed | - |
| TC-AUT-013 | Admin resets a password | Pos | P2 | US-AUT-003 | AC-AUT-003-4 | `auth.spec.ts`: TC-AUT-021 TC-AUT-013 locks the account after the configured failur... | Passed | - |
| TC-AUT-014 | Non-admin cannot manage users | Neg | P1 | US-AUT-003 | AC-AUT-003-5 | `users.spec.ts`: TC-AUT-014 non-admin roles cannot open user management @regression... | Defect-linked | BUG-005: Fixed (2026-11-15) |
| TC-AUT-015 | Username length limits | Bnd | P2 | US-AUT-003 | AC-AUT-004-1* | `users.spec.ts`: TC-AUT-015 username and password rules are validated @regression @b... | Passed | - |
| TC-AUT-016 | User changes own password with a valid new password | Pos | P1 | US-AUT-004 | AC-AUT-004-2 | `account.spec.ts`: TC-AUT-016 a user changes the own password and signs in with the ne... | Passed | - |
| TC-AUT-017 | Weak or common passwords rejected | Neg | P1 | US-AUT-004 | AC-AUT-004-3 | `account.spec.ts`: TC-AUT-017 weak passwords and a mismatching confirmation are reject... | Passed | - |
| TC-AUT-018 | Length boundary at minLength-1 and minLength | Bnd | P1 | US-AUT-004 | AC-AUT-004-4 | `account.spec.ts`: TC-AUT-018 the exact minimum length (12) is accepted @regression @b... | Passed | - |
| TC-AUT-019 | Wrong current password rejected | Neg | P1 | US-AUT-004 | AC-AUT-004-5 | `account.spec.ts`: TC-AUT-019 a wrong current password is refused @regression | Passed | - |
| TC-AUT-020 | Hash is salted and iterated; same password gives differen... | Sec | P1 | US-AUT-004 | AC-AUT-005-1* | Unit/API: `user-management.test.ts` | Not run | - |
| TC-AUT-021 | Account locks after maxLoginAttempts failures | Neg | P1 | US-AUT-005 | AC-AUT-005-2 | `auth.spec.ts`: TC-AUT-021 TC-AUT-013 locks the account after the configured failur... | Passed | - |
| TC-AUT-022 | Lockout expires after lockoutMinutes | Pos | P2 | US-AUT-005 | AC-AUT-005-3 | Unit/API: `auth-login.test.ts` | Not run | - |
| TC-AUT-023 | Counter resets after success (N-1 failures then success) | Bnd | P1 | US-AUT-005 | AC-AUT-005-4 | - (not automated; target API) | Not run | - |
| TC-AUT-024 | Inactivity logout after configured timeout | Pos | P1 | US-AUT-005 | AC-AUT-006-1* | `account.spec.ts`: TC-AUT-024 the idle timer warns, then signs the user out with the i... (+1 more) | Passed | - |
| TC-AUT-025 | Nurse uses break-glass with a reason and gains access | Pos | P2 | US-AUT-006 | AC-AUT-006-2 | - (not automated; target UI) | Not run | - |
| TC-AUT-026 | Empty or too short reason rejected | Neg | P2 | US-AUT-006 | AC-AUT-006-3 | - (not automated; target UI+API) | Not run | - |
| TC-AUT-027 | Roles without permission cannot use break-glass | Neg | P2 | US-AUT-006 | AC-AUT-006-4 | - (not automated; target API) | Not run | - |
| TC-AUT-028 | Admin sees break-glass review item | Pos | P2 | US-AUT-006 | - | - (not automated; target UI) | Not run | - |

### M2 Patients

| TC | Title | Type | Pri | Story | ACs naming the TC | Automated test | Result | Defects |
|---|---|---|---|---|---|---|---|---|
| TC-PAT-001 | Register a valid patient | Pos | P1 | US-PAT-001 | AC-PAT-001-1 | `patients.spec.ts`: TC-PAT-001 the receptionist registers a patient and the MRN is assi... | Passed | - |
| TC-PAT-002 | Missing required fields rejected | Neg | P1 | US-PAT-001 | AC-PAT-001-2 | `patients.spec.ts`: TC-PAT-002 required fields are all flagged when the form is empty @... | Passed | - |
| TC-PAT-003 | Invalid phone and email formats rejected | Neg | P1 | US-PAT-001 | AC-PAT-001-3 | `patients.spec.ts`: TC-PAT-003 TC-PAT-004 invalid input is rejected inline: ${invalid.l... | Passed | - |
| TC-PAT-004 | Birth date boundaries: today OK, tomorrow rejected, over... | Bnd | P1 | US-PAT-001 | AC-PAT-001-4 | `patients.spec.ts`: TC-PAT-003 TC-PAT-004 invalid input is rejected inline: ${invalid.l... (+1 more) | Passed | - |
| TC-PAT-005 | MRN is unique and sequential-safe | Pos | P1 | US-PAT-001 | AC-PAT-002-1* | Unit/API: `patient-registration.test.ts` | Not run | - |
| TC-PAT-006 | Search by name, MRN, phone and DOB | Pos | P1 | US-PAT-002 | AC-PAT-002-2 | `patients.spec.ts`: TC-PAT-006 TC-PAT-007 search by last name prefix, MRN and no-match... (+1 more) | Passed | - |
| TC-PAT-007 | No match shows empty state | Neg | P1 | US-PAT-002 | AC-PAT-002-3 | `patients.spec.ts`: TC-PAT-006 TC-PAT-007 search by last name prefix, MRN and no-match... | Passed | - |
| TC-PAT-008 | Minimum query length enforced | Bnd | P2 | US-PAT-002 | AC-PAT-002-4 | `patients.spec.ts`: TC-PAT-008 a search term shorter than the minimum is refused with a... | Passed | - |
| TC-PAT-009 | SQL metacharacters are treated as literal text | Sec | P1 | US-PAT-002 | AC-PAT-002-5 | Unit/API: `patient-search-masking.test.ts` | Not run | - |
| TC-PAT-010 | Edit patient and see history entry | Pos | P1 | US-PAT-003 | AC-PAT-003-1 | `patients.spec.ts`: TC-PAT-010 the receptionist edits address and phone; the change his... | Passed | - |
| TC-PAT-011 | Invalid edit rejected, record unchanged | Neg | P1 | US-PAT-003 | AC-PAT-003-2 | Unit/API: `patient-edit-status.test.ts` | Not run | - |
| TC-PAT-012 | Pharmacist cannot edit patients | Neg | P1 | US-PAT-003 | AC-PAT-003-3 | Unit/API: `rbac-contract.test.ts` | Not run | - |
| TC-PAT-013 | Possible duplicate warns on same name + DOB | Pos | P1 | US-PAT-004 | AC-PAT-004-1 | `patients.spec.ts`: TC-PAT-013 TC-PAT-015 a patient with the same name and birth date t... | Passed | - |
| TC-PAT-014 | Different DOB gives no warning | Neg | P2 | US-PAT-004 | AC-PAT-004-2 | Unit/API: `patient-registration.test.ts` | Not run | - |
| TC-PAT-015 | Continue-anyway requires and records a reason | Pos | P2 | US-PAT-004 | AC-PAT-004-3 | `patients.spec.ts`: TC-PAT-013 TC-PAT-015 a patient with the same name and birth date t... | Passed | - |
| TC-PAT-016 | Add allergy and chronic condition | Pos | P1 | US-PAT-005 | AC-PAT-005-1 | `patients.spec.ts`: TC-PAT-016 TC-PAT-017 the doctor records an allergy, the banner and... | Passed | - |
| TC-PAT-017 | Duplicate allergy rejected | Neg | P2 | US-PAT-005 | AC-PAT-005-2 | `patients.spec.ts`: TC-PAT-016 TC-PAT-017 the doctor records an allergy, the banner and... | Passed | - |
| TC-PAT-018 | Maximum text length enforced | Bnd | P2 | US-PAT-005 | AC-PAT-005-3 | Unit/API: `clinical-consent.test.ts` | Not run | - |
| TC-PAT-019 | Removing an allergy is a soft change and audited | Pos | P2 | US-PAT-005 | AC-PAT-005-4 | `patients.spec.ts`: TC-PAT-019 an allergy can be removed (resolved) and "No known aller... | Passed | - |
| TC-PAT-020 | Admin deactivates and reactivates a patient | Pos | P2 | US-PAT-006 | AC-PAT-006-1 | `patients.spec.ts`: TC-PAT-020 only the admin can deactivate; the patient disappears fr... | Passed | - |
| TC-PAT-021 | Deactivated patient cannot be booked | Neg | P2 | US-PAT-006 | AC-PAT-006-2 | - (not automated; target API) | Not run | - |
| TC-PAT-022 | No hard-delete endpoint exists (G-07) | Neg | P1 | US-PAT-006 | AC-PAT-006-3 | Unit/API: `patient-edit-status.test.ts` | Not run | - |
| TC-PAT-023 | Privacy notice acknowledgment stored with date and user | Pos | P1 | US-PAT-007 | AC-PAT-006-4* | Unit/API: `patient-registration.test.ts` | Not run | - |
| TC-PAT-024 | Registration cannot finish without acknowledgment status... | Neg | P1 | US-PAT-007 | AC-PAT-007-1 | Unit/API: `clinical-consent.test.ts` | Not run | - |
| TC-PAT-025 | Lists mask sensitive fields for roles without need | Pos | P1 | US-PAT-008 | AC-PAT-007-2* | `patients.spec.ts`: TC-PAT-025 TC-PAT-027 the receptionist and doctor see the full reco... (+1 more) | Passed | - |
| TC-PAT-026 | Reveal for permitted role is audited | Pos | P1 | US-PAT-008 | AC-PAT-008-1 | - (not automated; target UI+API) | Not run | - |
| TC-PAT-027 | Billing clerk cannot see clinical data | Neg | P1 | US-PAT-008 | AC-PAT-008-2 | `patients.spec.ts`: TC-PAT-025 TC-PAT-027 the receptionist and doctor see the full reco... | Passed | - |

### M3 Appointments

| TC | Title | Type | Pri | Story | ACs naming the TC | Automated test | Result | Defects |
|---|---|---|---|---|---|---|---|---|
| TC-APT-001 | Admin creates a weekly schedule for a doctor | Pos | P1 | US-APT-001 | AC-APT-001-1 | `appointments.spec.ts`: TC-APT-001 the admin opens the doctor schedule editor and sees the... | Passed | - |
| TC-APT-002 | Overlapping schedule blocks rejected | Neg | P1 | US-APT-001 | AC-APT-001-2 | - (not automated; target API) | Not run | - |
| TC-APT-003 | End time before or equal to start rejected | Bnd | P1 | US-APT-001 | AC-APT-001-3 | - (not automated; target API) | Not run | - |
| TC-APT-004 | Day-off exception removes slots | Pos | P2 | US-APT-001 | AC-APT-002-1* | Unit/API: `schedule.test.ts` | Not run | - |
| TC-APT-005 | Receptionist books an appointment | Pos | P1 | US-APT-002 | AC-APT-002-2 | `appointments.spec.ts`: TC-APT-005 the receptionist books a free slot through the calendar... | Passed | - |
| TC-APT-006 | Booking in the past rejected | Neg | P1 | US-APT-002 | AC-APT-002-3 | - (not automated; target API) | Not run | - |
| TC-APT-007 | Outside doctor availability rejected | Neg | P1 | US-APT-002 | AC-APT-002-4 | - (not automated; target API) | Not run | - |
| TC-APT-008 | First and last slot of the day bookable, next slot not | Bnd | P1 | US-APT-002 | AC-APT-003-1* | Unit/API: `booking.test.ts` | Not run | - |
| TC-APT-009 | Reschedule to a free slot | Pos | P1 | US-APT-003 | AC-APT-003-2 | `appointments.spec.ts`: TC-APT-009 the receptionist reschedules an appointment to another f... | Passed | - |
| TC-APT-010 | Cancel with a reason | Pos | P1 | US-APT-003 | AC-APT-003-3 | `appointments.spec.ts`: TC-APT-010 TC-APT-011 cancelling needs a reason; the appointment st... | Passed | - |
| TC-APT-011 | Cancel requires a reason | Neg | P1 | US-APT-003 | AC-APT-004-1* | `appointments.spec.ts`: TC-APT-010 TC-APT-011 cancelling needs a reason; the appointment st... | Passed | - |
| TC-APT-012 | Completed appointment cannot be rescheduled | Neg | P2 | US-APT-003 | AC-APT-004-2* | Unit/API: `booking.test.ts` | Not run | - |
| TC-APT-013 | Double-booking the same doctor and time is blocked | Neg | P1 | US-APT-004 | AC-APT-004-3 | `appointments.spec.ts`: TC-APT-013 a slot taken by someone else meanwhile is refused with a... (+1 more) | Passed | - |
| TC-APT-014 | Overlapping appointments for the same patient blocked | Neg | P1 | US-APT-004 | AC-APT-005-1* | - (not automated; target API) | Not run | - |
| TC-APT-015 | Two simultaneous requests for one slot: exactly one succeeds | Sec | P1 | US-APT-004 | AC-APT-005-2* | - (not automated; target API) | Not run | - |
| TC-APT-016 | Check in a scheduled patient | Pos | P1 | US-APT-005 | AC-APT-005-3 | `appointments.spec.ts`: TC-APT-016 a scheduled appointment of today is checked in from the... | Skipped | - |
| TC-APT-017 | Walk-in creates appointment and queue entry | Pos | P1 | US-APT-005 | AC-APT-005-4 | `appointments.spec.ts`: TC-APT-017 the receptionist registers a walk-in who appears in the... | Passed | - |
| TC-APT-018 | Queue ordered by arrival/appointment time | Pos | P2 | US-APT-005 | AC-APT-006-1* | Unit/API: `queue-status.test.ts` | Not run | - |
| TC-APT-019 | Cancelled appointment cannot be checked in | Neg | P2 | US-APT-005 | AC-APT-006-2* | - (not automated; target API) | Not run | - |
| TC-APT-020 | Valid status transitions succeed | Pos | P2 | US-APT-006 | AC-APT-006-3 | Unit/API: `queue-status.test.ts`, `status-machine.test.ts` | Not run | - |
| TC-APT-021 | Invalid transition rejected (Completed -> Scheduled) | Neg | P2 | US-APT-006 | AC-APT-006-4 | - (not automated; target API+Unit) | Not run | - |
| TC-APT-022 | No-show can be marked only after slot end | Pos | P2 | US-APT-006 | - | - (not automated; target API) | Not run | - |

### M4 Clinical Visits

| TC | Title | Type | Pri | Story | ACs naming the TC | Automated test | Result | Defects |
|---|---|---|---|---|---|---|---|---|
| TC-VIS-001 | Start visit from checked-in appointment and record vitals | Pos | P1 | US-VIS-001 | AC-VIS-001-1 | `visits.spec.ts`: TC-VIS-001 the doctor starts a walk-in visit, the banner shows pati... (+1 more) | Passed | - |
| TC-VIS-002 | Vitals range boundaries (temp, pulse, BP, SpO2) | Bnd | P1 | US-VIS-001 | AC-VIS-001-2 | `visits.spec.ts`: TC-VIS-002 vital boundary ${boundary.label} is ${boundary.expectVal... | Passed | - |
| TC-VIS-003 | Non-numeric vitals rejected | Neg | P1 | US-VIS-001 | AC-VIS-001-3 | `visits.spec.ts`: TC-VIS-003 an implausible or non-numeric vital is rejected @regress... | Passed | - |
| TC-VIS-004 | Cannot start visit for a not-checked-in appointment | Neg | P2 | US-VIS-001 | AC-VIS-002-1* | Unit/API: `visit-flow.test.ts` | Not run | - |
| TC-VIS-005 | Doctor selects diagnosis from ICD-10 subset | Pos | P1 | US-VIS-002 | AC-VIS-002-2 | `visits.spec.ts`: TC-VIS-005 the doctor saves the history and exam and adds an ICD-10... | Passed | - |
| TC-VIS-006 | Free-text or unknown code rejected | Neg | P1 | US-VIS-002 | AC-VIS-002-3 | Unit/API: `diagnosis.test.ts` | Not run | - |
| TC-VIS-007 | Multiple diagnoses with exactly one primary | Pos | P2 | US-VIS-002 | AC-VIS-003-1* | - (not automated; target API) | Not run | - |
| TC-VIS-008 | Doctor saves draft clinical notes | Pos | P1 | US-VIS-003 | AC-VIS-003-2 | `visits.spec.ts`: TC-VIS-008 TC-VIS-011 TC-VIS-014 TC-VIS-015 sign a note: it locks,... | Passed | - |
| TC-VIS-009 | Pharmacist cannot read or write notes | Neg | P1 | US-VIS-003 | AC-VIS-003-3 | Unit/API: `notes.test.ts` | Not run | - |
| TC-VIS-010 | Maximum note length enforced | Bnd | P2 | US-VIS-003 | AC-VIS-004-1* | Unit/API: `notes.test.ts` | Not run | - |
| TC-VIS-011 | Doctor signs and locks a note | Pos | P1 | US-VIS-004 | AC-VIS-004-2 | `visits.spec.ts`: TC-VIS-008 TC-VIS-011 TC-VIS-014 TC-VIS-015 sign a note: it locks,... | Passed | - |
| TC-VIS-012 | Edit after sign blocked in UI and API (G-08) | Neg | P1 | US-VIS-004 | AC-VIS-004-3 | `visits.spec.ts`: TC-VIS-012 the API refuses to edit a signed note (409 NOTE_LOCKED)... | Passed | - |
| TC-VIS-013 | Nurse cannot sign | Neg | P1 | US-VIS-004 | AC-VIS-005-1* | `visits.spec.ts`: TC-VIS-013 the nurse can record vitals but cannot edit the exam, si... | Passed | - |
| TC-VIS-014 | Addendum appended with author and time | Pos | P1 | US-VIS-005 | AC-VIS-005-2 | `visits.spec.ts`: TC-VIS-008 TC-VIS-011 TC-VIS-014 TC-VIS-015 sign a note: it locks,... | Passed | - |
| TC-VIS-015 | Addendum on unsigned note rejected | Neg | P1 | US-VIS-005 | AC-VIS-005-3 | `visits.spec.ts`: TC-VIS-008 TC-VIS-011 TC-VIS-014 TC-VIS-015 sign a note: it locks,... | Passed | - |
| TC-VIS-016 | Addendum cannot be edited or deleted | Neg | P2 | US-VIS-005 | AC-VIS-006-1* | Unit/API: `notes.test.ts` | Not run | - |
| TC-VIS-017 | Doctor sees chronological visit history | Pos | P2 | US-VIS-006 | AC-VIS-006-2 | Unit/API: `visit-flow.test.ts` | Not run | - |
| TC-VIS-018 | Receptionist denied clinical history | Neg | P1 | US-VIS-006 | - | `visits.spec.ts`: TC-VIS-018 the receptionist has no access to visits @regression @rbac | Passed | - |

### M5 Prescriptions & Lab orders

| TC | Title | Type | Pri | Story | ACs naming the TC | Automated test | Result | Defects |
|---|---|---|---|---|---|---|---|---|
| TC-RX-001 | Doctor creates a prescription | Pos | P1 | US-RX-001 | AC-RX-001-1 | `prescriptions.spec.ts`: TC-RX-001 the doctor issues a prescription for a catalogue drug @sm... | Passed | - |
| TC-RX-002 | Missing dose or frequency rejected | Neg | P1 | US-RX-001 | AC-RX-001-2 | `prescriptions.spec.ts`: TC-RX-002 TC-RX-003 an incomplete line (no dose, zero days/quantity... | Passed | - |
| TC-RX-003 | Duration 0 rejected, 1 and max accepted, max+1 rejected | Bnd | P2 | US-RX-001 | AC-RX-001-3 | `prescriptions.spec.ts`: TC-RX-002 TC-RX-003 an incomplete line (no dose, zero days/quantity... | Passed | - |
| TC-RX-004 | Non-doctor cannot prescribe | Neg | P1 | US-RX-001 | AC-RX-001-4 | `prescriptions.spec.ts`: TC-RX-004 only the doctor can write: the pharmacist and nurse get n... | Passed | - |
| TC-RX-005 | Allergy warning when drug class matches patient allergy | Pos | P1 | US-RX-002 | AC-RX-002-1 | `prescriptions.spec.ts`: TC-RX-005 TC-RX-006 a matching allergy shows an advisory warning, a... | Passed | - |
| TC-RX-006 | Override requires a reason and is recorded | Pos | P1 | US-RX-002 | AC-RX-002-2 | `prescriptions.spec.ts`: TC-RX-005 TC-RX-006 a matching allergy shows an advisory warning, a... | Passed | - |
| TC-RX-007 | Duplicate therapy warning | Pos | P2 | US-RX-002 | AC-RX-002-3 | Unit/API: `prescription-create.test.ts` | Not run | - |
| TC-RX-008 | No warning when no conflict | Neg | P2 | US-RX-002 | AC-RX-003-1* | Unit/API: `prescription-create.test.ts` | Not run | - |
| TC-RX-009 | Print view shows patient, drugs and doctor | Pos | P2 | US-RX-003 | AC-RX-003-2 | `prescriptions.spec.ts`: TC-RX-009 TC-RX-010 the print view shows the printable prescription... | Passed | - |
| TC-RX-010 | Print view carries printable-only notice (no e-prescribing) | Pos | P2 | US-RX-003 | AC-RX-004-1* | `prescriptions.spec.ts`: TC-RX-009 TC-RX-010 the print view shows the printable prescription... | Passed | - |
| TC-RX-011 | Doctor creates a lab order | Pos | P2 | US-RX-004 | AC-RX-004-2 | `prescriptions.spec.ts`: TC-RX-011 the doctor orders a lab test for the visit @smoke @regres... | Passed | - |
| TC-RX-012 | Order without test name rejected | Neg | P2 | US-RX-004 | AC-RX-005-1* | Unit/API: `lab.test.ts` | Not run | - |
| TC-RX-013 | Nurse enters a result with abnormal flag | Pos | P2 | US-RX-005 | AC-RX-005-2 | `prescriptions.spec.ts`: TC-RX-013 the nurse enters an abnormal result; it is shown with the... | Passed | - |
| TC-RX-014 | Result for a non-existing order rejected | Neg | P2 | US-RX-005 | AC-RX-005-3 | Unit/API: `lab.test.ts` | Not run | - |
| TC-RX-015 | Numeric result range validation | Bnd | P2 | US-RX-005 | - | Unit/API: `lab.test.ts` | Not run | - |

### M6 Billing & Invoicing

| TC | Title | Type | Pri | Story | ACs naming the TC | Automated test | Result | Defects |
|---|---|---|---|---|---|---|---|---|
| TC-BIL-001 | Add a service with price | Pos | P1 | US-BIL-001 | AC-BIL-001-1 | `billing.spec.ts`: TC-BIL-001 TC-BIL-002 TC-BIL-004 the billing clerk adds a service w... | Passed | - |
| TC-BIL-002 | Negative price rejected | Neg | P1 | US-BIL-001 | AC-BIL-001-2 | `billing.spec.ts`: TC-BIL-001 TC-BIL-002 TC-BIL-004 the billing clerk adds a service w... | Passed | - |
| TC-BIL-003 | Price 0 and max accepted, max+1 rejected | Bnd | P2 | US-BIL-001 | AC-BIL-001-3 | Unit/API: `catalogue-api.test.ts` | Not run | - |
| TC-BIL-004 | Duplicate service code rejected | Neg | P2 | US-BIL-001 | AC-BIL-001-4 | `billing.spec.ts`: TC-BIL-001 TC-BIL-002 TC-BIL-004 the billing clerk adds a service w... | Passed | - |
| TC-BIL-005 | Nurse cannot change prices | Neg | P2 | US-BIL-001 | AC-BIL-002-1* | Unit/API: `catalogue-api.test.ts` | Not run | - |
| TC-BIL-006 | Create invoice from a completed visit | Pos | P1 | US-BIL-002 | AC-BIL-002-2 | `billing.spec.ts`: TC-BIL-006 TC-BIL-009 the clinic bills a completed visit: services,... | Passed | - |
| TC-BIL-007 | Invoice for an open visit blocked | Neg | P1 | US-BIL-002 | AC-BIL-002-3 | - (not automated; target API) | Not run | - |
| TC-BIL-008 | Second invoice for the same visit blocked | Neg | P1 | US-BIL-002 | AC-BIL-002-4 | `billing.spec.ts`: TC-BIL-008 a visit already has its draft invoice: a second one is r... | Passed | - |
| TC-BIL-009 | VisitCompleted event creates a draft invoice automaticall... | Pos | P2 | US-BIL-002 | AC-BIL-003-1* | `billing.spec.ts`: TC-BIL-006 TC-BIL-009 the clinic bills a completed visit: services,... | Passed | - |
| TC-BIL-010 | Tax calculated from configured rate | Pos | P1 | US-BIL-003 | AC-BIL-003-2 | Unit/API: `invoice-api.test.ts` | Not run | - |
| TC-BIL-011 | Discount 0% and 100% accepted, above subtotal rejected | Bnd | P1 | US-BIL-003 | AC-BIL-003-3 | Unit/API: `tax-calculator.test.ts` | Not run | - |
| TC-BIL-012 | Changing tax rate affects only new invoices | Pos | P2 | US-BIL-003 | AC-BIL-003-4 | Unit/API: `tax-calculator.test.ts` | Not run | - |
| TC-BIL-013 | Rounding of cents is deterministic | Bnd | P1 | US-BIL-003 | AC-BIL-004-1* | - (not automated; target Unit) | Not run | - |
| TC-BIL-014 | Record cash payment | Pos | P1 | US-BIL-004 | AC-BIL-004-2 | `billing.spec.ts`: TC-BIL-014 TC-BIL-018 TC-BIL-019 two cash payments settle an invoic... | Passed | - |
| TC-BIL-015 | Simulated card payment is labelled SIMULATED and stores n... | Pos | P1 | US-BIL-004 | AC-BIL-004-3 | `billing.spec.ts`: TC-BIL-015 a simulated card payment is labelled SIMULATED, never as... | Passed | - |
| TC-BIL-016 | Overpayment rejected | Neg | P1 | US-BIL-004 | AC-BIL-004-4 | `billing.spec.ts`: TC-BIL-016 a payment above the balance is refused @regression @nega... | Passed | - |
| TC-BIL-017 | Zero or negative amount rejected | Neg | P1 | US-BIL-004 | AC-BIL-005-1* | `billing.spec.ts`: TC-BIL-017 a zero payment amount is refused @regression @negative @... | Passed | - |
| TC-BIL-018 | Partial payment leaves outstanding balance | Pos | P1 | US-BIL-005 | AC-BIL-005-2 | `billing.spec.ts`: TC-BIL-014 TC-BIL-018 TC-BIL-019 two cash payments settle an invoic... | Passed | - |
| TC-BIL-019 | Final payment closes invoice | Pos | P1 | US-BIL-005 | AC-BIL-005-3 | `billing.spec.ts`: TC-BIL-014 TC-BIL-018 TC-BIL-019 two cash payments settle an invoic... | Passed | - |
| TC-BIL-020 | Payment equal to balance accepted | Bnd | P1 | US-BIL-005 | AC-BIL-006-1* | - (not automated; target API) | Not run | - |
| TC-BIL-021 | Refund needs reason and admin approval | Pos | P2 | US-BIL-006 | AC-BIL-006-2 | `billing.spec.ts`: TC-BIL-021 the billing clerk requests a refund and a different user... | Passed | - |
| TC-BIL-022 | Refund above paid amount rejected | Neg | P2 | US-BIL-006 | AC-BIL-006-3 | `billing.spec.ts`: TC-BIL-022 a refund above the amount paid is refused @regression @n... | Passed | - |
| TC-BIL-023 | Clerk cannot approve own refund | Neg | P2 | US-BIL-006 | AC-BIL-007-1* | `billing.spec.ts`: TC-BIL-023 the billing clerk cannot approve refunds through the API... | Passed | - |
| TC-BIL-024 | Print invoice and receipt | Pos | P2 | US-BIL-007 | AC-BIL-007-2 | `billing.spec.ts`: TC-BIL-024 the invoice print view lists the lines and totals @regre... | Passed | - |
| TC-BIL-025 | Unknown invoice id gives not-found | Neg | P2 | US-BIL-007 | - | Unit/API: `refund-print-api.test.ts` | Not run | - |

### M7 Inventory / Pharmacy

| TC | Title | Type | Pri | Story | ACs naming the TC | Automated test | Result | Defects |
|---|---|---|---|---|---|---|---|---|
| TC-INV-001 | Add an inventory item | Pos | P1 | US-INV-001 | AC-INV-001-1 | `inventory.spec.ts`: TC-INV-001 TC-INV-002 the pharmacist creates an item; a duplicate S... | Passed | - |
| TC-INV-002 | Duplicate SKU rejected | Neg | P1 | US-INV-001 | AC-INV-001-2 | `inventory.spec.ts`: TC-INV-001 TC-INV-002 the pharmacist creates an item; a duplicate S... | Passed | - |
| TC-INV-003 | Reorder level 0 accepted, negative rejected | Bnd | P2 | US-INV-001 | AC-INV-001-3 | `inventory.spec.ts`: TC-INV-003 the item form validates SKU, name, unit and reorder leve... | Passed | - |
| TC-INV-004 | Receive a batch with lot and expiry | Pos | P1 | US-INV-002 | AC-INV-002-1 | `inventory.spec.ts`: TC-INV-004 TC-INV-007 the pharmacist receives stock into a new batc... | Passed | - |
| TC-INV-005 | Past expiry date rejected on receipt | Neg | P1 | US-INV-002 | AC-INV-002-2 | `inventory.spec.ts`: TC-INV-005 a batch with a past expiry date cannot be received (expi... | Passed | - |
| TC-INV-006 | Expiry today is treated as expired | Bnd | P1 | US-INV-002 | AC-INV-002-3 | - (not automated; target API+Unit) | Not run | - |
| TC-INV-007 | Stock-in increases quantity | Pos | P1 | US-INV-003 | AC-INV-003-1 | `inventory.spec.ts`: TC-INV-004 TC-INV-007 the pharmacist receives stock into a new batc... | Passed | - |
| TC-INV-008 | Adjustment requires a reason | Pos | P1 | US-INV-003 | AC-INV-003-2 | `inventory.spec.ts`: TC-INV-008 TC-INV-009 an adjustment needs a reason and changes the... | Passed | - |
| TC-INV-009 | Adjustment without reason or below zero rejected | Neg | P1 | US-INV-003 | AC-INV-003-3 | `inventory.spec.ts`: TC-INV-008 TC-INV-009 an adjustment needs a reason and changes the... | Passed | - |
| TC-INV-010 | Dispense against a prescription decrements stock (FEFO) | Pos | P1 | US-INV-004 | AC-INV-004-1 | `inventory.spec.ts`: TC-INV-010 the pharmacist dispenses an issued prescription line and... | Passed | - |
| TC-INV-011 | Expired batch cannot be dispensed (G-10) | Neg | P1 | US-INV-004 | AC-INV-004-2 | `inventory.spec.ts`: TC-INV-011 expired stock can never be dispensed (409 EXPIRED_STOCK... | Passed | - |
| TC-INV-012 | Insufficient stock rejected | Neg | P1 | US-INV-004 | AC-INV-004-3 | `inventory.spec.ts`: TC-INV-012 dispensing more than the stock is refused @regression @n... | Passed | - |
| TC-INV-013 | Dispense without prescription rejected | Neg | P1 | US-INV-004 | AC-INV-004-4 | Unit/API: `dispense-service.test.ts` | Not run | - |
| TC-INV-014 | Dispense exact remaining quantity leaves 0 | Bnd | P1 | US-INV-004 | AC-INV-004-5 | Unit/API: `dispense-service.test.ts`, `stock-service.test.ts` | Not run | - |
| TC-INV-015 | Two parallel dispenses cannot oversell | Sec | P2 | US-INV-004 | AC-INV-005-1* | Unit/API: `dispense-service.test.ts` | Not run | - |
| TC-INV-016 | Low-stock alert appears at or below reorder level | Pos | P2 | US-INV-005 | AC-INV-005-2 | `inventory.spec.ts`: TC-INV-016 TC-INV-017 low-stock, near-expiry and expired alerts lis... (+1 more) | Passed | - |
| TC-INV-017 | Near-expiry alert within configured days | Pos | P2 | US-INV-005 | AC-INV-005-3 | `inventory.spec.ts`: TC-INV-016 TC-INV-017 low-stock, near-expiry and expired alerts lis... | Passed | - |
| TC-INV-018 | No alert when above thresholds | Neg | P2 | US-INV-005 | - | - (not automated; target UI) | Not run | - |

### M8 Reports & Dashboard

| TC | Title | Type | Pri | Story | ACs naming the TC | Automated test | Result | Defects |
|---|---|---|---|---|---|---|---|---|
| TC-RPT-001 | Each role sees its own dashboard widgets | Pos | P1 | US-RPT-001 | AC-RPT-001-1 | `rbac.spec.ts`: TC-RPT-001 ${user.role} dashboard shows the role widgets @regression | Passed | - |
| TC-RPT-002 | Widgets with unauthorized data are not shown or served | Neg | P1 | US-RPT-001 | AC-RPT-001-2 | `reports.spec.ts`: TC-RPT-002 TC-RPT-007 ${user.role} sees exactly the permitted repor... (+1 more) | Passed | - |
| TC-RPT-003 | Daily appointment and new-patient counts match seed | Pos | P2 | US-RPT-002 | AC-RPT-001-3* | - (not automated; target UI+API) | Not run | - |
| TC-RPT-004 | Empty date range shows empty state | Bnd | P2 | US-RPT-002 | AC-RPT-002-1 | Unit/API: `reports.test.ts` | Not run | - |
| TC-RPT-005 | Revenue by day/service/doctor reconciles with payments | Pos | P2 | US-RPT-003 | AC-RPT-002-2* | Unit/API: `reports.test.ts` | Not run | - |
| TC-RPT-006 | Outstanding invoices list matches balances | Pos | P2 | US-RPT-003 | AC-RPT-003-1 | Unit/API: `reports.test.ts` | Not run | - |
| TC-RPT-007 | Nurse cannot open revenue reports | Neg | P2 | US-RPT-003 | AC-RPT-003-2 | `reports.spec.ts`: TC-RPT-002 TC-RPT-007 ${user.role} sees exactly the permitted repor... | Passed | - |
| TC-RPT-008 | Stock status and expiring items report | Pos | P2 | US-RPT-004 | AC-RPT-004-1 | Unit/API: `reports.test.ts` | Not run | - |
| TC-RPT-009 | CSV export content and audit event | Pos | P3 | US-RPT-005 | AC-RPT-005-1 | `reports.spec.ts`: TC-RPT-009 CSV export needs a reason (min. 5 characters), then down... | Passed | - |
| TC-RPT-010 | Role without export permission denied | Neg | P3 | US-RPT-005 | AC-RPT-005-2 | `reports.spec.ts`: TC-RPT-010 only the admin may export: other roles see the report wi... (+1 more) | Passed | - |
| TC-RPT-011 | CSV formula injection neutralized | Sec | P2 | US-RPT-005 | AC-RPT-005-3 | Unit/API: `export.test.ts` | Not run | - |

### M9 Audit & Compliance

| TC | Title | Type | Pri | Story | ACs naming the TC | Automated test | Result | Defects |
|---|---|---|---|---|---|---|---|---|
| TC-AUD-001 | Login success and failure are audited | Pos | P1 | US-AUD-001 | AC-AUD-001-1 | - (not automated; target API) | Not run | - |
| TC-AUD-002 | Patient read creates an audit event | Pos | P1 | US-AUD-001 | AC-AUD-001-2 | - (not automated; target API) | Not run | - |
| TC-AUD-003 | Edit stores before/after summary without raw PHI | Pos | P1 | US-AUD-001 | AC-AUD-001-3 | `audit.spec.ts`: TC-AUD-003 a business action leaves an audit entry for its entity (... | Passed | - |
| TC-AUD-004 | Audit entries cannot be edited or deleted | Neg | P1 | US-AUD-001 | AC-AUD-001-4 | Unit/API: `audit-writer.test.ts` | Not run | - |
| TC-AUD-005 | No passwords or tokens appear in audit data | Sec | P1 | US-AUD-001 | AC-AUD-001-5 | - (not automated; target API) | Not run | - |
| TC-AUD-006 | Admin filters by user, action and date | Pos | P1 | US-AUD-002 | AC-AUD-002-1 | `audit.spec.ts`: TC-AUD-006 the admin opens the audit log and sees entries @smoke @r... (+1 more) | Passed | - |
| TC-AUD-007 | Non-admin cannot open audit viewer | Neg | P1 | US-AUD-002 | AC-AUD-002-2 | `audit.spec.ts`: TC-AUD-007 TC-AUD-013 non-admin roles cannot open the audit log nor... | Passed | - |
| TC-AUD-008 | Empty result shows empty state | Bnd | P2 | US-AUD-002 | AC-AUD-002-3 | `audit.spec.ts`: TC-AUD-006 TC-AUD-008 filtering by action shows only that action; a... | Passed | - |
| TC-AUD-009 | Integrity check passes on untouched log | Pos | P1 | US-AUD-003 | AC-AUD-002-4* | `audit.spec.ts`: TC-AUD-009 the admin verifies the hash chain and sees "Chain valid"... | Passed | - |
| TC-AUD-010 | Tampered row is detected | Neg | P1 | US-AUD-003 | AC-AUD-003-1 | Unit/API: `audit-verifier.test.ts` | Not run | - |
| TC-AUD-011 | Verification on empty or single-row log | Bnd | P2 | US-AUD-003 | AC-AUD-003-2 | Unit/API: `audit-verifier.test.ts` | Not run | - |
| TC-AUD-012 | Admin exports audit log and the export is audited | Pos | P2 | US-AUD-004 | AC-AUD-003-3* | `audit.spec.ts`: TC-AUD-012 the audit export downloads a CSV with the reason recorde... | Passed | - |
| TC-AUD-013 | Non-admin export denied | Neg | P2 | US-AUD-004 | AC-AUD-004-1 | `audit.spec.ts`: TC-AUD-007 TC-AUD-013 non-admin roles cannot open the audit log nor... | Passed | - |
| TC-AUD-014 | Export without reason rejected | Neg | P2 | US-AUD-004 | AC-AUD-004-2 | `audit.spec.ts`: TC-AUD-014 exporting the audit log requires a reason @regression @U... | Passed | - |

### M10 Settings & Backup

| TC | Title | Type | Pri | Story | ACs naming the TC | Automated test | Result | Defects |
|---|---|---|---|---|---|---|---|---|
| TC-SET-001 | Admin updates clinic profile and settings | Pos | P1 | US-SET-001 | AC-SET-001-1 | `settings.spec.ts`: TC-SET-001 the admin changes the clinic name; it is saved and resto... | Passed | - |
| TC-SET-002 | Tax rate 0 and 100 accepted; -1 and 101 rejected | Bnd | P1 | US-SET-001 | AC-SET-001-2 | - (not automated; target API) | Not run | - |
| TC-SET-003 | Non-admin cannot change settings | Neg | P1 | US-SET-001 | AC-SET-001-3 | `settings.spec.ts`: TC-SET-003 the admin sees all settings tabs; other roles cannot ope... (+1 more) | Passed | - |
| TC-SET-004 | Admin disables then enables a module | Pos | P2 | US-SET-002 | AC-SET-002-1 | `settings-modules.spec.ts`: TC-SET-004 disabling a module blocks its API with 503 and its pages... | Passed | - |
| TC-SET-005 | Authentication and Audit modules cannot be disabled | Neg | P2 | US-SET-002 | AC-SET-002-2 | `settings.spec.ts`: TC-SET-005 core modules are shown as locked and cannot be disabled... | Passed | - |
| TC-SET-006 | One-click backup creates encrypted archive with checksum | Pos | P1 | US-SET-003 | AC-SET-003-1 | `settings.spec.ts`: TC-SET-006 the admin creates an encrypted backup in the configured... | Passed | - |
| TC-SET-007 | Missing or read-only backup folder gives clear error | Neg | P1 | US-SET-003 | AC-SET-003-2 | - (not automated; target API) | Not run | - |
| TC-SET-008 | Backup file is not plaintext (no SQLite header, no patien... | Sec | P1 | US-SET-003 | AC-SET-003-3 | - (not automated; target API) | Not run | - |
| TC-SET-009 | Restore returns data to backup state | Pos | P1 | US-SET-004 | AC-SET-004-1 | - (not automated; target UI+API) | Not run | - |
| TC-SET-010 | Tampered or truncated backup rejected before restore | Neg | P1 | US-SET-004 | AC-SET-004-2 | - (not automated; target API) | Not run | - |
| TC-SET-011 | Wrong key rejected | Neg | P2 | US-SET-004 | AC-SET-004-3 | `settings.spec.ts`: TC-SET-011 verifying with the wrong passphrase fails and reports th... | Passed | - |
| TC-SET-012 | Pre-restore safety copy created | Pos | P2 | US-SET-004 | AC-SET-005-1* | - (not automated; target API) | Not run | - |
| TC-SET-013 | PHI columns are ciphertext in the DB file | Pos | P1 | US-SET-005 | AC-SET-005-2 | Unit/API: `encryption-retention.test.ts` | Not run | - |
| TC-SET-014 | App reads and writes PHI transparently | Pos | P1 | US-SET-005 | AC-SET-005-3 | - (not automated; target UI) | Not run | - |
| TC-SET-015 | Missing key file stops startup with clear message | Neg | P1 | US-SET-005 | AC-SET-006-1* | - (not automated; target API) | Not run | - |
| TC-SET-016 | Tampered ciphertext detected (GCM auth tag) | Sec | P1 | US-SET-005 | AC-SET-006-2* | - (not automated; target Unit) | Not run | - |
| TC-SET-017 | Admin sets retention period | Pos | P2 | US-SET-006 | AC-SET-006-3 | - (not automated; target UI) | Not run | - |
| TC-SET-018 | Audit retention below 6 years rejected, 6 accepted | Bnd | P2 | US-SET-006 | - | `settings.spec.ts`: TC-SET-018 a value below the documented minimum is refused (audit r... | Passed | - |

### Technical stories (TS)

| TC | Title | Type | Pri | Story | ACs naming the TC | Automated test | Result | Defects |
|---|---|---|---|---|---|---|---|---|
| TC-TS-001 | Lint fails on snake_case variable | Neg | P1 | TS-001 | - | - (not automated; target Static) | Not run | - |
| TC-TS-002 | Lint fails on camelCase function name | Neg | P1 | TS-001 | - | - (not automated; target Static) | Not run | - |
| TC-TS-003 | Lint passes on compliant code | Pos | P1 | TS-001 | - | - (not automated; target Static) | Not run | - |
| TC-TS-004 | All modules load via loader | Pos | P1 | TS-002 | - | - (not automated; target API) | Not run | - |
| TC-TS-005 | Importing another module internals fails dependency check | Neg | P1 | TS-002 | - | - (not automated; target Static) | Not run | - |
| TC-TS-006 | One action starts the app within 5 s and opens browser | Pos | P1 | TS-003 | - | - (not automated; target UI+API) | Not run | - |
| TC-TS-007 | Busy port: next free port selected and printed | Neg | P2 | TS-003 | - | - (not automated; target API) | Not run | - |
| TC-TS-008 | Stop script ends the process cleanly | Pos | P2 | TS-003 | - | - (not automated; target API) | Not run | - |
| TC-TS-009 | Generator is deterministic for a fixed seed | Pos | P1 | TS-004 | - | - (not automated; target Unit) | Not run | - |
| TC-TS-010 | Generated data contains no real-looking SSN or real ident... | Neg | P1 | TS-004 | - | - (not automated; target Unit) | Not run | - |
| TC-TS-011 | CI pipeline runs lint, build, tests, audit | Pos | P2 | TS-005 | - | - (not automated; target Static) | Not run | - |
| TC-TS-012 | Secret scan catches a planted dummy secret | Sec | P1 | TS-005 | - | - (not automated; target Static) | Not run | - |
| TC-TS-013 | Shell layout responsive at desktop, laptop, tablet widths | Pos | P1 | TS-006 | - | - (not automated; target UI) | Not run | - |
| TC-TS-014 | Reduced-motion setting disables animations | Pos | P2 | TS-006 | - | - (not automated; target UI) | Not run | - |
| TC-TS-015 | Transitions between 150 and 250 ms | Pos | P2 | TS-006 | - | - (not automated; target UI) | Not run | - |
| TC-TS-016 | DataProvider loads data.json and returns typed values | Pos | P1 | TS-007 | - | - (not automated; target Unit) | Not run | - |
| TC-TS-017 | Invalid or incomplete data.json fails fast with clear mes... | Neg | P1 | TS-007 | - | - (not automated; target Unit) | Not run | - |
| TC-TS-018 | No test data hard-coded in specs/pages (static scan) | Neg | P1 | TS-007 | - | - (not automated; target Static) | Not run | - |

### Cross-cutting cases (security, accessibility, isolation, deployment, performance)

These cases cite a guardrail (`G-xx`) or a non-functional requirement (`NFR`) instead of a story, so they have no FR in the chain.

| TC | Title | Type | Pri | Story / Req cell | Automated test | Result |
|---|---|---|---|---|---|---|
| TC-ACC-001 | axe scan on Login | A11y | P1 | G-xx | `accessibility.spec.ts`: TC-ACC-001 the login page @smoke @regression | Passed |
| TC-ACC-002 | axe scan on Dashboard, Patient list/form, Appointment, Vi... | A11y | P1 | G-xx | `accessibility.spec.ts`: TC-ACC-002 ${target.name} @regression | Passed |
| TC-ACC-003 | Full keyboard navigation of login and patient registration | A11y | P1 | G-xx | - (not automated; target UI) | Not run |
| TC-ACC-004 | Form errors are announced (aria-live) and linked to fields | A11y | P1 | G-xx | - (not automated; target UI) | Not run |
| TC-ACC-005 | Color contrast meets WCAG 2.1 AA | A11y | P2 | G-xx | - (not automated; target UI) | Not run |
| TC-ACC-006 | prefers-reduced-motion honored | A11y | P2 | G-xx | - (not automated; target UI) | Not run |
| TC-ACC-007 | Zoom to 200% without loss of function | A11y | P2 | G-xx | - (not automated; target UI) | Not run |
| TC-ISO-001 | Disabling one module leaves all others working | Pos | P1 | NFR | - (not automated; target UI) | Not run |
| TC-ISO-002 | Simulated runtime exception in one module is contained | Neg | P1 | NFR | - (not automated; target API) | Not run |
| TC-ISO-003 | Frontend error boundary isolates a crashing module page | Neg | P1 | NFR | - (not automated; target UI) | Not run |
| TC-ISO-004 | Contract test fails when a module public interface changes | Pos | P1 | NFR | - (not automated; target Unit) | Not run |
| TC-ISO-005 | No circular dependencies between modules | Pos | P1 | NFR | - (not automated; target Static) | Not run |
| TC-DEP-001 | setup-clinic.bat on a fresh checkout | Pos | P1 | NFR | - (not automated; target Manual+Script) | Not run |
| TC-DEP-002 | start-clinic.bat opens the browser on login | Pos | P1 | NFR | - (not automated; target UI) | Not run |
| TC-DEP-003 | backup-clinic.bat creates encrypted backup | Pos | P2 | NFR | - (not automated; target Script) | Not run |
| TC-DEP-004 | Local deployment guide commands work as written | Pos | P2 | NFR | - (not automated; target Manual) | Not run |
| TC-PRF-001 | Cold start under target | Pos | P1 | NFR | - (not automated; target Script) | Not run |
| TC-PRF-002 | Idle and loaded memory under target | Pos | P1 | NFR | - (not automated; target Script) | Not run |
| TC-PRF-003 | JMeter login/search/booking/invoice at 25 users | Pos | P1 | NFR | - (not automated; target JMeter) | Not run |
| TC-PRF-004 | NBomber ramp + constant + spike scenarios | Pos | P1 | NFR | - (not automated; target NBomber) | Not run |
| TC-PRF-005 | 30-minute soak shows no memory growth trend | Pos | P2 | NFR | - (not automated; target JMeter/NBomber) | Not run |
| TC-SEC-001 | SQL injection across all text inputs and query params | Sec | P1 | G-xx | - (not automated; target API) | Not run |
| TC-SEC-002 | Stored XSS in patient name/notes is encoded on render | Sec | P1 | G-xx | - (not automated; target UI) | Not run |
| TC-SEC-003 | CSRF token required on state-changing requests | Sec | P1 | G-xx | - (not automated; target API) | Not run |
| TC-SEC-004 | Security headers present (helmet set) | Sec | P1 | G-xx | - (not automated; target API) | Not run |
| TC-SEC-005 | Session cookie flags HttpOnly, SameSite=Strict | Sec | P1 | G-xx | - (not automated; target API) | Not run |
| TC-SEC-006 | Login rate limiting | Sec | P1 | G-xx | - (not automated; target API) | Not run |
| TC-SEC-007 | Server listens on 127.0.0.1 only (G-16) | Sec | P1 | G-xx | - (not automated; target API) | Not run |
| TC-SEC-008 | No PHI/passwords/tokens in logs (G-06) | Sec | P1 | G-xx | - (not automated; target API) | Not run |
| TC-SEC-009 | Password hashes stored in required format (SHA-256 PBKDF2... | Sec | P1 | G-xx | - (not automated; target API) | Not run |
| TC-SEC-010 | Errors expose no stack traces or SQL | Sec | P1 | G-xx | - (not automated; target API) | Not run |
| TC-SEC-011 | IDOR: changing ids in URLs cannot reach data outside role... | Sec | P1 | G-xx | - (not automated; target API) | Not run |
| TC-SEC-012 | Session fixation: new session id after login | Sec | P2 | G-xx | - (not automated; target API) | Not run |
| TC-SEC-013 | Dependency audit has no high/critical (G-18) | Sec | P1 | G-xx | - (not automated; target Static) | Not run |
| TC-SEC-014 | Deny-by-default: every route in route table has an explic... | Sec | P1 | G-xx | - (not automated; target Unit) | Not run |

## 5. ID-convention differences between sources and how they were resolved

| # | Difference | Resolution in this RTM |
|---|---|---|
| 1 | `acceptance-criteria.md` names a TC ID for each AC, but 47 of those IDs exist in `testing/test-cases/` and describe a **different story** (example: AC-AUT-002-1 names TC-AUT-005, which is a login test), and 11 do not exist at all. | The story column of the case file decides which story a TC verifies. The AC-declared TC is shown as a hint (asterisk when it points to another story) and the mismatches are listed in `coverage-summary.md`. |
| 2 | AC numbering: the case files and `testing/traceability-matrix.md` use `-1` success, `-2` negative, `-3` boundary (3 per story at most); `acceptance-criteria.md` numbers 1..n per story (up to 5). | The AC file wins; the older ranges are reported as divergences. |
| 3 | Technical stories (TS-001..007): the AC file points to `TC-DEP-*`, `TC-ISO-*`, `TC-ACC-*`; the case files hold `TC-TS-001..018` for them; the old matrix says "n/a (technical)" for their ACs. | TS stories are linked through the story column (`TC-TS-nnn`); `TC-DEP/ISO/ACC` cases are treated as cross-cutting. |
| 4 | Test-case counts per story differ between `requirements.md` section 7, `traceability-matrix.md` and the case files (section 7 predates the case files). | The case files are the source; differences are counted in `coverage-summary.md`. |
| 5 | Playwright titles start with the TC ID; some carry two IDs (21 tests), and 37 tests carry none. The data-driven and smoke specs tag requirements as `@FR-AUTH-001/002` (code AUTH), which is not a requirement ID (the registry uses AUT). | A test is linked to every TC ID in its title; tests without a TC ID are listed in `coverage-summary.md` and not attached to a requirement. |
| 6 | Result vocabulary: case files say "Passed (E2E-1 UI, 2026-11-15)", the old matrix says "UI E2E-1: 5 pass of 5 TCs". | Normalised to Passed / Passed in part / Skipped / Defect-linked / Not run; detail text kept in `rtm.csv`. |
