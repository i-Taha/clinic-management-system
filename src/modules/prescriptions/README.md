# Prescriptions & Lab Orders (RX, M5)

Status: implemented (stories US-RX-001..005). Layer 5. Evidence: `planning/module-reports/RX.md`.

- Public interface: `index.ts` exports `manifest` and `CreateModule(ctx, externals?)` only. `externals` (optional) lets tests replace the PAT/VIS/INV/AUT adapters; production uses their public `index.ts` files (`service/default-externals.ts`).
- Ports PROVIDED: `prescriptionReader` (`GetPrescriptionLineForDispense`, `ListIssuedLinesForDispense`) and `prescriptionDispenseCallback` (`ApplyDispensedQuantity(lineId, qty, db)`, runs on the db INV passes; throws on over-dispensing; issued -> partially_dispensed -> dispensed).
- Events emitted: `PrescriptionIssued`, `PrescriptionCancelled`, `LabResulted` (IDs only, after commit). Consumed: `DispensationRecorded` (idempotent status reconciliation).
- Permissions: `rx.read`, `rx.write`, `rx.print`, `lab.order`, `lab.result`, `lab.read`.
- API prefixes: `/prescriptions`, `/lab-orders`, `/visits/*/prescriptions`.

## Endpoints
| Method | Path | Permission |
|--------|------|-----------|
| GET | `/prescriptions/drugs?q=` (addition: drug picker over INV `SearchCatalogue`) | rx.write |
| POST | `/prescriptions/check` (`{patientId` or `visitId, lines[]}`, advisory, never blocks) | rx.write |
| POST | `/prescriptions` (draft; 409 `ALLERGY_WARNING` unless `overrideReason`) | rx.write |
| GET | `/prescriptions?status=a,b&patientId=` , `/prescriptions/:id` , `/visits/:id/prescriptions` | rx.read |
| PATCH | `/prescriptions/:id` (draft only) | rx.write |
| POST | `/prescriptions/:id/issue` , `/prescriptions/:id/cancel` | rx.write |
| GET | `/prescriptions/:id/print` (JSON for the UI print layout, audited `rx.print`) | rx.print |
| GET | `/lab-orders/tests` (addition: configured test names) , POST `/lab-orders` , POST `/lab-orders/:id/cancel` | lab.order |
| GET | `/lab-orders?status&visitId&patientId` | lab.read |
| PUT | `/lab-orders/:id/result` | lab.result |

## Rules implemented
- BR-RX-01 one visit, one prescribing doctor (only that doctor edits, issues, cancels; the visit must be open via VIS `IsVisitOpen`).
- BR-RX-02 / G-09 warnings are advisory; continuing needs a reason, stored encrypted and audited (`rx.override`).
- BR-RX-03 controlled items refused (INV schema forbids them today; the check is defensive).
- BR-RX-04 printable only; print view states "Printed prescription only — no electronic transmission; controlled substances not supported".
- BR-RX-05 line needs drug, dose, frequency, duration (whole days >= 1), quantity. Maximum duration is a configurable PLACEHOLDER (CQ-020), disabled by default.
- BR-RX-06 duplicate therapy = same catalogue item (or same normalized name) on the patient's issued prescription whose course (`issued_at + duration_days`) has not ended, or twice in the same prescription (assumption A25 + this definition of "active").
- BR-RX-07 lab tests come from a configurable list; results are entered by hand; the abnormal flag is entered by the user, never computed.
- BR-RX-08 / G-12 no dosage limits, no interaction data, no drug classes: allergy matching is normalized whole-word text matching of the recorded allergen against the drug name (`service/text-match.ts`).

## Settings (all optional, neutral defaults; keys are read through the settings port)
| Key | Default | Meaning |
|-----|---------|---------|
| `rx.maxDurationDays` | 0 (disabled) | Maximum prescription duration in days (CQ-020 placeholder, needs clinician-approved value). |
| `rx.labTests` | `["Fasting blood glucose","Hemoglobin"]` | JSON array of lab test names (source: `testing/automation/testdata/data.json`, names only, no ranges). |
| `rx.labNumericMax` | 100000 | Plain numeric results must be 0..max (data-quality bound from `data.json`, not a clinical range). |
| `clinic.name`, `clinic.phone`, `clinic.address` | existing SET keys | Clinic profile on the print view. |

## Visit extension (for VIS)
`ui/visit-extension.tsx` exports `VisitPrescriptionsTab({ visitId })` and `VisitLabsTab({ visitId })`. Embed them in the visit workspace tabs (they show the visit's prescriptions or lab orders and the matching create actions). Without embedding, the current VIS tabs link to `/prescriptions?visitId=` and `/prescriptions/labs?visitId=`, which RX serves.

## Data notes
- No schema change. Lab result history (corrections) is kept inside the encrypted `lab_results.result_enc` JSON document (`{value, history[]}`) because the schema has one row per order and no history table.
- Prescription line `drug_name` is the INV catalogue name when `itemId` is given.
- Seed `database/seeds/steps/rx-seed.ts` (order 70): up to 3 issued synthetic prescriptions and 2 placeholder lab orders on seeded visits/items; skipped with a warning when none exist.
