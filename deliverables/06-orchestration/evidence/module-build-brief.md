# Module build brief (shared by all Developer agents)

Project root: `C:\dev_projects\Applied Software Testing\clinic-management-system` (absolute paths only). Implementation is authorized by the human (APR-009). Sprint 0 kernel is done and verified (79 tests green). You build ONE module end to end.

## Read first (in this order)
1. `specs/constitution.md`, `specs/guardrails.md` (G-01..G-35)
2. `src/modules/README.md` (ModuleContext API, folder convention, naming) and `src/shared/module-api/module-types.ts`
3. Your module section in `specs/component-design.md`, your endpoints in `specs/api-specification.md`, the permission matrix in `specs/security-design.md` §4, your tables in `database/migrations/<CODE>/001-*.sql` and `specs/data-model.md`
4. Your stories in `specs/ba/user-stories.md`, criteria in `specs/ba/acceptance-criteria.md`, rules in `specs/ba/business-rules.md`, test cases in `testing/test-cases/tc-*.md` for your module, `specs/ba/clarification-questions.md` (CQ-018..023 open: implement affected items as configurable placeholders, disabled/neutral by default, never invent clinical, legal or tax data — G-12)
6. Look at one existing finished kernel piece (e.g. `src/shared/http`, `src/app/bootstrap.ts`) so you follow its style. Read `src/modules/<yourfolder>/` stubs.

## Deliver
- **Backend:** routes (every route `Authorize(permission)`; Zod `.strict()` validation; envelope via `SendOk`/`AppError`), services (business rules, one transaction per write, **audit row inside the same transaction** via `ctx.ports.audit.Record(evt, db)` for every PHI read/write/denial per G-14, events published after commit with IDs only), repositories (SQL with `?` params only, `_enc` columns via `ctx.crypto.cipher` with AAD `table.column.rowId`, blind indexes via `ctx.crypto.blindIndex`), validation, types, events, `module.manifest.json` (permissions, events, apiPrefixes, nav), `index.ts` public interface per component-design (+ `provides` ports where applicable), module `README.md`.
- **UI:** `ui/module-ui.tsx` exporting `moduleUi` (nav items + routes) using `src/shared/ui-kit`; clean, minimal, accessible (labels, focus, keyboard, AA contrast, 16px text), subtle transitions <= 250 ms, no inline styles/scripts (CSP), CSS in `ui/<module>.css`. Loading/empty/error states, inline validation messages, confirm dialogs for destructive actions. Label SIMULATED features.
- **Seeds:** idempotent synthetic data in `database/seeds/steps/<module>-seed.ts`, registered in `database/seeds/steps/index.ts` (fictional people only, 555-01xx phones, example.com emails; no invented clinical data: use clearly labelled sample/placeholder reference data and note the source gap).
- **Tests (Vitest):** unit tests for every business rule (positive, negative, boundary), API tests with supertest through the module router with fake ports, contract test for the public `index.ts`, RBAC test per route (denied without permission, `FindUnauthorizedRoutes` clean), audit-written test, encryption test where PHI is stored (raw DB value is not plaintext). Target >= 80% coverage on your services.

## Rules
- Naming (ESLint-enforced): camelCase variables/params/properties, **PascalCase functions and methods**, kebab-case files, one responsibility per file (~300 lines/file, ~40/function), no `any`, no dead code.
- **Do NOT edit** `src/shared/**`, `src/app/**`, other modules, `package.json`, lockfiles, `specs/**`, `docs/**`, `testing/**` (except where your brief says), or shared planning/bug files. Do not run `npm install` or add dependencies. If you need a kernel/spec change or another module's interface, record it in your report under "Needs from others" and use a documented workaround/fake.
- Several agents work in parallel in the same folder: touch only your module folder, your seed step + its index registration line, and your report. Do not run git commands. Do not start the real server on port 4173 (use supertest / ephemeral ports); do not run the whole-project test suite repeatedly — run scoped checks: `npx vitest run src/modules/<folder>`, `npx eslint src/modules/<folder>`, `npx tsc --noEmit -p .` (ignore errors that are not in your files, report them), `npx depcruise --config .dependency-cruiser.cjs src/modules/<folder>` (see `package.json` scripts for exact command).
- Cross-module calls only through other modules' `index.ts` or ports/events as designed. If another module's `index.ts` is not ready yet, code against the signature in `specs/component-design.md` and test with a fake; note it in your report for the integration pass.
- Security: deny by default, minimum necessary, no PHI in logs/errors/audit summaries (IDs and field names only), Admin has no clinical permissions.
- Never claim something works without running it. Report real command output summaries. Fix failures until your scoped checks are green.

## Report (required)
Write `planning/module-reports/<CODE>.md`: per story (US-... ) status Done / Partial / Not done with evidence and test names; endpoints list; permissions used; events emitted/consumed; files created; commands run with real results (test counts, coverage, lint warnings); defects found (with severity); deviations from specs (with reasons); "Needs from others"; open questions. Final chat reply: a short summary of the same.
