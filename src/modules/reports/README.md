# Reports & Dashboard (RPT)

Status: implemented (stories US-RPT-001..005). Layer 6. Evidence: `planning/module-reports/RPT.md`.

- Public interface: `index.ts` exports `manifest`, `CreateModule(ctx)` and `GetDashboard(role, userId)` (works after `CreateModule` ran).
- API prefixes: `/dashboard`, `/reports`. UI paths: `/dashboard` (role dashboard) and `/reports` (catalogue, `/reports/:name`).
- Permissions: `reports.view` (Admin, Doctor, Receptionist, BillingClerk, Pharmacist), `reports.export` (Admin).
- Events emitted: none. Consumed (cache invalidation only, no payload read): PatientRegistered/Updated/Deactivated/Reactivated, AppointmentBooked/Rescheduled/Cancelled, PatientCheckedIn, VisitStarted/Completed, PrescriptionIssued/Cancelled, DispensationRecorded, StockLow, StockNearExpiry, InvoiceIssued/Voided, PaymentRecorded, RefundApproved.
- RPT owns no tables and runs no SQL (BR-RPT-03). Every number comes from a read-only `ReportQueryPort` that the owning module registers through `ctx.reports.Register(...)`. A missing, failing or malformed query makes that widget/report show "Not available" (the page never fails).

## Endpoints
| Method | Path | Permission | Notes |
|--------|------|-----------|-------|
| GET | `/dashboard` | reports.view | widgets of the caller's role, cached 30 s (doctor: per user) |
| GET | `/dashboard/widgets/:widgetId` | reports.view | one widget; 403 (audited) when the role does not own it |
| GET | `/reports` | reports.view | catalogue of reports the role may open + `canExport` |
| GET | `/reports/appointments` `?from&to&doctorId` | reports.view | Admin, Receptionist, Doctor (own data only) |
| GET | `/reports/patients` `?from&to` | reports.view | Admin, Receptionist |
| GET | `/reports/revenue` `?from&to&groupBy=day\|service\|doctor` | reports.view | Admin, BillingClerk; needs BIL queries |
| GET | `/reports/outstanding` `?asOf` | reports.view | Admin, BillingClerk; needs BIL query |
| GET | `/reports/stock` `?withinDays` | reports.view | Admin, Pharmacist |
| GET | `/reports/:name/export` `?format=csv&reason=` + report filters | reports.export | CSV, reason 5..200 chars, audited `report.export`, row cap 5000 |
| POST | `/reports/:name/print` `{reason}` | reports.export | audited `report.print`; the browser then opens the print layout |

Date rules: `to >= from`, range at most 366 days, defaults to the last 30 days. Role checks beyond the permission (which role may open which report) are audited as `report.denied`.

## Dashboard widgets per role
Admin: todayAppointments, patientsTotal, revenueToday, lowStock, auditAlerts. Doctor: myQueue, myAppointments, myOpenVisits, myPrescriptionsToday (own staff profile only). Receptionist: todayAppointments, waitingQueue, newPatientsToday. BillingClerk: outstandingInvoices, revenueToday, paymentsByMethod. Pharmacist: pendingDispense, lowStock, nearExpiry. Nurse holds no `reports.view`.

## Queries registered today (FINISHED modules)
Dates are `YYYY-MM-DD`; "day" grouping is clinic-local for APT and UTC for PAT/VIS (their stored instants are UTC).

| Query | Module (file) | Params | Result |
|-------|---------------|--------|--------|
| `patients.registeredByDay` | PAT `patients/reports/report-queries.ts` | `{from,to}` | `[{day,count}]` |
| `patients.totals` | PAT | `{}` | `{total,active}` |
| `appointments.countByDay` | APT `appointments/reports/report-queries.ts` | `{from,to,doctorId?}` | `[{day,status,count}]` |
| `appointments.countByStatus` | APT | `{from,to,doctorId?}` | `[{status,count}]` |
| `visits.summary` | VIS `visits/reports/report-queries.ts` | `{from,to,doctorId?}` | `{startedInRange,completedInRange,openNow}` |
| `retention.lastEncounterByPatient` | VIS | `{}` | `[{patientId,lastEncounterAt}]` (SET retention review) |
| `inventory.stockStatus` | INV `inventory/reports/report-queries.ts` | `{today?}` | `[{itemId,sku,name,category,unit,reorderLevel,availableQuantity,onHandQuantity,isLow}]` |
| `inventory.expiringBatches` | INV | `{today?,withinDays}` | `[{itemId,itemName,batchNumber,expiryDate,daysToExpiry,quantityOnHand}]` (daysToExpiry <= 0 = expired) |
| `staff.doctorNames` | AUT `auth/reports/report-queries.ts` | `{}` | `[{doctorId (staff_profiles.id),userId,displayName}]` |

## Queries RX/BIL must register
Until they exist, the matching widgets/reports show "Not available". Register with `ctx.reports.Register({ moduleCode, name, Execute })` (one `reports/report-queries.ts` file and one call in `CreateModule`, like the other modules). Result shapes are validated by Zod in `src/modules/reports/types/query-contract.ts`; any other shape is treated as unavailable. Money is **integer cents**. Counts and amounts only: no patient names or identifiers in any result. `doctorId` is the `staff_profiles.id` stored on the module's rows.

### RX (prescriptions)
| Query | Params | Result | Used by |
|-------|--------|--------|---------|
| `prescriptions.issuedByDay` | `{from,to,doctorId?}` | `[{day,count}]` prescriptions issued (status issued or later, not cancelled) | Doctor widget myPrescriptionsToday |
| `prescriptions.pendingDispense` | `{}` | `{count}` issued prescriptions with undispensed lines | Pharmacist widget pendingDispense |

### BIL (billing)
| Query | Params | Result | Used by |
|-------|--------|--------|---------|
| `billing.revenueByDay` | `{from,to}` | `[{key:'YYYY-MM-DD',grossCents,refundsCents}]` payments received per day, and APPROVED refunds per day | revenue report (day), widget revenueToday |
| `billing.revenueByService` | `{from,to}` | `[{key (service code),label (service name),grossCents,refundsCents}]` | revenue report (service) |
| `billing.revenueByDoctor` | `{from,to}` | `[{key (doctor staff id),grossCents,refundsCents}]` (RPT adds the name via `staff.doctorNames`) | revenue report (doctor) |
| `billing.paymentsByMethod` | `{from,to}` | `[{method,count,amountCents}]` | revenue report, widget paymentsByMethod |
| `billing.outstandingInvoices` | `{asOf}` | `[{invoiceId,invoiceNumber,issuedAt (ISO),balanceCents}]` issued invoices with balance > 0 (not void, not draft) | outstanding report, widget outstandingInvoices |

Net revenue is computed by RPT as `grossCents - refundsCents` (AC-RPT-003-2), so BIL must report refunds in the day they were approved and never include pending/rejected ones.

### AUD (optional)
`audit.integritySummary` `{}` -> `{chainOk:boolean,lastVerifiedAt:string|null,openBreakGlassReviews:number}` feeds the Admin widget auditAlerts (not available until registered).

## Export rules (US-RPT-005)
`reports.export` + reason (5..200 chars) required; the audit row (`report.export`/`report.print`, reason, report name, row count, filter names, no data values) is written BEFORE the file is returned (fail closed). Reports are aggregate-only (PHI-minimised). Text cells starting with `= + - @ TAB CR` are prefixed with `'` (formula injection). More than 5000 rows is refused with a message to narrow the range (no silent truncation).

## Folders
`routes/` `service/` `repository/` (query gateway; no SQL) `validation/` `types/` `events/` `ui/` `tests/`
