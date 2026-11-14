# Threat Model (STRIDE)

Status: DRAFT v0.1 · Gate 5 · Owner: Security Expert · Related: `security-design.md`, `guardrails.md`, `ba/non-functional-requirements.md`.
Method: STRIDE per trust boundary (security-design §2). Scope: single Windows host, loopback-only HTTP, SQLite, local files. Likelihood/Impact: L/M/H. Residual = after planned mitigations.

## 1. Assets
A1 PHI (patient records, notes, prescriptions, labs) · A2 credentials/password hashes · A3 encryption keys · A4 audit log · A5 financial records · A6 backups · A7 application availability.

## 2. Trust boundaries and actors
Browser ↔ loopback HTTP (untrusted input; other local OS users/processes can reach the port) · App ↔ file system · Launcher ↔ OS. Actors: authorized staff (curious or negligent), malicious insider, other local OS user, malware on the host, person with physical access, remote attacker (only if the port were ever exposed — prevented by binding).

## 3. STRIDE analysis
| ID | Category | Threat | Asset | L | I | Mitigation (planned) | Guardrail / NFR | Residual |
|----|----------|--------|-------|---|---|----------------------|-----------------|----------|
| T-01 | Spoofing | Stolen/guessed password used to log in | A1,A2 | M | H | PBKDF2-SHA256 hashing, 12+ char policy, lockout after 5 tries, rate limit, generic error, MFA-ready hook | G-17, G-30, NFR-012 | Low–Med (no MFA in MVP) |
| T-02 | Spoofing | Session cookie theft/fixation | A1 | L | H | HttpOnly+SameSite=Strict cookie, new session on login, token hash stored, idle/absolute expiry | NFR-014 | Low |
| T-03 | Spoofing | Another local OS user opens the port | A1 | M | H | Authentication always required; no trusted-localhost; Origin/Host check | G-13, G-16 | Low |
| T-04 | Spoofing | DNS rebinding from a malicious website | A1 | L | H | Host/Origin allow-list, SameSite, CSRF token | NFR-014 | Low |
| T-05 | Tampering | SQL injection | A1,A5 | L | H | Parameterized statements only, Zod validation, lint ban on string SQL | NFR-020 | Low |
| T-06 | Tampering | Modify signed clinical note | A1 | M | H | DB triggers + service guard, content MAC, addendum-only | G-08 | Low |
| T-07 | Tampering | Alter or delete audit rows | A4 | M | H | Append-only triggers, HMAC hash chain, head hash anchored at backup, integrity verification | G-35, NFR-015 | Med (key+DB holder can rewrite; detected via anchoring) |
| T-08 | Tampering | Tampering with backups or restoring a modified file | A6 | L | H | AES-GCM authenticated encryption, checksum, integrity + audit-chain check on restore | G-05 | Low |
| T-09 | Tampering | CSRF forcing state change | A1,A5 | M | M | Synchronizer token + SameSite + Origin check | NFR-014 | Low |
| T-10 | Repudiation | User denies an action on PHI | A4 | M | M | Unique users, every PHI action audited with user/time, no shared accounts | G-14, NFR-015 | Low |
| T-11 | Repudiation | Break-glass misuse | A1 | M | H | Mandatory reason, time-boxed, flagged and reviewed | G-15 | Med (organizational review needed) |
| T-12 | Info disclosure | DB file copied from disk | A1 | M | H | AES-256-GCM on PHI columns, key DPAPI-wrapped, host disk encryption recommended | G-02, NFR-013 | Low–Med |
| T-13 | Info disclosure | PHI in logs or error messages | A1 | M | M | Redaction filter, canary tests, generic client errors | G-06, NFR-016 | Low |
| T-14 | Info disclosure | Over-broad access by role | A1 | M | M | Minimum-necessary permission matrix, masking in DTO mapper | G-03, G-32 | Low |
| T-15 | Info disclosure | XSS exposing session/PHI | A1 | L | H | React output encoding, strict CSP, no inline script, no dangerouslySetInnerHTML | NFR-020 | Low |
| T-16 | Info disclosure | Export/print leaks PHI | A1 | M | M | Permission + reason + audit, minimized fields | G-04 | Low–Med (paper handling is organizational) |
| T-17 | Info disclosure | Real PHI used in dev/test | A1 | M | H | Synthetic data only, PII scan | G-01, NFR-030 | Low |
| T-18 | Info disclosure | Card data entered in free text | A5 | L | H | Simulated terminal, Luhn/PAN scan rejects, no card columns | G-34 | Low |
| T-19 | DoS | Login or API flood making the app unusable | A7 | L | M | Rate limits, body limit, busy_timeout, bounded queries | NFR-007 | Low |
| T-20 | DoS | One failing module takes down the app | A7 | M | H | Module fault boundaries, circuit breaker, per-module error boundary | G-26, NFR-021 | Low |
| T-21 | DoS | DB corruption/disk failure | A1,A7 | L | H | WAL, integrity check at start, encrypted backups, restore drill | NFR-022, NFR-026 | Med (user must keep backups) |
| T-22 | DoS | Encryption key lost | A1,A3 | L | H | Fail closed; recovery key procedure; backup passphrase; documentation | G-05 | Med (human custody) |
| T-23 | Elevation | Missing authorization on an endpoint | A1 | M | H | Deny-by-default, startup self-check that every route declares a permission, data-driven RBAC tests | G-13 | Low |
| T-24 | Elevation | Admin accesses clinical content | A1 | L | M | Admin has no clinical permissions | G-32 | Low |
| T-25 | Elevation | Refund approved by requester | A5 | L | M | Approver ≠ requester rule | BR-BIL | Low |
| T-26 | Supply chain | Malicious or vulnerable dependency | all | M | H | Minimal deps, lockfile, npm audit gate, `--ignore-scripts` allow-list, secret scan | G-18, G-19, NFR-027 | Low–Med |
| T-27 | Supply chain | Secrets committed to GitHub | A2,A3 | M | H | `.gitignore`, gitleaks pre-commit and CI, private repo | G-19 | Low |
| T-28 | Clinical safety | Wrong advice trusted (allergy/duplicate warning) | A1 | M | H | Warnings advisory only, clinician decision recorded, no invented clinical data | G-09, G-12 | Med (clinical judgement) |
| T-29 | Integrity | Dispensing expired or unavailable stock | A1 | M | H | DB trigger + service block | G-10 | Low |
| T-30 | Integrity | AI-generated invented clinical/legal content | A1 | M | H | Cited sources only, human approval, reviewer checklist | G-12 | Med |

## 4. Out-of-model risks (organizational, outside software)
Workforce training and sanctions, physical security of the machine, host disk encryption, BAA with vendors, paper-printout handling, off-site backup copies, legal review. Documented in `compliance-matrix.md` and `docs/risk-analysis-template.md`.

## 5. Review and maintenance
Re-run this model when: a new module or integration is added, the port binding or hosting changes, MFA or networking is introduced, or the HIPAA Security Rule changes. Security Expert signs off each sprint touching auth/PHI and at release.
