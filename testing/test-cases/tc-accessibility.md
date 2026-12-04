# Test Cases - Cross-cutting Accessibility

Format (master prompt 12.2): ID, requirement/story, title, type (Pos/Neg/Bnd/Sec/A11y), priority, preconditions + **data.json reference**, steps, expected result, automation target, last result.

Rules: all data comes from `testing/automation/testdata/data.json` (keys shown); messages are referenced by key under `messages.*` (text lives only in data.json). Last result is `Not run` until execution. AC mapping: `AC-<MOD>-NNN-1` = main success, `-2` = negative, `-3` = boundary/exception (to be reconciled with `specs/ba/acceptance-criteria.md` at Gate 2).


| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-ACC-001 | G-24, NFR-017 | axe scan on Login | A11y | P1 | pages.list | Run axe | No serious or critical violations | UI | Passed (E2E 2026-12-04) |
| TC-ACC-002 | G-24, NFR-017 | axe scan on Dashboard, Patient list/form, Appointment, Visit, Billing, Inventory | A11y | P1 | pages.list | Run axe on each | No serious or critical violations | UI | Passed (E2E 2026-12-04) |
| TC-ACC-003 | G-24, NFR-017 | Full keyboard navigation of login and patient registration | A11y | P1 | - | Tab/Shift+Tab/Enter only | Logical order; visible focus; no traps | UI | Passed (E2E 2026-12-04) |
| TC-ACC-004 | G-24, NFR-017 | Form errors are announced (aria-live) and linked to fields | A11y | P1 | patients.invalid[*] | Submit invalid | Screen-reader accessible messages | UI | Passed (E2E 2026-12-04) |
| TC-ACC-005 | G-24, NFR-018 | Color contrast meets WCAG 2.1 AA | A11y | P2 | - | axe color-contrast | Pass | UI | Passed (E2E 2026-12-04) |
| TC-ACC-006 | G-24, NFR-019 | prefers-reduced-motion honored | A11y | P2 | - | Emulate | No motion | UI | Passed (E2E 2026-12-04) |
| TC-ACC-007 | G-24, NFR-017 | Zoom to 200% without loss of function | A11y | P2 | - | Zoom | Usable | UI | Passed (E2E 2026-12-04) |
| TC-ACC-000 | G-24, NFR-017 | Scanner sanity: the axe helper reports a deliberately inaccessible element (guards against a scanner that silently finds nothing) | A11y | P2 | - | Inject an image without alt text on the login page; run the axe helper | image-alt is reported | UI | Passed (E2E 2026-12-04) |
