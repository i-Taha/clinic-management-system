# User Guide (outline — completed during Sprint 7 with screenshots of the real app)

All data shown is synthetic. Features marked SIMULATED (card payments) do not process real payments.

1. **Getting started** — start the app (`scripts\start-clinic.bat`), log in, change password, log out, automatic logout after inactivity.
2. **Roles and what each can do** — Admin, Doctor, Nurse, Receptionist, Billing Clerk, Pharmacist (see permission matrix in `specs/security-design.md`).
3. **Receptionist** — register patient (duplicate warning), search, edit, privacy-notice acknowledgment, book/reschedule/cancel, walk-in check-in, daily queue.
4. **Nurse** — vitals, allergies and conditions, lab results.
5. **Doctor** — visit, diagnosis, notes, sign and addendum, prescriptions with allergy warning, lab orders, break-glass access.
6. **Billing Clerk** — service catalogue, invoice from visit, discounts and tax, payment (cash / simulated card), partial payment, refund, print receipt.
7. **Pharmacist** — items, batches and expiry, stock in/adjust, dispense against a prescription, alerts.
8. **Admin** — users, schedules, settings, modules on/off, audit viewer and integrity check, backup and restore, reports and export.
9. **Troubleshooting** — see `docs/local-deployment-guide.md`.
10. **Privacy reminders** — minimum necessary access, never share accounts, report suspected breaches per `docs/breach-response-procedure.md`.
