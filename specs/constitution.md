# PROJECT CONSTITUTION — Clinic Management System (CMS)

Version 0.1 DRAFT · 2026-11-14 · Gate 1 (Mandatory approval) · Authority: highest. All agents must read this before acting.
Any deviation needs a written justification and human approval (recorded in `planning/approval-log.md`).

## Article 1 — Objectives and scope
1.1 Deliver a secure, lightweight, modular Clinic Management System for one outpatient clinic, running locally on one Windows 10/11 machine (reference: 4 cores, 8 GB RAM), started with one action.
1.2 Scope: modules M1–M10 as listed in `specs/ba/id-registry.md`. Out of scope: insurance claims, real payments, SMS/email, patient portal, telemedicine, HL7/FHIR, e-prescribing transmission, cloud sync, multi-clinic, mobile apps, AI clinical decision-making.
1.3 Simulated functionality must be labelled "SIMULATED" in the UI and documents.

## Article 2 — Development principles
2.1 Specification first, code second (SDD). Approved specs are the single source of truth.
2.2 Work in small approved tasks; one task at a time; AI output is a proposal until independently reviewed.
2.3 Never invent business, clinical, or legal rules; ask or record a flagged assumption (≥ 80% confidence) in `specs/ba/assumptions-log.md`.
2.4 Keep the application runnable with one action throughout development.
2.5 Lightweight first: every dependency must be justified; prefer standard library and well-known packages.
2.6 Quality and security take priority over speed.

## Article 3 — Technology
3.1 Approved baseline (final at Gate 3 via ADRs): Node.js LTS, TypeScript (strict), Express, SQLite (`better-sqlite3`), Zod, React + Vite, plain CSS with tokens, Vitest, Supertest, Playwright (TypeScript), JMeter, NBomber, ESLint, Prettier, dependency-cruiser, Git/GitHub.
3.2 Single process; server binds `127.0.0.1` only; no Docker, cloud, or paid services.
3.3 Changes to the stack require an ADR and human approval.

## Article 4 — Architecture and modularity
4.1 Feature modules live in `src/modules/<name>/` with a public `index.ts`; other modules may import only that interface.
4.2 Cross-module data flows only via public services or typed domain events; no foreign table access.
4.3 The module loader isolates failures: a failing module degrades alone, others continue.
4.4 No circular dependencies (enforced in CI). Layering: route → service → repository.
4.5 Business rules live in the service layer only, not in routes or UI.
4.6 Each module owns its migrations; schema, ERD and data model remain synchronized.

## Article 5 — Coding standards and naming
| Element | Rule |
|---------|------|
| Variables, parameters, properties | camelCase |
| Functions and methods | **PascalCase** (human's explicit rule; overrides JS convention) |
| Classes, types, interfaces, React components | PascalCase |
| Global constants | UPPER_SNAKE_CASE |
| DB tables/columns | snake_case |
| Files | kebab-case, **one responsibility per file** |
5.1 Limits: ~300 lines/file, ~40 lines/function, complexity ≤ 10. 5.2 Strict TypeScript; no `any` without justification; no swallowed errors; no dead or commented-out code. 5.3 ESLint enforces naming; CI fails on violation. 5.4 Money in integer cents; timestamps ISO-8601 UTC; IDs UUID v4. 5.5 Comments explain why, not what.

## Article 6 — Folder structure
As defined in the master prompt Section 20 and `specs/architecture.md`. Documentation, tests, bugs and planning folders are first-class and version-controlled.

## Article 7 — Security
7.1 Passwords: PBKDF2-HMAC-SHA256, unique random 16-byte salt, ≥ 600,000 iterations (OWASP value to be re-verified at implementation), timing-safe comparison, never plaintext, never unsalted SHA-256. 7.2 Server-side RBAC, deny by default. 7.3 Validate all input (Zod), parameterized SQL only, output encoding, CSRF protection, security headers, login rate limiting, HttpOnly + SameSite=Strict cookies. 7.4 PHI encrypted at rest (AES-256-GCM); keys never in the repo. 7.5 No PHI, passwords, tokens or card data in logs/errors. 7.6 Secrets only in untracked config; secret scanning in pre-commit and CI. 7.7 Dependency audit; no unresolved high/critical findings without approved exception.

## Article 8 — Authentication and authorization
Unique user IDs, roles (Admin, Doctor, Nurse, Receptionist, BillingClerk, Pharmacist), permission matrix in `specs/security-design.md`, lockout, inactivity timeout (default 15 min), break-glass flow with mandatory reason and review. Demo credentials are LOCAL DEMO ONLY (`docs/credentials.md`); `forcePasswordChangeOnFirstLogin` must be `true` for any real use.

## Article 9 — Database principles
Normalized schema, FK enforcement on, CHECK constraints, indexes documented, migrations only (no manual schema edits), WAL mode, transactions for multi-step writes, soft-delete for clinical data, no hard delete of clinical records.

## Article 10 — API standards
REST under `/api/v1`, JSON envelope `{ success, data, error }`, correct HTTP codes, validation errors with field details, idempotency for payment/dispense operations, no stack traces to clients.

## Article 11 — Logging and error handling
Structured logs with correlation ID; levels; no PHI; user-friendly messages; central error handler; module boundary errors logged and surfaced per module.

## Article 12 — Testing
Unit tests for every service rule (≥ 80% coverage on services); API tests for every endpoint; Playwright (TypeScript, Page Object Model) for key journeys; **all test data from `testing/automation/testdata/data.json`**; JMeter and NBomber for load/stress; test cases documented separately in `testing/test-cases/`; every requirement traced to tests; no feature is done without acceptance checks.

## Article 13 — Code review
Independent reviewer required for every sprint deliverable; checklist covers constitution, naming, tests, security, compliance mapping, docs. No agent approves its own work.

## Article 14 — Documentation
Docs updated alongside code; install steps repeated in each relevant guide; no documentation without clear value.

## Article 15 — Performance and maintainability
Budget (approved baseline): cold start < 5 s; idle memory < 250 MB (< 500 MB under load); API p95 < 300 ms typical / < 500 ms search and reports at 25 concurrent users; UI bundle < 300 KB gzipped; error rate < 1% under load.

## Article 16 — Legal and compliance (USA healthcare)
16.1 The system is designed to **support** compliance with: HIPAA Privacy Rule (45 CFR Part 160 and Part 164 Subparts A, E), HIPAA Security Rule (Part 164 Subpart C), Breach Notification Rule (Subpart D), HITECH Act, 21st Century Cures Act information-blocking provisions, and awareness of 42 CFR Part 2, DEA 21 CFR Part 1311, applicable state law, ADA/Section 508/WCAG 2.1 AA.
16.2 Technical safeguards (§164.312) are mapped to features in `specs/compliance-matrix.md`.
16.3 Regulatory status (checked 2026-11-14): the January 2025 HHS Security Rule NPRM (mandatory MFA/encryption etc.) is a proposal with final action reportedly targeted around July 2027; the current rule remains enforceable. The design adopts the stricter direction where inexpensive; the status must be re-verified at implementation time.
16.4 State is unknown: retention is configurable, default 10 years after last encounter, until the human provides the state.
16.5 **Disclaimer:** software alone cannot make a clinic "HIPAA compliant". Compliance also requires organizational policies, workforce training, business associate agreements, physical safeguards, risk analysis and legal review. Documents must say "supports/maps to", never "guarantees". Legal review is recommended before any real PHI is used.
16.6 Synthetic data only; real PHI is prohibited in repository, tests, logs, screenshots, load tests and demos.

## Article 17 — Guardrails
`specs/guardrails.md` (G-01…G-25+) is part of this constitution and equally binding.

## Article 18 — Definition of Ready / Done
**Ready:** requirements understood; Given-When-Then criteria clear; dependencies identified; questions resolved; estimated; test scenarios identifiable; compliance impact noted.
**Done:** implemented; naming/lint pass; unit + API + Playwright tests pass; independent review done; security checks done; compliance mapping updated; audit events verified for PHI paths; acceptance criteria met; docs and traceability updated; no open critical/high defects; app still starts with one action.

## Article 19 — Agent conduct and approvals
19.1 Gates and rules per master prompt Section 11. Silence, a demo, or a completed task is not approval. 19.2 Coding begins only after the human writes "I approve start of implementation." 19.3 No GitHub push, cloud deployment or paid service without explicit approval. 19.4 Report actual results only. 19.5 Ask questions only when blocked or when a decision is the human's. 19.6 Update `planning/project-state.md` after every meaningful activity; recover context from it at session start.

## Article 20 — Amendments
Amend only via change request → impact analysis → human approval → version bump → change log entry.
