# Test Cases - Reports & Dashboard (M8)

Format (master prompt 12.2): ID, requirement/story, title, type (Pos/Neg/Bnd/Sec/A11y), priority, preconditions + **data.json reference**, steps, expected result, automation target, last result.

Rules: all data comes from `testing/automation/testdata/data.json` (keys shown); messages are referenced by key under `messages.*` (text lives only in data.json). Last result is `Not run` until execution. AC mapping: `AC-<MOD>-NNN-1` = main success, `-2` = negative, `-3` = boundary/exception (to be reconciled with `specs/ba/acceptance-criteria.md` at Gate 2).


### US-RPT-001 - Role-based dashboards

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-RPT-001 | US-RPT-001 / FR-RPT-001 | Each role sees its own dashboard widgets | Pos | P1 | users.* ; rbac.dashboardByRole | Log in per role | Widgets equal rbac.dashboardByRole | UI | Passed (E2E 2026-12-04) |
| TC-RPT-002 | US-RPT-001 / FR-RPT-001 | Widgets with unauthorized data are not shown or served | Neg | P1 | users.receptionist | Call revenue widget API | 403 | API | Passed (E2E 2026-12-04) |
| TC-RPT-012 | US-RPT-001 / FR-RPT-001 | Dashboards at 25 concurrent users stay under p95 500 ms | Bnd | P2 | environment.performance ; rbac.dashboardByRole | Load every role dashboard with 25 concurrent users | p95 under 500 ms. Note: related cross-cutting TC-PRF-003 and NFR-005 | Perf | Covered by PERF-2 (run id jmeter-load25-pf05-20261204-190614, admin dashboard only (not every role) p95 335 ms vs 500 ms met) |

### US-RPT-002 - Appointment and patient reports

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-RPT-003 | US-RPT-002 / FR-RPT-002 | Daily appointment and new-patient counts match seed | Pos | P2 | seedExpectations.daily | Run report for seed day | Counts equal seedExpectations | UI+API | Passed (unit 2026-12-04) |
| TC-RPT-004 | US-RPT-002 / FR-RPT-002 | Empty date range shows empty state | Bnd | P2 | - | Run report | Empty state, no error | UI | Passed (unit 2026-12-04) |
| TC-RPT-013 | US-RPT-002 / FR-RPT-002 | End date before start date rejected | Neg | P2 | - | Run the appointment report with an end date before the start date | Rejected with a message | UI+API | Passed (E2E 2026-12-04) |

### US-RPT-003 - Revenue and outstanding-invoice reports

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-RPT-005 | US-RPT-003 / FR-RPT-003 | Revenue by day/service/doctor reconciles with payments | Pos | P2 | seedExpectations.revenue | Run report | Totals equal sum of payments | API | Passed (unit 2026-12-04) |
| TC-RPT-006 | US-RPT-003 / FR-RPT-003 | Outstanding invoices list matches balances | Pos | P2 | seedExpectations.outstanding | Run report | Matches | UI | Passed (unit 2026-12-04) |
| TC-RPT-007 | US-RPT-003 / FR-RPT-003 | Nurse cannot open revenue reports | Neg | P2 | users.nurse | Call API | 403 | API | Passed (E2E 2026-12-04) |
| TC-RPT-014 | US-RPT-003 / FR-RPT-003 | Revenue is net of approved refunds | Bnd | P2 | payments.refund ; seedExpectations.revenue | Approve a refund within the range; run the revenue report | Revenue equals payments minus approved refunds | UI+API | Passed (unit 2026-12-04) |

### US-RPT-004 - Stock status and expiry report

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-RPT-008 | US-RPT-004 / FR-RPT-004 | Stock status and expiring items report | Pos | P2 | seedExpectations.stock | Run report | Matches seed data | UI | Passed (unit 2026-12-04) |

### US-RPT-005 - CSV and print export (permission-gated, audited)

| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-RPT-009 | US-RPT-005 / FR-RPT-005 | CSV export content and audit event | Pos | P3 | users.admin ; exportReason.valid | Export report with reason | CSV rows match screen; EXPORT event recorded | API | Passed (E2E 2026-12-04) |
| TC-RPT-010 | US-RPT-005 / FR-RPT-005 | Role without export permission denied | Neg | P3 | users.doctor | Call export | 403 | API | Passed (E2E 2026-12-04) |
| TC-RPT-011 | US-RPT-005 / FR-RPT-005 | CSV formula injection neutralized | Sec | P2 | securityPayloads.csvFormula | Create patient with =HYPERLINK in name; export | Cell prefixed/escaped | API | Passed (unit 2026-12-04) |
| TC-RPT-015 | US-RPT-005 / FR-RPT-005 | Print view shows a print-friendly layout | Pos | P3 | - | Choose print view on a report | Print-friendly layout shown | UI | Passed (E2E 2026-12-04) |
