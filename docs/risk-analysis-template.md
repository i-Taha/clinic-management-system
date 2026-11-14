# Security Risk Analysis Template (HIPAA Security Rule §164.308(a)(1)(ii)(A)–(B), NIST SP 800-66 Rev. 2 style)

Template for the clinic to complete. It does not constitute a completed risk analysis. Review at least annually and whenever the system or environment changes.

## 1. Scope
System: Clinic Management System · Version: ___ · Location/machine: ___ · Date: ___ · Completed by: ___

## 2. ePHI inventory
| Data | Where stored | Who accesses | Encrypted at rest | Backed up |
|------|--------------|--------------|-------------------|-----------|
| Patient demographics/allergies | SQLite DB (encrypted fields) | Reception, Doctor, Nurse | Yes (AES-256-GCM) | Yes (encrypted) |
| Clinical notes, prescriptions, lab results | SQLite DB | Doctor, Nurse, Pharmacist (limited) | Yes | Yes |
| Billing data | SQLite DB | BillingClerk, Admin | Planned per data classification | Yes |
| Audit log | SQLite DB (hash-chained) | Admin | Integrity-protected | Yes |
| Printouts/exports | Paper/files | Authorized staff | N/A | N/A |

## 3. Threats and vulnerabilities (examples; add your own)
Lost/stolen machine · unauthorized staff access · malware · shared accounts · weak passwords · unencrypted backups copied off-site · power loss/disk failure · insider misuse · misdirected printouts.

## 4. Risk assessment table
| ID | Threat/vulnerability | Existing control | Likelihood (L/M/H) | Impact (L/M/H) | Risk level | Additional action | Owner | Due |
|----|----------------------|------------------|--------------------|----------------|-----------|-------------------|-------|-----|
| R-1 | | | | | | | | |

## 5. Safeguard checklist
Administrative: policies, training, sanction policy, contingency plan, BAAs, incident procedure (`docs/breach-response-procedure.md`).
Physical: workstation placement and locking, disk encryption of the host (e.g. BitLocker), device disposal.
Technical: see `specs/compliance-matrix.md` (unique IDs, automatic logoff, encryption, audit controls, integrity, authentication, transmission security).

## 6. Sign-off
Risk analysis approved by: ___ Date: ___ Next review: ___
