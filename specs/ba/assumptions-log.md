# Assumptions Log

Status: DRAFT v0.1 · "Approved" means approved by the human (master prompt Appendix A and Section 6 answers). Others use safe defaults and need confirmation at Gate 2 (see CQ-023).

| ID | Assumption | Confidence | Status | Related |
|----|------------|-----------|--------|---------|
| A1 | Single clinic, single machine, several users taking turns | High | Approved | CQ-001 |
| A2 | Windows 10/11, modest hardware, offline at runtime | High | Approved | NFR-024, NFR-025 |
| A3 | Node.js + TypeScript + SQLite + browser UI (confirmed by ADR at Gate 3) | High | Approved direction | CQ-003 |
| A4 | Salted PBKDF2-HMAC-SHA256 satisfies the SHA-256 password requirement | High | Approved | CQ-004 |
| A5 | Synthetic data, simulated payments, printable-only prescriptions | High | Approved | CQ-006 |
| A6 | Easy demo credentials in one documented file | High | Approved | CQ-007 |
| A7 | USD, English, US date format; tax configurable | High | Approved | CQ-008 |
| A8 | Playwright POM + data.json; JMeter + NBomber | High | Approved | TS-007 |
| A9 | About 8 one-week simulated sprints, expandable | Medium-High | Approved | - |
| A10 | Private GitHub repo; push only after approval | High | Approved | CQ-005 |
| A11 | General practice, about 3 doctors, about 100 patients/day, about 25 concurrent users | High | Approved | CQ-009 |
| A12 | State unknown; retention configurable, default 10 years | High | Approved | CQ-012, BR-SET-04 |
| A13 | No controlled-substance or SUD data in MVP | High | Approved | CQ-011 |
| A14 | One role per user | Medium-High | Proposed | BR-AUT-02 |
| A15 | Lockout after 5 failed attempts for 15 minutes (configurable) | Medium-High | Proposed | BR-AUT-04 |
| A16 | Last active Admin cannot be deactivated | High | Proposed | BR-AUT-09 |
| A17 | Audit write failure rejects the PHI action (fail closed) | Medium-High | Proposed | BR-AUD-07 |
| A18 | Required patient fields: first name, last name, DOB, sex, phone | Medium-High | Proposed | BR-PAT-02 |
| A19 | Duplicate = same last name + date of birth; override needs reason | Medium | Proposed | BR-PAT-04 |
| A20 | Patient with future appointments cannot be deactivated | High | Proposed | BR-PAT-05 |
| A21 | Missing privacy acknowledgment shows a banner but does not block care | Medium-High | Proposed | BR-PAT-06 |
| A22 | Default slot length 15 minutes | High | Proposed | BR-APT-01 |
| A23 | No-show only after scheduled start time | High | Proposed | BR-APT-07 |
| A24 | Only Doctors write notes and sign; Nurses record vitals | Medium-High | Proposed | BR-VIS-06 |
| A25 | Duplicate therapy = same catalogue drug already active | Medium-High | Proposed | BR-RX-06 |
| A26 | One invoice per Signed visit | Medium-High | Proposed | BR-BIL-02 |
| A27 | Issued invoices immutable; only Admin can void with reason | Medium-High | Proposed | BR-BIL-07 |
| A28 | Dispense earliest-expiry batch first (FEFO) | High | Proposed | BR-INV-02 |
| A29 | Near-expiry window default 30 days | Medium-High | Proposed | BR-INV-05 |
| A30 | Dispensed quantity cannot exceed prescribed quantity | High | Proposed | BR-INV-07 |
| A31 | Rounding is half-up to the cent | High | Proposed | BR-BIL-03 |
| A32 | Phone numbers use US 10-digit format | High | Proposed | AC-PAT-001-4 |
| A33 | Queue board refreshes by polling every 30 seconds (no websockets) | High | Proposed | US-APT-005 |
| A34 | Only Chrome and Edge are supported browsers | High | Proposed | NFR-029 |
