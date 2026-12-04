# Clinic Management System (CMS)

Lightweight, modular, locally-run clinic management application built with Spec-Driven Development (SDD) and Agile Scrum.
**Status:** built, tested and deployable locally (educational project); formal acceptance gates pending. See `deliverables/README.md` and `planning/project-state.md`.

> Synthetic data only. Demo credentials are LOCAL DEMO ONLY (`docs/credentials.md`). Software alone does not make a clinic HIPAA compliant (see `specs/constitution.md`, Article 16).

## What it is
One Windows machine, one launcher, one process. Browser UI on `http://127.0.0.1:4173`, embedded SQLite database, no cloud, no Docker.
Modules: Authentication & Users, Patients, Appointments, Clinical Visits, Prescriptions & Lab, Billing, Inventory/Pharmacy, Reports, Audit, Settings & Backup.

## Quick start (after implementation)
1. Install prerequisites: `docs/software-requirements.txt`
2. Run `scripts\setup-clinic.bat` once.
3. Run `scripts\start-clinic.bat` — the browser opens automatically.
4. Log in with a demo account from `docs/credentials.md`.

## Document map
| Area | Location |
|------|----------|
| Master prompt | `MASTER-AI-TECHNICAL-PROMPT.md` |
| Constitution & guardrails | `specs/constitution.md`, `specs/guardrails.md` |
| Requirements (BA) | `specs/ba/` |
| Architecture, API, data model, security | `specs/`, `architecture/adr/` |
| Planning (backlog, sprints, risks, approvals, state) | `planning/` |
| Testing (plans, test cases, automation, performance) | `testing/` |
| Bugs and known issues | `bugs/` |
| Role instructions for AI agents | `.agents/skills/` |
| Operations docs | `docs/` |

## Conventions
camelCase variables · PascalCase functions · kebab-case files · one responsibility per file · money in integer cents · all UI test data from `testing/automation/testdata/data.json`.

## One-click demo and project deliverables
- **Start the application:** double-click `START-CLINIC-DEMO.bat`. It sets up on first use, starts the clinic, opens it in your browser and opens `CLINIC-LOGIN-CREDENTIALS.txt` (all usernames and passwords). Press any key in its window to stop.
- **Deliverables:** the ten project deliverables (specifications, AI test design, traceability, automation framework, AI agents, orchestration, test execution, defect management, quality dashboard, final demonstration) are in `deliverables/`; start with `deliverables/README.md`.
