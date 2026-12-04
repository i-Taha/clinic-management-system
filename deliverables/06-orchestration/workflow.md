# End-to-end workflow

```mermaid
flowchart TD
  A[Idea and method deck] --> B[Master prompt: generate, approve]
  B --> C[Specs: constitution, guardrails, stories, ADRs, threat model]
  C --> D[Sprint plan S0-S7 and approval log]
  D --> E[Sprint 0: foundation, launcher, CI, test base]
  E --> F[10 module agents in parallel, one brief, own folders]
  F --> G[Integration pass: all modules wired, full suite green]
  G --> H[E2E tests: Playwright POM, one data.json]
  G --> I[Load tests: JMeter + NBomber, run alone]
  H --> J[Bug log + known issues]
  I --> J
  J --> K[Fix agents: FIX-1, FIX-2, FIX-3, re-verify, PERF-2 re-measure]
  K --> L[Independent review and security sign-off]
  L --> M[Reports, retrospectives, dashboard]
  M --> N[One-click local deployment and demonstration]
```

## Controls at every step
- **Gate before action:** plan, generator prompt, master prompt, then build (approved by the owner in chat); GitHub push and deletion only on request.
- **Evidence before claims:** each agent writes a report; the orchestrator re-runs the checks (tests, lint, type check, dependency rules, build).
- **Parallel safety:** one owner per folder; no two agents edit the same files; integration is a separate pass.
- **Isolation:** tests and load tests use throw-away databases and separate ports (4191 for end-to-end, 4190 for performance); the demo instance uses port 4173 and its own `data/` folder.
