# ID Registry (single source of truth for IDs, scope and sprint allocation)

Status: DRAFT v0.1 · All documents MUST use these IDs exactly. Any change goes through change control (`planning/change-log.md`).

## 1. ID schemes
| Item | Pattern | Example |
|------|---------|---------|
| Module | `M1`..`M10` with 3-letter code | M2 = PAT |
| Functional requirement | `FR-<MOD>-NNN` | FR-PAT-001 |
| User story | `US-<MOD>-NNN` (1:1 with FR of same number) | US-PAT-001 |
| Technical story | `TS-NNN` | TS-002 |
| Non-functional requirement | `NFR-NNN` | NFR-003 |
| Business rule | `BR-<MOD>-NN` | BR-APT-01 |
| Test case | `TC-<MOD>-NNN` (`TC-SEC-`, `TC-ACC-`, `TC-PRF-` for cross-cutting) | TC-PAT-004 |
| Guardrail | `G-NN` | G-07 |
| ADR | `ADR-NNN` | ADR-002 |
| Bug | `BUG-NNN` | BUG-001 |
| Risk | `RISK-NN` | RISK-03 |
| Clarification | `CQ-NNN` | CQ-012 |
| Approval | `APR-NNN` | APR-001 |

Module codes: M1 AUT (Authentication & Users) · M2 PAT (Patients) · M3 APT (Appointments) · M4 VIS (Clinical Visits) · M5 RX (Prescriptions & Lab) · M6 BIL (Billing) · M7 INV (Inventory/Pharmacy) · M8 RPT (Reports & Dashboard) · M9 AUD (Audit & Compliance) · M10 SET (Settings & Backup).
Roles: Admin, Doctor, Nurse, Receptionist, BillingClerk, Pharmacist.

## 2. Baseline technical decisions (proposed, to be approved at Gate 3 via ADRs)
| # | Decision | ADR |
|---|----------|-----|
| D1 | Node.js LTS + TypeScript strict; Express; single process, binds `127.0.0.1`, default port 4173 (auto-pick if busy) | ADR-001 |
| D2 | SQLite via `better-sqlite3`, WAL mode, versioned SQL migrations per module; UUID v4 text IDs; money in integer cents; UTC ISO-8601 | ADR-002 |
| D3 | PHI encryption at rest: field-level AES-256-GCM on PHI columns (key file outside repo, Windows DPAPI-protected where practical) instead of SQLCipher native build (avoids native-build friction on Windows) | ADR-003 |
| D4 | Modules = folders with public `index.ts`; in-process typed event bus; module loader try/catch boundary; dependency-cruiser enforces no cycles/internal imports | ADR-004 |
| D5 | Passwords: PBKDF2-HMAC-SHA256, 16-byte random salt, >= 600,000 iterations (verify OWASP at implementation), timing-safe compare | ADR-005 |
| D6 | UI: React + Vite, plain CSS with design tokens, CSS-only motion, lazy-loaded module chunks; served as static files by the same process | ADR-006 |
| D7 | Sessions: server-side session table + HttpOnly SameSite=Strict cookie; CSRF token; 15-min idle timeout (config) | ADR-007 |
| D8 | Tests: Vitest + Supertest; Playwright TS POM + single `testing/automation/testdata/data.json`; JMeter + NBomber | ADR-008 |
| D9 | Backup: encrypted (AES-256-GCM) single-file archive of DB + manifest with SHA-256 checksum, local folder | ADR-009 |
| D10 | Audit log: append-only table, each row stores SHA-256 hash of (prevHash + canonical row) | ADR-010 |

## 3. Sprints
S0 Foundation · S1 Security core · S2 Patients & scheduling · S3 Clinical · S4 Money & stock · S5 Insight, safety, settings · S6 Hardening & performance · S7 Release.

## 4. Backlog registry (stories, role, points, priority P1 must / P2 should / P3 could, sprint)

### Technical stories
| ID | Title | Pts | Pri | Sprint |
|----|-------|-----|-----|--------|
| TS-001 | Repo, tooling, lint (naming rules), formatting, hooks | 5 | P1 | S0 |
| TS-002 | Module loader with fault-isolation boundary + dependency checks | 5 | P1 | S0 |
| TS-003 | One-click launcher, health endpoint, port auto-pick | 5 | P1 | S0 |
| TS-004 | Synthetic data generator and seed scripts | 3 | P1 | S0 |
| TS-005 | CI skeleton (lint, build, tests, audit, secret scan) | 3 | P2 | S0 |
| TS-006 | UI shell and design system (tokens, layout, motion rules) | 5 | P1 | S0 |
| TS-007 | Playwright framework base: POM base classes, DataProvider, data.json schema | 5 | P1 | S1 |

### M1 AUT
| ID | Title | Role | Pts | Pri | Sprint |
|----|-------|------|-----|-----|--------|
| US-AUT-001 | Login and logout | All | 3 | P1 | S1 |
| US-AUT-002 | Role-based access control (server-side) | All | 5 | P1 | S1 |
| US-AUT-003 | User management (create, edit, deactivate, reset) | Admin | 5 | P1 | S1 |
| US-AUT-004 | Password policy and change password | All | 3 | P1 | S1 |
| US-AUT-005 | Lockout after failed attempts and inactivity logout | All | 3 | P1 | S1 |
| US-AUT-006 | Break-glass emergency access | Doctor, Nurse | 3 | P2 | S5 |

### M9 AUD
| ID | Title | Role | Pts | Pri | Sprint |
|----|-------|------|-----|-----|--------|
| US-AUD-001 | Record audit events for every PHI/auth action | System | 5 | P1 | S1 |
| US-AUD-002 | Audit viewer with filters | Admin | 3 | P1 | S2 |
| US-AUD-003 | Audit integrity verification (hash chain) | Admin | 3 | P1 | S5 |
| US-AUD-004 | Audit export (permission-gated, audited) | Admin | 2 | P2 | S5 |

### M2 PAT
| ID | Title | Role | Pts | Pri | Sprint |
|----|-------|------|-----|-----|--------|
| US-PAT-001 | Register patient | Receptionist | 5 | P1 | S2 |
| US-PAT-002 | Search patients | Reception, Doctor, Nurse | 3 | P1 | S2 |
| US-PAT-003 | Edit patient with change history | Receptionist, Nurse | 3 | P1 | S2 |
| US-PAT-004 | Duplicate patient detection | Receptionist | 3 | P1 | S2 |
| US-PAT-005 | Allergies and chronic conditions | Nurse, Doctor | 3 | P1 | S2 |
| US-PAT-006 | Deactivate/reactivate patient (soft) | Admin | 2 | P2 | S2 |
| US-PAT-007 | Privacy notice acknowledgment record | Receptionist | 2 | P1 | S2 |
| US-PAT-008 | PHI masking by role | All | 3 | P1 | S2 |

### M3 APT
| ID | Title | Role | Pts | Pri | Sprint |
|----|-------|------|-----|-----|--------|
| US-APT-001 | Doctor schedules and availability | Admin | 5 | P1 | S2 |
| US-APT-002 | Book appointment | Receptionist | 5 | P1 | S2 |
| US-APT-003 | Reschedule and cancel appointment | Receptionist | 3 | P1 | S2 |
| US-APT-004 | Conflict prevention | System | 3 | P1 | S2 |
| US-APT-005 | Walk-in check-in and daily queue | Receptionist, Nurse | 5 | P1 | S3 |
| US-APT-006 | Status flow and no-show marking | Receptionist, Doctor | 2 | P2 | S3 |

### M4 VIS
| ID | Title | Role | Pts | Pri | Sprint |
|----|-------|------|-----|-----|--------|
| US-VIS-001 | Start visit and record vitals | Nurse, Doctor | 5 | P1 | S3 |
| US-VIS-002 | Diagnosis using local ICD-10 subset | Doctor | 3 | P1 | S3 |
| US-VIS-003 | Clinical notes | Doctor | 3 | P1 | S3 |
| US-VIS-004 | Sign and lock note | Doctor | 3 | P1 | S3 |
| US-VIS-005 | Addendum to signed note | Doctor | 3 | P1 | S3 |
| US-VIS-006 | Patient visit history view | Doctor, Nurse | 2 | P2 | S3 |

### M5 RX
| ID | Title | Role | Pts | Pri | Sprint |
|----|-------|------|-----|-----|--------|
| US-RX-001 | Create prescription | Doctor | 5 | P1 | S3 |
| US-RX-002 | Allergy and duplicate-therapy warning (advisory) | Doctor | 3 | P1 | S3 |
| US-RX-003 | Print prescription | Doctor, Pharmacist | 2 | P2 | S3 |
| US-RX-004 | Create lab order | Doctor | 3 | P2 | S3 |
| US-RX-005 | Enter lab result | Nurse | 3 | P2 | S3 |

### M6 BIL
| ID | Title | Role | Pts | Pri | Sprint |
|----|-------|------|-----|-----|--------|
| US-BIL-001 | Service and price catalogue | Admin, BillingClerk | 3 | P1 | S4 |
| US-BIL-002 | Create invoice from visit | BillingClerk | 5 | P1 | S4 |
| US-BIL-003 | Discounts and tax | BillingClerk | 3 | P1 | S4 |
| US-BIL-004 | Record payment (cash / simulated card) | BillingClerk | 5 | P1 | S4 |
| US-BIL-005 | Partial payments and outstanding balance | BillingClerk | 3 | P1 | S4 |
| US-BIL-006 | Refund with reason and approval | BillingClerk, Admin | 3 | P2 | S4 |
| US-BIL-007 | Print invoice and receipt | BillingClerk | 2 | P2 | S4 |

### M7 INV
| ID | Title | Role | Pts | Pri | Sprint |
|----|-------|------|-----|-----|--------|
| US-INV-001 | Manage inventory items | Pharmacist | 3 | P1 | S4 |
| US-INV-002 | Batches and expiry | Pharmacist | 3 | P1 | S4 |
| US-INV-003 | Stock in and adjustment with reason | Pharmacist | 3 | P1 | S4 |
| US-INV-004 | Dispense against prescription | Pharmacist | 5 | P1 | S4 |
| US-INV-005 | Low-stock and near-expiry alerts | Pharmacist | 3 | P2 | S4 |

### M8 RPT
| ID | Title | Role | Pts | Pri | Sprint |
|----|-------|------|-----|-----|--------|
| US-RPT-001 | Role-based dashboards | All | 5 | P1 | S5 |
| US-RPT-002 | Appointment and patient reports | Admin, Reception | 3 | P2 | S5 |
| US-RPT-003 | Revenue and outstanding-invoice reports | Admin, BillingClerk | 3 | P2 | S5 |
| US-RPT-004 | Stock status and expiry report | Pharmacist, Admin | 2 | P2 | S5 |
| US-RPT-005 | CSV and print export (permission-gated, audited) | Admin | 2 | P3 | S5 |

### M10 SET
| ID | Title | Role | Pts | Pri | Sprint |
|----|-------|------|-----|-----|--------|
| US-SET-001 | Clinic profile and operational settings | Admin | 3 | P1 | S5 |
| US-SET-002 | Enable/disable modules | Admin | 3 | P2 | S5 |
| US-SET-003 | Encrypted local backup | Admin | 5 | P1 | S5 |
| US-SET-004 | Restore from backup with verification | Admin | 5 | P1 | S5 |
| US-SET-005 | PHI encryption at rest | System | 8 | P1 | S5 |
| US-SET-006 | Retention settings | Admin | 2 | P2 | S5 |

Note: PHI encryption (US-SET-005) is scheduled in S5 for the backlog but ADR-003 and the repository/field-encryption helper interface are created in S0/S1 so that PHI tables are built encryption-ready from S2 onward (no re-work). The PM may re-sequence after Gate 7.

## 5. Cross-cutting test case prefixes
`TC-SEC-` security · `TC-ACC-` accessibility · `TC-PRF-` performance · `TC-ISO-` module fault isolation · `TC-DEP-` deployment/one-click.
