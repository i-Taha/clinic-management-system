# Implementation Plan

Version 0.1 · Owner: Project Manager · Status: DRAFT (Gate 7)

## 1. Approach
Spec-Driven Development with iterative Scrum: for each sprint, read the approved spec, confirm scope, implement one approved task at a time with TDD, test, security-check, independently review, update docs and traceability, demo, obtain human approval. Specs remain the source of truth; changes go through change control.

## 2. Pre-conditions before any coding
| # | Condition | Gate |
|---|-----------|------|
| 1 | Constitution, guardrails, compliance article approved | 1 |
| 2 | Requirements, user stories, acceptance criteria approved | 2 |
| 3 | Architecture, ADR-001..010, performance budget approved | 3 |
| 4 | Data model and ERD approved | 4 |
| 5 | Security design, threat model, HIPAA mapping approved | 5 |
| 6 | UX design system and prototype approved | 6 |
| 7 | Sprint plan approved (CHG-001 re-sequencing decision) | 7 |
| 8 | Human writes: "I approve start of implementation" | explicit |

## 3. Phases and sprints
| Phase | Sprints | Result |
|-------|---------|--------|
| Foundation | S0 | Runnable skeleton, tooling, standards enforced |
| Core platform | S1 | Auth, RBAC, audit, encryption base, test framework |
| Feature delivery | S2 to S6 | Modules M2 to M8, M10 delivered in vertical slices |
| Quality | S7 | Regression, performance (JMeter, NBomber), security, accessibility |
| Release | S8 | Clean-machine verification, demo, handover, GitHub push |

## 4. Working rules
- One approved task at a time; small commits (Conventional Commits) on `feature/*`, merged to `develop` after review, `main` only for approved releases.
- Each task: failing test first, minimal code, refactor, update traceability matrix.
- Naming: camelCase variables, PascalCase functions, kebab-case files, one file per feature.
- Modules interact only through public interfaces/events; contract tests protect interfaces.
- The app must remain startable with one action after every merge.
- Defects are logged in `bugs/bug-log.md` immediately; risks in `risk-register.md`.

## 5. Quality gates in each sprint
Lint and naming rules, type-check, dependency-cruiser, unit/API tests, Playwright specs for delivered stories, `npm audit`, secret scan, independent review, security review (PHI/auth stories).

## 6. Reporting
After each sprint: sprint report (`sprint-reports.md`), retrospective file, updated burndown, velocity, backlog, risk register, project-state.

## 7. Environments
Development and test on the local Windows machine only. No cloud, no production deployment without separate explicit approval.

## 8. Roles per phase
BA/Architect/Security/UX lead S-pre (specs); PM coordinates; Developer and Tester work each sprint; Reviewer independent each sprint; human approves gates.
