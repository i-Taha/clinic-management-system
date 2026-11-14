# Component Design

Status: DRAFT v0.1 · Gate 3. Function names are PascalCase, variables camelCase (constitution). Interfaces are **contracts**, not code. Permission IDs are defined in `security-design.md` §4. Event names in `architecture.md` §3.2. Story IDs from `specs/ba/id-registry.md`.

## 0. Shared kernel (`src/shared`)
| Component | Public API (examples) | Notes |
|-----------|-----------------------|-------|
| config | `LoadConfig()`, `GetSetting(key)` | Zod-validated |
| logger | `GetLogger(moduleName)`; redaction list (password, token, cookie, *_enc, name/DOB fields) | G-06 |
| db | `OpenDatabase()`, `WithTransaction(fn)`, `RunMigrations(moduleOrder)` | single connection, prepared statements |
| crypto | `FieldCipher.Encrypt(plain, ctx)`, `Decrypt(env, ctx)`, `BlindIndex.Compute(kind, value)`, `KeyProvider.Load()` | ADR-003; ctx = table.column.rowId (AAD) |
| events | `EventBus.Publish(evt)`, `Subscribe(name, handler)` | post-commit, idempotent handlers |
| http | `Authorize(permission)`, `Validate(schema)`, `AppError`, `Envelope` | deny by default |
| contracts | `AuditPort`, `SettingsReaderPort`, `PrescriptionReaderPort`, `PrescriptionDispenseCallbackPort`, `ReportQueryPort` | see architecture §5 |
| ui-kit | Button, TextField, SelectField, DataTable, Modal, Toast, Skeleton, Banner, Badge, Tabs, DatePicker, ConfirmDialog, EmptyState, PrintLayout | design-system.md |

Each module below has: `routes`, `service`, `repository`, `validation`, `types`, `events`, `ui`, `tests`, `module.manifest.json`, `README.md`.

## M1 AUT — Authentication & Users (`modules/auth`)
- **Public interface (`index.ts`):** `GetCurrentUser(sessionToken)`, `ListDoctors()`, `GetStaffProfile(staffId)`, `HasPermission(userId, permission)`, `RegisterBreakGlassChecker()`.
- **Services:** `AuthService` (`Login`, `Logout`, `ChangePassword`, lockout, idle expiry), `UserService` (`CreateUser`, `UpdateUser`, `Deactivate`, `Reactivate`, `ResetPassword`), `SessionService` (`CreateSession`, `Touch`, `Revoke`, `ReapExpired`), `PermissionService` (role→permission cache), `BreakGlassService` (`Begin`, `End`, `Review`), `PasswordPolicyService`.
- **Repositories:** `UserRepository`, `SessionRepository`, `RoleRepository`, `StaffProfileRepository`, `BreakGlassRepository`. `PasswordHasher` (shared/crypto).
- **Events emitted:** `UserLoggedIn`, `UserLoggedOut`, `UserDeactivated`, `BreakGlassStarted`. **Consumed:** `UserDeactivated` (self, revoke sessions).
- **Permissions:** `users.read`, `users.manage`, `auth.changeOwnPassword` (all), `breakglass.use`, `breakglass.review`.
- **UI pages:** Login, Change Password, Users list/detail/form, Break-glass dialog, Break-glass review list. Stories: US-AUT-001…006.

## M9 AUD — Audit & Compliance (`modules/audit`)
- **Public interface:** `Record(event)` (AuditPort implementation; synchronous, same DB transaction when called with a transaction handle), `Verify(range?)`, `HeadHash()`.
- **Services:** `AuditWriter` (computes HMAC chain; serializes writes), `AuditQueryService` (filters, keyset paging), `AuditVerifier`, `AuditExporter` (CSV stream; the export is itself audited).
- **Repository:** `AuditRepository` (insert/select only; no update/delete exists).
- **Events:** consumes none (audit is pushed to directly); emits `AuditIntegrityFailed`.
- **Permissions:** `audit.read`, `audit.verify`, `audit.export`.
- **UI pages:** Audit viewer (filters: user, action, entity, date, outcome), Integrity status panel, Export dialog. Stories: US-AUD-001…004.

## M10 SET — Settings & Backup (`modules/settings`)
- **Public interface:** `GetSetting`, `GetModuleState(code)` (via `SettingsReaderPort`).
- **Services:** `SettingsService` (typed get/set with validation + audit), `ModuleStateService` (enable/disable, `ModuleStateChanged`), `BackupService` (`CreateBackup`, `ListBackups`, `VerifyBackup`), `RestoreService` (`Restore` – maintenance mode, safety backup, integrity + audit chain verification), `RetentionService` (retention review report), `EncryptionStatusService`.
- **Repositories:** `SettingsRepository`, `BackupRegistryRepository`.
- **Events:** emits `ModuleStateChanged`, `BackupCompleted`, `RestoreCompleted`. **Consumes:** none.
- **Permissions:** `settings.manage`, `backup.manage`, `modules.manage`.
- **UI pages:** Clinic profile, Operational settings, Security settings, Modules, Backup & Restore, Retention review, Encryption status. Stories: US-SET-001…006.

## M2 PAT — Patients (`modules/patients`)
- **Public interface:** `GetPatientSummary(patientId, viewerContext)` (masked DTO), `PatientExists(patientId)`, `GetAllergies(patientId)`, `GetPatientDisplayName(patientId, viewerContext)`.
- **Services:** `PatientService` (`RegisterPatient`, `UpdatePatient`, `Search`, `Deactivate/Reactivate`), `DuplicateDetectionService` (`FindPossibleDuplicates`), `AllergyService`, `ConditionService`, `ConsentService`, `PatientHistoryService`, `PatientMaskingService` (`MaskFor(role, permissions)`).
- **Repositories:** `PatientRepository` (encrypts/decrypts, blind indexes), `AllergyRepository`, `ConditionRepository`, `ConsentRepository`, `PatientHistoryRepository`.
- **Events emitted:** `PatientRegistered`, `PatientUpdated`, `PatientDeactivated`, `PatientReactivated`. **Consumed:** none.
- **Permissions:** `patients.read`, `patients.read_full`, `patients.create`, `patients.update`, `patients.deactivate`, `allergies.read`, `allergies.manage`, `consents.manage`.
- **UI pages:** Patient list + search, Registration form (with duplicate warning), Patient detail (tabs: Overview, Allergies/Conditions, Consents, History, Visits (link to VIS), Billing (link)), Edit form. Stories: US-PAT-001…008.

## M3 APT — Appointments (`modules/appointments`)
- **Public interface:** `GetAppointment(id)`, `MarkInConsultation(id)`, `MarkCompleted(id)`, `ListDoctorDay(doctorId, date)`.
- **Services:** `ScheduleService` (`SetSchedule`, `AddTimeOff`, `GetSlots`), `AppointmentService` (`Book`, `Reschedule`, `Cancel`, `MarkNoShow`), `ConflictService` (`CheckConflicts` inside the booking transaction), `QueueService` (`CheckIn`, `RegisterWalkIn`, `GetQueue`), status state machine `AppointmentStatusMachine`.
- **Repositories:** `ScheduleRepository`, `AppointmentRepository`, `QueueCounterRepository`.
- **Events emitted:** `AppointmentBooked`, `AppointmentCancelled`, `PatientCheckedIn`, `AppointmentRescheduled`. **Consumed:** `VisitStarted`, `VisitCompleted`, `PatientDeactivated` (blocks new bookings, flags future ones).
- **Permissions:** `appointments.read`, `appointments.book`, `appointments.cancel`, `schedules.manage`, `queue.manage`.
- **UI pages:** Calendar (day/week, per doctor), Booking dialog (patient search, slot picker), Queue board (live refresh 10 s), Doctor schedule editor. Stories: US-APT-001…006.

## M4 VIS — Clinical Visits (`modules/visits`)
- **Public interface:** `GetVisit(id, viewerContext)`, `GetVisitSummaryForBilling(visitId)`, `ListPatientVisits(patientId)`, `IsVisitOpen(visitId)`.
- **Services:** `VisitService` (`StartVisit`, `UpdateVisit`, `CompleteVisit`), `VitalsService` (`RecordVitals` with range validation), `DiagnosisService` (`AddDiagnosis`, `SetPrimary`, `SearchIcd10`), `NoteService` (`SaveDraft`, `SignNote` computing `content_mac`, `AddAddendum`), `VisitHistoryService`.
- **Repositories:** `VisitRepository`, `VitalsRepository`, `DiagnosisRepository`, `Icd10Repository`, `NoteRepository`, `AddendumRepository`.
- **Events emitted:** `VisitStarted`, `VisitCompleted`, `NoteSigned`. **Consumed:** none.
- **Permissions:** `visits.read`, `visits.start`, `visits.write`, `vitals.write`, `diagnoses.write`, `notes.write`, `notes.sign`, `notes.addendum`.
- **UI pages:** Visit workspace (header with patient banner + allergies, tabs: Vitals, History/Exam, Diagnosis, Notes, Prescriptions, Labs), Visit history list, Note signing confirmation. Stories: US-VIS-001…006.

## M5 RX — Prescriptions & Lab Orders (`modules/prescriptions`)
- **Public interface:** `GetPrescriptionForDispense(prescriptionId)` (implements `PrescriptionReaderPort`), `ApplyDispensedQuantity(lineId, qty)` (called via `PrescriptionDispenseCallbackPort`), `ListIssuedPrescriptions()`.
- **Services:** `PrescriptionService` (`CreateDraft`, `AddLine`, `Issue`, `Cancel`), `AllergyCheckService` (`CheckAllergyAndDuplicateTherapy` — **advisory** only, G-09; uses `PAT.GetAllergies`; matching rules from approved list, no invented drug data, G-12), `PrescriptionPrintService`, `LabOrderService` (`Order`, `Cancel`), `LabResultService` (`EnterResult`).
- **Repositories:** `PrescriptionRepository`, `PrescriptionLineRepository`, `LabOrderRepository`, `LabResultRepository`. Drug lookup via `INV.SearchCatalogue`.
- **Events emitted:** `PrescriptionIssued`, `PrescriptionCancelled`, `LabResulted`. **Consumed:** `DispensationRecorded`.
- **Permissions:** `rx.read`, `rx.write`, `rx.print`, `lab.order`, `lab.result`, `lab.read`.
- **UI pages:** Prescription editor (drug picker, line grid, warning panel with override reason), Printable prescription, Lab order form, Lab result entry. Stories: US-RX-001…005.

## M6 BIL — Billing & Invoicing (`modules/billing`)
- **Public interface:** `GetInvoiceSummary(invoiceId)`, `ListOutstanding()`.
- **Services:** `CatalogueService`, `InvoiceService` (`CreateFromVisit`, `AddLine`, `ApplyDiscount` (limit from settings), `Issue`, `Void`), `TaxCalculator` (pure, basis points, banker's-rounding rule documented), `PaymentService` (`RecordPayment` cash/simulated card, partial payments, overpayment rejected), `RefundService` (`Request`, `Approve`, `Reject`; approver ≠ requester), `ReceiptPrintService`, `SimulatedCardTerminal` (**adapter**, labelled SIMULATED; interface `PaymentTerminalPort`).
- **Repositories:** `ServiceRepository`, `InvoiceRepository`, `InvoiceLineRepository`, `PaymentRepository`, `RefundRepository`.
- **Events emitted:** `InvoiceIssued`, `PaymentRecorded`, `RefundApproved`, `InvoiceVoided`. **Consumed:** `VisitCompleted` (creates draft invoice for visit, idempotent).
- **Permissions:** `billing.read`, `catalogue.manage`, `invoices.create`, `invoices.issue`, `invoices.void`, `payments.record`, `refunds.request`, `refunds.approve`, `billing.print`.
- **UI pages:** Service catalogue, Invoice list, Invoice editor, Payment dialog (SIMULATED badge for card), Refund requests, Printable invoice/receipt. Stories: US-BIL-001…007.

## M7 INV — Inventory / Pharmacy (`modules/inventory`)
- **Public interface:** `SearchCatalogue(query)` (used by RX), `GetItem(id)`, `GetAvailableQuantity(itemId)`.
- **Services:** `ItemService`, `BatchService` (expiry), `StockService` (`ReceiveStock`, `AdjustStock` with reason, FEFO pick), `DispenseService` (`Dispense(prescriptionLineId, qty)`: validates via `PrescriptionReaderPort`, blocks expired/insufficient stock, one transaction: movement + dispensation + batch decrement, then `PrescriptionDispenseCallbackPort`), `AlertService` (`LowStock`, `NearExpiry`).
- **Repositories:** `ItemRepository`, `BatchRepository`, `StockMovementRepository`, `DispensationRepository`.
- **Events emitted:** `DispensationRecorded`, `StockLow`, `StockNearExpiry`. **Consumed:** `PrescriptionIssued`.
- **Permissions:** `inventory.read`, `inventory.manage`, `inventory.dispense`.
- **UI pages:** Items list/form, Batches & expiry, Stock in/adjust dialog, Dispense worklist (issued prescriptions), Alerts panel. Stories: US-INV-001…005.

## M8 RPT — Reports & Dashboard (`modules/reports`)
- **Public interface:** `GetDashboard(role, userId)`.
- **Services:** `DashboardService` (role widgets, 30 s cache), `AppointmentReportService`, `PatientReportService`, `RevenueReportService`, `OutstandingReportService`, `StockReportService`, `ExportService` (CSV stream; requires `reports.export`, reason, audited, PHI minimized per G-04).
- **Repositories:** none own tables; consumes **read-only query ports** from each module (`ReportQueryPort`), never SQL on foreign tables.
- **Events consumed:** invalidation events (see architecture §3.2). Emits none.
- **Permissions:** `reports.view`, `reports.export`.
- **UI pages:** Dashboards per role, Report pages with date filters and print view. Stories: US-RPT-001…005.

## UI shell (`src/app/ui-shell`)
Login, navigation (permission-filtered), module host with lazy loading and error boundary, global patient search, session-timeout warning (60 s before expiry), toast and banner services, theme/tokens. Story: TS-006.
