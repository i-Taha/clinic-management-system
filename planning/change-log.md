# Change Log

Owner: Project Manager. Records every meaningful change to approved specifications and plans. Approved specs are never silently overwritten.

## Change entry template
```
### CHG-NNN · Title
- Date:
- Requested by:
- Reason / business value:
- Affected artifacts: (stories, acceptance criteria, architecture/ADR, data model, API, tasks, tests, security, schedule)
- Impact estimate (points / sprints):
- Approval: APR-___ (approved / rejected / pending) · date
- Implemented in: (sprint / commit)
- Version of spec after change:
```

## Entries

### CHG-000 · Planning package v0.1 created
- Date: 2026-11-14
- Requested by: Human (approved master prompt and started planning)
- Reason: Initial specification, design, planning and quality documents for the Clinic Management System.
- Affected artifacts: all planning-stage documents (constitution, guardrails, BA specs, architecture, data model, security, planning, testing, role skills, install docs).
- Impact: baseline.
- Approval: pending Gates 1 to 7.
- Version after change: 0.1

### CHG-001 · Re-sequence backlog and add sprints (PROPOSED)
- Date: 2026-11-14
- Requested by: Project Manager
- Reason: Registry baseline loads S2 to S5 at 41 to 49 points against an assumed velocity of 30 to 38 (target 34). Moving US-SET-005 (8 pts) to S1 lets PHI tables be built encryption-ready; remaining feature stories are rebalanced; a feature sprint S6 is inserted so Hardening becomes S7 and Release S8.
- Affected artifacts: `specs/ba/id-registry.md` sprint column (S-allocation only; IDs and points unchanged), `product-backlog.md`, `sprint-plan.md`, `burndown.md`, `release-plan.md`.
- Impact estimate: scope unchanged (230 pts); sprints S0-S7 -> S0-S8 (+1 sprint).
- Approval: PENDING (human, Gate 7). Until approved, `id-registry.md` remains the baseline.
- Implemented in: not started.
