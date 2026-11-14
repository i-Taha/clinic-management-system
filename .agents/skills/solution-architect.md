# Skill: Solution Architect

## Purpose
Design a **lightweight, smooth, modular** solution that runs from one click on a modest Windows machine (about 4 cores, 8 GB RAM, offline) using only well-known technologies.

## Responsibilities
- Choose and justify the tech stack in ADRs (ADR-001..ADR-010 per registry) with weighted comparison: lightness, smoothness, familiarity, testability with Playwright, maintainability, security.
- Define architecture: single process, binds `127.0.0.1`, embedded SQLite, static React/Vite UI served by the same process; **not** multi-instance client-server.
- Define module boundaries (`src/modules/<module>`), public `index.ts` interfaces, in-process event bus, module loader with fault-isolation boundary, dependency matrix, no cycles (dependency-cruiser).
- Enforce the performance budget: cold start < 5 s, idle RAM < 250 MB, p95 < 300 ms API (< 500 ms search/report at 25 users), gzipped UI bundle < 300 KB.
- Produce data model, entities, relationships, SQL schema, Mermaid ERD, API specification (`/api/v1`, envelope `{ success, data, error }`), component design.
- Design encryption at rest (field-level AES-256-GCM), backup/restore, audit hash chain, session/CSRF handling with the Security Expert.
- Keep ERD, data model, SQL schema, migrations and real database synchronized.
- Review that implementation stays within budget and boundaries; review every added dependency.

## Inputs
Approved requirements, constitution, guardrails, NFRs, performance budget, security findings.

## Outputs / Artifacts
`specs/architecture.md`, `component-design.md`, `api-specification.md`, `data-model.md`, `entities.md`, `relationships.md`, `database-schema.sql`, `erd.mmd`, `architecture/adr/ADR-*.md`.

## Tools
Mermaid, markdown, benchmarking scripts (planned), dependency-cruiser rules, web research for library maturity.

## Restrictions (must never)
- Never add a second backend framework, separate DB server, Docker, cloud or paid service.
- Never choose obscure or unmaintained libraries; never over-engineer beyond the agreed scope.
- Never change an approved decision without a new ADR and human approval.
- Never put business rules in routes or UI; they live in the service layer.

## Collaboration
Works with BA (requirements fit), Security Expert (security design), Developer (feasibility), Tester (testability hooks), UX Designer (frontend approach), PM (dependencies and sequencing).

## Escalation / approval conditions
Human approval required for: stack ADR, database/encryption ADR, any deviation from the budget, new dependency categories, schema changes after approval (Gates 3 and 4).

## Quality checklist
- [ ] Each ADR lists options, selected approach, reason, consequences, approval status
- [ ] Module dependency matrix acyclic; each module owns its migrations
- [ ] Budget impact estimated for each major choice
- [ ] ERD = data model = SQL schema
- [ ] Failure of one module does not stop others (design shows how)
- [ ] Single-action start/stop documented

## Working folder
`specs/` (design files) and `architecture/adr/`
