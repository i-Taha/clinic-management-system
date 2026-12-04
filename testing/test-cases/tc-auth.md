# Test Cases - Authentication & Users (M1)

Format (master prompt 12.2): ID, requirement/story, title, type (Pos/Neg/Bnd/Sec/A11y), priority, preconditions + **data.json reference**, steps, expected result, automation target, last result.

Rules: all data comes from `testing/automation/testdata/data.json` (keys shown); messages are referenced by key under `messages.*` (text lives only in data.json). Last result is `Not run` until execution. AC mapping: `AC-<MOD>-NNN-1` = main success, `-2` = negative, `-3` = boundary/exception (to be reconciled with `specs/ba/acceptance-criteria.md` at Gate 2).


### US-AUT-001 - Login and logout

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-AUT-001 | US-AUT-001 / FR-AUT-001 | Valid login lands on the role home for every demo role | Pos | P1 | users.* (all 6 roles) | Open login page; enter username and password; submit | Role dashboard opens; display name shown; no error | UI | Passed (E2E-1 UI, 2026-11-15) |
| TC-AUT-002 | US-AUT-001 / FR-AUT-001 | Wrong password shows generic error | Neg | P1 | users.admin.username + invalidCredentials.wrongPassword | Enter valid username with wrong password; submit | Message messages.auth.invalidCredentials; no hint which field was wrong; still on login page | UI+API | Passed (E2E-1 UI, 2026-11-15) |
| TC-AUT-003 | US-AUT-001 / FR-AUT-001 | Unknown username shows the same generic error (no user enumeration) | Neg | P1 | invalidCredentials.unknownUser | Submit unknown username | Same message and same response shape as wrong password | API | Passed (E2E-1 UI, 2026-11-15) |
| TC-AUT-004 | US-AUT-001 / FR-AUT-001 | Logout ends the session | Pos | P1 | users.receptionist | Log in; click Logout; press browser Back | Login page shown; protected page not accessible; API returns 401 | UI+API | Passed (E2E-1 UI, 2026-11-15) |
| TC-AUT-005 | US-AUT-001 / FR-AUT-001 | Empty username or password shows field validation | Bnd | P2 | boundaries.login.emptyValues | Submit empty form | Inline messages.validation.required on both fields; no request sent | UI | Passed (E2E-1 UI, 2026-11-15) |
| TC-AUT-029 | US-AUT-001 / FR-AUT-001 | Deactivated user gets the same generic login error | Neg | P1 | newUsers[0] (deactivated by Admin) ; invalidCredentials.wrongPassword | Log in with the deactivated user's correct credentials | Login rejected with messages.auth.invalidCredentials; same message and response shape as for a wrong password | UI+API | Not run |

### US-AUT-002 - Role-based access control (server-side)

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-AUT-006 | US-AUT-002 / FR-AUT-002 | Each role sees only permitted navigation items | Pos | P1 | users.* ; rbac.navByRole | Log in as each role; read navigation | Menu items equal rbac.navByRole for that role | UI | Passed (E2E-1 UI, 2026-11-15) |
| TC-AUT-007 | US-AUT-002 / FR-AUT-002 | Receptionist calling user-management API gets 403 | Neg | P1 | users.receptionist | Authenticate; GET /api/v1/users | 403 with error code FORBIDDEN; audit event recorded | API | Passed (E2E-1 UI, 2026-11-15) |
| TC-AUT-008 | US-AUT-002 / FR-AUT-002 | Direct URL to a forbidden page shows access denied | Neg | P1 | users.billingClerk ; rbac.forbiddenRoutes | Log in; open forbidden route by URL | Access-denied page; no data shown; event audited | UI | Passed in part (E2E-1 UI: all forbidden routes of the data.json list pass except /users, /users/new and /appointments/schedules); open defect BUG-005 |
| TC-AUT-009 | US-AUT-002 / FR-AUT-002 | Unauthenticated API call returns 401 on every protected endpoint (deny by default) | Sec | P1 | rbac.protectedEndpoints | Call each endpoint without session | 401 for all; no data in body | API | Passed (E2E-1 UI, 2026-11-15) |
| TC-AUT-030 | US-AUT-002 / FR-AUT-002 | Doctor can request a patient's visits via the API | Pos | P1 | users.doctor ; patients.valid[0] | Authenticate as Doctor; request the patient's visits endpoint | Response is 200 with the visit list. Note: endpoint path per specs/api-specification.md | API | Not run |
| TC-AUT-031 | US-AUT-002 / FR-AUT-002 | Receptionist calling a clinical-notes endpoint directly gets 403 and is audited | Sec | P1 | users.receptionist ; visits.notes.valid | Authenticate as Receptionist; call a clinical-notes endpoint directly, bypassing the UI | 403 FORBIDDEN; the denied attempt is audited | API | Not run |
| TC-AUT-032 | US-AUT-002 / FR-AUT-002 | Newly added endpoint without a permission mapping is denied by default | Sec | P1 | test-only route registered without a permission mapping | Call the route as each role | Denied for every role. Note: AC does not define how an unmapped endpoint is simulated; route-table check is TC-SEC-014 | Unit | Not run |

### US-AUT-003 - User management (create, edit, deactivate, reset)

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-AUT-010 | US-AUT-003 / FR-AUT-003 | Admin creates a user | Pos | P1 | newUsers[0] | Admin opens Users; Add; fill; save | User listed active; can log in; audit event USER_CREATED | UI+API | Passed (E2E-1 UI, 2026-11-15) |
| TC-AUT-011 | US-AUT-003 / FR-AUT-003 | Duplicate username rejected | Neg | P1 | newUsers[0] (already created) | Create user with same username | messages.users.duplicateUsername; no second record | API | Passed (E2E-1 UI, 2026-11-15) |
| TC-AUT-012 | US-AUT-003 / FR-AUT-003 | Deactivated user cannot log in | Pos | P1 | newUsers[0] | Admin deactivates user; user tries login | Login refused with generic message; sessions revoked | UI+API | Passed (E2E-1 UI, 2026-11-15) |
| TC-AUT-013 | US-AUT-003 / FR-AUT-003 | Admin resets a password | Pos | P2 | newUsers[0] ; passwordPolicy.validPassword | Admin triggers reset; user logs in with new password | Login works; old password fails; audit event recorded | UI | Passed (E2E-1 UI, 2026-11-15) |
| TC-AUT-014 | US-AUT-003 / FR-AUT-003 | Non-admin cannot manage users | Neg | P1 | users.doctor | Doctor calls POST /api/v1/users | 403 | API | Defect BUG-005 (test.fixme, E2E-1 UI) |
| TC-AUT-015 | US-AUT-003 / FR-AUT-003 | Username length limits | Bnd | P2 | boundaries.username | Create with min-1, min, max, max+1 characters | Min and max accepted; outside rejected with messages.validation.length | API | Passed (E2E-1 UI, 2026-11-15) |
| TC-AUT-033 | US-AUT-003 / FR-AUT-003 | Last active Admin cannot be deactivated | Neg | P1 | users.admin (only active Admin) | With exactly one active Admin, Admin tries to deactivate that account | Action rejected; the account stays active | UI+API | Not run |

### US-AUT-004 - Password policy and change password

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-AUT-016 | US-AUT-004 / FR-AUT-004 | User changes own password with a valid new password | Pos | P1 | users.nurse ; passwordPolicy.validPassword | Open profile; change password; log out; log in with new | New password works; old fails | UI | Passed (E2E-1 UI, 2026-11-15) |
| TC-AUT-017 | US-AUT-004 / FR-AUT-004 | Weak or common passwords rejected | Neg | P1 | passwordPolicy.weakPasswords[*] | Try each weak password | messages.password.tooWeak for each | API | Passed (E2E-1 UI, 2026-11-15) |
| TC-AUT-018 | US-AUT-004 / FR-AUT-004 | Length boundary at minLength-1 and minLength | Bnd | P1 | passwordPolicy.minLength | Submit 11 then 12 characters (meeting other rules) | 11 rejected; 12 accepted | API | Passed (E2E-1 UI, 2026-11-15) |
| TC-AUT-019 | US-AUT-004 / FR-AUT-004 | Wrong current password rejected | Neg | P1 | users.nurse | Enter wrong current password | messages.password.currentIncorrect; password unchanged | UI+API | Passed (E2E-1 UI, 2026-11-15) |
| TC-AUT-020 | US-AUT-004 / FR-AUT-004 | Hash is salted and iterated; same password gives different hashes | Sec | P1 | passwordPolicy.validPassword | Create two users with same password; read stored hashes | Different salts and hashes; format records algorithm and iterations (>= policy) | Unit | Not run |

### US-AUT-005 - Lockout after failed attempts and inactivity logout

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-AUT-021 | US-AUT-005 / FR-AUT-005 | Account locks after maxLoginAttempts failures | Neg | P1 | environment.maxLoginAttempts ; users.reception | Fail login N times; then use correct password | messages.auth.accountLocked; correct password refused while locked | UI+API | Passed (E2E-1 UI, 2026-11-15) |
| TC-AUT-022 | US-AUT-005 / FR-AUT-005 | Lockout expires after lockoutMinutes | Pos | P2 | environment.lockoutMinutes (shortened in test env) | Lock account; wait configured test duration; login | Login succeeds after expiry | API | Not run |
| TC-AUT-023 | US-AUT-005 / FR-AUT-005 | Counter resets after success (N-1 failures then success) | Bnd | P1 | environment.maxLoginAttempts | Fail N-1 times; succeed; fail once more | Not locked | API | Not run |
| TC-AUT-024 | US-AUT-005 / FR-AUT-005 | Inactivity logout after configured timeout | Pos | P1 | environment.inactivityTimeoutMinutes (test env override) | Log in; stay idle past timeout; click anything | Session ended; login page with messages.auth.sessionExpired | UI | Passed (E2E-1 UI, 2026-11-15) |
| TC-AUT-034 | US-AUT-005 / FR-AUT-005 | Activity before the timeout extends the idle timer | Bnd | P2 | environment.inactivityTimeoutMinutes (test env override) | Log in; act shortly before the timeout elapses; wait again for less than the timeout; act | Session still active; the idle timer was extended by the earlier activity | UI | Not run |

### US-AUT-006 - Break-glass emergency access

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-AUT-025 | US-AUT-006 / FR-AUT-006 | Nurse uses break-glass with a reason and gains access | Pos | P2 | users.nurse ; breakGlass.reason | Open restricted record; choose emergency access; enter reason; confirm | Access granted for limited time; event flagged BREAK_GLASS | UI | Not run |
| TC-AUT-026 | US-AUT-006 / FR-AUT-006 | Empty or too short reason rejected | Neg | P2 | breakGlass.shortReason | Submit without reason | messages.breakGlass.reasonRequired; no access | UI+API | Not run |
| TC-AUT-027 | US-AUT-006 / FR-AUT-006 | Roles without permission cannot use break-glass | Neg | P2 | users.billingClerk | Try endpoint | 403 | API | Not run |
| TC-AUT-028 | US-AUT-006 / FR-AUT-006 | Admin sees break-glass review item | Pos | P2 | users.admin | Open audit review list | Entry with user, reason, time listed | UI | Not run |
| TC-AUT-035 | US-AUT-006 / FR-AUT-006 | Access is revoked when the break-glass window ends | Bnd | P2 | users.nurse ; breakGlass.reason ; break-glass duration (test override) | Activate break-glass; wait until the configured window ends; request the record again | Access to the restricted record is revoked. Note: AC does not state the configured duration | UI+API | Not run |
