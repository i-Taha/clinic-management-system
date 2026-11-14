# Risk Register

Owner: Project Manager · Updated every sprint · Scale: Likelihood and Impact = Low / Medium / High · Score = L x I (Low 1, Medium 2, High 3).

| ID | Risk | L | I | Score | Mitigation | Owner | Trigger / Monitoring | Status |
|----|------|---|---|-------|------------|-------|---------------------|--------|
| RISK-01 | HIPAA Security Rule NPRM (Jan 2025: mandatory MFA, encryption, shorter breach/restore timelines) changes or is finalized (reported target ~July 2027) and alters requirements | M | M | 4 | Build encryption at rest and tested restore now; keep auth MFA-ready; track rulemaking each sprint; constitution change control | Security Expert | Check HHS/OCR status every sprint | Open |
| RISK-02 | Windows native module build issues for `better-sqlite3` (Node version mismatch, missing build tools) | M | H | 6 | Use prebuilt binaries for the pinned Node LTS; document install; test on clean machine in S0 and S8; fallback ADR option (another embedded engine) | Architect | S0 install smoke test fails | Open |
| RISK-03 | Poor performance on a modest machine (slow start, memory, slow search/report queries) | M | H | 6 | Performance budget in constitution; indexes; pagination; measure each sprint; JMeter/NBomber in S7; lazy-loaded UI | Architect / Tester | p95 > 500 ms or RAM > 250 MB idle | Open |
| RISK-04 | Scope creep (extra features, insurance claims, integrations) | M | M | 4 | Out-of-scope list; change control; PM rejects additions without approval | PM | New request outside backlog | Open |
| RISK-05 | Encryption key loss or corrupted backup makes data unrecoverable | L | H | 3 | Key management ADR; documented key backup; backup checksum and restore test every release (US-SET-004); warning in UI/docs | Security Expert | Restore test fails | Open |
| RISK-06 | AI invents clinical or legal data (ICD codes, dosing, interactions, legal claims) | M | H | 6 | Guardrail G-12; cited sources only; Reviewer checks; seeded data labelled synthetic | BA / Reviewer | Uncited clinical content in a PR | Open |
| RISK-07 | PascalCase-function rule fights library/framework conventions (React hooks `useX`, Express callbacks, test frameworks) | H | L | 3 | ESLint rule scoped to project-authored functions with documented exceptions (hooks, framework-required names, config); decide in constitution | Developer / Architect | Lint noise or many disable comments | Open |
| RISK-08 | Setup friction for JMeter (Java) and NBomber (.NET SDK) on the target machine | M | M | 4 | Step-by-step install in `docs/software-requirements.txt`; verify early (S0 docs, S7 execution); scripts wrap commands | Tester | Tool fails to run in S7 prep | Open |
| RISK-09 | Single-process crash stops the whole clinic app | M | M | 4 | Module boundaries; global error handlers; launcher auto-restart option; WAL mode to protect DB; crash tests | Architect / Developer | Unhandled exception in test | Open |
| RISK-10 | Sprint overload: registry allocation exceeds assumed velocity (S2 to S5 over 38) | H | M | 6 | Re-sequencing CHG-001; P2 stories cut first; re-plan after S0/S1 velocity | PM | Velocity < 30 | Open (mitigation proposed) |
| RISK-11 | State-specific privacy and retention laws unknown (state not provided) | M | M | 4 | Retention configurable, default 10 years; ask human when state known; legal review recommended | BA | Human supplies state | Open |
| RISK-12 | Real PHI accidentally enters repo/tests/screenshots | L | H | 3 | Synthetic data only (G-01); secret/PHI-pattern scan in hooks and CI; review checklist | Security Expert | Scan hit | Open |
| RISK-13 | Overstated compliance claims | L | H | 3 | G-23 wording rule; disclaimer; legal review recommendation | Security Expert | Review finding | Open |
| RISK-14 | Flaky UI automation slows delivery | M | M | 4 | POM, web-first assertions, isolated tests, `data.json` single source, no fixed sleeps | Tester | Re-run pass rate < 98% | Open |
