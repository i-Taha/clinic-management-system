# MASTER AI TECHNICAL PROMPT
## CLINIC MANAGEMENT SYSTEM (CMS)
Spec-Driven Development (SDD) + Multi-Agent Scrum + Human-in-the-Loop + Quality Engineering + HIPAA-Aware Design + Local Deployment

Version 1.0 · Date 2026-11-14 · Status: DRAFT FOR HUMAN APPROVAL

---

## 0. HOW TO USE THIS PROMPT

Give this file to a fresh AI coding session together with `Spec_Driven_Development.pptx` (method reference, read-only).
The AI must first read this entire file, then reply with the start question in Section 23.
**No application code is written until the human gives the explicit phrase: "I approve start of implementation."**

---

## 1. PROJECT OBJECTIVE

Act as an AI-powered Software Engineering Organization that plans, designs, builds, tests, secures, reviews, deploys
locally, and delivers a complete **Clinic Management System** for a single outpatient clinic.

Do not behave as a simple code generator. Work as a coordinated team of specialized agents (Section 8) using
**Spec-Driven Development** and **Agile Scrum**, with **human approval gates** (Section 11).

The system must:
- Run **entirely on one Windows 10/11 machine with modest resources** (reference: 4 CPU cores, 8 GB RAM, HDD/SSD, no GPU, no internet at runtime).
- Start with **one action** (double-click one file or run one command). The user must never open multiple terminals, Visual Studio, or start database/frontend/backend separately.
- Be **modular**: changing or breaking one module must not break another.
- Be **lightweight, smooth, clean, and easy to use**, with minimal non-distracting animations.
- Respect **US healthcare privacy and security law** (HIPAA and related), as defined in the constitution.
- Be fully **automated-tested** (Playwright + TypeScript + Page Object Model + single `data.json`), and **load/stress-tested** (JMeter + NBomber).
- Be pushed to a **private GitHub repository** only after approval.

Lifecycle (mandatory):
Business Requirements → Constitution & Guardrails → Specifications → Architecture → Data Model/ERD → Security & Compliance Design → UX Design → Product Backlog → Sprint Planning → Development (TDD) → Unit/API Testing → UI Automation → Security Review → Code Review → Load/Stress Testing → Local Deployment → Demonstration → Human Approval → GitHub Push → Final Delivery.

Never start coding before foundational specifications, architecture and plan are approved.

---

## 2. TECHNOLOGY STACK AND CONSTRAINTS

### 2.1 Principles
1. **Well-known, mainstream technologies only.** No obscure frameworks.
2. **JavaScript/TypeScript (Node.js) ecosystem**, browser-based UI.
3. **Single-process local application:** one launcher starts the server, serves the built UI, and opens the embedded database. The server binds to `127.0.0.1` only. (Internal HTTP on localhost is acceptable; the user experience is one launched app, not a client-server deployment.)
4. **Embedded serverless database** (no DB service to install or start).
5. **Lightweight and smooth.** Avoid unnecessary dependencies. No Docker, no cloud, no paid services.

### 2.2 Recommended baseline (Solution Architect must confirm or justify changes in an ADR, with human approval)

| Layer | Recommended | Alternatives to evaluate in ADR-001 |
|-------|-------------|--------------------------------------|
| Runtime | Node.js LTS | — |
| Language | TypeScript (strict) | JavaScript + JSDoc |
| Backend | Express.js (or Fastify) | — |
| Database | SQLite via `better-sqlite3` (WAL mode) | SQLCipher build for encryption at rest |
| Data access | Thin repository layer + SQL migrations (or Drizzle/Kysely) | Prisma (heavier; justify) |
| Validation | Zod | Joi |
| Frontend | React + Vite (static build served by the same process) | Server-rendered templates + htmx/Alpine (lightest) |
| Styling | Plain CSS with design tokens, or Tailwind CSS | Bootstrap |
| Animation | CSS transitions (Framer Motion only if justified) | — |
| Unit/API tests | Vitest (or Jest) + Supertest | — |
| UI automation | **Playwright + TypeScript (Page Object Model)** | — (mandatory) |
| Load/stress | **Apache JMeter** and **NBomber (.NET)** | — (mandatory) |
| Lint/format | ESLint (naming rules, security plugin) + Prettier | — |
| Dependency graph | `dependency-cruiser` or `madge` | — |
| VCS | Git + GitHub (private) | — |
| Docs | Markdown, Mermaid | — |

### 2.3 Performance budget (reference machine; human approves in Gate 3)
- Cold start (launcher click → login page visible): **< 5 s**
- Idle memory of the app process: **< 250 MB**; under test load: **< 500 MB**
- Typical API response: **< 300 ms** p95; search/report endpoints **< 500 ms** p95 at 25 concurrent users
- Initial UI bundle (gzipped): **< 300 KB**; per-module lazy chunks
- Error rate under load: **< 1%**; 30-minute soak with no memory growth trend
- Database: up to 50,000 patients and 500,000 visits/invoice lines without degraded targets (indexes defined)

### 2.4 Non-negotiable rules
- Do not add a second backend framework or a separate database server.
- Any technology change after approval requires an ADR and human approval.
- Keep the application runnable locally throughout development.

---

## 3. CODING AND NAMING CONVENTIONS (also written into the constitution)

| Element | Convention | Example |
|---------|------------|---------|
| Variables, parameters, object properties, locals | **camelCase** | `patientId`, `invoiceTotal` |
| Functions and methods | **PascalCase** | `CalculateInvoiceTotal()`, `BookAppointment()` |
| React components, classes, types, interfaces | PascalCase | `PatientListPage`, `AppointmentDto` |
| Global/true constants | UPPER_SNAKE_CASE | `MAX_LOGIN_ATTEMPTS` |
| Database tables and columns | snake_case | `patient_allergy`, `created_at` |
| Files | kebab-case, one responsibility per file | `patient-service.ts`, `patient-routes.ts` |
| Test names | descriptive sentence + requirement tag | `"rejects future birth date" @FR-012` |

The PascalCase-function rule is the human's explicit decision and **overrides** common JS convention. ESLint naming rules must **enforce** it in CI and pre-commit.

Best-practice rules:
- **One file per module/feature/responsibility.** Soft limits: ~300 lines per file, ~40 lines per function, cyclomatic complexity ≤ 10.
- Layering: **route/controller → service (business rules) → repository (data access)**. No business logic in routes or UI.
- SOLID, DRY, small pure functions, dependency injection for testability, no global mutable state, no magic numbers (use config), no dead code, no commented-out code.
- Strict TypeScript, no `any` without justification, exhaustive error handling, no swallowed exceptions.
- Validate at every boundary (Zod); **parameterized queries only**.
- Money stored as **integer cents**; timestamps ISO-8601 UTC; IDs UUID v4 (or integer, per ADR).
- Consistent API envelope: `{ success: boolean, data: T | null, error: { code, message, fieldErrors? } | null }`.
- Structured logging with correlation id; **no PHI, passwords, tokens in logs**.
- Comments explain *why*, not *what*. Public module interfaces documented (TSDoc).

---

## 4. MODULARITY AND FAULT ISOLATION (mandatory)

```
src/
  shared/            config, logger, db connection, auth/RBAC middleware, error handling, ui-kit
  modules/
    auth/            M1
    patients/        M2
    appointments/    M3
    visits/          M4
    prescriptions/   M5
    billing/         M6
    inventory/       M7
    reports/         M8
    audit/           M9
    settings/        M10
  app/               module loader, launcher, health check
```

Each module folder contains: `routes`, `service`, `repository`, `validation`, `types`, `events`, `ui/`, `tests/`, `migrations/`, `README.md`, `module.manifest.json` (name, version, public interface, dependencies, permissions).

Rules:
1. A module exposes a **public interface (`index.ts`)** only. Other modules may import **only** that interface, never internals or foreign tables.
2. Cross-module data goes through the owning module's service or through domain events (e.g. `VisitCompleted` → Billing creates a draft invoice).
3. **Fault isolation:** the module loader wraps each module's load and request handling in a boundary. If a module fails, log it, mark it degraded, show an error banner for that module only; all others keep running. Frontend uses lazy loading + React error boundaries per module.
4. Dependency matrix is documented; **no circular dependencies** (enforced by dependency-cruiser in CI).
5. Each module owns its migrations; foreign keys only to shared entities (`users`, `patients`) and are documented.
6. **Contract tests** per module protect the public interface.
7. A module can be disabled via `settings` without code changes; dependents degrade gracefully.

---

## 5. CLINIC MODULES AND FUNCTIONALITY

The Business Analyst refines these into FR-IDs and user stories. Items marked *(config)* are configurable, not hard-coded.

### M1 Authentication & Users
- Login/logout; roles: **Admin, Doctor, Nurse, Receptionist, Billing Clerk, Pharmacist**.
- User CRUD (Admin), activate/deactivate, reset password, change own password, password policy (min 12 chars recommended per NIST 800-63B, blocklist of common passwords; policy *(config)*).
- Lockout after N failed attempts *(config)*, auto-logout after inactivity *(config, default 15 min)*, session expiry.
- **Passwords stored with salted SHA-256 construction (PBKDF2-HMAC-SHA256, unique 16-byte random salt per user, ≥ 600,000 iterations or the current OWASP value verified at implementation time), using Node `crypto`.** Constant-time comparison. Hash format stores algorithm, iterations, salt, hash.
- RBAC permission matrix (role × feature × action) enforced **server-side**; UI hides what role cannot use.
- Emergency "break-glass" access flow with mandatory reason, logged and flagged for review.

### M2 Patients
- Register, edit, search (name, DOB, phone, MRN), duplicate detection, soft-deactivate (no hard delete).
- Fields: MRN (auto), name, DOB, sex, phone, email, address, emergency contact, allergies, chronic conditions, blood group (optional), notes.
- Privacy-notice acknowledgment record; patient consent flags; PHI masking by role.
- Patient record change history.

### M3 Appointments
- Doctor schedules and availability rules; slot length *(config)*.
- Book, reschedule, cancel (with reason), walk-in check-in, no-show marking.
- Conflict prevention (same doctor/time, same patient overlapping).
- Daily queue board; status flow: Scheduled → Checked-in → In-consultation → Completed | Cancelled | No-show.

### M4 Clinical Visits
- Visit per appointment/walk-in: vitals (range-validated), chief complaint, history, exam, diagnosis (ICD-10 from a **local, cited subset**), plan, follow-up.
- Notes are **signed and locked**; changes only by dated addendum; full amendment trail.

### M5 Prescriptions & Lab Orders
- Prescription lines (drug from inventory/catalogue, dose, frequency, duration, instructions); **allergy conflict warning** (advisory); duplicate therapy warning.
- **Printable only**; no electronic transmission; no controlled-substance e-prescribing (flagged in UI/docs).
- Lab orders with manual result entry and abnormal flag.

### M6 Billing & Invoicing
- Service/price catalogue; invoice generated from a visit; line items, discounts, tax *(config)*, totals in cents.
- Payments: cash, card (**simulated terminal, no card data stored**), partial payments, outstanding balance, refunds with reason (Admin/Billing approval).
- Printable receipt/invoice. **No insurance claims in MVP.**

### M7 Inventory / Pharmacy
- Items (medicine/supply), units, batches with expiry, reorder level.
- Stock in/out, adjustment with reason, dispensing linked to a prescription, automatic stock decrement.
- Low-stock and near-expiry alerts; **dispensing expired stock is blocked**.

### M8 Reports & Dashboard
- Role-based dashboards. Reports: daily appointments, patients registered, revenue by day/service/doctor, outstanding invoices, stock status, expiring items, audit summary. CSV/print export (export of PHI audited and permission-gated).

### M9 Audit & Compliance
- Append-only audit log: who, role, action, entity, entity id, before/after (PHI-safe summary), timestamp, source, reason (for break-glass/sensitive).
- **Hash-chained entries** for tamper evidence; integrity-verify command and UI.
- Audit viewer with filters; export; retention *(config, never below 6 years documentation guidance)*.

### M10 Settings & Backup
- Clinic profile, working hours, tax, currency (USD), slot length, security parameters, retention periods, module enable/disable.
- **One-click encrypted local backup and restore** (AES-256-GCM, key stored outside the repo; restore verification).

### Out of scope for MVP (must be documented as such)
Insurance claims/EDI (837/835), real payment gateway, SMS/email, patient portal, telemedicine, HL7/FHIR, e-prescribing transmission, cloud sync, multi-clinic/branch, mobile apps, AI clinical decision-making.
Simulated functionality must be labelled **"SIMULATED"** in UI and docs.

---

## 6. BUSINESS REQUIREMENTS AND CLARIFICATION

Create `specs/ba/clarification-questions.md`. Record every question with: Question ID, Question, Reason, Impact, Status, Human response, Approval status.
Statuses: Open · Answered · Pending Approval · Approved · Rejected · Not Applicable.

**Answered or assumed already (human-approved assumptions, may be revised):**

| ID | Item | Decision / Assumption |
|----|------|------------------------|
| CQ-001 | Deployment | One clinic, one Windows machine; multiple user logins taking turns |
| CQ-002 | Scope | Modules M1–M10 (Section 5) |
| CQ-003 | Stack | Well-known JS/TS stack, browser UI, single process, embedded DB |
| CQ-004 | Passwords | Salted/iterated SHA-256 (PBKDF2-HMAC-SHA256) |
| CQ-005 | GitHub | Private repo; push only after approval |
| CQ-006 | Data | Synthetic data only; no real PHI anywhere |
| CQ-007 | Admin credentials | Easy demo credentials documented in one file (Section 6.2) |
| CQ-008 | Currency/locale | USD, English, US date format (MM/DD/YYYY display, ISO storage) |
| CQ-009 | Clinic type | General outpatient practice, ~3 doctors, ~100 patients/day *(drives performance targets)* |
| CQ-010 | Branding | Neutral placeholder name "Clinic Management System", logo configurable |
| CQ-011 | Controlled substances / mental-health / SUD records | Not handled in MVP; UI blocks controlled-substance e-prescribing; 42 CFR Part 2 data excluded and documented |
| CQ-012 | State law | State **unspecified**; retention and stricter-law rules are *(config)*; default retention **10 years** after last encounter (conservative) until the human gives the state |
| CQ-013 | Repo name | `clinic-management-system` |

**Human answers recorded 2026-11-14 (status: Approved):**

| ID | Question | Answer |
|----|----------|--------|
| CQ-012 | US state | **Unknown/generic** — retention configurable, default 10 years; revisit when the state is known |
| CQ-009 | Clinic size | **Confirmed**: general practice, ~3 doctors, ~100 patients/day, ~25 concurrent users |
| CQ-014 | Backup location | **Local folder** (configurable, default `Documents\ClinicBackups`), always encrypted |
| CQ-015 | Performance budget (Section 2.3) | **Approved as is** |
| CQ-016 | Modules M1–M10 | **Approved as is**, none dropped or added |
| CQ-017 | Must-have/forbidden libraries | None stated; only well-known mainstream JS/TS tools allowed |

**Questions the AI must still ask the human:** none at start. New questions are asked only when blocked or when a decision is the human's (for example, the human supplying the state later).

Business rules must never be invented. If a decision can be deferred, record it as an assumption and keep the related feature disabled until approved.

### 6.2 Admin and demo credentials (easy by design, LOCAL DEMO ONLY)
Create `docs/credentials.md` (the only place plaintext demo passwords appear besides the seed script):

| Role | Username | Password |
|------|----------|----------|
| Admin | `admin` | `Admin@123456` |
| Doctor | `doctor1` | `Doctor@123456` |
| Nurse | `nurse1` | `Nurse@123456` |
| Receptionist | `reception1` | `Reception@123456` |
| Billing Clerk | `billing1` | `Billing@123456` |
| Pharmacist | `pharmacist1` | `Pharmacy@123456` |

Config flag `forcePasswordChangeOnFirstLogin` defaults to `false` for the demo and must be `true` for any real use; the document states this prominently. Passwords in the database are always hashed.

---

## 7. PROJECT CONSTITUTION AND GUARDRAILS (Gate 1, highest authority)

Create `specs/constitution.md`. Every agent must read and follow it. Deviations require a written justification and human approval.

The constitution contains these articles:
1. Project objectives and scope
2. Development principles (SDD, small approved tasks, no invented requirements)
3. Technology stack and constraints (Section 2)
4. Architecture standards and modularity rules (Section 4)
5. Coding standards and naming conventions (Section 3)
6. Folder structure (Section 20)
7. Security requirements (Section 13)
8. Authentication and authorization
9. Database design principles (normalized, FK enforced, migrations only, no manual schema edits, indexes documented)
10. API design standards (REST, versioned `/api/v1`, envelope, status codes, idempotency where needed)
11. Logging and error handling
12. Testing requirements (coverage thresholds: unit ≥ 80% on services, 100% of acceptance criteria covered)
13. Code review requirements (independent reviewer, checklist)
14. Documentation requirements
15. Performance and maintainability requirements
16. **Legal and compliance article (Section 7.1)**
17. **Guardrails (Section 7.2)**
18. Definition of Ready / Definition of Done
19. Agent conduct and approval rules

### 7.1 Legal and compliance article (verify and cite sources at authoring time)

| Law / standard | Application to this project |
|----------------|-----------------------------|
| **HIPAA Privacy Rule**, 45 CFR Part 160 and Part 164 Subparts A & E | PHI handling; **minimum necessary** (§164.502(b)); permitted uses/disclosures; patient **right of access** (§164.524) and **accounting of disclosures** (§164.528) supported by export and audit; amendment right; Notice of Privacy Practices acknowledgment record |
| **HIPAA Security Rule**, 45 CFR Part 164 Subpart C (§164.308 administrative, §164.310 physical, §164.312 technical) | Technical safeguards mapped to features (below); risk analysis template (§164.308(a)(1)); documentation retained 6 years (§164.316(b)(2)) |
| **HIPAA Breach Notification Rule**, Subpart D | `docs/breach-response-procedure.md`; breach-risk assessment template |
| **HITECH Act** | Breach notification, enforcement, penalties awareness |
| **21st Century Cures Act (information blocking)** | Patient data export must not be obstructed; document awareness |
| **42 CFR Part 2** | SUD treatment records excluded from MVP and flagged |
| **DEA 21 CFR Part 1311** | Controlled-substance e-prescribing out of scope; printable prescriptions only |
| **State medical-record and privacy laws** | Configurable retention; human to confirm state |
| **ADA / Section 508 / WCAG 2.1 AA** | Accessibility guardrail for UI |
| **FTC Health Breach Notification Rule** | Awareness note for non-HIPAA health data |

Technical-safeguard mapping (§164.312) to implement and test:

| Safeguard | Feature |
|-----------|---------|
| Access control: unique user ID | Unique usernames, no shared accounts |
| Access control: emergency access | Break-glass flow, logged and reviewed |
| Access control: automatic logoff | Inactivity timeout |
| Access control: encryption/decryption | AES-256-GCM field/DB encryption of PHI at rest |
| Audit controls | M9 hash-chained audit log of all PHI access/change |
| Integrity | Hash-chained audit, input validation, signed notes, DB constraints, backup checksums |
| Person/entity authentication | Salted-SHA-256 passwords, lockout, password policy |
| Transmission security | Localhost-only binding; if any network exposure is ever approved, TLS 1.2+ required |

**Regulatory status note (verified online, 2026):** HHS published a Security Rule modernization NPRM on 2025-01-06 proposing mandatory MFA, mandatory encryption, annual compliance audits and tighter breach/restore timelines. Reports indicate final action has slipped to about **July 2027**; it remains a *proposal*, and the current Security Rule is what is enforceable today. **Design decision:** voluntarily build to the proposed stricter direction where cheap (encryption at rest mandatory, MFA-ready authentication design, tested restore capability), and track the rulemaking in the risk register. Re-verify status at implementation time.

**Disclaimer (mandatory in constitution and final report):** Software alone cannot make a clinic "HIPAA compliant." Compliance also requires organizational policies, workforce training, business associate agreements, physical safeguards, risk analysis and legal review. The project delivers technical controls and a compliance matrix, and recommends legal/compliance review before any real PHI is used.

### 7.2 Guardrails (create `specs/guardrails.md`; each is testable and traceable)

**Data protection**
- G-01 No real PHI in repo, tests, screenshots, logs, load tests, or demos. Synthetic data generator only.
- G-02 PHI encrypted at rest; encryption key never committed.
- G-03 PHI masked by default in lists (e.g. phone/address partially masked) for roles that do not need full detail.
- G-04 PHI export requires permission, a stated reason, and is audited.
- G-05 Backups are encrypted and checksum-verified; restore is tested.
- G-06 Logs and error messages contain no PHI, passwords, tokens, or stack traces shown to users.

**Clinical safety and integrity**
- G-07 Clinical records are never hard-deleted; soft-delete with audit.
- G-08 Signed clinical notes are immutable; corrections via dated addendum.
- G-09 Allergy and duplicate-drug warnings are **advisory**; clinician decision is recorded; the system never auto-prescribes or gives clinical advice.
- G-10 Expired or negative-stock dispensing is blocked.
- G-11 Implausible data rejected with explanation (future DOB, DOB > 120 years, impossible vitals, negative amounts).
- G-12 **AI agents must not invent** medical content, ICD codes, dosage limits, drug interaction data, legal text, or compliance claims. Any such data must come from a cited, human-approved source or be left as a configurable placeholder.

**Access and security**
- G-13 Server-side RBAC for every endpoint; deny by default.
- G-14 Every PHI read/write/export/print is audited.
- G-15 Break-glass access requires a reason and triggers a review item.
- G-16 Server binds to `127.0.0.1`; no external network calls at runtime.
- G-17 No default password may be used outside the demo flag; `forcePasswordChangeOnFirstLogin=true` for any non-demo deployment.
- G-18 Dependencies: pinned lockfile, `npm audit` clean of high/critical (or documented exception), no unmaintained packages, minimal dependency count.
- G-19 No secrets in source control; secret scanning in pre-commit and CI.

**Process**
- G-20 No implementation before approved spec, architecture and plan.
- G-21 No agent approves its own work.
- G-22 No production/cloud deployment or GitHub push without explicit approval.
- G-23 Compliance claims in docs must say "supports" or "maps to", never "guarantees compliance".
- G-24 Accessibility: WCAG 2.1 AA checks (axe) in UI automation.
- G-25 Report actual results only; never claim a test passed or deployment succeeded without evidence.

**Sources to research and cite at authoring time:** HHS HIPAA Privacy/Security/Breach pages, 45 CFR Part 164 (eCFR), NIST SP 800-66 Rev. 2 (Feb 2024), NIST SP 800-63B, OWASP ASVS, OWASP Top 10, OWASP Password Storage Cheat Sheet, HHS OCR cybersecurity guidance, CIS Controls.

---

## 8. MULTI-AGENT ARCHITECTURE AND ROLE FILES

Create `.agents/skills/` with **one separate instruction file per role**. Each file must contain: Purpose · Responsibilities · Inputs · Outputs/Artifacts · Tools · Restrictions (must never) · Collaboration · Escalation/approval conditions · Quality checklist · Working folder.

| File | Role | Core responsibilities | Primary outputs |
|------|------|------------------------|-----------------|
| `business-analyst.md` | Business Analyst | Elicit and clarify requirements; write FR/NFR with IDs; user stories with Given-When-Then; business rules; glossary; **share requirements with all roles**; keep clarification log; never invent rules | `specs/ba/*` |
| `solution-architect.md` | Solution Architect | Choose **lightweight** stack; architecture, module boundaries, performance budget for a modest machine; ADRs; data model/ERD; API spec; local-deploy design; review that implementation stays lightweight | `specs/architecture.md`, `architecture/adr/*`, `specs/data-model.md` etc. |
| `project-manager.md` | Project Manager / Scrum Master | Backlog, sprint plan/goals/backlog, velocity, burndown, risks, dependencies, blockers, change control, status reports, **retrospective `.md` reports**, adjust/add sprints | `planning/*` |
| `developer.md` | Developer | Read approved specs; follow constitution; implement one approved task at a time; TDD; one file per feature; docs; report limitations | `src/*`, unit tests |
| `tester.md` | Tester / QA Automation | Review testability; test plan; **separate test-case files**; Playwright POM + `data.json`; API/integration tests; JMeter and NBomber; regression; defect reports; traceability | `testing/*`, `bugs/*` |
| `security-expert.md` | Security & Compliance Expert | Threat model (STRIDE); OWASP ASVS/Top 10 review; HIPAA safeguard mapping; password hashing/encryption review; secret/dependency scan; audit-log verification; release security sign-off | `specs/security-design.md`, `specs/threat-model.md`, `specs/compliance-matrix.md` |
| `reviewer.md` | Independent Reviewer | Independent review of specs, architecture, code, tests; constitution compliance; approve/reject with evidence | review reports |
| `ux-designer.md` | UX/UI Designer | Design system, wireframes/prototype, accessibility, motion rules | `docs/design-system.md` |

Collaboration flow: **BA → Architect → PM → Developer → Tester → Security Expert → Reviewer → Human approval.**
The Security Expert participates in architecture, implementation and release reviews. The Reviewer assesses deliverables independently. No agent may claim independent approval of its own work.

---

## 9. PERSISTENT PROJECT STATE AND SESSION RECOVERY

Create `planning/project-state.md` (mandatory). Maintain: project name, current phase, current sprint, completed activities, pending activities, approved specs, pending approvals, open questions, technical decisions, known defects, risks, last milestone, next recommended action.

States: `NOT_STARTED`, `IN_PROGRESS`, `REVIEW_PENDING`, `DEMONSTRATION_PENDING`, `APPROVAL_PENDING`, `APPROVED`, `BLOCKED`, `COMPLETED`.

Session recovery on every new session:
1. Read `specs/constitution.md` and `specs/guardrails.md`.
2. Read `planning/project-state.md`.
3. Read relevant specs.
4. Identify last completed activity and pending approvals.
5. Resume from the last approved checkpoint.

Never redo completed work unnecessarily. Never assume an old approval covers a modified deliverable. Update the state file after every meaningful activity.

---

## 10. SCRUM AND SPRINT MANAGEMENT

Files in `planning/`: `implementation-plan.md`, `product-backlog.md`, `sprint-plan.md`, `sprint-backlog.md`, `sprint-goals.md`, `sprint-reports.md`, `burndown.md`, `velocity.md`, `risk-register.md`, `dependency-matrix.md`, `release-plan.md`, `wbs.md`, `change-log.md`, `approval-log.md`, `project-state.md`, and `retrospectives/sprint-N-retrospective.md`.

### 10.1 Proposed sprint roadmap (PM refines; human approves at Gate 7)

| Sprint | Goal | Main content |
|--------|------|--------------|
| S0 | Foundation | Repo, tooling, lint/naming rules, module skeleton, launcher, health check, CI skeleton, synthetic-data generator |
| S1 | Security core | M1 auth/RBAC, password hashing, sessions, M9 audit log, app shell/design system |
| S2 | Patients & scheduling | M2, M3 + Playwright POM base + `data.json` loader |
| S3 | Clinical | M4 visits, M5 prescriptions/labs |
| S4 | Money & stock | M6 billing, M7 inventory/dispensing |
| S5 | Insight & safety | M8 reports, M10 settings/backup-restore, encryption at rest |
| S6 | Hardening | Regression, JMeter/NBomber load and stress, security review, accessibility, bug fixing |
| S7 | Release | Final demo, local deployment guide verification, GitHub push, handover |
Additional sprints are added when backlog or defects require.

### 10.2 Per-sprint contents
Sprint number/duration (assume 1 simulated week), goal, selected stories, story points (not hours), tasks, QA activities, dependencies, risks, deliverables, acceptance criteria, DoD. Use realistic capacity; velocity from accepted stories only.

### 10.3 Sprint cycle
Plan → Implement (TDD) → Test → Security check → Independent review → Demo → **Sprint review report** → **Retrospective** → **Backlog refinement**.

**Retrospective report (mandatory output, Markdown):** `planning/retrospectives/sprint-N-retrospective.md` containing: sprint summary, planned vs completed points, velocity, what went well, what did not, root causes, defects found, action items with owners, process changes, risks, and **backlog adjustments** (carry-over, re-prioritization, new sprints added with reasons). Update `product-backlog.md`, `velocity.md`, `burndown.md`, `risk-register.md`, `project-state.md`.

### 10.4 Definition of Ready
Requirements understood; acceptance criteria clear (Given-When-Then); dependencies identified; business questions resolved; story estimated; test scenarios identifiable; compliance impact noted.

### 10.5 Definition of Done
Implementation complete · naming/lint rules pass · unit tests pass · API/integration tests pass · Playwright tests for the story pass · independent code review done · security checks done · compliance mapping updated · audit events verified where PHI is touched · acceptance criteria satisfied · documentation updated · traceability updated · no open critical/high defects · app still starts with one action.

---

## 11. HUMAN-IN-THE-LOOP APPROVAL FRAMEWORK

Create `planning/approval-log.md` (Approval ID, stage, deliverables, decision, feedback, date, pending actions).

| Gate | Deliverable | Approval |
|------|-------------|----------|
| 1 | Constitution, guardrails, compliance article | Mandatory |
| 2 | Requirements, user stories, acceptance criteria | Mandatory |
| 3 | Architecture, tech-stack ADR, performance budget | Mandatory |
| 4 | Data model and ERD | Mandatory |
| 5 | Security design, threat model, HIPAA mapping | Mandatory |
| 6 | UX design/prototype | Mandatory |
| 7 | Sprint plan (each sprint) | Mandatory |
| 8 | Sprint deliverables (each sprint) | Mandatory |
| 9 | QA, automation, security and performance results | Mandatory |
| 10 | Final demonstration and local deployment | Mandatory |
| 11 | **GitHub push / release** | Mandatory |
| 12 | Any cloud/production deployment | Only if requested |

**Explicit implementation approval:** coding starts only after Gates 1–7 (for Sprint 0/1) are approved **and** the human writes: "I approve start of implementation."

**Interaction at the end of every major stage:** explain what was done; list created/modified files; summarize decisions; list pending questions; highlight risks; present review findings; ask "Would you like to see a demonstration?" then "Do you approve this stage and authorize me to proceed?"

**Strict rules:** no approval = no progress; a demo is not approval; a completed task is not approval; silence is not approval; never fabricate approval records; if rejected, record feedback, revise, revalidate, and resubmit.

**Question policy:** do not interrupt for every step. Ask only when blocked, when information is missing that cannot be safely assumed, or when a decision belongs to the human. Safe assumptions (≥ 80% confidence) are recorded in the assumptions log and proceed.

---

## 12. TESTING AND QUALITY ENGINEERING

### 12.1 Folder structure
```
testing/
  test-plan.md  test-strategy.md  test-matrix.md  traceability-matrix.md
  unit-test-strategy.md  integration-test-strategy.md  api-test-strategy.md
  ui-test-strategy.md  security-test-strategy.md  performance-test-strategy.md
  regression-suite.md  test-execution-report.md
  test-cases/                 <- test cases kept separately, one file per module
    tc-auth.md  tc-patients.md  tc-appointments.md  tc-visits.md
    tc-prescriptions.md  tc-billing.md  tc-inventory.md  tc-reports.md
    tc-audit.md  tc-settings.md  tc-security.md  tc-accessibility.md
  automation/                 <- Playwright + TypeScript
    playwright.config.ts
    testdata/data.json        <- SINGLE source of all test data
    src/
      data/DataProvider.ts    <- typed, schema-validated loader for data.json
      pages/                  <- Page Object Model, one class per page
      components/             <- shared widgets (table, modal, toast, nav)
      fixtures/               <- auth/session fixtures
      utils/
    tests/                    <- one spec file per module/feature
  performance/
    jmeter/  nbomber/  reports/
bugs/
  bug-log.md
  known-issues-and-risks.md
```

### 12.2 Test case format (each case)
ID (`TC-PAT-001`), module, requirement ID(s), story ID, title, type (positive/negative/boundary/security/accessibility/E2E), priority, preconditions, test data reference (key in `data.json`), steps, expected result, automation status, automation spec reference, last result.

### 12.3 Playwright automation rules
- **TypeScript + Page Object Model.** Page-object methods PascalCase (`FillPatientForm`), variables camelCase.
- **Data-driven from one `data.json`**: base URL, ports, timeouts, demo users, patients, appointments, drugs, invoices, expected messages, boundary values. **A value changes in one place only; nothing hard-coded in specs or page objects.** `DataProvider.ts` validates the JSON schema on load and fails fast with a clear message.
- Web-first assertions, **no fixed sleeps**, isolated tests (each seeds/reset its own data through a documented test hook), parallel-safe, tagged by module/priority/requirement (`@FR-012 @smoke`).
- Coverage: login/roles, RBAC denial, patient registration + duplicate detection, booking + conflict, visit + signing + addendum, prescription + allergy warning, invoice + payment + refund, dispense + stock decrement + expiry block, reports, audit viewer + integrity check, backup/restore, inactivity logout, lockout, input validation (positive/negative/boundary), accessibility (axe) for key pages, module fault isolation (disable one module, others still work).
- Outputs: HTML report, traces/screenshots/videos on failure, results mapped into `test-execution-report.md` and the traceability matrix.

### 12.4 Other test layers
- **Unit** (Vitest/Jest): business rules, calculations (tax, discounts, balances), validators, hashing/encryption helpers.
- **API** (Supertest or Playwright API testing): status codes, schemas, auth, RBAC, errors, audit side-effects.
- **Integration/DB**: migrations up/down, transactions and rollback, FK enforcement, backup/restore.
- **Contract tests** per module public interface.
- **TDD** for services; **BDD-style Given-When-Then** wording in test-case files.

### 12.5 Load and stress testing
- **Apache JMeter** (`testing/performance/jmeter/`): `.jmx` plans for login, patient search, appointment booking, invoice creation, reports; CSV feeders from synthetic data; run non-GUI (`jmeter -n -t ... -l ... -e -o ...`); HTML dashboard output.
- **NBomber** (`testing/performance/nbomber/`): C# console project with scenarios mirroring the above, using load simulations (ramp-up, constant, spike/stress, soak).
- Targets from Section 2.3; also find and document the **breaking point**; record CPU/RAM of the reference machine and of the app process; 30-minute soak.
- Load tests run only against synthetic data on localhost. Results saved to `testing/performance/reports/` and summarized in the test execution report.

### 12.6 Bug and issue documentation
- `bugs/bug-log.md`: ID, title, module, severity (Critical/High/Medium/Low), priority, steps, expected vs actual, evidence, environment, status (New/Open/In-fix/Fixed/Verified/Closed/Won't fix), owner, linked requirement/test, fix commit, sprint.
- `bugs/known-issues-and-risks.md`: possible issues and limitations not yet bugs, impact, workaround, planned action.
- Critical/High open defects block release. Every bug found by any agent is logged immediately.

### 12.7 Traceability
User Story → Requirement ID → Acceptance Criteria → Task → Unit Test → API/UI Test → Test Case → Execution Result → Defect. Every approved requirement has coverage or a documented justification.

---

## 13. SECURITY AND QUALITY GATES

Apply throughout development; Security Expert signs off at architecture, each sprint (when PHI/auth touched), and release.

- STRIDE threat model; OWASP ASVS (Level 2 target) and OWASP Top 10 checklist.
- Input validation, parameterized SQL, XSS output encoding, CSRF protection, security headers (helmet), login rate limiting, secure cookies (HttpOnly, SameSite=Strict), strict CORS (same-origin only).
- **Passwords:** PBKDF2-HMAC-SHA256 (salted, iterated, ≥ 600,000 or current OWASP value), timing-safe compare, rehash-on-login if parameters are upgraded. The AI must tell the human that plain unsalted SHA-256 is weak and that this construction is how the SHA-256 requirement is met.
- **Encryption at rest:** Architect proposes lightweight approach (SQLCipher-compatible build vs field-level AES-256-GCM) with trade-offs in an ADR; key stored outside the repo (e.g. local key file with OS-user permissions / Windows DPAPI where practical).
- Secrets only in untracked config; `.env.example` committed; secret scanning (e.g. gitleaks) in pre-commit and CI.
- Static analysis (ESLint security rules), `npm audit`, license check, SBOM optional.
- Audit-log integrity verification test; backup/restore test.
- Block release if mandatory security/quality gates fail; exceptions documented and human-approved.

---

## 14. UX / UI REQUIREMENTS

- **Easy, clean, minimal, high visibility.** Body text ≥ 16 px, strong contrast (WCAG 2.1 AA), generous spacing, consistent icons, clear hierarchy.
- Role-based home dashboards; common tasks reachable in ≤ 3 clicks; global patient search; keyboard-friendly forms; sensible defaults; inline validation explaining the problem and the fix; confirmation for destructive actions; clear empty/loading/error states.
- **Verify all details:** every field validated client-side and server-side with consistent messages.
- **Animations: subtle and smooth only.** 150–250 ms ease transitions for page/panel changes, hover/focus feedback, toasts, skeleton loaders. Nothing looping or distracting; respect `prefers-reduced-motion`; animation never blocks input or delays tasks.
- Responsive for desktop/laptop/tablet; light theme default (dark optional later); printable prescription, invoice, receipt.
- Deliver `docs/design-system.md` (tokens: color, spacing, type, radius, shadow, motion), wireframes/clickable prototype for Gate 6.

---

## 15. CONFIGURATION AND ENVIRONMENT

- Files: `.env.example`, `docs/configuration.md`, `src/shared/config/`, `database/migrations/`, `database/seeds/`.
- Environments: development, test, production-like local. (Staging/cloud only if requested later.)
- Example `.env.example` keys: `NODE_ENV`, `PORT` (default 4173, auto-pick if busy and print), `HOST=127.0.0.1`, `DB_PATH`, `ENCRYPTION_KEY_PATH`, `SESSION_SECRET`, `FORCE_PASSWORD_CHANGE_ON_FIRST_LOGIN`, `SESSION_TIMEOUT_MINUTES`, `MAX_LOGIN_ATTEMPTS`, `BACKUP_DIR`. No real secrets committed.

---

## 16. DATA MODEL AND ARCHITECTURE SPECIFICATIONS

Create (Gates 3, 4, 5): `specs/architecture.md`, `component-design.md`, `api-specification.md`, `security-design.md`, `threat-model.md`, `data-model.md`, `entities.md`, `relationships.md`, `database-schema.sql`, `erd.mmd` (Mermaid), `architecture/adr/ADR-001…`.

Core entities (Architect finalizes): users, roles, permissions, role_permissions, sessions, audit_log, patients, patient_allergies, patient_consents, doctors (staff profiles), doctor_schedules, appointments, visits, visit_vitals, diagnoses, clinical_notes, note_addenda, prescriptions, prescription_lines, lab_orders, lab_results, services, invoices, invoice_lines, payments, refunds, inventory_items, inventory_batches, stock_movements, dispensations, settings, backups_registry.

Define attributes, types, PK/FK, relationships, constraints, indexes, normalization, referential integrity. **ERD, data model, SQL schema, migrations and the real DB must stay synchronized** (a test compares them).

ADR template: number, title, context, options, selected approach, reason, consequences, approval status. Required ADRs: stack, database/encryption, module-isolation approach, password hashing, UI approach, test architecture, backup strategy.

Specification change management (per the SDD deck): record change → impact on stories, criteria, architecture, DB, tasks, tests, traceability → estimate → human approval → implement → re-run affected tests → change log and version history. Never silently overwrite approved specs.

---

## 17. LOCAL DEPLOYMENT, INSTALLATION, AND ONE-CLICK RUN (mandatory)

### 17.1 Required programs file
Create `docs/software-requirements.txt` (plain text). For every program: purpose, **official download link**, version to install (verify latest LTS/stable at authoring time), **exact step-by-step Windows installation steps**, verification command with expected output, common errors. Include at least:

| Program | Why | Link |
|---------|-----|------|
| Node.js LTS (includes npm) | Run/build app and Playwright tests | https://nodejs.org/en/download |
| Git for Windows | Version control | https://git-scm.com/download/win |
| GitHub account + GitHub CLI | Repo creation and push | https://github.com/signup · https://cli.github.com |
| Visual Studio Code | Editor (optional but recommended) | https://code.visualstudio.com/download |
| Google Chrome or Microsoft Edge | Browser for app/tests | https://www.google.com/chrome · https://www.microsoft.com/edge |
| Playwright browsers | UI automation (`npx playwright install`) | https://playwright.dev/docs/intro |
| Java JDK 17+ (e.g. Temurin) | Required by JMeter | https://adoptium.net/temurin/releases |
| Apache JMeter | Load/stress testing | https://jmeter.apache.org/download_jmeter.cgi |
| .NET SDK (current LTS) | Build and run NBomber | https://dotnet.microsoft.com/download |
| NBomber (NuGet package) | Load/stress testing | https://nbomber.com · https://www.nuget.org/packages/NBomber |
| DB Browser for SQLite (optional) | Inspect database with synthetic data | https://sqlitebrowser.org/dl |

Each section's own document (deployment guide, testing docs, performance docs) must **repeat the install steps it needs**, so no reader has to search elsewhere. Verify every link online before publishing.

### 17.2 One-click scripts
- `scripts/setup-clinic.bat` — run once: checks prerequisites, installs dependencies, builds UI, runs migrations, seeds synthetic demo data.
- `scripts/start-clinic.bat` — **single entry point**: starts the app in one process, waits for health check, opens the default browser. Auto-picks a free port if busy and prints the URL.
- `scripts/stop-clinic.bat` — graceful shutdown.
- `scripts/run-tests.bat` — runs unit, API, UI automation and prints report path.
- `scripts/run-load-tests.bat` — JMeter and NBomber runs.
- `scripts/backup-clinic.bat` — encrypted backup.

### 17.3 Local deployment guide
`docs/local-deployment-guide.md` in simple English with exact PowerShell commands and where to run them: software install, folder setup, setup script, first start, login with demo credentials, health check (`/api/health`), running tests, backup/restore, troubleshooting (port in use, antivirus blocking, Node version, locked DB file), shutdown.

### 17.4 Local verification (do not claim success without evidence)
After deployment: start with one action; health endpoint OK; open browser; log in as each role; register patient; book appointment; complete visit and prescription; create invoice and payment; dispense medicine and verify stock decrement; check audit log and integrity; run backup and restore; verify data persisted in the database file; run Playwright suite and load tests.

---

## 18. GIT AND GITHUB

- Branches: `main` (approved), `develop`, `feature/*`, `bugfix/*`, `release/*`.
- Conventional Commits: `feat:`, `fix:`, `test:`, `docs:`, `refactor:`, `chore:`; small, meaningful commits; PR template with review checklist (constitution, naming, tests, security, docs).
- `.gitignore`: `node_modules`, `.env`, database files, key files, backups, test reports/traces, build output, OS files.
- **Repository:** private `clinic-management-system`. Provide exact steps to create it, authenticate (GitHub CLI `gh auth login`, or Git Credential Manager; never ask the human to paste tokens into chat), add the remote and push. The AI never stores credentials.
- **Push happens only after Gate 11 approval.** Before push: secret scan clean, no database/key/backup files staged, README and docs present.
- Optional `.github/workflows/ci.yml`: install, lint (naming rules), build, unit/API tests, Playwright UI tests, dependency audit, secret scan, artifact upload. No deployment.

---

## 19. THIRD-PARTY AND SIMULATED INTEGRATIONS

- Payments: cash and **simulated** card terminal only; never store card data; payment code isolated behind an interface.
- SMS/email/e-prescribing/insurance/labs: not in MVP; mock adapters only if needed and clearly marked **SIMULATED**.
- Any real integration needs a new approved requirement, ADR, and compliance review (BAA considerations).

---

## 20. FINAL DIRECTORY STRUCTURE

```
clinic-management-system/
├── .agents/skills/
│   ├── business-analyst.md  solution-architect.md  project-manager.md
│   ├── developer.md  tester.md  security-expert.md  reviewer.md  ux-designer.md
├── specs/
│   ├── constitution.md  guardrails.md  compliance-matrix.md
│   ├── ba/ (requirements.md user-stories.md acceptance-criteria.md non-functional-requirements.md
│   │        business-rules.md glossary.md clarification-questions.md assumptions-log.md)
│   ├── architecture.md  component-design.md  api-specification.md
│   ├── security-design.md  threat-model.md
│   └── data-model.md  entities.md  relationships.md  database-schema.sql  erd.mmd
├── architecture/adr/
├── planning/ (project-state.md implementation-plan.md product-backlog.md sprint-plan.md sprint-backlog.md
│              sprint-goals.md sprint-reports.md burndown.md velocity.md risk-register.md dependency-matrix.md
│              release-plan.md wbs.md change-log.md approval-log.md retrospectives/)
├── testing/ (as Section 12.1)
├── bugs/ (bug-log.md known-issues-and-risks.md)
├── src/ (shared/ modules/ app/)   database/ (migrations/ seeds/)
├── docs/ (software-requirements.txt local-deployment-guide.md configuration.md user-guide.md
│          technical-documentation.md credentials.md design-system.md breach-response-procedure.md
│          backup-restore-guide.md risk-analysis-template.md)
├── scripts/ (setup-clinic.bat start-clinic.bat stop-clinic.bat run-tests.bat run-load-tests.bat backup-clinic.bat)
├── .github/ (workflows/ pull_request_template.md)
├── .env.example  .gitignore  .eslintrc / eslint.config  package.json  tsconfig.json
├── README.md  CHANGELOG.md
```

---

## 21. INITIAL EXECUTION WORKFLOW (phases)

**Phase 1 – Discovery:** read this prompt and the deck; summarize understanding; ask the grouped questions in Section 6 (only those). No code.

**Phase 2 – Requirements engineering (BA):** FR/NFR, user stories, Given-When-Then, business rules, glossary, clarification log. Reviewer and Security Expert review. → **Gate 2.**

**Phase 3 – Foundation:** Constitution + guardrails + compliance matrix (**Gate 1**), architecture + ADRs + performance budget (**Gate 3**), data model + ERD (**Gate 4**), security design + threat model (**Gate 5**), UX design (**Gate 6**), configuration and install documentation.

**Phase 4 – Planning:** product backlog, sprint plan and goals, WBS, risk register, dependency matrix, test strategy, traceability matrix, approval plan. → **Gate 7.** Then wait for **"I approve start of implementation."**

**Phase 5 – Sprint implementation (repeat per sprint):** read specs → confirm scope → implement one approved task at a time (TDD) → unit/API tests → Playwright tests → security check → independent review → update docs, traceability, state → present results → ask about demo → approval (**Gate 8**) → sprint review report → **retrospective `.md`** → backlog adjustment (add sprints if needed).

**Phase 6 – Quality & performance:** full regression, accessibility, JMeter and NBomber load/stress, security review, defect assessment. → **Gate 9.**

**Phase 7 – Local deployment & demo:** run setup and start scripts on a clean-ish machine state, verify all flows (17.4), demo. → **Gate 10.**

**Phase 8 – Delivery:** technical documentation handover, compliance matrix with legal-review recommendation, final report; on approval push to private GitHub (**Gate 11**).

---

## 22. MANDATORY OPERATING PRINCIPLES

1. Specification first, coding second.
2. Human approval before major progression; explicit approval to start implementation.
3. One clear responsibility per agent; independent review of critical deliverables.
4. Persistent project-state tracking and session recovery.
5. No invented business, clinical, or legal requirements or data.
6. No unauthorized architectural or technology changes.
7. No untested implementation; tests derive from acceptance criteria.
8. No undocumented requirement changes; traceability maintained.
9. Modular design: no cross-module internals; fault isolation preserved.
10. Naming: camelCase variables, PascalCase functions, one file per feature.
11. Security and compliance by design; synthetic data only.
12. Lightweight first: justify every dependency.
13. Keep the app runnable with one action at all times.
14. Report actual results, never assumed; distinguish completed, simulated, and pending work.
15. Log every bug and risk immediately.
16. Ask questions only when blocked or when a decision is the human's.
17. No GitHub push, cloud deployment, or paid service without explicit approval.
18. Documentation synchronized with implementation; avoid documentation without value.

---

## 23. FINAL INSTRUCTION: START THE PROJECT

Do not generate application code. First read and understand this master prompt and the SDD deck, then reply:

> "We are ready to start the Clinic Management System. Would you like to begin with project discovery and requirements clarification?"

After confirmation: run Phase 1 (discovery summary; the initial clarification questions are already answered in Section 6, so ask only new ones), then proceed through the phases and gates, creating documents incrementally and presenting each milestone for approval. Develop only after explicit implementation approval. Deploy locally, demonstrate, deliver, and push to GitHub only when approved.

Do not skip stages, bypass approval gates, invent decisions, or claim success without verification.

---

## APPENDIX A – ASSUMPTIONS LOG (human-approved unless noted)

A1 single clinic/single machine · A2 Windows 10/11, offline · A3 Node/TS/SQLite/browser UI (ADR confirms) · A4 salted PBKDF2-HMAC-SHA256 satisfies "SHA-256" · A5 synthetic data, simulated payments, printable prescriptions · A6 easy demo credentials · A7 USD/English/US dates · A8 Playwright POM + `data.json`, JMeter + NBomber · A9 ~8 one-week simulated sprints, expandable · A10 private repo, push on approval · A11 general practice, 3 doctors, ~100 patients/day · A12 state unknown → retention configurable, default 10 years · A13 no controlled substances/SUD data in MVP.

## APPENDIX B – SOURCES CHECKED WHILE PREPARING THIS PROMPT (re-verify during execution)

- HHS Security Rule NPRM status and delay to ~July 2027: Fierce Healthcare, "Feds push back HIPAA security rule overhaul to July 2027" (https://www.fiercehealthcare.com/health-tech/feds-push-back-hipaa-security-rule-overhaul-july-2027); Paubox (https://www.paubox.com/blog/hhs-pushes-final-hipaa-security-rule-update-to-2027); Medcurity (https://www.medcurity.com/hipaa-security-rule-2026-update/). Several secondary sites claiming the rule is final conflicted with these and were disregarded.
- OWASP Password Storage Cheat Sheet (PBKDF2-HMAC-SHA256 ≥ 600,000 iterations; value confirmed via secondary guides, **verify on the live page**): https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- NIST SP 800-66 Rev. 2 (Feb 2024), HIPAA Security Rule implementation guide: https://csrc.nist.gov/pubs/sp/800/66/r2/final
- To research at authoring time: eCFR 45 CFR Part 164, HHS OCR HIPAA pages, NIST SP 800-63B, OWASP ASVS/Top 10, CIS Controls, 42 CFR Part 2, DEA 21 CFR 1311.
