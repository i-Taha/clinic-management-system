# Patients (PAT)

Status: IMPLEMENTED (US-PAT-001..008). Layer 2. Report: `planning/module-reports/PAT.md`.

- Public interface: `index.ts` only - `CreateModule(ctx)`, `manifest`, `GetPatientSummary(patientId, viewer)`, `PatientExists(patientId)`, `GetAllergies(patientId, viewer?)`, `GetPatientDisplayName(patientId, viewer)`; additive: `IsPatientActive(patientId)` (APT: block bookings of deactivated patients) and `RegisterFutureAppointmentCheck(fn)` (APT registers "patient has future appointments", BR-PAT-05).
- API prefix `/patients` (see `specs/api-specification.md`). Added: `GET /patients/privacy-notice` (clinic-supplied notice text/version from settings).
- Permissions: `patients.read` (masked), `patients.read_full`, `patients.create`, `patients.update`, `patients.deactivate`, `allergies.read`, `allergies.manage`, `consents.manage`.
- Events emitted (IDs only, after commit): PatientRegistered, PatientUpdated, PatientDeactivated, PatientReactivated. Consumed: none.
- Settings read (placeholders, neutral by default): `patients.privacyNotice.version`, `patients.privacyNotice.text` (the clinic supplies and approves the text, G-12).

## Layout
```
routes/       patient-routes, patient-status-routes, clinical-routes, consent-routes (every route Authorize())
service/      patient-service, patient-search-service, patient-status-service, patient-history-service,
              duplicate-detection-service, allergy-service, condition-service, consent-service,
              patient-masking-service (MaskFor / ToDto), patient-presenter, search-query
repository/   patient (encrypt + blind indexes), allergy, condition, consent, history
validation/   Zod .strict() schemas + pure business rules (DOB/age, phone, masks)
types/ events/ ui/ tests/
```

## Key behaviours
- PHI columns are `*_enc` (AES-256-GCM, AAD `table.column.rowId`); search uses blind indexes (last-name 3-char prefix bucket narrowed after decryption, first name, DOB, phone) and the MRN column.
- Masking happens once, in `PatientMaskingService.ToDto`: without `patients.read_full` the response omits DOB (age band only), address, emergency contact, notes, blood group; phone/email are masked. Hidden keys are absent from the JSON.
- Change history stores field NAMES, user and time (values are never kept); free-text reasons are encrypted.
- Duplicates: same last name + DOB, or same phone (blind-index match). Continue only with a reason (audited, stored in history).
- "No known allergies" is an explicit marker row (`NO_KNOWN_ALLERGIES` in `allergen_enc`) because the schema has no status column.
- There is no delete route and the database trigger refuses deletes (G-07).

## Tests
`npx vitest run src/modules/patients` - real in-memory SQLite with the real migrations, real crypto, fake audit/settings ports.
