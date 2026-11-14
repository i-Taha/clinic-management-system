# Security Test Strategy

Owner: Security Expert (`.agents/skills/security-expert.md`) with Tester. Basis: OWASP ASVS Level 2 (target), OWASP Top 10, HIPAA Security Rule technical safeguards (45 CFR 164.312), NIST SP 800-66 Rev. 2, NIST SP 800-63B. Synthetic data only (G-01).

## 1. Test areas
| Area | Checks | Cases |
|------|--------|-------|
| Authentication | Lockout, rate limit, generic errors, session fixation, logout invalidation, password policy and hash format | US-AUT-001/004/005, TC-SEC |
| Authorization | Role x endpoint matrix, deny-by-default, IDOR, forced browsing, break-glass limits | US-AUT-002/006, TC-SEC IDOR + deny-by-default |
| Input handling | SQLi, XSS (stored/reflected), CSV formula injection, oversized/invalid bodies, unknown fields | TC-SEC, US-PAT-002, US-RPT-005 |
| Session/CSRF | HttpOnly/SameSite cookies, CSRF token, inactivity logout | TC-SEC |
| Transport/binding | Listens only on 127.0.0.1; security headers (CSP, nosniff, frame-ancestors); CORS same-origin | TC-SEC |
| Data protection | PHI ciphertext at rest, backup encryption, key handling, masking in UI and logs | US-SET-003/004/005, US-PAT-008 |
| Audit | Every PHI read/write/export audited; no secrets in audit; immutability; hash chain integrity | US-AUD-001/003 |
| Error/logging | No stack traces, SQL, PHI, tokens in responses/logs | TC-SEC |
| Supply chain | `npm audit` (no high/critical), pinned lockfile, license check, secret scan (gitleaks) | TC-SEC, TS-005 |
| Configuration | No default secrets committed; `.env.example` only; force-password-change flag behaves | TC-SEC |

## 2. Method
Automated (Supertest/Playwright) for repeatable checks; manual exploratory session per release with a checklist; static analysis (`eslint-plugin-security`); dependency scan; optional OWASP ZAP baseline scan against `127.0.0.1` (Docker not required; ZAP desktop optional).

## 3. HIPAA safeguard verification matrix
| 164.312 control | Verification |
|-----------------|--------------|
| (a)(2)(i) Unique user ID | Duplicate username rejected; no shared accounts |
| (a)(2)(ii) Emergency access | Break-glass cases |
| (a)(2)(iii) Automatic logoff | Inactivity logout case |
| (a)(2)(iv) Encryption/decryption | PHI ciphertext case; backup case |
| (b) Audit controls | Audit event cases |
| (c) Integrity | Hash-chain, signed notes immutable, GCM tamper |
| (d) Person/entity authentication | Login, lockout, password cases |
| (e) Transmission security | Localhost binding; TLS required if ever exposed (documented, not testable in MVP) |

## 4. Severity and gating
Any finding that exposes PHI, bypasses authorization or breaks audit integrity is **Critical** and blocks release. High findings block release unless the human approves a documented exception (G-xx process).

## 5. Reporting
Findings in `bugs/bug-log.md` with tag `security`; summary in `test-execution-report.md`; Security Expert sign-off recorded in `planning/approval-log.md` (Gate 9).
