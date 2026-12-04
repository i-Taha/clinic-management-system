# Deliverable 4: Automation framework (working Playwright scripts with POM)

A working Playwright + TypeScript framework with the Page Object Model tests the Clinic Management System end to end in a real browser. It is written and maintained under `testing/automation/`.

| Item | Value |
|---|---|
| Stack | Playwright (`@playwright/test`), TypeScript, axe-core for accessibility |
| Pattern | Page Object Model: 20 page objects (BasePage plus 19 pages), 4 reusable components, role fixtures, typed API helper for data preparation only |
| Data | ONE file, `testing/automation/testdata/data.json`, validated against `data-schema.ts`; every test value (users, passwords, messages, limits, navigation lists) is read from it |
| Specs | 17 files: auth, account, users, rbac, patients, appointments, visits, prescriptions, billing, inventory, reports, audit, settings, settings-modules, accessibility, login data-driven, smoke |
| Last full result | **211 tests: 210 passed, 1 skipped** (TC-APT-016 is skipped on days without a free appointment slot later the same day) |
| Accessibility | axe WCAG 2.1 AA: 0 serious or critical violations on all scanned screens (login, dashboard, patient list and record, calendar, queue, visit workspace, invoice editor, inventory, audit, reports, settings, users, my account) |
| Isolation | global setup migrates and seeds a temporary database and starts the built app on port 4191; the demo database is never touched |
| Run | `npm run build` once, then `npm run test:ui` (about 6 minutes, one worker) |
| AI involvement | an AI tester agent (role file `.agents/skills/tester.md`) wrote the page objects and specs from the approved test cases, ran them, fixed flaky tests at the root cause, and logged three real product defects (BUG-004 to BUG-006) that the developer agent then fixed |

## Files in this folder
| File | Purpose |
|---|---|
| `pom-and-data-design.md` | Layers, the list of page objects and specs, how the single `data.json` works |
| `how-to-run.md` | Exact commands, prerequisites, where reports go |

## Honest notes
- Not covered by automation yet: break-glass UI, consents, schedule editing and time-off, lockout expiry, server-side idle expiry, backup restore and tampered-backup cases (destructive for a shared instance), tax and rounding settings, and numeric reconciliation of time-dependent reports. See `../03-traceability/coverage-summary.md`.
- Tests mapped test titles to the written test cases by intent, so a few cases are only partly covered (marked "Passed in part" in `testing/test-cases/`).
