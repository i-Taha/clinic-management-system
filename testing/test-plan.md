# Test Plan - Clinic Management System

Owner: Tester agent (`.agents/skills/tester.md`) · Status: DRAFT for Gate 9 planning review · Version 0.1

## 1. Purpose and scope
Verify that every approved requirement (FR/NFR) works, is secure, accessible, performant on a modest machine, and meets the constitution and guardrails (G-01..G-25). Scope: modules M1-M10, one-click launcher, backup/restore, encryption at rest, audit integrity, local deployment. Out of scope (per master prompt): insurance claims, real payments, SMS/email, e-prescribing transmission, cloud, mobile.

## 2. References
`specs/constitution.md`, `specs/guardrails.md`, `specs/ba/id-registry.md`, `specs/ba/acceptance-criteria.md`, `specs/security-design.md`, `testing/test-strategy.md`, strategies for unit / integration / API / UI / security / performance, `testing/test-cases/*`, `testing/traceability-matrix.md`.

## 3. Test items and approach
| Level | Tool | Owner | When |
|-------|------|-------|------|
| Static (lint naming rules, types, dependency cycles, secret scan, `npm audit`) | ESLint, tsc, dependency-cruiser, gitleaks | Developer + Tester | Every commit / PR |
| Unit (business rules) | Vitest (TDD) | Developer | Every commit |
| Integration / DB / contract | Vitest + SQLite temp DB | Developer + Tester | Every PR |
| API | Supertest | Tester | Every PR |
| UI end-to-end | Playwright TypeScript, POM, data.json | Tester | Every PR (smoke) / nightly (full) |
| Accessibility | axe-core in Playwright | Tester | Every sprint |
| Security | Manual + automated (see security strategy) | Security Expert + Tester | Every sprint touching auth/PHI; release |
| Load / stress / soak | Apache JMeter, NBomber | Tester | Sprint 6 and before release |
| Deployment | Scripts + manual guide verification | Tester | Sprint 7 |

## 4. Entry and exit criteria
Entry (per story): story meets DoR; acceptance criteria approved; test cases written in `testing/test-cases/` before implementation (test-first).
Exit (per sprint): all P1 cases for sprint stories pass; no open Critical/High defects; traceability updated; execution report filled; regression suite green.
Release exit: all P1 and >= 95% of P2 pass; zero open Critical/High; performance and security gates met; compliance matrix reviewed.

## 5. Environments
| Env | Purpose | Notes |
|-----|---------|-------|
| `dev` | developer runs | local SQLite file in project data dir |
| `test` | automation | fresh DB per run from migrations + deterministic seed; short timeouts via env overrides (`lockoutMinutes`, `inactivityTimeoutMinutes` in data.json `environment`) |
| `local-prod-like` | demo + load tests | built UI, encrypted DB, synthetic data only |
Reference machine: Windows 10/11, 4 cores, 8 GB RAM, no GPU.

## 6. Test data
Single source `testing/automation/testdata/data.json`; synthetic only (G-01); relative dates; no hard-coded values in specs, page objects or helpers; schema-validated at load.

## 7. Defect management
Defects logged immediately in `bugs/bug-log.md` (`BUG-NNN`). Severity: Critical (data loss/security/PHI exposure/blocked core flow), High (major feature broken, no workaround), Medium (feature impaired with workaround), Low (cosmetic). Priority P1-P3. Lifecycle: New -> Open -> In-fix -> Fixed -> Verified -> Closed (or Won't fix with approval). Critical/High block release. Each fix gets a regression test case reference.

## 8. Roles
Tester writes cases, automation, executes, reports. Developer writes unit/integration tests. Security Expert reviews security cases and signs off. Reviewer verifies evidence independently. Project Manager tracks metrics in sprint reports.

## 9. Metrics
Pass rate, defect density, defects by severity/module, escaped defects, automation coverage (% of cases automated), requirement coverage (traceability), flaky test rate (< 2%), unit coverage (>= 80% on services), performance results vs budget.

## 10. Risks
| Risk | Mitigation |
|------|------------|
| Flaky UI tests | Web-first assertions, no fixed sleeps, isolated data, retries only in CI and tracked |
| Time-based rules (lockout, inactivity) slow to test | Test-env overrides in `data.json.environment`; clock injection in unit tests |
| Encrypted DB hinders inspection | Test hooks expose raw DB read-only for tamper/encryption tests |
| Load tools need Java/.NET installs | Step-by-step install in `docs/software-requirements.txt` and performance strategy |
| Acceptance criteria not yet final | Cases reference story IDs; reconcile at Gate 2 |

## 11. Schedule (aligned with sprints)
S0 framework skeleton (TS-007 in S1), S1 auth/audit suites, S2 patients/appointments, S3 clinical, S4 billing/inventory, S5 reports/settings/backup/encryption, S6 full regression + performance + security + a11y, S7 deployment verification and final report.

## 12. Deliverables
Test cases, automation code, `test-execution-report.md` per sprint, traceability matrix, performance reports, bug log, known issues file.
