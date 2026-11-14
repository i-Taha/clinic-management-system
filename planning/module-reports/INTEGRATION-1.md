# Integration pass 1 (wiring RX / BIL / AUD report queries + UI shell)

## Done
### RX: `src/modules/prescriptions/reports/report-queries.ts`
- `prescriptions.issuedByDay` `{from,to,doctorId?}` -> `[{day,count}]` (status issued / partially_dispensed / dispensed; draft and cancelled excluded; UTC day of `issued_at`).
- `prescriptions.pendingDispense` `{}` -> `{count}` (issued or partially dispensed with at least one line where dispensed < quantity).
- One `RegisterReportQueries(ctx)` call in `prescriptions/index.ts`. Test: `prescriptions/tests/report-queries.test.ts` (7 tests, real migrations).

### BIL: `src/modules/billing/reports/` (one file per query, plus `report-queries.ts`, `report-params.ts`, `allocate-cents.ts`, `invoice-movements.ts`)
- `billing.revenueByDay` (payments by `received_at` UTC day; APPROVED refunds by `decided_at` day), `billing.revenueByService` (key = service code, label = name), `billing.revenueByDoctor`, `billing.paymentsByMethod`, `billing.outstandingInvoices` (status issued/partially_paid, balance = total - (paid - refunded) > 0, issued on or before `asOf`).
- Integer cents everywhere, no patient data, SQL with `?` params, Zod-validated params. Registration `RegisterReportQueries(ctx, ports.visits)` in `billing/index.ts`. Test: `billing/tests/report-queries.test.ts` (13 tests).
- Design decisions:
  - Payments belong to invoices, not services: service revenue allocates each payment/approved refund over the invoice lines proportionally (largest remainder, sums always exact). Lines without a service go to key `unlisted`.
  - Doctor revenue: BIL has no doctor column; the doctor is read via VIS's public `GetVisitSummaryForBilling` (it already returns `doctorId`). BIL's own `VisitBillingSummary` got an optional `doctorId?` (types/ports.ts). Invoices without a visit go to key `unassigned` (RPT's name lookup will not find it; it shows the key). If VIS is down the query throws, so RPT shows "not available" instead of a wrong split.

### AUD: `src/modules/audit/reports/report-queries.ts`
- `audit.integritySummary` -> `{chainOk,lastVerifiedAt,openBreakGlassReviews}`. `chainOk` follows the latest full `audit.verify` row (same source as the banner; never verified counts as ok). Open reviews = `breakglass.started` audit rows with no `breakglass.reviewed` row of the same `break_glass_id` (AUD cannot read AUT's table). Registered in `audit/index.ts`; test `audit/tests/report-queries.test.ts` (5 tests).

### UI shell (`src/app/ui-shell`)
- Integrity banner: `layout/integrity-banner.tsx` + `use-integrity-failure.ts` + `integrity-schedule.ts`. Only for users with `audit.read`; GET `/audit/integrity-status`; polls on route change (throttled to 30 s, always on /audit screens) and every 5 min; failed poll keeps the last answer; non-dismissible error banner with link to /audit.
- Home: `modules/home-path.ts` `ResolveHomePath`: "/" goes to `/dashboard` when the role has that nav item, else the first nav item.
- Print: header, nav, skip link, integrity/password banners get `cms-no-print`; `@media print` in `styles/shell.css` also hides them and makes the main area full width.
- `mustChangePassword`: `auth/password-change-rule.ts`; `layout/password-change-gate.tsx` replaces the module area on any non-/account route while flagged, re-reads `/auth/me` (new `ReloadUser` in auth-context) and redirects to `/account` if still flagged; warning banner shown. Changing the password on /account takes effect when the user next navigates (no AUT UI edit needed).
- Test: `src/app/tests/ui-shell-rules.test.ts` (pure rules; the repo has no React/jsdom test setup, so components were type-checked and linted only, NOT exercised in a browser).

## Anonymous 401 probe
The shell code does not log it (`LoadSession` catches silently, the 401 handler ignores non-authenticated state). The console error is the browser's own network log for the `/auth/me` 401 and cannot be suppressed from JS (HttpOnly cookie, so the shell cannot know in advance). `testing/automation/src/utils/console-collector.ts` already ignores it (`401` + api base URL). No change made to testing/automation.

## Verification (exact)
- `npx tsc --noEmit -p .`: no errors.
- `npx eslint --fix src/app src/modules/billing src/modules/prescriptions src/modules/audit`: 0 errors, 12 warnings (all complexity / max-lines-per-function; mostly pre-existing: bootstrap, launcher, module-loader regexp, BIL ui files, BIL test-harness; `AuthProvider` 80 lines is also flagged). `--fix` ran on those folders (import order only).
- `npx depcruise src --config .dependency-cruiser.cjs`: no violations (505 modules).
- Scoped `npx vitest run src/app src/modules/billing src/modules/prescriptions src/modules/audit`: 32 files, 410 tests passed.
- FULL `npx vitest run`: 94 files passed, 1184 tests passed, 0 failed (stderr JSON lines are expected fail-closed test logs).

## Not done / for others
- Not verified in a real browser or full-stack run: banner, home redirect, print, forced password change, and RPT widgets/reports now fed by real RX/BIL/AUD data. Needs a Playwright/manual check (RPT report said an end-to-end test through `BuildApplication` is still missing; `testing/automation/testdata/data.json` `seedExpectations` for RPT remain placeholders).
- RPT: `billing.revenueByDoctor` can return key `unassigned`; RPT could label it "Unassigned" (RPT is out of scope here). `staff.doctorNames` will not know that key.
- Day boundaries: RX/BIL/AUD queries group by UTC day like PAT/VIS, while APT and RPT's "today" use clinic-local days (already noted in RPT.md); near midnight values can differ.
- `reports/README.md` "Queries RX/BIL must register" could be marked as done (outside the allowed areas, not edited).
- No small cross-module vitals items were found inside the allowed areas.
- VIS link-tabs left untouched. No git, npm install or server on 4173 used.
