# Coverage summary and gaps

All counts are computed by script from the source files (see `README.md`). Gaps are reported as found; nothing was adjusted to look better.

## 1. Headline numbers

| Check | Count | Result |
|---|---|---|
| Requirements (FR) without a user story | 0 | none |
| User stories without a requirement (FR) | 0 | none |
| User stories whose "Requirement" field points to an FR with a different number | 0 | none |
| User stories without acceptance criteria | 0 | none |
| User stories without any test case (story column of case files) | 0 | none |
| ACs whose named TC ID does not exist | 11 | listed in 2.1 |
| ACs whose named TC ID belongs to another story (ID drift) | 47 | listed in 2.2 |
| ACs with a correct, existing TC of the same story | 152 | of 210 |
| Stories with fewer test cases than acceptance criteria | 8 | listed in 2.3 |
| Test cases (with a story) that no AC of their own story names | 62 | listed in 3 |
| Test cases with no story (cross-cutting, cite G-xx / NFR) | 35 | info |
| Test cases not in any Playwright test title | 132 | 45 are mentioned in a Unit/API file, 87 have no automated reference (listed in 4) |
| Playwright tests without a TC ID in the title | 37 | listed in 5 |
| TC IDs in Playwright titles that are not in the catalogue | 1 | TC-ACC-000 |

Bottom line: every requirement has a story, every story has acceptance criteria and test cases, so story-level traceability is complete. The weak links are (a) the **AC-to-TC link by ID**, where 58 of 210 criteria name a wrong or missing case, and (b) **automation**: 117 of 249 cases are tied to a Playwright test by ID.

## 2. Acceptance criteria and test cases

### 2.1 ACs naming a TC that does not exist

| AC | Story | Named TC | Type |
|---|---|---|---|
| AC-TS-003-2 | TS-003 | TC-DEP-005 | Boundary |
| AC-TS-003-3 | TS-003 | TC-DEP-006 | Negative |
| AC-TS-004-1 | TS-004 | TC-DEP-007 | Positive |
| AC-TS-004-2 | TS-004 | TC-DEP-008 | Negative |
| AC-TS-005-1 | TS-005 | TC-DEP-009 | Positive |
| AC-TS-005-2 | TS-005 | TC-DEP-010 | Negative |
| AC-TS-007-1 | TS-007 | TC-DEP-011 | Positive |
| AC-TS-007-2 | TS-007 | TC-DEP-012 | Negative |
| AC-TS-007-3 | TS-007 | TC-DEP-013 | Positive |
| AC-AUD-004-3 | US-AUD-004 | TC-AUD-015 | Security |
| AC-PAT-008-3 | US-PAT-008 | TC-PAT-028 | Security |

The stories involved still have cases in the case files (their own IDs); the AC file refers to IDs that were never created (for example `TC-DEP-005..013`, where only `TC-DEP-001..004` exist, and `TC-PAT-028`, `TC-AUD-015`).

### 2.2 ACs naming a TC that belongs to another story

| AC | Story of the AC | Named TC | Story that TC really verifies |
|---|---|---|---|
| AC-TS-001-1 | TS-001 | TC-DEP-001 | NFR |
| AC-TS-001-2 | TS-001 | TC-DEP-002 | NFR |
| AC-TS-001-3 | TS-001 | TC-DEP-003 | NFR |
| AC-TS-002-1 | TS-002 | TC-ISO-001 | NFR |
| AC-TS-002-2 | TS-002 | TC-ISO-002 | NFR |
| AC-TS-002-3 | TS-002 | TC-ISO-003 | NFR |
| AC-TS-003-1 | TS-003 | TC-DEP-004 | NFR |
| AC-TS-006-1 | TS-006 | TC-ACC-001 | G-xx |
| AC-TS-006-2 | TS-006 | TC-ACC-002 | G-xx |
| AC-TS-006-3 | TS-006 | TC-ACC-003 | G-xx |
| AC-AUT-002-1 | US-AUT-002 | TC-AUT-005 | US-AUT-001 |
| AC-AUT-004-1 | US-AUT-004 | TC-AUT-015 | US-AUT-003 |
| AC-AUT-005-1 | US-AUT-005 | TC-AUT-020 | US-AUT-004 |
| AC-AUT-006-1 | US-AUT-006 | TC-AUT-024 | US-AUT-005 |
| AC-AUD-002-4 | US-AUD-002 | TC-AUD-009 | US-AUD-003 |
| AC-AUD-003-3 | US-AUD-003 | TC-AUD-012 | US-AUD-004 |
| AC-PAT-002-1 | US-PAT-002 | TC-PAT-005 | US-PAT-001 |
| AC-PAT-006-4 | US-PAT-006 | TC-PAT-023 | US-PAT-007 |
| AC-PAT-007-2 | US-PAT-007 | TC-PAT-025 | US-PAT-008 |
| AC-APT-002-1 | US-APT-002 | TC-APT-004 | US-APT-001 |
| AC-APT-003-1 | US-APT-003 | TC-APT-008 | US-APT-002 |
| AC-APT-004-1 | US-APT-004 | TC-APT-011 | US-APT-003 |
| AC-APT-004-2 | US-APT-004 | TC-APT-012 | US-APT-003 |
| AC-APT-005-1 | US-APT-005 | TC-APT-014 | US-APT-004 |
| AC-APT-005-2 | US-APT-005 | TC-APT-015 | US-APT-004 |
| AC-APT-006-1 | US-APT-006 | TC-APT-018 | US-APT-005 |
| AC-APT-006-2 | US-APT-006 | TC-APT-019 | US-APT-005 |
| AC-VIS-002-1 | US-VIS-002 | TC-VIS-004 | US-VIS-001 |
| AC-VIS-003-1 | US-VIS-003 | TC-VIS-007 | US-VIS-002 |
| AC-VIS-004-1 | US-VIS-004 | TC-VIS-010 | US-VIS-003 |
| AC-VIS-005-1 | US-VIS-005 | TC-VIS-013 | US-VIS-004 |
| AC-VIS-006-1 | US-VIS-006 | TC-VIS-016 | US-VIS-005 |
| AC-RX-003-1 | US-RX-003 | TC-RX-008 | US-RX-002 |
| AC-RX-004-1 | US-RX-004 | TC-RX-010 | US-RX-003 |
| AC-RX-005-1 | US-RX-005 | TC-RX-012 | US-RX-004 |
| AC-BIL-002-1 | US-BIL-002 | TC-BIL-005 | US-BIL-001 |
| AC-BIL-003-1 | US-BIL-003 | TC-BIL-009 | US-BIL-002 |
| AC-BIL-004-1 | US-BIL-004 | TC-BIL-013 | US-BIL-003 |
| AC-BIL-005-1 | US-BIL-005 | TC-BIL-017 | US-BIL-004 |
| AC-BIL-006-1 | US-BIL-006 | TC-BIL-020 | US-BIL-005 |
| AC-BIL-007-1 | US-BIL-007 | TC-BIL-023 | US-BIL-006 |
| AC-INV-005-1 | US-INV-005 | TC-INV-015 | US-INV-004 |
| AC-RPT-001-3 | US-RPT-001 | TC-RPT-003 | US-RPT-002 |
| AC-RPT-002-2 | US-RPT-002 | TC-RPT-005 | US-RPT-003 |
| AC-SET-005-1 | US-SET-005 | TC-SET-012 | US-SET-004 |
| AC-SET-006-1 | US-SET-006 | TC-SET-015 | US-SET-005 |
| AC-SET-006-2 | US-SET-006 | TC-SET-016 | US-SET-005 |

### 2.3 Stories with fewer test cases than acceptance criteria

| Story | ACs | TCs |
|---|---|---|
| TS-002 | 3 | 2 |
| US-AUT-002 | 5 | 4 |
| US-AUD-002 | 4 | 3 |
| US-PAT-002 | 5 | 4 |
| US-PAT-006 | 4 | 3 |
| US-APT-006 | 4 | 3 |
| US-RPT-001 | 3 | 2 |
| US-SET-006 | 3 | 2 |

Fewer cases than criteria means at least one criterion has no dedicated case (a case may cover two). This is the closest honest indicator of an AC without a test, because the AC-to-TC IDs are unreliable.

## 3. Test cases not named by any AC of their own story

62 of the 214 story-linked cases: TC-APT-004, TC-APT-008, TC-APT-011, TC-APT-012, TC-APT-014, TC-APT-015, TC-APT-018, TC-APT-019, TC-APT-022, TC-AUD-009, TC-AUD-012, TC-AUT-005, TC-AUT-015, TC-AUT-020, TC-AUT-024, TC-AUT-028, TC-BIL-005, TC-BIL-009, TC-BIL-013, TC-BIL-017, TC-BIL-020, TC-BIL-023, TC-BIL-025, TC-INV-015, TC-INV-018, TC-TS-001, TC-TS-002, TC-TS-003, TC-TS-004, TC-TS-005, TC-TS-006, TC-TS-007, TC-TS-008, TC-TS-009, TC-TS-010, TC-TS-011, TC-TS-012, TC-TS-013, TC-TS-014, TC-TS-015, TC-TS-016, TC-TS-017, TC-TS-018, TC-PAT-005, TC-PAT-023, TC-PAT-025, TC-RX-008, TC-RX-010, TC-RX-012, TC-RX-015, TC-RPT-003, TC-RPT-005, TC-SET-012, TC-SET-015, TC-SET-016, TC-SET-018, TC-VIS-004, TC-VIS-007, TC-VIS-010, TC-VIS-013, TC-VIS-016, TC-VIS-018.

## 4. Test cases not automated

**132 of 249** cases have no Playwright test whose title contains their ID: 45 are at least mentioned in a Unit/API (Vitest) file and **87** have no automated reference found. The planned target is the "Automation" cell of the case (UI, API, Unit, Static, Script, Manual, JMeter, NBomber): many of these are API, unit, security or performance cases that the UI suite was never meant to carry, and their execution was not reported (not measured).

| Module / group | Cases | Not in Playwright | No automated reference at all |
|---|---|---|---|
| M1 AUT | 28 | 7 | 5 |
| M2 PAT | 27 | 11 | 2 |
| M3 APT | 22 | 14 | 9 |
| M4 VIS | 18 | 7 | 1 |
| M5 RX | 15 | 5 | 0 |
| M6 BIL | 25 | 9 | 3 |
| M7 INV | 18 | 5 | 2 |
| M8 RPT | 11 | 6 | 1 |
| M9 AUD | 14 | 6 | 3 |
| M10 SET | 18 | 11 | 10 |
| TS | 18 | 18 | 18 |
| SEC | 14 | 14 | 14 |
| ACC | 7 | 5 | 5 |
| ISO | 5 | 5 | 5 |
| DEP | 4 | 4 | 4 |
| PRF | 5 | 5 | 5 |
| **Total** | 249 | 132 | 87 |

List of the cases with no automated reference at all (ID, planned target):

| Planned target | Count | TC IDs |
|---|---|---|
| API | 38 | TC-APT-002, TC-APT-003, TC-APT-006, TC-APT-007, TC-APT-014, TC-APT-015, TC-APT-019, TC-APT-022, TC-AUD-001, TC-AUD-002, TC-AUD-005, TC-AUT-023, TC-AUT-027, TC-BIL-007, TC-BIL-020, TC-TS-004, TC-TS-007, TC-TS-008, TC-ISO-002, TC-PAT-021, TC-SEC-001, TC-SEC-003, TC-SEC-004, TC-SEC-005, TC-SEC-006, TC-SEC-007, TC-SEC-008, TC-SEC-009, TC-SEC-010, TC-SEC-011, TC-SEC-012, TC-SET-002, TC-SET-007, TC-SET-008, TC-SET-010, TC-SET-012, TC-SET-015, TC-VIS-007 |
| UI | 17 | TC-ACC-003, TC-ACC-004, TC-ACC-005, TC-ACC-006, TC-ACC-007, TC-AUT-025, TC-AUT-028, TC-INV-018, TC-TS-013, TC-TS-014, TC-TS-015, TC-ISO-001, TC-ISO-003, TC-DEP-002, TC-SEC-002, TC-SET-014, TC-SET-017 |
| Static | 9 | TC-TS-001, TC-TS-002, TC-TS-003, TC-TS-005, TC-TS-011, TC-TS-012, TC-TS-018, TC-ISO-005, TC-SEC-013 |
| Unit | 8 | TC-BIL-013, TC-TS-009, TC-TS-010, TC-TS-016, TC-TS-017, TC-ISO-004, TC-SEC-014, TC-SET-016 |
| UI+API | 5 | TC-AUT-026, TC-TS-006, TC-PAT-026, TC-RPT-003, TC-SET-009 |
| Script | 3 | TC-DEP-003, TC-PRF-001, TC-PRF-002 |
| API+Unit | 2 | TC-APT-021, TC-INV-006 |
| Manual+Script | 1 | TC-DEP-001 |
| Manual | 1 | TC-DEP-004 |
| JMeter | 1 | TC-PRF-003 |
| NBomber | 1 | TC-PRF-004 |
| JMeter/NBomber | 1 | TC-PRF-005 |

Cases not in Playwright but mentioned in a Unit/API file: TC-APT-004, TC-APT-008, TC-APT-012, TC-APT-018, TC-APT-020, TC-AUD-004, TC-AUD-010, TC-AUD-011, TC-AUT-020, TC-AUT-022, TC-BIL-003, TC-BIL-005, TC-BIL-010, TC-BIL-011, TC-BIL-012, TC-BIL-025, TC-INV-013, TC-INV-014, TC-INV-015, TC-PAT-005, TC-PAT-009, TC-PAT-011, TC-PAT-012, TC-PAT-014, TC-PAT-018, TC-PAT-022, TC-PAT-023, TC-PAT-024, TC-RX-007, TC-RX-008, TC-RX-012, TC-RX-014, TC-RX-015, TC-RPT-004, TC-RPT-005, TC-RPT-006, TC-RPT-008, TC-RPT-011, TC-SET-013, TC-VIS-004, TC-VIS-006, TC-VIS-009, TC-VIS-010, TC-VIS-016, TC-VIS-017.

## 5. Automation side

- Playwright spec files: 17; `test()` titles found by script: 145; titles with at least one TC ID: 108; titles with two or more different TC IDs: 21.
- IDs used in titles but absent from the catalogue: TC-ACC-000 (the axe scanner sanity check).
- Requirement tags in spec files that are not requirement IDs: FR-AUTH-001, FR-AUTH-002.
- The 37 tests without a TC ID (cannot be attached to a case by ID; many carry a story tag such as `@US-AUT-001` on their `describe`):

| Spec file | Line | Test title |
|---|---|---|
| appointments.spec.ts | 30 | the booking dialog requires a patient and a slot @regression @negative |
| appointments.spec.ts | 85 | the week view lists the booked appointment @regression |
| appointments.spec.ts | 138 | the doctor sees the calendar read-only (no booking, no row actions) @regression @rbac |
| appointments.spec.ts | 197 | a nurse can register walk-ins but the doctor cannot manage the queue @regression @rbac |
| appointments.spec.ts | 208 | a walk-in registered twice for the same patient is refused (no double booking) @regression @negative |
| auth.spec.ts | 71 | BUG-004 signing in from the explicit /login route lands on a working home page @regression |
| auth.spec.ts | 126 | an unauthenticated visit to a protected URL shows the login form @smoke @regression |
| billing.spec.ts | 59 | a draft invoice can be voided with a reason @regression |
| billing.spec.ts | 120 | a declined simulated card leaves the invoice unpaid @regression @negative |
| billing.spec.ts | 183 | the admin can reject a refund request @regression |
| data-driven/login-data-driven.spec.ts | 10 | ${user.role} can sign in and sees role navigation @FR-AUTH-001 |
| data-driven/login-data-driven.spec.ts | 19 | rejected credentials show the generic error @FR-AUTH-002 |
| data-driven/login-data-driven.spec.ts | 28 | every page in pages.list has an absolute path |
| inventory.spec.ts | 50 | admin and doctor can read the catalogue but cannot manage stock @regression @rbac |
| inventory.spec.ts | 62 | the pharmacist sees the dispense worklist tab @regression @rbac |
| patients.spec.ts | 57 | registration without the privacy acknowledgment shows the reminder banner @regression @US-PAT-007 |
| patients.spec.ts | 147 | the same phone number is also flagged and the user can go back and edit @regression |
| patients.spec.ts | 267 | the substance is required @regression @negative |
| patients.spec.ts | 296 | the receptionist has no allergy tab (minimum necessary) @regression @rbac |
| prescriptions.spec.ts | 27 | saving as a draft keeps the prescription editable and unissued @regression |
| prescriptions.spec.ts | 106 | an issued prescription can be cancelled with a reason and stays in the record @regression |
| prescriptions.spec.ts | 172 | a result needs a value; a corrected result keeps the earlier value in history @regression |
| rbac.spec.ts | 61 | a role without the dashboard permission lands on its first menu entry and has no Dashboard link @regression |
| reports.spec.ts | 23 | the admin runs the revenue report and an invalid date range is refused @smoke @regression |
| settings.spec.ts | 69 | the encryption tab reports that all stored values are encrypted @regression @sec |
| smoke/app-shell.spec.ts | 5 | health endpoint reports ok @TS-007 |
| smoke/app-shell.spec.ts | 12 | login page renders its form @TS-007 |
| smoke/app-shell.spec.ts | 18 | unauthenticated shell loads without console errors @TS-007 |
| smoke/app-shell.spec.ts | 29 | login form is keyboard operable @TS-007 @a11y |
| smoke/app-shell.spec.ts | 35 | login page has no serious or critical axe violations @G-24 @a11y |
| smoke/app-shell.spec.ts | 43 | valid credentials open the shell for every role @FR-AUTH-001 |
| smoke/app-shell.spec.ts | 56 | wrong password shows the generic error @FR-AUTH-002 |
| users.spec.ts | 87 | the users list can be searched and filtered by role @regression |
| visits.spec.ts | 116 | a visit cannot be completed without a diagnosis @regression @negative |
| visits.spec.ts | 163 | signing is blocked while the chief complaint is missing @regression @negative |
| visits.spec.ts | 178 | BUG-006 the sign-note error names the missing chief complaint (actionable message) @regression @negative |
| visits.spec.ts | 195 | completing a visit locks vitals, exam and diagnoses @smoke @regression |

## 6. Verification of the existing `testing/traceability-matrix.md`

The old matrix (65 story rows parsed: 65) was used as the starting point and compared with the sources:

| Check | Stories that differ |
|---|---|
| TC list differs from the case files | 0 |
| AC range differs from `acceptance-criteria.md` (count of ACs) | 49 |
| Points or priority differ from `user-stories.md` | 0 |
| FR differs from the story's Requirement field | 7 |
| "N pass" in the result differs from the Passed count in the case files | 1 |
| `requirements.md` section 7: TC list differs from the case files (FR rows) | 52 |
| `requirements.md` section 7: AC range differs from the AC file (FR rows) | 0 |

Examples of result differences:

| Story | Old matrix result | Passed in case files | TCs |
|---|---|---|---|
| US-AUT-002 | UI E2E-1: 4 pass of 4 TCs | 3 | 4 |

The RTM in this folder replaces those figures; the old file was not edited.

## 7. Results and defects

| Recorded last result | Cases |
|---|---|
| Not run | 132 |
| Passed | 114 |
| Skipped | 1 |
| Passed in part | 1 |
| Defect-linked | 1 |

| Defect | Severity | Area | Status in bug log |
|---|---|---|---|
| BUG-001 | Low | Shell UI / TS-006 | Closed |
| BUG-002 | Medium | Shell server / TS-003 | Closed |
| BUG-003 | Low | Scripts / TS-003 | Closed |
| BUG-004 | Low | Shell UI / US-AUT-001 | Fixed (2026-11-15) |
| BUG-005 | Medium | Shell UI / US-AUT-002 | Fixed (2026-11-15) |
| BUG-006 | Low | VIS UI / US-VIS-004 | Fixed (2026-11-15) |

Cases whose recorded result names a defect: TC-AUT-008 (BUG-005), TC-AUT-014 (BUG-005). BUG-004..006 are fixed in code (FIX-1, 2026-11-15) but no re-run is recorded, so those cases keep the recorded result in the RTM and the post-fix result is **not measured**.

## 8. Out of the RTM scope

- Execution of security, performance (JMeter/NBomber), isolation and deployment cases is not reported in the test execution report (TER-001 covers the E2E UI suite only).
