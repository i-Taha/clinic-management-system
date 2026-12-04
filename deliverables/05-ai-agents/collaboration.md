# Agent collaboration (how the clinic project was built)

```mermaid
flowchart LR
  H[Human: ideas, approvals] --> O[Orchestrator: main AI session]
  O --> BA[Business Analyst]
  BA -->|specs/ba| SA[Solution Architect]
  SA -->|architecture, ADRs| UX[UX Designer]
  O --> PM[Project Manager: sprint plan, gates]
  PM -->|build brief| DEV[Module developer agents x10, parallel]
  DEV -->|code, tests, module report| INT[Integration pass]
  INT --> TST[Tester: Playwright E2E + JMeter/NBomber]
  TST -->|bug log, results| FIX[Developer fix agents: FIX-1, FIX-2, FIX-3]
  FIX --> TST
  TST --> REV[Independent Reviewer + Security Expert]
  REV -->|findings| FIX
  REV --> O
  O -->|status, reports| H
```

## Rules that made the collaboration work
1. **One shared brief** (`planning/module-build-brief.md`): reading order, deliverables, naming rules, what each agent must not touch.
2. **File ownership:** every parallel agent owns one module folder, its seed step and its report; no two writers touch the same files.
3. **Contracts between modules:** other modules are used only through their public `index.ts`, ports or events, so a change in one module cannot break another.
4. **Written hand-offs:** each agent finishes with a report (`planning/module-reports/<CODE>.md`) with evidence, defects, deviations and "needs from others".
5. **Verify, do not trust:** the orchestrator re-ran tests, lint, type checks, dependency rules and builds after every agent.
6. **Human in the loop:** twelve approval gates are listed in `planning/approval-log.md`; GitHub push and any deletion only after explicit approval.
7. **Session recovery:** `planning/project-state.md` lets a new session continue.
8. **Machine limits:** at most a few agents in parallel, one browser at a time for tests, load tests never together with end-to-end tests (learned when overlapping runs contaminated the first performance results).
