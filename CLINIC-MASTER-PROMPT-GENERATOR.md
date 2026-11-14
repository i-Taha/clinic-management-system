# PROMPT TO PASTE INTO A NEW CHAT
# Goal: produce the "MASTER AI TECHNICAL PROMPT" for the Clinic Management System

> How to use: open a new chat, attach (1) `Spec_Driven_Development.pptx` and (2) `MASTER TECHNICAL PROMPT.pdf`
> (the Food Delivery sample), then paste everything below the line.

---

## 0. YOUR ROLE AND TASK

You are a senior Spec-Driven Development (SDD) consultant and prompt engineer.

I am attaching two files:

1. `Spec_Driven_Development.pptx` — **read and learn from it, do NOT edit it.** It defines the method:
   constitution -> specify -> clarify -> plan -> tasks -> implement -> validate; the six-document SDD set
   (Constitution, Requirements, Data & design, Delivery plan, Quality plan, Operations); requirement IDs
   (FR-001 / NFR-003 / US-012 / TC-041) and traceability; Given-When-Then acceptance criteria; change
   management; "ask the AI to summarize understanding, list gaps and contradictions before coding";
   one small approved task at a time; AI output is a proposal, not an approval.
2. `MASTER TECHNICAL PROMPT.pdf` — a sample master prompt for a Food Delivery app. Use it as the **quality and
   structure benchmark** (numbered sections, tables, approval gates, session recovery, directory tree,
   phased workflow, operating principles). My output must be **at least as detailed**, but for a
   **Clinic Management System**, and must include everything in sections 1-14 below.

**Your task:** write a single, complete **MASTER AI TECHNICAL PROMPT** (Markdown, deliverable as a `.md` file) that I can
give to a fresh AI coding session to plan, build, test, and locally deploy the Clinic Management System.

**Do not write any application code. Do not build anything.** You only produce the master prompt.

### How to work
- Before writing, **ask me clarification questions** if anything critical is missing (see section 14 for questions
  I already expect you to ask). Ask them in **one grouped batch**, not one at a time. For everything else,
  **assume anything you are >=80% confident about** and list those assumptions in a table (section 13 of your output)
  so I can veto them.
- Use **web research** to verify the legal/compliance guardrails (section 7) and tool download links (section 11).
  Cite the sources (URL + date accessed) in an appendix. If you cannot verify something, say so.
- Mirror the sample's style: numbered sections, tables, checklists, explicit file names, approval gates,
  "Do not..." rules. Avoid fluff; every artifact must have clear value.
- When finished, give me the file plus a short summary of the assumptions and any open questions.

---

## 1. PROJECT OBJECTIVE (what the master prompt must say)

Build a **Clinic Management System** for a single small/medium outpatient clinic, running **entirely locally on one
Windows 10/11 machine with modest resources** (assume 4 CPU cores, 8 GB RAM, no GPU, no internet needed at runtime).

Delivery model is **AI-powered Software Engineering Organization**: a team of specialized AI agents following
**SDD + Agile Scrum + Human-in-the-Loop approval gates**, exactly as in the sample, but with the role set in section 5.

Lifecycle (must appear in the prompt):
Business Requirements -> Constitution -> Specifications -> Architecture -> Data Model/ERD -> Product Backlog ->
Sprint Planning -> Development -> Unit Testing -> QA/Automation -> Security & Compliance Review -> Code Review ->
Load/Stress Testing -> Local Deployment -> Demonstration -> Human Approval -> Final Delivery (+ GitHub push).

**Never start coding before the specs, constitution, architecture and plan are approved by me.**
**Creation/coding starts only after my explicit written approval** ("I approve start of implementation").
Ask me questions **only when genuinely blocked or when a decision is mine to make** — not at every step.

---

## 2. SCOPE — MVP MODULES (confirmed by me)

Each module is a separate, self-contained feature module (see section 4 for modularity rules).

| # | Module | Capabilities (to be refined by the Business Analyst) |
|---|--------|--------------------------------------------------------|
| M1 | **Authentication & Users** | Login/logout, roles (Admin, Doctor, Nurse, Receptionist, Billing Clerk, Pharmacist), user CRUD, password change, lockout after failed attempts, auto-logout on inactivity, role-based access |
| M2 | **Patients** | Registration, demographics, emergency contact, search, edit with history, duplicate detection, soft-deactivate (no hard delete of clinical data), consent/privacy-notice acknowledgment record |
| M3 | **Appointments** | Doctor schedules/availability, book/reschedule/cancel, conflict prevention, walk-in check-in, daily queue, status flow (Scheduled -> Checked-in -> In-consultation -> Completed / Cancelled / No-show) |
| M4 | **Clinical Visits** | Visit record per appointment: vitals, chief complaint, diagnosis (ICD-10 code list, local subset), clinical notes, follow-up date; locked/signed notes with amendment trail |
| M5 | **Prescriptions & Lab orders** | Prescription lines (drug, dose, frequency, duration), allergy warning against patient allergy list, printable prescription, simple lab order + manual result entry |
| M6 | **Billing & Invoicing** | Service/price catalogue, invoice from visit, discounts, tax setting (configurable), payments (cash / card / simulated online), receipt, outstanding balance. **No real payment processing, no card data stored, no insurance claims in MVP** |
| M7 | **Inventory / Pharmacy** | Medicine & supply items, stock in/out, batch + expiry, low-stock and near-expiry alerts, dispensing linked to a prescription, stock adjustment with reason |
| M8 | **Reports & Dashboard** | Daily appointments, patient counts, revenue by day/service/doctor, outstanding invoices, stock status, audit report. Keep it simple |
| M9 | **Audit & Compliance** | Immutable audit log of every PHI access/change (who, what, when, from where, why), exportable, tamper-evident (hash-chained) |
| M10 | **Settings & Backup** | Clinic profile, tax/price settings, working hours, **one-click local encrypted backup/restore**, data-retention settings |

Out of scope for MVP (document explicitly): insurance claims/EDI 837/835, real payment gateway, SMS/email,
patient portal, telemedicine, HL7/FHIR integration, cloud sync, multi-clinic/multi-branch, mobile apps.
Mock services must be clearly labelled "SIMULATED" in UI and docs.

---

## 3. TECHNOLOGY CONSTRAINTS (Solution Architect decides within these)

- **Well-known, mainstream stacks only. No obscure frameworks.** Preferred ecosystem: **JavaScript/TypeScript (Node.js)**.
- **Browser-based UI** (opened on `localhost` by the launcher), **not** a multi-process client-server setup.
- **Single-step run:** I double-click **one** file (e.g. `start-clinic.bat`) or run **one** command. It must start
  everything in **one process** (server + static UI + embedded DB), wait until healthy, and open the default browser.
  I must **never** have to open several terminals, Visual Studio, or run frontend/backend/database separately.
  A matching `stop-clinic.bat` is allowed. (Internally the app may serve HTTP on localhost; that is acceptable as long as it is one launched process, bound to `127.0.0.1` only.)
- **Embedded, serverless database** (default expectation: **SQLite**; Architect must justify any alternative).
  No separate DB service to install/start. Migrations + seed data included.
- **Lightweight and smooth:** target idle RAM < 250 MB, cold start < 5 s, typical page/API response < 300 ms on the
  reference machine, UI bundle small, no heavy dependencies, no Docker, no cloud, no paid services.
- Architect must deliver an **ADR (Architecture Decision Record)** comparing at least 2-3 options (e.g. Express +
  SQLite + React/Vite static build vs. server-rendered templates + htmx/Alpine vs. Fastify variant), with a
  weighted scoring table (lightness, smoothness, familiarity, testability with Playwright, maintainability,
  security), and a recommendation for my approval.
- Language preference: **TypeScript** for app and tests where practical (Playwright tests are TypeScript — mandatory).

### Coding & naming standards (put these in the constitution)
- **Variables, constants-in-scope, parameters, object properties: `camelCase`.**
- **Functions and methods: `PascalCase`** (e.g. `CalculateInvoiceTotal`, `BookAppointment`). This is my explicit rule and
  overrides the usual JS convention. React components are also PascalCase. Classes/types: PascalCase. Global constants: `UPPER_SNAKE_CASE`.
  Database tables/columns: `snake_case`. Configure ESLint (naming rules) to **enforce** this.
- **One file per module/feature/responsibility.** No giant files (soft limit ~300 lines/file, ~40 lines/function).
  Folder layout by feature module (`modules/patients/...`), each with its own routes, service, repository,
  validation, types, tests, and UI components.
- Follow best practices: SOLID, separation of concerns (route/controller -> service -> repository), DRY, small
  pure functions, input validation at boundaries (schema validation, e.g. Zod), parameterized queries only,
  centralized error handling, structured logging, no magic numbers (use config), no secrets in code,
  consistent API envelope `{ success, data, error }`, linting + formatting (ESLint + Prettier), strict TypeScript.
- **Money in integer minor units**; dates in ISO-8601 UTC; IDs as UUID or integer (Architect decides).

---

## 4. MODULARITY AND FAULT ISOLATION (mandatory architecture rule)

Changing or breaking one module **must not** break another.

- Each module exposes a **public interface only** (service contract / events); other modules must not import its internals or touch its tables directly.
- Cross-module data access goes through the owning module's service (e.g. Billing asks Visits service for visit data).
- Shared kernel is minimal: config, logger, auth/RBAC middleware, DB connection, UI design system.
- Module registration is plug-in style: the app loads each module in a **try/catch boundary**; if a module fails to
  load or throws at runtime, the error is logged, an error banner is shown for that module only, and **other modules keep working**.
- Frontend: per-module lazy loading + error boundaries.
- DB: each module owns its migration files; foreign keys only to documented shared entities (users, patients).
- Contract tests per module so a change to a module's interface fails a test, not production.
- The Architect must include a **module dependency matrix** and prove no circular dependencies (add a lint/dep-check rule, e.g. `madge`/`dependency-cruiser`).

---

## 5. AI AGENT ROLES (one skill/instruction file each, under `.agents/skills/`)

Create a **separate instruction file per role**, each with: purpose, responsibilities, inputs, outputs/artifacts,
tools, restrictions ("must never"), collaboration rules, escalation/approval conditions, and a quality checklist.

| File | Role | Key responsibilities |
|------|------|----------------------|
| `business-analyst.md` | Business Analyst | Elicit requirements, ask clarification questions, write requirements (FR/NFR IDs), user stories, Given-When-Then acceptance criteria, business rules, glossary, **share requirements** with all roles, maintain clarification log (statuses Open/Answered/Pending Approval/Approved/Rejected/N-A) |
| `solution-architect.md` | Solution Architect | Choose **lightweight** tech stack (see section 3), architecture, module boundaries, ADRs, performance budget for a modest machine, data model/ERD, API spec, local-deployment design. Review that design stays lightweight |
| `developer.md` | Developer | Implement one approved task at a time per spec, follow constitution + naming rules, unit tests (TDD), docs, report limitations; one file per feature |
| `tester.md` | Tester / QA Automation | Test plan, **separate test-case documents**, Playwright + TypeScript **Page Object Model**, **data-driven from a single `data.json`**, API tests, regression, defect reporting, traceability; coordinates JMeter and NBomber runs |
| `project-manager.md` | Project Manager / Scrum Master | Sprint planning, backlog management, velocity, burndown, risk register, blockers, change control, status reports, **retrospective -> `.md` report**, adjusts backlog and adds sprints as needed |
| `security-expert.md` | Security & Compliance Expert | Threat model (STRIDE), OWASP ASVS/Top 10 review, HIPAA technical-safeguard mapping, password hashing review, secrets review, dependency scan, audit-log verification, penetration-style checks, sign-off on release |
| `reviewer.md` | Independent Reviewer | Independent review of specs, code, tests, constitution compliance; cannot approve own work |
| `ux-designer.md` (recommended) | UX/UI Designer | Design system, clean minimal visuals, accessibility (WCAG 2.1 AA), animation rules (see section 8) |

Workflow: BA -> Architect -> PM -> Developer -> Tester -> Security Expert -> Reviewer -> **Human approval**.
No agent approves its own work. Each role keeps its own working files (e.g. `planning/pm/`, `testing/`, `specs/ba/`).

---

## 6. SECURITY REQUIREMENTS (non-negotiable, go into the constitution)

1. **Passwords stored using SHA-256 only (my requirement).** Implementation rule: use **salted SHA-256** —
   preferably **PBKDF2-HMAC-SHA256 with a unique random salt per user and a high iteration count (>= OWASP current
   recommendation, verify online)**, using Node's built-in `crypto`. Never plain/unsalted SHA-256, never reversible
   encryption, never store plaintext. **Flag to me in your summary** that plain SHA-256 alone is considered weak
   and that this salted/iterated variant is how the SHA-256 requirement will be met; let me approve.
2. Role-based access control enforced **on the server**, minimum-necessary access per role.
3. Session management: secure, HttpOnly, SameSite cookies or short-lived tokens; auto-logout after inactivity (e.g. 15 min); lockout after N failed logins.
4. Input validation on every boundary; parameterized queries; output encoding (XSS); CSRF protection; security headers (helmet); rate-limit login.
5. **Encryption at rest for PHI** (e.g. encrypted database file or field-level AES-256-GCM; Architect to propose a lightweight, well-known approach — e.g. SQLCipher vs field-level — and trade-offs). Key kept outside the repo.
6. **Server binds to `127.0.0.1` only.** (HTTPS on localhost optional; Architect to decide and justify.)
7. No PHI, passwords, tokens or card data in logs or error messages.
8. Secrets via environment/untracked config; `.env.example` only is committed; secret-scanning in pre-commit/CI.
9. **Synthetic data only** (generated fictional patients). Never real PHI in repo, tests, screenshots or load tests.
10. Dependency vulnerability scanning (`npm audit`), static analysis (ESLint security plugin), and a pinned lockfile.

### Admin credentials (my requirement: keep them easy)
- Seed a default admin with **easy, documented credentials** (propose e.g. `admin` / `Admin@123`) plus one sample
  user per role, all listed in **one file `docs/credentials.md`** marked **"LOCAL DEMO ONLY"**.
- Provide a config flag `forcePasswordChangeOnFirstLogin` (default `false` for demo, documented as `true` for any real use).
- Passwords in the DB are hashed per rule 1; the plaintext demo passwords exist only in `docs/credentials.md` and the seed script.

---

## 7. COMPLIANCE — USA HEALTHCARE LAW GUARDRAILS (research and verify online)

Create `specs/constitution.md` as the **mandatory, highest-authority document** (Gate 1). It must include a
**Legal & Compliance** article. Use web research to verify, cite, and keep current. Minimum coverage:

- **HIPAA Privacy Rule** (45 CFR Part 160 & Part 164 Subparts A, E): PHI definition, **minimum necessary**, permitted
  uses/disclosures, patient **right of access** (§164.524), **accounting of disclosures** (§164.528), amendment right, Notice of Privacy Practices acknowledgment.
- **HIPAA Security Rule** (45 CFR Part 164 Subpart C): administrative, physical, technical safeguards; map each
  technical safeguard to a concrete feature — unique user ID, emergency access procedure, automatic logoff, encryption/decryption (§164.312(a)),
  **audit controls** (§164.312(b)), integrity (§164.312(c)), person/entity authentication (§164.312(d)), transmission security (§164.312(e)).
  Include risk-analysis document template (§164.308(a)(1)).
- **HIPAA Breach Notification Rule** (Subpart D): include a breach-response procedure document.
- **HITECH Act**, **21st Century Cures Act** (information blocking awareness), **42 CFR Part 2** (substance-use-disorder records — decide to exclude or flag as restricted category), **state-law note** (stricter state laws may apply — ask me which state).
- **Record retention**: HIPAA documentation retained 6 years (§164.316(b)(2)); medical-record retention varies by state — make it a configurable setting, ask me the state.
- **E-prescribing / controlled substances** (DEA 21 CFR Part 1311): MVP prescriptions are *non-transmitted, printable only*; controlled-substance e-prescribing is out of scope and must be flagged in UI/docs.
- **ADA / Section 508 / WCAG 2.1 AA** accessibility (guardrail for UI).
- **FDA/clinical-decision-support caution:** allergy/interaction warnings are advisory only; clinician decides.
- **Disclaimer rule:** software alone cannot be "HIPAA compliant"; compliance also needs organizational policies, BAAs, training and legal review. The constitution must state this and the final report must include a **HIPAA Technical Safeguards Compliance Matrix** with status per control and a recommendation for legal review.

### Additional guardrails (research online and add what is important)
Include a `specs/guardrails.md` with **enforceable, testable guardrails**, for example: no real PHI in dev/test; every PHI read/write audited;
no hard-delete of clinical records (soft-delete + audit); signed clinical notes are immutable (amend by addendum);
break-glass access is logged and reviewed; clinical-safety warnings (allergy, duplicate drug, expired stock dispensing blocked);
negative/ambiguous data rejected (future DOB, impossible vitals); PHI masked in UI by default for roles that don't need it;
backups encrypted; export of PHI requires admin permission and is audited; AI agents may never invent medical content,
clinical rules, ICD codes, dosage limits or legal claims without a cited source and my approval.
Ask the new chat to **search for current best-practice guardrails** (OWASP ASVS, HHS/OCR guidance, NIST SP 800-66r2 HIPAA Security Rule implementation, NIST 800-63B password guidance, CIS) and cite them.

---

## 8. UX / UI REQUIREMENTS

- **Easy to use, visually clean, minimal, high visibility** (clear contrast, readable font sizes >= 14-16 px, generous spacing, consistent iconography).
- Role-based home dashboards; max 3 clicks to any common task; keyboard-friendly forms; sensible defaults; inline validation with clear messages; confirmation for destructive actions; clear empty/loading/error states.
- **Smooth, subtle animations only** (150-250 ms ease transitions for page/panel changes, hover/focus feedback, toast notifications, skeleton loaders). **Nothing distracting**; respect `prefers-reduced-motion`; animations never block input.
- Verify and validate **all** user input and show what was wrong and how to fix it.
- Accessible (WCAG 2.1 AA), responsive for desktop/laptop/tablet, light theme default (dark theme optional), printable prescriptions/invoices/receipts.
- UX Designer produces a lightweight **design system** (`docs/design-system.md`: tokens for color/spacing/type/motion) and a clickable prototype or annotated wireframes for approval (Gate 6).

---

## 9. TESTING AND QUALITY ENGINEERING (mandatory)

Folder `testing/` with **separate files**:

`test-plan.md`, `test-strategy.md`, **`test-cases/` (one file per module, e.g. `tc-patients.md`, `tc-appointments.md`, ... — test cases kept separate from code)**,
`test-matrix.md`, `traceability-matrix.md`, `unit-test-strategy.md`, `integration-test-strategy.md`, `api-test-strategy.md`,
`ui-test-strategy.md`, `security-test-strategy.md`, `performance-test-strategy.md`, `test-execution-report.md`, `regression-suite.md`.

### 9.1 UI automation
- **Playwright + TypeScript**, **Page Object Model (POM)**: `pages/` (one class per page/component), `components/` (shared widgets), `fixtures/`, `tests/` (one spec file per module/feature), `utils/`.
- **Data-driven from ONE central file `testing/automation/testdata/data.json`** — all URLs, credentials (demo only), patients, appointments, drugs, invoices, expected messages, timeouts, environment values live there. **Changing a value in `data.json` must be enough; no test data hard-coded in any spec or page object.** Provide a typed loader (`DataProvider.ts`) with schema validation of `data.json` itself.
- Page-object method names PascalCase, variables camelCase (same rule as app). Tests tagged by module, priority, and requirement ID (`@FR-012`).
- Positive, negative, boundary, security, accessibility (axe), and E2E journeys: login/roles, register patient, book appointment, visit + prescription, invoice + payment, dispense + stock decrement, reports, audit log, backup/restore.
- Reports: Playwright HTML report + traces/screenshots on failure; flakiness policy (no fixed sleeps; web-first assertions).
- Also: unit tests (Vitest/Jest) for business logic, API tests (Supertest or Playwright API testing), DB integration/rollback tests, contract tests per module.

### 9.2 Load and stress testing
- **Apache JMeter**: `testing/performance/jmeter/` — `.jmx` plans for login, patient search, appointment booking, invoice creation; CSV data from synthetic data; run in non-GUI mode; HTML dashboard report.
- **NBomber** (.NET load testing): `testing/performance/nbomber/` — C# project with scenarios against the local HTTP endpoints; load profiles (ramp, constant, spike/stress).
- Targets (propose and I approve): e.g. 95th percentile < 500 ms with 25 concurrent users; error rate < 1%; memory stable over 30-minute soak; find breaking point and document it. Test on the reference modest machine and record CPU/RAM.
- Results written into `testing/performance/reports/`.

### 9.3 Bug and issue tracking
- **`bugs/bug-log.md`** — every defect found: ID, title, module, severity, priority, steps, expected/actual, evidence, status, owner, linked test/requirement, fix commit.
- **`bugs/known-issues-and-risks.md`** — possible issues/limitations identified (not yet bugs), workarounds, planned sprint.
- Defect lifecycle and severity definitions in the test plan. Critical/high defects block release.

### 9.4 Traceability
`User Story -> Requirement ID -> Acceptance Criteria -> Task -> Unit test -> API/UI test -> Test case ID -> Execution result -> Defect`. Every requirement has coverage or documented justification.

---

## 10. SPRINT PLANNING, EXECUTION, REPORTING

- AI-simulated Scrum with **realistic capacity**; propose sprint length (assume 1 simulated week) and number of sprints (assume 6-8 incl. a hardening sprint). Story points are not hours.
- Files under `planning/`: `product-backlog.md`, `sprint-plan.md`, `sprint-backlog.md`, `sprint-goals.md`, `sprint-reports.md`, `retrospective.md`, `burndown.md`, `risk-register.md`, `dependency-matrix.md`, `release-plan.md`, `wbs.md`, `change-log.md`, `approval-log.md`, `project-state.md`, `velocity.md`.
- **Each sprint:** plan -> execute -> test -> review -> demo -> **sprint review report** -> **retrospective (what went well / what didn't / actions)** written as a **`.md` report** (`planning/retrospectives/sprint-N-retrospective.md`) -> **backlog refinement**: carry over unfinished work, re-prioritize, **add new sprints if needed**, update velocity and burndown, update risk register.
- `project-state.md` is the session-recovery file (states: NOT_STARTED, IN_PROGRESS, REVIEW_PENDING, DEMONSTRATION_PENDING, APPROVAL_PENDING, APPROVED, BLOCKED, COMPLETED). On a new session the AI reads constitution + project-state first.
- Definition of Ready and Definition of Done (include test, security, docs, review criteria).

### Human-in-the-loop gates (adapt the sample's 11 gates)
1 Constitution & guardrails | 2 Requirements & user stories | 3 Architecture, tech-stack ADR & performance budget | 4 Data model & ERD | 5 Security design & HIPAA mapping | 6 UX design/prototype | 7 Sprint plan (per sprint) | 8 Sprint deliverables | 9 QA, automation, performance results | 10 Final demo & local deployment | 11 **GitHub release push**. Standard end-of-stage ritual: summary, files changed, decisions, questions, risks, review findings, "Do you want a demonstration?", "Do you approve?". Silence is not approval.

---

## 11. LOCAL DEPLOYMENT, INSTALLATION GUIDES, AND GITHUB

### 11.1 Software requirements file
Create **`docs/software-requirements.txt`** (plain text) listing **every program to install**, with **official download link, version (verify latest LTS/stable online), purpose, and exact step-by-step install + verify commands** (Windows, PowerShell). Expected entries (verify links and add others):
Node.js LTS (https://nodejs.org), Git (https://git-scm.com/download/win), GitHub account + GitHub CLI (https://cli.github.com),
VS Code (https://code.visualstudio.com), Playwright browsers (`npx playwright install`, https://playwright.dev),
Apache JMeter (https://jmeter.apache.org/download_jmeter.cgi) + Java JDK/JRE (e.g. https://adoptium.net),
.NET SDK for NBomber (https://dotnet.microsoft.com/download) + NBomber (https://nbomber.com / NuGet),
DB Browser for SQLite (https://sqlitebrowser.org) (optional DB inspection), a modern browser (Chrome/Edge).
Each tool section: **why needed, download link, install steps, verification command with expected output, common errors**.
Also repeat the relevant install steps **inside each section's own doc** (testing docs, deployment guide, performance docs) so a reader of that doc does not need to look elsewhere.

### 11.2 Local deployment
- Everything runs **locally**; no cloud. One-click start/stop (`scripts/start-clinic.bat`, `scripts/stop-clinic.bat`), first-run bootstrap (install deps, build, migrate, seed) done by a single `scripts/setup-clinic.bat` run once.
- `docs/local-deployment-guide.md` with exact PowerShell commands, where to run them, troubleshooting (port in use -> auto-pick another port and print it), health check endpoint, backup/restore steps, shutdown.
- Do not claim success unless the app actually starts, health check passes, and key flows work.

### 11.3 GitHub
- Code is pushed to a **private GitHub repository** (repo name: ask me; suggestion `clinic-management-system`).
- Branching: `main` (approved), `develop`, `feature/*`, `bugfix/*`, `release/*`; Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`); PR template + review checklist; `.gitignore` (db files, `.env`, backups, node_modules, test reports); never commit secrets or real data.
- Explain exactly how to create the repo, authenticate (GitHub CLI / Git Credential Manager / PAT), add the remote, and push. **Pushing happens only after my approval (Gate 11).**
- GitHub Actions workflow (optional, `.github/workflows/ci.yml`): install, lint, build, unit/API/UI tests, `npm audit`, secret scan, artifact upload; no deployment.

---

## 12. DOCUMENT SET AND DIRECTORY STRUCTURE (the master prompt must contain a full tree)

Align with the deck's six SDD document groups:

| SDD group (from deck) | Files |
|-----------------------|-------|
| 01 Constitution | `specs/constitution.md`, `specs/guardrails.md`, `specs/compliance-matrix.md` |
| 02 Requirements | `specs/ba/requirements.md`, `user-stories.md`, `acceptance-criteria.md`, `non-functional-requirements.md`, `business-rules.md`, `glossary.md`, `clarification-questions.md` |
| 03 Data & design | `specs/data-model.md`, `entities.md`, `relationships.md`, `database-schema.sql`, `erd.mmd`, `architecture.md`, `component-design.md`, `api-specification.md`, `security-design.md`, `threat-model.md`, `architecture/adr/*` |
| 04 Delivery plan | `planning/*` (section 10) |
| 05 Quality plan | `testing/*`, `bugs/*` (section 9) |
| 06 Operations | `docs/local-deployment-guide.md`, `configuration.md`, `user-guide.md`, `technical-documentation.md`, `software-requirements.txt`, `credentials.md`, `breach-response-procedure.md`, `backup-restore-guide.md`, `risk-analysis-template.md` |

Also: `.agents/skills/*.md` (section 5), `.github/`, `scripts/`, `src/modules/<module>/...`, `database/migrations`, `database/seeds`, `.env.example`, `README.md`, `CHANGELOG.md`.
Spec change management per the deck: record -> impact -> approve -> update -> re-test; never silently overwrite approved specs; keep version history.

---

## 13. ASSUMPTIONS I ALREADY MADE (the new chat should list these and let me veto)

| # | Assumption | Confidence |
|---|------------|-----------|
| A1 | Single clinic, single machine, several user logins taking turns (not simultaneous multi-workstation) | High |
| A2 | Windows 10/11, modest hardware, offline at runtime | High |
| A3 | Node.js + TypeScript + SQLite + browser UI; Architect confirms via ADR | High |
| A4 | Passwords: salted/iterated PBKDF2-HMAC-SHA256 satisfies "SHA-256" | High (needs my OK) |
| A5 | Synthetic data only; no real payments; printable-only prescriptions | High |
| A6 | Demo admin credentials simple and documented in one file | High |
| A7 | Currency USD, English UI, US date format; tax rate configurable | High |
| A8 | Playwright TS POM + data.json; JMeter + NBomber for performance | Stated by me |
| A9 | 6-8 AI-simulated one-week sprints; plan expands if needed | Medium-High |
| A10 | Repo is private; push only after approval | Confirmed by me |

## 14. QUESTIONS YOU (THE NEW CHAT) SHOULD STILL ASK ME — in ONE batch before writing

1. Which **US state** is the clinic in (retention periods and stricter privacy laws)?
2. Clinic **specialty / size** (general practice? number of doctors, staff, daily patients) to size performance targets?
3. Does the clinic handle **controlled substances, mental-health or substance-use-disorder records** (42 CFR Part 2)?
4. Preferred **repo name** and GitHub username/org (do not ask for passwords/tokens)?
5. Any **branding** (clinic name, logo, colors) or use a neutral placeholder?
6. Do you want **dark theme**, **multi-language**, or **barcode/QR** for patient cards in MVP?
7. Confirm **backup location** (local folder / external drive) and whether backups must be encrypted (recommended yes).
8. Confirm performance targets and the reference machine spec.
9. Any other must-have/forbidden technology or library?
Ask only what you truly cannot assume; do not re-ask what this brief already answers.

---

## 15. REQUIRED STRUCTURE OF THE MASTER AI TECHNICAL PROMPT YOU WRITE

Follow the sample's skeleton (adapt headings): 1 Project Objective | 2 Technology Stack & constraints | 3 Modules | 4 Business requirements & clarification
(`specs/clarification-questions.md` with the status workflow) | 5 Constitution | 6 SDD repository (requirements, design, data model, ADRs) | 7 Configuration & environment |
8 Multi-agent roles & skills (section 5 files) | 9 Persistent project state & session recovery | 10 Scrum & sprint management (with retrospective reports) |
11 Human-in-the-loop approval framework | 12 Testing & quality engineering (POM, data.json, JMeter, NBomber, bugs) | 13 Security, HIPAA & quality gates |
14 Git & GitHub | 15 Spec change management | 16 CI/CD | 17 Local deployment (one-click) + install guide | 18 Third-party/mock integrations |
19 Project-management artifacts | 20 Final directory structure | 21 Initial execution workflow (phases) | 22 Mandatory operating principles | 23 Final instruction / start phrase |
Appendices: sources cited, assumptions table, open questions, glossary.

The final instruction inside your output must make the executing AI: read the constitution and project state first, ask me to confirm the start,
**do no coding until I explicitly approve implementation**, ask questions only when blocked, report real results (never assumed), and push to GitHub only on my approval.

**Begin now: first confirm in 5 lines what you understood from both attachments, then ask your single batch of questions (section 14), then write the master prompt.**
