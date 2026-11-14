# Non-Functional Requirements

Status: DRAFT v0.1 (pending Gate 2). Numeric targets repeat the approved performance budget (CQ-015) and are verified on the reference machine (4 cores, 8 GB RAM, no GPU).

| ID | Category | Requirement | Measure / target | Verification |
|----|----------|-------------|------------------|--------------|
| NFR-001 | Performance | Cold start from launcher click to login page visible | < 5 s on reference machine (4 cores, 8 GB) | Timed run in TC-DEP; JMeter/Playwright start check |
| NFR-002 | Performance | Idle memory of the application process | < 250 MB | Process RSS sampled after 5 min idle |
| NFR-003 | Performance | Memory under test load | < 500 MB | RSS sampled during JMeter/NBomber load |
| NFR-004 | Performance | Typical API response time | p95 < 300 ms | JMeter and NBomber reports |
| NFR-005 | Performance | Search, dashboard and report endpoints at 25 concurrent users | p95 < 500 ms | JMeter and NBomber scenarios |
| NFR-006 | Performance | Initial UI bundle size | < 300 KB gzipped; module chunks lazy-loaded | Build report check in CI |
| NFR-007 | Performance | Error rate under load | < 1 % | Load test report |
| NFR-008 | Reliability | 30-minute soak test | No upward memory trend; no errors from leaks | NBomber soak run with memory sampling |
| NFR-009 | Performance | Data volume | Up to 50,000 patients and 500,000 visit/invoice rows without exceeding NFR-004/005 | Seeded large dataset test |
| NFR-010 | Usability | Single-action start | One file starts everything; no extra terminals or services | TC-DEP manual and automated check |
| NFR-011 | Security | Network exposure | Server listens on 127.0.0.1 only; no external calls at runtime | Port/bind check and network capture in TC-SEC |
| NFR-012 | Security | Authentication and authorization | PBKDF2-HMAC-SHA256 (>= 600,000 iterations, per-user salt); server-side RBAC deny by default; lockout | Unit, API and security tests |
| NFR-013 | Security | Encryption at rest | PHI columns and backups AES-256-GCM; key outside repo; fail closed | Database file inspection test |
| NFR-014 | Security | Session management | HttpOnly, SameSite=Strict cookie; idle timeout default 15 min; CSRF protection | API and Playwright tests |
| NFR-015 | Compliance | Audit completeness and integrity | 100% of PHI/auth events audited; hash chain verifies | Audit coverage test matrix; integrity test |
| NFR-016 | Privacy | No sensitive data in logs or errors | Zero PHI, passwords or tokens in logs and user-visible errors | Log scan test in CI |
| NFR-017 | Accessibility | WCAG 2.1 AA | No critical/serious axe violations on key pages; keyboard operable | axe in Playwright; manual keyboard check |
| NFR-018 | Usability | Ease of use and visibility | Common tasks <= 3 clicks; body text >= 16 px; AA contrast; clear empty/loading/error states | Heuristic review and UI tests |
| NFR-019 | Usability | Animation | 150-250 ms ease transitions; honours prefers-reduced-motion; never blocks input | UI tests and design review |
| NFR-020 | Quality | Input validation | Every field validated on client and server with consistent messages; parameterized SQL only | API negative tests; static analysis |
| NFR-021 | Reliability | Module fault isolation | A failing module leaves all others responsive; error banner for that module only | TC-ISO fault-injection tests |
| NFR-022 | Reliability | Backup and restore | Backup in < 2 min for a 500 MB database; restore verified by checksum; tested in every release | Backup/restore test cases |
| NFR-023 | Maintainability | Code standards | One responsibility per file (<= ~300 lines), functions <= ~40 lines, naming rules lint-enforced, unit coverage >= 80% on services | Lint, coverage report, review |
| NFR-024 | Portability | Platform | Windows 10/11, Node.js LTS, Chrome and Edge (current versions) | Install guide run-through |
| NFR-025 | Availability | Offline operation | Fully functional with no internet connection | Run with network disabled |
| NFR-026 | Integrity | Data integrity | Foreign keys enforced; transactions with rollback; committed data survives crash (WAL) | Integration and crash-recovery tests |
| NFR-027 | Security | Dependency and code hygiene | npm audit shows no high/critical (or documented exception); secret scan clean; pinned lockfile | CI pipeline |
| NFR-028 | Traceability | Requirements traceability | Every FR links to story, AC, test case and result | Traceability matrix review |
| NFR-029 | Compatibility | Browser support | Latest Chrome and Edge | Playwright projects for both |
| NFR-030 | Privacy | Synthetic data only | No real PHI in repo, tests, demos or load tests | Data review and secret/PII scan |
