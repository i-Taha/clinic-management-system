# Technical Documentation (outline — filled in as sprints complete)

1. **Overview** — one-process local app; see `specs/architecture.md`.
2. **Repository layout** — see README and master prompt Section 20.
3. **Modules** — public interface, events, permissions: `specs/component-design.md`; each module also has its own `README.md` and `module.manifest.json`.
4. **API** — `/api/v1`, envelope `{ success, data, error }`: `specs/api-specification.md`.
5. **Data** — schema `specs/database-schema.sql`, ERD `specs/erd.mmd`, migrations `database/migrations/` (kept in sync by a test).
6. **Security** — `specs/security-design.md`; password hashing PBKDF2-HMAC-SHA256; PHI field encryption AES-256-GCM; audit hash chain.
7. **Configuration** — `docs/configuration.md`, `.env.example`.
8. **Coding standards** — constitution Article 5 (camelCase variables, PascalCase functions, one responsibility per file).
9. **Testing** — `testing/` (unit, API, Playwright POM with single `data.json`, JMeter, NBomber).
10. **Build and run** — `docs/local-deployment-guide.md`.
11. **Decisions** — `architecture/adr/`.
12. **Known limitations** — `bugs/known-issues-and-risks.md`.

---

## Appendix A - Dependency justification (Sprint 0)
Rule: every dependency needs a one-line reason (constitution Article 2.5). `npm audit --omit=dev`: 0 vulnerabilities (2026-11-14).

| Package | Type | Why it is needed |
|---------|------|------------------|
| express | runtime | HTTP server and routing (ADR-001) |
| better-sqlite3 | runtime | Embedded SQLite driver, synchronous and fast; prebuilt binary (native module, kept external in the bundle) |
| zod | runtime | Input validation at every API boundary and config validation |
| helmet | runtime | Security headers incl. CSP (security-design 6) |
| express-rate-limit | runtime | Login and general rate limits |
| react, react-dom, react-router-dom | runtime (UI bundle) | Browser UI shell and per-module lazy screens |
| typescript, tsx | dev | Strict typing; run TypeScript scripts (migrate, seed, dev) |
| esbuild | dev | Bundles the whole server into one file `dist/server/launcher.cjs` |
| vite, @vitejs/plugin-react | dev | Builds the UI (88 KB gzip JS) |
| vitest, @vitest/coverage-v8, supertest | dev | Unit/API tests and coverage |
| eslint, @eslint/js, typescript-eslint, eslint-plugin-security, globals | dev | Lint incl. naming rules (G-27) and security rules |
| prettier | dev | Formatting |
| dependency-cruiser | dev | No cycles, module boundaries (G-26) |
| @types/* | dev | Type definitions |

Not added on purpose: dotenv (small parser instead), pino (small redacting logger instead), a cookie parser (small parser instead), an ORM (plain SQL plus repositories).

## Appendix B - Developer commands
| Command | Purpose |
|---------|---------|
| `npm run setup` or `scripts\setup-clinic.bat` | install, build, migrate (the .bat also seeds) |
| `npm run build` | bundle server (`dist/server`) and UI (`dist/ui`) |
| `npm start` or `scripts\start-clinic.bat` | run the app (one process) |
| `npm run dev` | run from TypeScript sources with tsx |
| `npm run migrate` / `npm run seed` | apply migrations / insert synthetic demo data |
| `npm test`, `npm run test:coverage` | Vitest |
| `npm run lint`, `typecheck`, `deps:check`, `format` | quality gates |
| `npm run hooks:install` | enable `.githooks/pre-commit` (lint, typecheck, dependency rules, gitleaks if installed) |
| `scripts\run-tests.bat` | lint + typecheck + deps + tests + build |

Runtime files live in `data/` (git-ignored): `db/clinic.db`, `keys/master.key`, `logs/`, `runtime.json`, `app.lock`. `scripts\stop-clinic.bat` creates `data/stop.flag` for a graceful shutdown.
