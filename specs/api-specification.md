# API Specification — REST `/api/v1`

Status: DRAFT v0.1 · Gate 3. Base URL `http://127.0.0.1:<port>/api/v1` (health at `/api/health`, unversioned). JSON only. Authorization is by **permission** (matrix in `security-design.md` §4); the "Roles" column lists the roles that hold it today (A=Admin, D=Doctor, N=Nurse, R=Receptionist, B=BillingClerk, P=Pharmacist). Every row also requires a valid session unless marked *public*.

## 1. Conventions
- **Envelope:** `{ "success": true, "data": <T>, "error": null, "meta": { "requestId": "..", "page": 1, "pageSize": 25, "total": 120 } }`; errors: `{ "success": false, "data": null, "error": { "code": "VALIDATION_FAILED", "message": "…", "fieldErrors": { "birthDate": ["must not be in the future"] } }, "meta": { "requestId": ".." } }`.
- **Methods:** GET read, POST create/action, PUT replace (idempotent), PATCH partial update. Actions that are not CRUD use `POST /<resource>/:id/<verb>`.
- **Naming:** JSON properties camelCase (`birthDate`); DB snake_case is internal. IDs UUID; dates `YYYY-MM-DD`; timestamps ISO-8601 UTC; money integer cents (`totalCents`).
- **Auth:** HttpOnly session cookie `cms_session`; all non-GET requests need header `X-CSRF-Token` (obtained from `GET /auth/csrf`). Unauthenticated ⇒ 401, missing permission ⇒ 403 (both audited).
- **Pagination:** `?page=1&pageSize=25` (max 100) or `?after=<cursor>` for audit. Sorting `?sort=field:asc`. Filtering by documented query params only; unknown params ⇒ 400.
- **PHI masking:** responses are filtered by permission: without `patients.read_full` demographic fields are returned masked (e.g. `phone: "***-***-1234"`, address omitted). Masking is applied in the DTO mapper, server-side.
- **Idempotency:** `POST` creating payments/invoices accepts optional `Idempotency-Key` (stored 24 h) to prevent double submit.
- **Audit:** every PHI read/create/update/delete/print/export is audited (G-14). Reads of a single patient's chart record `patient.read`; list/search records the query *shape* (never PHI values).
- **Module gate:** a disabled/degraded module answers `503` with `MODULE_DISABLED` / `MODULE_DEGRADED`.

## 2. Error codes
| HTTP | Code | Meaning |
|------|------|---------|
| 400 | VALIDATION_FAILED | Schema/field validation failed (`fieldErrors`) |
| 400 | PASSWORD_POLICY | Password violates policy |
| 401 | UNAUTHENTICATED | No/invalid session |
| 401 | SESSION_EXPIRED | Idle/absolute timeout |
| 403 | FORBIDDEN | Permission missing |
| 403 | CSRF_INVALID | Missing/invalid CSRF token |
| 403 | PASSWORD_CHANGE_REQUIRED | Must change password first |
| 404 | NOT_FOUND | Resource missing (also used to avoid leaking existence) |
| 409 | CONFLICT | Generic state conflict |
| 409 | SLOT_CONFLICT | Doctor/patient time conflict (BR-APT-01) |
| 409 | DUPLICATE_PATIENT | Possible duplicate; resend with `confirmNotDuplicate=true` |
| 409 | NOTE_LOCKED | Signed note cannot be edited; use addendum |
| 409 | ALLERGY_WARNING | Advisory; resend with `overrideReason` (G-09) |
| 409 | EXPIRED_STOCK / INSUFFICIENT_STOCK | Dispensing blocked (G-10) |
| 409 | INVALID_STATE | Illegal status transition |
| 409 | OVERPAYMENT | Payment exceeds balance |
| 422 | BUSINESS_RULE_VIOLATION | Rule breach not covered above (`rule: "BR-…"`) |
| 423 | ACCOUNT_LOCKED | Locked after failed attempts |
| 429 | RATE_LIMITED | Too many requests (`Retry-After`) |
| 500 | INTERNAL_ERROR | Unexpected (requestId only) |
| 503 | MODULE_DISABLED / MODULE_DEGRADED | Module gate |

## 3. System
| Method | Path | Permission | Roles | Request → Response |
|--------|------|-----------|-------|--------------------|
| GET | `/api/health` | *public* | — | → `{status, version, uptimeSec, modules{code:status}}` (no PHI) |
| GET | `/system/modules` | any session | all | → list of module states (drives UI nav/banners) |

## 4. M1 AUT
| Method | Path | Permission | Roles | Request / Response |
|--------|------|-----------|-------|--------------------|
| POST | `/auth/login` | *public* (rate-limited) | — | `{username, password}` → `{user{id,displayName,role,permissions[],mustChangePassword}, csrfToken}` + cookie. Errors: 401 UNAUTHENTICATED (generic message, also while the account is locked: no account enumeration, F-07) |
| POST | `/auth/logout` | session | all | → `{}`; session revoked |
| GET | `/auth/me` | session | all | → current user, permissions, idle timeout seconds |
| GET | `/auth/csrf` | session | all | → `{csrfToken}` |
| POST | `/auth/change-password` | session | all | `{currentPassword,newPassword}` → `{}`; revokes other sessions. 400 PASSWORD_POLICY |
| GET | `/users` | users.read | A | `?q,role,active,page` → users[] |
| POST | `/users` | users.manage | A | `{username,displayName,roleId,initialPassword,isDoctor?,specialty?}` → user |
| GET | `/users/:id` | users.read | A | → user |
| PATCH | `/users/:id` | users.manage | A | `{displayName?,roleId?,specialty?}` → user |
| POST | `/users/:id/activate` · `/deactivate` | users.manage | A | → user; deactivate revokes sessions |
| POST | `/users/:id/reset-password` | users.manage | A | `{newPassword}` → `{}`; forces change at next login |
| GET | `/roles` | users.read | A | → roles with permission lists |
| GET | `/doctors` | appointments.read | A,D,N,R | → doctors (`id` = staff profile id, name, specialty, color) |
| POST | `/break-glass` | breakglass.use | D,N | `{patientId, reason(≥15 chars)}` → `{breakGlassId, expiresAt}`; grants time-boxed (30 min) access to that patient's chart; audited, review item created |
| POST | `/break-glass/:id/end` | breakglass.use | D,N | → `{}` |
| GET | `/break-glass` | breakglass.review | A | `?reviewed=false` → events |
| POST | `/break-glass/:id/review` | breakglass.review | A | `{outcome: justified|not_justified|escalated, note}` → event |

## 5. M2 PAT
| Method | Path | Permission | Roles | Request / Response |
|--------|------|-----------|-------|--------------------|
| GET | `/patients` | patients.read | A,D,N,R,B,P | `?q=` (name prefix≥3 chars / MRN / phone / DOB), `active`, `page` → patients[] (masked per permission) |
| POST | `/patients/duplicate-check` | patients.create | R | `{firstName,lastName,birthDate}` → possible matches (masked) |
| POST | `/patients` | patients.create | R | `{firstName,lastName,birthDate,sex,phone?,email?,address?,city?,state?,postalCode?,emergencyContact?,bloodGroup?,notes?,confirmNotDuplicate?}` → patient (+MRN). 409 DUPLICATE_PATIENT |
| GET | `/patients/:id` | patients.read | A,D,N,R,B,P | → patient (masked unless `patients.read_full`); audited |
| PATCH | `/patients/:id` | patients.update | R,N | partial fields + optional `reason` → patient; field-level history stored |
| POST | `/patients/:id/deactivate` · `/reactivate` | patients.deactivate | A | `{reason}` → patient |
| GET | `/patients/:id/history` | patients.read_full | R,D,N | → change history (values decrypted, audited) |
| GET · POST | `/patients/:id/allergies` | allergies.read / allergies.manage | D,N,P (read); D,N (write) | allergy list / `{allergen,reaction?,severity}` |
| PATCH | `/patients/:id/allergies/:allergyId` | allergies.manage | D,N | `{status: resolved, …}` |
| GET · POST · PATCH | `/patients/:id/conditions[/:cid]` | allergies.read / allergies.manage | D,N | chronic conditions |
| GET · POST | `/patients/:id/consents` | consents.manage | R | list / `{consentType,documentVersion,method}` |
| POST | `/patients/:id/consents/:cid/revoke` | consents.manage | R | → consent |

## 6. M3 APT
| Method | Path | Permission | Roles | Request / Response |
|--------|------|-----------|-------|--------------------|
| GET · PUT | `/doctors/:id/schedule` | appointments.read / schedules.manage | A,D,N,R / A | weekly rules `[{weekday,startTime,endTime,slotMinutes,effectiveFrom,effectiveTo?}]` |
| GET · POST · DELETE | `/doctors/:id/time-off[/:toid]` | schedules.manage | A | leave blocks |
| GET | `/doctors/:id/slots` | appointments.read | A,D,N,R | `?date=YYYY-MM-DD` → free slots |
| GET | `/appointments` | appointments.read | A,D,N,R | `?date,from,to,doctorId,patientId,status,page,pageSize` → appointments[] for one page (ordered by start time). `page` ≥ 1 (default 1), `pageSize` 1 to 200 (default 50); `meta` carries `page`, `pageSize`, `total` (all rows matching the filters) and `hasMore`. Nothing is silently capped: callers follow `hasMore`. Only the rows of the requested page are decrypted. Out-of-range values ⇒ 400 |
| POST | `/appointments` | appointments.book | R | `{patientId,doctorId,startAt,reason?}` → appointment. 409 SLOT_CONFLICT |
| GET | `/appointments/:id` | appointments.read | A,D,N,R | → appointment |
| POST | `/appointments/:id/reschedule` | appointments.book | R | `{startAt,doctorId?}` → new appointment (old one cancelled, linked) |
| POST | `/appointments/:id/cancel` | appointments.cancel | R,A | `{reason}` → appointment (BR: cancellation cut-off per approved rule, pending BA) |
| POST | `/appointments/:id/check-in` | queue.manage | R,N | → appointment (queue number assigned) |
| POST | `/appointments/:id/no-show` | queue.manage | R,N | → appointment |
| POST | `/walk-ins` | queue.manage | R | `{patientId,doctorId,reason?}` → appointment (type walk_in, checked_in) |
| GET | `/queue` | appointments.read | A,D,N,R | `?date&doctorId` → ordered queue |

## 7. M4 VIS
| Method | Path | Permission | Roles | Request / Response |
|--------|------|-----------|-------|--------------------|
| POST | `/visits` | visits.start | D,N | `{appointmentId? | patientId+doctorId}` → visit (`VisitStarted`) |
| GET | `/visits/:id` | visits.read | D,N | → visit with vitals, diagnoses, notes (decrypted; audited) |
| PATCH | `/visits/:id` | visits.write | D | `{chiefComplaint?,history?,examination?,plan?,followUpDate?}` |
| POST | `/visits/:id/complete` | visits.write | D | → visit (`VisitCompleted`); requires ≥1 diagnosis (rule pending BA) |
| GET | `/patients/:id/visits` | visits.read | D,N | → visit history |
| POST | `/visits/:id/vitals` | vitals.write | N,D | `{systolicMmhg?,diastolicMmhg?,heartRateBpm?,temperatureCx10?,respiratoryRate?,spo2Pct?,weightG?,heightMm?}` → vitals; 400 on implausible values (G-11) |
| GET | `/icd10` | diagnoses.write | D | `?q` → code list (local subset) |
| GET · POST | `/visits/:id/diagnoses` | visits.read / diagnoses.write | D | list / `{icd10Code,isPrimary,comment?}` |
| DELETE | `/visits/:id/diagnoses/:did` | diagnoses.write | D | allowed while visit open |
| POST | `/visits/:id/notes` | notes.write | D | `{noteType,body}` → draft note |
| PATCH | `/notes/:id` | notes.write | D | `{body}`; 409 NOTE_LOCKED if signed |
| POST | `/notes/:id/sign` | notes.sign | D | → signed note (immutable) |
| GET · POST | `/notes/:id/addenda` | visits.read / notes.addendum | D | list / `{body,reason}` |

## 8. M5 RX
| Method | Path | Permission | Roles | Request / Response |
|--------|------|-----------|-------|--------------------|
| POST | `/prescriptions` | rx.write | D | `{visitId,lines[{itemId?,drugName,strength?,dose,frequency,durationDays,quantity,instructions?}],notes?,overrideReason?}` → draft; 409 ALLERGY_WARNING (lists conflicts) unless `overrideReason` |
| PATCH | `/prescriptions/:id` | rx.write | D | draft only |
| POST | `/prescriptions/check` | rx.write | D | `{patientId,lines[]}` → advisory warnings (allergy, duplicate therapy) — never blocks (G-09) |
| POST | `/prescriptions/:id/issue` · `/cancel` | rx.write | D | → prescription |
| GET | `/prescriptions/:id` | rx.read | D,N,P | → prescription |
| GET | `/prescriptions/:id/print` | rx.print | D,P | → printable HTML view (audited, "PRINTED COPY – NOT TRANSMITTED") |
| GET | `/prescriptions` | rx.read | D,N,P | `?status=issued,partially_dispensed&patientId` → list (pharmacist worklist) |
| GET | `/visits/:id/prescriptions` | rx.read | D,N | → list |
| POST | `/lab-orders` | lab.order | D | `{visitId,testName,priority,notes?}` |
| GET | `/lab-orders` | lab.read | D,N | `?status,visitId,patientId` |
| PUT | `/lab-orders/:id/result` | lab.result | N | `{result,unit?,referenceRange?,abnormalFlag,comment?}` → result |
| POST | `/lab-orders/:id/cancel` | lab.order | D | → order |

## 9. M6 BIL
| Method | Path | Permission | Roles | Request / Response |
|--------|------|-----------|-------|--------------------|
| GET · POST · PATCH | `/services[/:id]` | billing.read / catalogue.manage | B,A | catalogue `{code,name,priceCents,taxApplicable,isActive}` |
| POST | `/invoices` | invoices.create | B | `{visitId?|patientId, lines[{serviceId,quantity}]}` → draft invoice (also auto-created on `VisitCompleted`) |
| GET | `/invoices` | billing.read | B,A | `?status,patientId,from,to,outstanding=true` |
| GET | `/invoices/:id` | billing.read | B,A | → invoice with lines, payments, balance |
| PATCH | `/invoices/:id` | invoices.create | B | draft only: lines, `{discountCents,discountReason}` (limit `billing.maxDiscountPercent`) |
| POST | `/invoices/:id/issue` | invoices.issue | B | → issued invoice (totals frozen) |
| POST | `/invoices/:id/void` | invoices.void | A,B | `{reason}` only if no payments. Roles: as built, Admin and Billing Clerk; business rule BR-BIL-07 says Admin only. OPEN owner decision DEC-10 (see TC-BIL-027) |
| POST | `/invoices/:id/payments` | payments.record | B | `{method: cash|card_simulated, amountCents, reference?}` → payment; 409 OVERPAYMENT. **Never accepts card numbers** (rejected with VALIDATION_FAILED if PAN-like data detected). For `card_simulated` the test-only `cardToken` `SIM-APPROVE[-x]` or `SIM-DECLINE[-x]` selects the simulated outcome (other values are rejected by validation); a decline records no payment and leaves the balance unchanged (TC-BIL-029) |
| GET | `/invoices/:id/print` | billing.print | B,A | printable invoice/receipt |
| POST | `/payments/:id/refunds` | refunds.request | B | `{amountCents,reason}` → refund (requested) |
| GET | `/refunds` | refunds.approve | A | `?status=requested` |
| POST | `/refunds/:id/approve` · `/reject` | refunds.approve | A | `{note}`; approver ≠ requester |

## 10. M7 INV
| Method | Path | Permission | Roles | Request / Response |
|--------|------|-----------|-------|--------------------|
| GET · POST | `/inventory/items` | inventory.read / inventory.manage | P,A,D(read catalogue) | `?q,category,lowStock` / `{sku,name,category,unit,reorderLevel}`; `isControlled: true` is refused with 422 BR-INV-06 (controlled items are not supported in this version; the table also has CHECK is_controlled = 0, so a controlled item can never be stored or dispensed; TC-INV-020) |
| PATCH | `/inventory/items/:id` | inventory.manage | P | fields, `isActive` |
| GET · POST | `/inventory/items/:id/batches` | inventory.read / inventory.manage | P,A | batches / `{batchNumber,expiryDate,quantity,unitCostCents?}` (stock-in) |
| POST | `/inventory/stock/adjust` | inventory.manage | P | `{batchId,quantityDelta,reason}` (reason mandatory) |
| GET | `/inventory/movements` | inventory.read | P,A | `?itemId,from,to` |
| POST | `/dispensations` | inventory.dispense | P | `{prescriptionLineId,quantity,batchId?}` → dispensation (FEFO batch if omitted). 409 EXPIRED_STOCK / INSUFFICIENT_STOCK |
| GET | `/inventory/alerts` | inventory.read | P,A | → `{lowStock[], nearExpiry[], expired[]}` |

## 11. M8 RPT
| Method | Path | Permission | Roles | Request / Response |
|--------|------|-----------|-------|--------------------|
| GET | `/dashboard` | reports.view | all | → role-specific widgets (counts only; no PHI beyond what role may see) |
| GET | `/reports/appointments` | reports.view | A,R,D | `?from,to,doctorId` → counts by status/day |
| GET | `/reports/patients` | reports.view | A,R | new registrations by day |
| GET | `/reports/revenue` | reports.view | A,B | `?from,to,groupBy=day|service|doctor` |
| GET | `/reports/outstanding` | reports.view | A,B | outstanding invoices aging |
| GET | `/reports/stock` | reports.view | A,P | stock, low-stock, expiring |
| GET | `/reports/:name/export` | reports.export | A | `?format=csv&reason=` → CSV stream; audited (G-04) |

## 12. M9 AUD
| Method | Path | Permission | Roles | Request / Response |
|--------|------|-----------|-------|--------------------|
| GET | `/audit` | audit.read | A | `?userId,action,entityType,entityId,from,to,outcome,after` → entries (keyset) |
| GET | `/audit/verify` | audit.verify | A | `?fromSeq,toSeq` → `{ok, checked, firstBadSeq?}` |
| GET | `/audit/export` | audit.export | A | `?from,to&reason=` → CSV (audited) |

## 13. M10 SET
| Method | Path | Permission | Roles | Request / Response |
|--------|------|-----------|-------|--------------------|
| GET · PUT | `/settings` | settings.manage | A | key/value map (validated, typed; secrets never returned) |
| GET · PUT | `/modules[/:code]` | modules.manage | A | `{enabled}`; core modules AUT/AUD cannot be disabled |
| POST | `/backups` | backup.manage | A | `{passphrase}` → registry entry `{fileName,sha256,size}` (encrypted file in backup dir) |
| GET | `/backups` | backup.manage | A | → registry |
| POST | `/backups/:id/verify` | backup.manage | A | `{passphrase}` → `{ok, checks[]}` |
| POST | `/backups/restore` | backup.manage | A | `{fileName,passphrase,confirm:"RESTORE"}` → maintenance mode, safety backup, verification, swap; returns progress |
| GET | `/retention/review` | settings.manage | A | → patients past retention (counts/ids only; no auto-deletion) |
| GET | `/encryption/status` | settings.manage | A | → `{enabled, keyId, lastRotation, columnsEncrypted}` |

## 14. Traceability
Each endpoint group maps to FR/US IDs of the same module (US-XXX-nnn ↔ FR-XXX-nnn); `testing/traceability-matrix.md` links endpoints → API tests (`TC-<MOD>-nnn`). Open API details (exact field lists, rule parameters) finalize after BA requirements approval (Gate 2); changes follow spec change management.
