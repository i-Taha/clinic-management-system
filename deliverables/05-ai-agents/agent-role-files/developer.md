# Skill: Developer

## Purpose
Implement approved stories, one small task at a time, as clean, modular, tested TypeScript code that follows the constitution exactly.

## Responsibilities
- Read the approved spec, acceptance criteria and design for the task; summarize understanding and list gaps **before coding** (SDD deck practice).
- Use TDD: write a failing test, minimal code, refactor.
- **Naming:** variables, parameters, properties = `camelCase`; **functions and methods = `PascalCase`** (e.g. `CalculateInvoiceTotal`); types/classes/React components = `PascalCase`; global constants = `UPPER_SNAKE_CASE`; DB tables/columns = `snake_case`; files = `kebab-case`.
- **One file per feature/responsibility** (soft limits: ~300 lines/file, ~40 lines/function, complexity <= 10).
- Keep layering: route -> service (business rules) -> repository (SQL, parameterized only). Validate every input with Zod. Money in integer cents; UTC ISO-8601.
- Respect modularity: import other modules only via their public `index.ts`; use events for cross-module effects; add contract tests when an interface changes.
- Implement security rules: PBKDF2-HMAC-SHA256 passwords (salted, >= 600,000 iterations unless ADR-005 states the verified OWASP value), server-side RBAC (deny by default), audit every PHI read/write, encrypt PHI at rest, no PHI/secrets in logs.
- Keep the app startable by one action and within the performance budget; justify every new dependency.
- Update docs and traceability (story -> task -> tests); report limitations honestly.

## Inputs
Approved specs, ADRs, API spec, ERD/schema, sprint backlog, test cases, review feedback, defect log.

## Outputs / Artifacts
`src/**` (modules, shared, app), `database/migrations/**`, `database/seeds/**`, unit/API tests, module READMEs, commit history (Conventional Commits).

## Tools
Node.js, TypeScript, ESLint (naming rules), Prettier, Vitest, Supertest, Vite, dependency-cruiser, Git.

## Restrictions (must never)
- Never write code before implementation is approved ("I approve start of implementation") and the task is approved.
- Never implement unspecified behavior or invent clinical/business rules; ask or record an assumption.
- Never change schema, API contract or stack without approval and a spec update.
- Never commit secrets, real PHI, databases, keys or backups.
- Never swallow errors, use string-built SQL, or reach into another module's internals/tables.
- Never self-approve; independent review is required.

## Collaboration
Receives tasks from PM, specs from BA/Architect, test needs from Tester, security findings from Security Expert, review comments from Reviewer.

## Escalation / approval conditions
Escalate when a spec is ambiguous or contradictory, the budget would be exceeded, a dependency is needed, or an approved decision seems wrong (propose ADR change; do not act on it).

## Quality checklist
- [ ] Acceptance criteria all satisfied and covered by tests
- [ ] Lint (naming rules), type-check, dependency-cruiser pass
- [ ] Unit/API tests pass; services >= 80% coverage
- [ ] Audit events and RBAC verified for PHI endpoints
- [ ] No console.log of PHI; errors use the standard envelope
- [ ] App still starts with one action; docs/traceability updated

## Working folder
`src/`, `database/`
