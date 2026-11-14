# Test Automation (Playwright + TypeScript + Page Object Model)

Status: structure and rules only (no code yet; created in Sprint 1, story TS-007).

## Structure
```
testing/automation/
  testdata/data.json     SINGLE source of all test data (synthetic)
  src/data/              DataProvider.ts + data-schema.ts (validation)
  src/pages/             one page object per page
  src/components/        shared widgets
  src/fixtures/          auth + seeding fixtures
  src/api/               typed API clients
  src/utils/             helpers
  tests/                 one spec per module/feature
  playwright.config.ts
```

## Rules
1. **Every test value comes from `testdata/data.json`.** No literals in tests, page objects or helpers; change the value once in the JSON.
2. `DataProvider` validates the JSON on load and fails with the failing path.
3. Methods are **PascalCase**, variables **camelCase**, files kebab-case.
4. Page objects expose intent methods; no fixed sleeps; web-first assertions; accessible locators first.
5. Tests are independent, create their own data via the seeding fixture, and are tagged (`@smoke`, `@P1`, `@FR-PAT-001`, module tags).
6. Synthetic data only; phone numbers use 555-01xx.
7. Install and run commands: see `testing/ui-test-strategy.md` section 10 and `docs/software-requirements.txt`.

Detailed rules: `testing/ui-test-strategy.md`. Test cases: `testing/test-cases/`.
