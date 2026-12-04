# Deliverable 5: AI agents (collaborating agents)

The Clinic Management System was planned, built, tested and reviewed by AI agents, each following a written role file. The role files are in `agent-role-files/` (copies of `.agents/skills/`).

| Role agent | Purpose | Main outputs |
|---|---|---|
| Business Analyst | Turn the clinic's needs into testable, approved requirements; never invent business, clinical or legal rules | `specs/ba/` (65 user stories, 210 acceptance criteria, 80 business rules, glossary, clarification questions, assumptions) |
| Solution Architect | Lightweight, modular design that runs from one click on a modest PC | architecture, component design, API spec, data model, ADR-001 to ADR-010 |
| UX/UI Designer | Easy, clean, accessible interface (WCAG 2.1 AA), subtle motion | `docs/design-system.md`, UI flows |
| Developer | Implement one approved story at a time as clean, modular, tested TypeScript | the ten modules, migrations, seeds, unit and API tests |
| Tester / QA Automation Engineer | Prove the requirements are met with evidence; document defects | test plan, 303 test cases, the Playwright framework (deliverable 4), bug log (8 bugs) |
| Security and Compliance Expert | Protect patient data by design; map honestly to HIPAA | threat model, security design, compliance matrix, review sign-off |
| Independent Reviewer | Assess specs, design, code and tests against the constitution; never reviews own work | independent review report (19 findings, none critical or high) |
| Project Manager / Scrum Master | Sprint planning, backlog, risks, approval gates | `planning/` (sprint plan S0 to S7, reports, retrospectives, risk register, approval log) |

## Task agents that did the work
Specialised helper agents were started for concrete jobs, each with a brief, a list of files it may and may not touch, and a report it had to write:
- Sprint 0 foundation agent (kernel, launcher, CI, test base).
- Ten module developer agents, one per module (AUD, AUT, SET, PAT, APT, VIS, RX, INV, BIL, RPT), working in parallel on separate folders from one shared brief (`planning/module-build-brief.md`).
- An integration pass, an end-to-end test agent (Playwright, E2E-1), a performance test agent (JMeter and NBomber, PERF-1, re-measured in PERF-2), a second end-to-end pass that closed the automation gaps (E2E-2), three fix agents (FIX-1, FIX-2, FIX-3), a showcase-role agent (CHG-014, demo user), an independent review and security agent, and a project-management and QA reporting agent. Their reports are in `../06-orchestration/evidence/module-reports/` (E2E-2, FIX-2, FIX-3, PERF-2, DEMO-SHOWCASE-notes).

## How they collaborate
See `collaboration.md`: hand-offs through written artifacts, approval gates for the human, file ownership to avoid collisions, and verification of every claim by the orchestrator.

## Honest notes
- Agents' own claims were not trusted: the orchestrator re-ran tests, lint, dependency rules and builds before reporting.
- The independent review was done by an agent that did not write the code, but it is still an AI review. No human review or external audit has taken place.
- Formal approval gates remain pending in `planning/approval-log.md`; the work is "built and tested, not accepted". The owner's checklist for those gates is `planning/owner-signoff-sheet.md` (copy in `../06-orchestration/evidence/owner-signoff-sheet.md`); no gate has been marked approved by an agent.
