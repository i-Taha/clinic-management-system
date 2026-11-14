# HIPAA Compliance Matrix (supports / maps to)

Status: DRAFT v0.1 · Gate 5 · Owner: Security Expert. This matrix shows how technical features **support** HIPAA requirements. It does **not** certify compliance. Compliance also needs organizational policies, training, BAAs, physical safeguards, risk analysis and legal review (constitution Art. 16.5; G-23). Citations to be re-verified against eCFR and HHS at implementation time.

Regulatory status (checked 2026-11-14): the January 2025 HHS Security Rule NPRM (mandatory MFA, mandatory encryption, annual audits, tighter timelines) is a **proposal**; final action reportedly targeted ~July 2027; the current Security Rule remains in force. Re-verify before release.

Status values: Planned · Implemented · Verified · Org (organizational, outside software).

## 1. Security Rule — Technical safeguards (45 CFR §164.312)
| Citation | Requirement | R/A* | How CMS supports it | Stories / tests | Status |
|----------|-------------|------|---------------------|-----------------|--------|
| §164.312(a)(1) | Access control | R | Server-side RBAC, deny by default, minimum-necessary matrix | US-AUT-002; TC-SEC RBAC | Planned |
| §164.312(a)(2)(i) | Unique user identification | R | Unique usernames, no shared accounts | US-AUT-001/003 | Planned |
| §164.312(a)(2)(ii) | Emergency access procedure | R | Break-glass with reason, time-box, review | US-AUT-006 (disabled until CQ-018) | Planned |
| §164.312(a)(2)(iii) | Automatic logoff | A | Idle timeout 15 min (config), UI warning | US-AUT-005 | Planned |
| §164.312(a)(2)(iv) | Encryption/decryption | A | AES-256-GCM on PHI columns; encrypted backups | US-SET-005, US-SET-003 | Planned |
| §164.312(b) | Audit controls | R | Append-only, hash-chained audit of PHI access/changes | US-AUD-001..004 | Planned |
| §164.312(c)(1) | Integrity | R | DB constraints, signed notes, audit chain, backup checksums | US-VIS-004, US-AUD-003 | Planned |
| §164.312(c)(2) | Mechanism to authenticate ePHI | A | Note content MAC, audit HMAC | US-VIS-004 | Planned |
| §164.312(d) | Person/entity authentication | R | Password policy, PBKDF2-SHA256, lockout; MFA-ready design | US-AUT-001/004/005 | Planned |
| §164.312(e)(1) | Transmission security | R | Loopback-only binding, no outbound calls; TLS required if exposure is ever approved | NFR-011 | Planned |
*R = required, A = addressable.

## 2. Security Rule — Administrative safeguards (§164.308) and physical (§164.310)
| Citation | Requirement | CMS support | Org action needed | Status |
|----------|-------------|-------------|-------------------|--------|
| §164.308(a)(1)(ii)(A) | Risk analysis | `docs/risk-analysis-template.md`, threat model | Clinic completes and reviews annually | Org |
| §164.308(a)(1)(ii)(B) | Risk management | Risk register, guardrails | Clinic acts on findings | Org |
| §164.308(a)(1)(ii)(D) | Information system activity review | Audit viewer, integrity check, break-glass review list | Assign reviewer, review regularly | Planned + Org |
| §164.308(a)(3) | Workforce security | Role accounts, deactivation | Onboarding/offboarding procedure | Org |
| §164.308(a)(4) | Information access management | RBAC matrix, minimum necessary | Approve access per person | Planned + Org |
| §164.308(a)(5) | Security awareness and training | User guide, password policy | Run training | Org |
| §164.308(a)(6) | Security incident procedures | `docs/breach-response-procedure.md` | Adopt and rehearse | Org |
| §164.308(a)(7) | Contingency plan (backup, recovery) | Encrypted backup/restore, restore drill | Schedule backups, off-site copy | Planned + Org |
| §164.308(a)(8) | Evaluation | Test suite, security tests, per-sprint reviews | Periodic evaluation | Planned + Org |
| §164.308(b) | Business associates | No third-party services in MVP | BAAs if any vendor is added | Org |
| §164.310(a),(b),(c) | Facility access, workstation use and security | Auto-logoff | Physical controls, workstation placement | Org |
| §164.310(d) | Device and media controls | Encrypted backups | Disposal and re-use procedure; host disk encryption | Org |
| §164.316(b)(2) | Documentation retention (6 years) | Documents version-controlled; audit retention ≥ 6 years | Retain policies | Planned + Org |

## 3. Privacy Rule (45 CFR Part 164 Subpart E)
| Citation | Requirement | CMS support | Stories | Status |
|----------|-------------|-------------|---------|--------|
| §164.502(b), §164.514(d) | Minimum necessary | Permission matrix, PHI masking, export reasons | US-PAT-008, US-AUT-002 | Planned |
| §164.520 | Notice of Privacy Practices | Acknowledgment record (clinic supplies the notice text) | US-PAT-007 | Planned |
| §164.522 | Restrictions / confidential communications | Not in MVP (documented gap) | — | Gap |
| §164.524 | Right of access | Patient record view/print/export by authorized staff | US-RPT-005, US-VIS-006 | Planned |
| §164.526 | Amendment | Edit history and signed-note addendum | US-PAT-003, US-VIS-005 | Planned |
| §164.528 | Accounting of disclosures | Audit of export/print events supports building the accounting | US-AUD-004 | Planned (partial) |
| §164.530 | Administrative requirements (policies, training, complaints) | — | — | Org |

## 4. Breach Notification Rule (Subpart D, §164.400–414) and related laws
| Item | CMS support | Status |
|------|-------------|--------|
| Breach detection and assessment | Audit log, integrity verification, incident template | Planned |
| Notification timelines and recipients | Procedure template only; counsel decides | Org |
| Encryption as "secured PHI" safe harbor | PHI at rest encrypted (does not replace risk assessment) | Planned |
| HITECH Act | Awareness; breach rules and penalties | Org |
| 21st Century Cures Act (information blocking) | Record export available to authorized staff | Planned |
| 42 CFR Part 2 (SUD records) | Unsupported in MVP, flagged | Gap (G-33) |
| DEA 21 CFR Part 1311 (EPCS) | Unsupported; prescriptions printable only | Gap (G-33) |
| State law (retention, minors, stricter privacy) | Retention configurable (default 10 years); state unknown | Open (CQ-012) |
| ADA / Section 508 / WCAG 2.1 AA | axe and keyboard tests | Planned |

## 5. Known gaps and recommended next steps
1. No MFA in MVP (design is MFA-ready; NPRM proposes it).
2. Transmission security relies on loopback; any LAN use needs TLS and a new approval.
3. Accounting of disclosures is supported by audit data but has no dedicated report.
4. Restrictions/confidential-communications requests (§164.522) are not modelled.
5. Organizational controls (policies, training, BAAs, physical security) remain the clinic's responsibility.
6. **Obtain a legal/compliance review before any real PHI is used.**
