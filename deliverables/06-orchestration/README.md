# Deliverable 6: Orchestration (working end-to-end workflow, optional)

**Status: met for the clinic project.** An orchestrating AI session ran the whole lifecycle end to end: planning, specification, parallel build, integration, testing, fixing, independent review and local deployment, with the human approving at each stage. The evidence is in `evidence/`.

## The workflow (as executed)
| Step | What happened | Evidence |
|---|---|---|
| 1. Plan | Method learned from the Spec-Driven Development deck; master prompt generated and approved | `../../CLINIC-MASTER-PROMPT-GENERATOR.md`, `../../MASTER-AI-TECHNICAL-PROMPT-CLINIC.md` |
| 2. Specify | Constitution, guardrails, architecture, ADRs, 65 stories, 210 acceptance criteria, threat model, compliance matrix | `specs/`, `architecture/` |
| 3. Sprint plan | Backlog of 230 points re-sequenced into sprints S0 to S7 (CHG-001), risk register, approval log | `evidence/sprint-plan.md`, `evidence/approval-log.md`, `evidence/risk-register.md` |
| 4. Build | Sprint 0 foundation agent, then ten module agents in parallel from one brief, each with its own folder and report | `evidence/module-build-brief.md`, `evidence/module-reports/` |
| 5. Integrate | Cross-module wiring and reporting hooks; full suite green | `evidence/module-reports/INTEGRATION-1.md` |
| 6. Test | Playwright E2E (E2E-1, then E2E-2 closing the gaps: 246 tests) and JMeter and NBomber (PERF-1) | `evidence/module-reports/E2E-1.md`, `E2E-2.md`, `PERF-1.md` |
| 7. Fix and re-measure | Developer fix agents for defects, performance findings and review findings; PERF-2 re-measured performance at 25 users | `FIX-1.md`, `FIX-2.md`, `FIX-3.md` (BUG-007, BUG-008), `PERF-2.md` |
| 8. Review | Independent review and security sign-off (approve with conditions) | `../../planning/reviews/independent-review-1.md` |
| 9. Report | Sprint reports, retrospectives S0 to S7, velocity, burndown | `evidence/sprint-reports.md`, `evidence/retrospectives/`, `evidence/velocity-and-burndown.md` |
| 10. Deploy locally | One double-click launcher, demo data, credentials file; showcase role and `demo` user for presentations (CHG-014, KI-23) | `START-CLINIC-DEMO.bat`, `CLINIC-LOGIN-CREDENTIALS.txt`, `evidence/module-reports/DEMO-SHOWCASE-notes.md`, `../../planning/demo-showcase/` |

## Human gates
Twelve approval gates and eighteen open decisions are tracked in `evidence/approval-log.md`. Approved by the owner in chat: assumptions, scope, start of coding and deployment. Pending: the formal per-sprint acceptance gates and decisions such as the hashing wording, the audit chain (ADR-010), the tax rate and break-glass rules. GitHub push and any deletion only on the owner's explicit instruction. The owner's one-page checklist, with the evidence now available for each gate, is `planning/owner-signoff-sheet.md` (copy in `evidence/owner-signoff-sheet.md`); every gate is still PENDING.

## Recovery
`evidence/project-state.md` records the stage, what is done and what is next, so a new session can resume.

## Honest notes
- Sprints S1 to S6 were not time-boxed: the modules were built in parallel on one day, and the sprint reports map stories to sprints by the planned allocation. Accepted velocity is 0 because no sprint acceptance gate was signed.
- My early time estimates ran short (Sprint 0 took about 85 minutes against 15 to 25 estimated).
- The independent reviewer was an AI agent; no human audit has taken place.
