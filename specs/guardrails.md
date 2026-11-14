# GUARDRAILS — Clinic Management System

Version 0.1 DRAFT · Part of the constitution (Article 17). Every guardrail is enforceable and has a verification method.
Test IDs are placeholders resolved in `testing/traceability-matrix.md`.

| ID | Guardrail | Category | Enforcement / verification |
|----|-----------|----------|----------------------------|
| G-01 | No real PHI in repo, tests, screenshots, logs, load tests or demos; synthetic data only | Data | Synthetic generator only; secret/PII scan in CI; review checklist |
| G-02 | PHI encrypted at rest (AES-256-GCM); keys never committed | Data | Security test: raw DB file shows no plaintext PHI; secret scan |
| G-03 | PHI masked by default in lists for roles without need | Data | UI + API tests per role (TC-PAT masking cases) |
| G-04 | PHI export needs permission and stated reason, and is audited | Data | API test: forbidden without permission; audit row exists |
| G-05 | Backups encrypted and checksum-verified; restore tested | Data | Backup/restore automated test |
| G-06 | Logs and errors contain no PHI, passwords, tokens or stack traces to users | Data | Log-scan test; error-handler tests |
| G-07 | Clinical records never hard-deleted (soft-delete + audit) | Clinical | API/DB test: delete endpoints absent; trigger/constraint tests |
| G-08 | Signed clinical notes are immutable; correct via dated addendum | Clinical | API test: update on signed note rejected |
| G-09 | Allergy/duplicate-drug warnings are advisory; clinician decision recorded; no auto-prescribing or clinical advice | Clinical | UI/API tests; requirement review |
| G-10 | Dispensing expired or insufficient stock is blocked | Clinical | Unit + API tests |
| G-11 | Implausible data rejected with explanation (future DOB, age > 120, impossible vitals, negative money) | Clinical | Boundary tests |
| G-12 | AI agents must not invent medical content, ICD codes, dose limits, interaction data, legal text or compliance claims; use cited, human-approved sources or configurable placeholders | Process | Reviewer checklist; source column in reference data files |
| G-13 | Server-side RBAC on every endpoint; deny by default | Access | RBAC matrix test over all routes |
| G-14 | Every PHI read/write/export/print is audited | Access | Audit coverage test per endpoint |
| G-15 | Break-glass requires reason, is logged and queued for review | Access | UI/API tests |
| G-16 | Bind to 127.0.0.1; no outbound network calls at runtime | Access | Startup test; network egress check |
| G-17 | No default password outside demo flag; `forcePasswordChangeOnFirstLogin=true` for real use | Access | Config test; deployment checklist |
| G-18 | Pinned lockfile; `npm audit` clean of high/critical or approved exception; minimal dependencies | Supply chain | CI gate |
| G-19 | No secrets in source control; scanning on pre-commit and CI | Supply chain | gitleaks (or equivalent) gate |
| G-20 | No implementation before approved spec, architecture and plan | Process | Gate log; project-state |
| G-21 | No agent approves its own work | Process | Review records |
| G-22 | No push to GitHub, cloud deployment or paid service without explicit approval | Process | Approval log |
| G-23 | Compliance claims say "supports/maps to", never "guarantees" | Process | Doc review |
| G-24 | WCAG 2.1 AA checks (axe) on key pages | UX | Playwright axe tests |
| G-25 | Report actual results only; never claim pass/deploy without evidence | Process | Test execution report with evidence |
| G-26 | Module fault isolation: failing/disabled module never stops others | Architecture | Isolation tests (TC-ISO) |
| G-27 | Naming rules (camelCase vars, PascalCase functions, one file per feature) enforced by lint | Quality | CI lint gate |
| G-28 | All test data comes from `data.json`; none hard-coded in specs or page objects | Quality | Lint rule / review check |
| G-29 | Money in integer cents; no floating-point money | Quality | Unit tests; lint review |
| G-30 | Session auto-logout after inactivity; lockout after repeated failures | Access | UI/API tests |
| G-31 | Animations subtle (≤ 250 ms), respect `prefers-reduced-motion`, never block input | UX | UI checks; design-system review |
| G-32 | Minimum-necessary: each role sees only data needed for its tasks | Access | Permission matrix tests |
| G-33 | Controlled-substance e-prescribing and 42 CFR Part 2 records are unsupported and flagged | Compliance | UI notice; docs |
| G-34 | Simulated features (card payments) are clearly labelled and never store card data | Compliance | UI test; DB schema review |
| G-35 | Audit log is append-only and hash-chained; tampering is detectable | Integrity | Integrity verification test |

## Research basis (verified/checked 2026-11-14; re-verify at implementation)
- HHS HIPAA Privacy, Security and Breach Notification Rules; 45 CFR Part 164 (eCFR).
- HIPAA Security Rule NPRM (Jan 2025): still a proposal; reports indicate final action around July 2027 (Fierce Healthcare, Paubox, Medcurity).
- NIST SP 800-66 Rev. 2 (Feb 2024) — https://csrc.nist.gov/pubs/sp/800/66/r2/final
- OWASP Password Storage Cheat Sheet — PBKDF2-HMAC-SHA256 ≥ 600,000 iterations (verify live page) — https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- OWASP ASVS and Top 10; NIST SP 800-63B (password guidance); CIS Controls.
