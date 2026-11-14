# Product Backlog

Version 0.1 (planning package) · Owner: Project Manager · Source of IDs: `specs/ba/id-registry.md`
Status key: **Ready** = meets Definition of Ready; **Not Ready** = waiting for approved acceptance criteria (Gate 2) or a dependency decision. Nothing is implemented until "I approve start of implementation".

- **Reg. sprint** = sprint allocated in the registry (baseline). **Proposed sprint** = re-sequenced allocation in `sprint-plan.md` (change request CHG-001, pending Gate 7 approval).
- Priority: P1 must · P2 should · P3 could. Points are relative size, not hours.
- Technical stories S0 are marked Ready because they need no business decision; they still need Gate 7 approval to start.

## Totals
| Allocation | S0 | S1 | S2 | S3 | S4 | S5 | S6 | Total |
|------------|----|----|----|----|----|----|----|-------|
| Registry baseline | 26 | 29 | 43 | 42 | 41 | 49 | 0 | 230 |
| Proposed (CHG-001) | 26 | 37 | 37 | 37 | 35 | 35 | 23 | 230 |
S7 (hardening and performance) and S8 (release) carry no new feature points in the proposal; see `sprint-plan.md`.

## Technical stories
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| TS-001 | Repo, tooling, lint (naming rules), formatting, hooks | P1 | 5 | S0 | S0 | Ready | none |
| TS-002 | Module loader with fault-isolation boundary + dependency checks | P1 | 5 | S0 | S0 | Ready | TS-001, ADR-004 |
| TS-003 | One-click launcher, health endpoint, port auto-pick | P1 | 5 | S0 | S0 | Ready | TS-001, TS-002, ADR-001 |
| TS-004 | Synthetic data generator and seed scripts | P1 | 3 | S0 | S0 | Ready | TS-001 |
| TS-005 | CI skeleton (lint, build, tests, audit, secret scan) | P2 | 3 | S0 | S0 | Ready | TS-001 |
| TS-006 | UI shell and design system | P1 | 5 | S0 | S0 | Ready | TS-001, TS-003, Gate 6 design system |
| TS-007 | Playwright framework base (POM base, DataProvider, data.json schema) | P1 | 5 | S1 | S1 | Ready | TS-001, TS-004, TS-006 |

## M1 AUT
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-AUT-001 | Login and logout | P1 | 3 | S1 | S1 | Not Ready (Gate 2) | TS-002, TS-003, TS-006, ADR-005, ADR-007 |
| US-AUT-002 | Role-based access control (server-side) | P1 | 5 | S1 | S1 | Not Ready (Gate 2) | US-AUT-001 |
| US-AUT-003 | User management | P1 | 5 | S1 | S1 | Not Ready (Gate 2) | US-AUT-002 |
| US-AUT-004 | Password policy and change password | P1 | 3 | S1 | S1 | Not Ready (Gate 2) | US-AUT-001 |
| US-AUT-005 | Lockout and inactivity logout | P1 | 3 | S1 | S1 | Not Ready (Gate 2) | US-AUT-001 |
| US-AUT-006 | Break-glass emergency access | P2 | 3 | S5 | S5 | Not Ready (Gate 2) | US-AUT-002, US-AUD-001 |

## M9 AUD
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-AUD-001 | Record audit events | P1 | 5 | S1 | S1 | Not Ready (Gate 2) | TS-002, ADR-010 |
| US-AUD-002 | Audit viewer with filters | P1 | 3 | S2 | S2 | Not Ready (Gate 2) | US-AUD-001, US-AUT-002 |
| US-AUD-003 | Audit integrity verification | P1 | 3 | S5 | S5 | Not Ready (Gate 2) | US-AUD-001 |
| US-AUD-004 | Audit export | P2 | 2 | S5 | S5 | Not Ready (Gate 2) | US-AUD-002, US-AUT-002 |

## M2 PAT
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-PAT-001 | Register patient | P1 | 5 | S2 | S2 | Not Ready (Gate 2) | US-AUT-002, US-AUD-001, US-SET-005 |
| US-PAT-002 | Search patients | P1 | 3 | S2 | S2 | Not Ready (Gate 2) | US-PAT-001 |
| US-PAT-003 | Edit patient with change history | P1 | 3 | S2 | S2 | Not Ready (Gate 2) | US-PAT-001 |
| US-PAT-004 | Duplicate patient detection | P1 | 3 | S2 | S2 | Not Ready (Gate 2) | US-PAT-001 |
| US-PAT-005 | Allergies and chronic conditions | P1 | 3 | S2 | S2 | Not Ready (Gate 2) | US-PAT-001 |
| US-PAT-006 | Deactivate/reactivate patient | P2 | 2 | S2 | S2 | Not Ready (Gate 2) | US-PAT-001, US-AUT-002 |
| US-PAT-007 | Privacy notice acknowledgment | P1 | 2 | S2 | S2 | Not Ready (Gate 2) | US-PAT-001 |
| US-PAT-008 | PHI masking by role | P1 | 3 | S2 | S2 | Not Ready (Gate 2) | US-PAT-001, US-AUT-002 |

## M3 APT
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-APT-001 | Doctor schedules and availability | P1 | 5 | S2 | S2 | Not Ready (Gate 2) | US-AUT-003 |
| US-APT-002 | Book appointment | P1 | 5 | S2 | S2 | Not Ready (Gate 2) | US-PAT-001, US-APT-001 |
| US-APT-003 | Reschedule and cancel | P1 | 3 | S2 | S3 | Not Ready (Gate 2) | US-APT-002 |
| US-APT-004 | Conflict prevention | P1 | 3 | S2 | S3 | Not Ready (Gate 2) | US-APT-002 |
| US-APT-005 | Walk-in check-in and daily queue | P1 | 5 | S3 | S3 | Not Ready (Gate 2) | US-APT-002, US-PAT-001 |
| US-APT-006 | Status flow and no-show | P2 | 2 | S3 | S3 | Not Ready (Gate 2) | US-APT-005 |

Note: US-APT-004 (conflict prevention) is logically part of booking; if the BA merges its rules into US-APT-002 acceptance criteria, the story moves to S2 with no extra points (decision at Gate 2).

## M4 VIS
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-VIS-001 | Start visit and record vitals | P1 | 5 | S3 | S3 | Not Ready (Gate 2) | US-APT-005, US-PAT-001 |
| US-VIS-002 | Diagnosis (local ICD-10 subset) | P1 | 3 | S3 | S3 | Not Ready (cited ICD-10 subset needed, G-12) | US-VIS-001 |
| US-VIS-003 | Clinical notes | P1 | 3 | S3 | S3 | Not Ready (Gate 2) | US-VIS-001 |
| US-VIS-004 | Sign and lock note | P1 | 3 | S3 | S3 | Not Ready (Gate 2) | US-VIS-003 |
| US-VIS-005 | Addendum to signed note | P1 | 3 | S3 | S3 | Not Ready (Gate 2) | US-VIS-004 |
| US-VIS-006 | Patient visit history view | P2 | 2 | S3 | S3 | Not Ready (Gate 2) | US-VIS-001 |

## M5 RX
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-RX-001 | Create prescription | P1 | 5 | S3 | S3 | Not Ready (drug catalogue source, G-12) | US-VIS-001, seeded read-only drug catalogue (TS-004) |
| US-RX-002 | Allergy and duplicate-therapy warning | P1 | 3 | S3 | S4 | Not Ready (Gate 2) | US-RX-001, US-PAT-005 |
| US-RX-003 | Print prescription | P2 | 2 | S3 | S4 | Not Ready (Gate 2) | US-RX-001 |
| US-RX-004 | Create lab order | P2 | 3 | S3 | S4 | Not Ready (Gate 2) | US-VIS-001 |
| US-RX-005 | Enter lab result | P2 | 3 | S3 | S4 | Not Ready (Gate 2) | US-RX-004 |

Note: RX-001 needs a drug list before inventory exists. Proposal: a minimal read-only drug catalogue seeded from synthetic data (no real dosing rules); INV-001 later links inventory items to catalogue entries. Needs BA/Architect confirmation.

## M6 BIL
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-BIL-001 | Service and price catalogue | P1 | 3 | S4 | S4 | Not Ready (Gate 2) | US-AUT-002 |
| US-BIL-002 | Create invoice from visit | P1 | 5 | S4 | S4 | Not Ready (Gate 2) | US-VIS-004, US-BIL-001 |
| US-BIL-003 | Discounts and tax | P1 | 3 | S4 | S4 | Not Ready (tax rate rule) | US-BIL-002 |
| US-BIL-004 | Record payment (cash / simulated card) | P1 | 5 | S4 | S4 | Not Ready (Gate 2) | US-BIL-002 |
| US-BIL-005 | Partial payments and balance | P1 | 3 | S4 | S4 | Not Ready (Gate 2) | US-BIL-004 |
| US-BIL-006 | Refund with reason and approval | P2 | 3 | S4 | S4 | Not Ready (Gate 2) | US-BIL-004, US-AUT-002 |
| US-BIL-007 | Print invoice and receipt | P2 | 2 | S4 | S4 | Not Ready (Gate 2) | US-BIL-002 |

## M7 INV
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-INV-001 | Manage inventory items | P1 | 3 | S4 | S5 | Not Ready (Gate 2) | US-AUT-002 |
| US-INV-002 | Batches and expiry | P1 | 3 | S4 | S5 | Not Ready (Gate 2) | US-INV-001 |
| US-INV-003 | Stock in and adjustment | P1 | 3 | S4 | S5 | Not Ready (Gate 2) | US-INV-002 |
| US-INV-004 | Dispense against prescription | P1 | 5 | S4 | S5 | Not Ready (Gate 2) | US-INV-003, US-RX-001 |
| US-INV-005 | Low-stock and near-expiry alerts | P2 | 3 | S4 | S5 | Not Ready (Gate 2) | US-INV-002 |

## M8 RPT
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-RPT-001 | Role-based dashboards | P1 | 5 | S5 | S6 | Not Ready (Gate 2) | US-AUT-002 and module data |
| US-RPT-002 | Appointment and patient reports | P2 | 3 | S5 | S6 | Not Ready (Gate 2) | US-APT-002, US-PAT-001 |
| US-RPT-003 | Revenue and outstanding invoices | P2 | 3 | S5 | S6 | Not Ready (Gate 2) | US-BIL-004 |
| US-RPT-004 | Stock status and expiry report | P2 | 2 | S5 | S6 | Not Ready (Gate 2) | US-INV-002 |
| US-RPT-005 | CSV and print export | P3 | 2 | S5 | S6 | Not Ready (Gate 2) | US-RPT-002, US-AUD-001 |

## M10 SET
| ID | Title | Pri | Pts | Reg. sprint | Proposed sprint | Status | Dependencies |
|----|-------|-----|-----|-------------|-----------------|--------|--------------|
| US-SET-001 | Clinic profile and operational settings | P1 | 3 | S5 | S5 | Not Ready (Gate 2) | US-AUT-002 |
| US-SET-002 | Enable/disable modules | P2 | 3 | S5 | S6 | Not Ready (Gate 2) | TS-002, US-SET-001 |
| US-SET-003 | Encrypted local backup | P1 | 5 | S5 | S5 | Not Ready (Gate 2) | US-SET-005, US-SET-001, ADR-009 |
| US-SET-004 | Restore with verification | P1 | 5 | S5 | S6 | Not Ready (Gate 2) | US-SET-003 |
| US-SET-005 | PHI encryption at rest | P1 | 8 | S5 | **S1** | Not Ready (ADR-003 approval) | TS-002, ADR-003 |
| US-SET-006 | Retention settings | P2 | 2 | S5 | S5 | Not Ready (state unknown, default 10 years) | US-SET-001 |

## Backlog rules
- Backlog refinement after every sprint; unfinished stories carry over to the next sprint with a note.
- Stories become Ready only when acceptance criteria are approved (Gate 2) and all Definition of Ready conditions in `sprint-plan.md` hold.
- Out-of-scope items (insurance claims, real payment gateway, SMS/email, patient portal, telemedicine, HL7/FHIR, e-prescribing transmission, cloud sync, multi-clinic, mobile) are not in the backlog.
