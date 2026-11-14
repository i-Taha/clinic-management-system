# Test Cases - Cross-cutting Accessibility

Format (master prompt 12.2): ID, requirement/story, title, type (Pos/Neg/Bnd/Sec/A11y), priority, preconditions + **data.json reference**, steps, expected result, automation target, last result.

Rules: all data comes from `testing/automation/testdata/data.json` (keys shown); messages are referenced by key under `messages.*` (text lives only in data.json). Last result is `Not run` until execution. AC mapping: `AC-<MOD>-NNN-1` = main success, `-2` = negative, `-3` = boundary/exception (to be reconciled with `specs/ba/acceptance-criteria.md` at Gate 2).


| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-ACC-001 | G-xx / NFR | axe scan on Login | A11y | P1 | pages.list | Run axe | No serious or critical violations | UI | Passed (E2E-1 UI, 2026-11-15) |
| TC-ACC-002 | G-xx / NFR | axe scan on Dashboard, Patient list/form, Appointment, Visit, Billing, Inventory | A11y | P1 | pages.list | Run axe on each | No serious or critical violations | UI | Passed (E2E-1 UI, 2026-11-15) |
| TC-ACC-003 | G-xx / NFR | Full keyboard navigation of login and patient registration | A11y | P1 | - | Tab/Shift+Tab/Enter only | Logical order; visible focus; no traps | UI | Not run |
| TC-ACC-004 | G-xx / NFR | Form errors are announced (aria-live) and linked to fields | A11y | P1 | patients.invalid[*] | Submit invalid | Screen-reader accessible messages | UI | Not run |
| TC-ACC-005 | G-xx / NFR | Color contrast meets WCAG 2.1 AA | A11y | P2 | - | axe color-contrast | Pass | UI | Not run |
| TC-ACC-006 | G-xx / NFR | prefers-reduced-motion honored | A11y | P2 | - | Emulate | No motion | UI | Not run |
| TC-ACC-007 | G-xx / NFR | Zoom to 200% without loss of function | A11y | P2 | - | Zoom | Usable | UI | Not run |
