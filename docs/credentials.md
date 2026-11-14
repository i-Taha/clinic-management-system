# Demo Credentials

> ## LOCAL DEMO ONLY
> These accounts and passwords exist **only** for local demonstration and automated testing with **synthetic data**.
> Never use them with real patient data. Before any real use: set `FORCE_PASSWORD_CHANGE_ON_FIRST_LOGIN=true`, change every password, delete unused users.
> This is the only document (besides the seed script and `testing/automation/testdata/data.json`) where plaintext demo passwords appear. In the database they are stored only as salted, iterated SHA-256 (PBKDF2-HMAC-SHA256) hashes.

| Role | Username | Password | Typical use |
|------|----------|----------|-------------|
| Admin | `admin` | `Admin@123456` | Users, settings, backup, audit, reports |
| Doctor | `doctor1` | `Doctor@123456` | Visits, notes, prescriptions |
| Nurse | `nurse1` | `Nurse@123456` | Vitals, queue, lab results |
| Receptionist | `reception1` | `Reception@123456` | Patients, appointments, check-in |
| Billing Clerk | `billing1` | `Billing@123456` | Invoices, payments |
| Pharmacist | `pharmacist1` | `Pharmacy@123456` | Inventory, dispensing |

## Notes
- Default URL (planned): http://127.0.0.1:4173 (the launcher prints the real URL if the port is busy).
- Password policy (planned): minimum 12 characters; the demo passwords satisfy it.
- Account lockout after 5 failed attempts (configurable); the Admin can reset a locked user.
- To change a credential: update the seed script, this file and `testing/automation/testdata/data.json` together (the single test-data file).
