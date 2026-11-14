## Summary
<!-- What changed and which story/requirement IDs (US-XXX-000 / FR-XXX-000 / TS-000)? -->

## Checklist (Definition of Done)
- [ ] Constitution and guardrails respected (naming: camelCase variables, PascalCase functions, one responsibility per file)
- [ ] Unit/API tests added; Playwright test added/updated where UI changed; test data only from `data.json`
- [ ] `npm run lint`, `npm run typecheck`, `npm run deps:check`, `npm test`, `npm run build` pass
- [ ] Security impact reviewed (auth, PHI, audit events written for PHI access)
- [ ] No secrets, real PHI or database/key files committed (G-01, G-19)
- [ ] Docs and traceability updated (`testing/traceability-matrix.md`, specs if behaviour changed)
- [ ] Independent review requested (author may not approve own work)
