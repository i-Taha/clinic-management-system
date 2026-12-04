# 02 AI-assisted test design

## What this folder holds

| File | Content |
|---|---|
| `test-scenarios.md` | Scenario view per module M1..M10 (5 to 12 scenarios each) with the test case IDs that realise them |
| `tools/build-test-design-docs.mjs` | Node script that regenerates the two documents below from the case files |
| `test-cases-catalogue.md` | Index of all 303 clinic test cases with totals by module, type, priority, automation status and last result |

## How the test design was done

The 303 test cases in `testing/test-cases/` (13 files, one per module plus security, accessibility and isolation/deployment) were produced by an AI agent working in the **Tester / QA Automation Engineer** role, as AI-assisted test design: the human owner set the rules and approved the work at gates, the agent drafted the cases.

| Step | What happened | Where it is written |
|---|---|---|
| Role | The tester role file defines purpose, responsibilities, inputs, outputs, restrictions and a quality checklist (positive, negative, boundary, security, accessibility cases present; every approved requirement has a case or a documented exclusion). | `.agents/skills/tester.md` |
| Inputs | The 65 user stories (230 points), the 210 acceptance criteria in Given-When-Then form with a type (Positive, Negative, Boundary, Security) and the requirements, business rules and ID registry. | `specs/ba/*.md` |
| Design | For each story the agent wrote cases with ID `TC-<MOD>-NNN`, story and requirement, title, type (Pos / Neg / Bnd / Sec / A11y), priority, preconditions with `data.json` keys, steps, expected result, automation target and last result. Cross-cutting cases use `TC-SEC-`, `TC-ACC-`, `TC-PRF-`, `TC-ISO-`, `TC-DEP-`. | `testing/test-cases/tc-*.md` |
| Data rule | All data is referenced by `testing/automation/testdata/data.json` key and messages by `messages.*` key; synthetic data only. | header of each case file |
| Automation | UI cases were then automated in Playwright + TypeScript (Page Object Model); the test title starts with the TC ID, which is what the traceability matrix uses. | `testing/automation/tests/` |
| Execution | The E2E-1 run of the UI suite recorded results back into the case files. | `testing/test-execution-report.md` |

### Inputs and outputs in numbers

| Item | Count |
|---|---|
| User stories used as input | 65 |
| Acceptance criteria used as input | 210 |
| Test cases produced | 303 (249 in the first version, 53 added by the traceability agent to give every acceptance criterion its own case, TC-ACC-000 added in E2E-2) |
| Cases linked to a story | 267 |
| Cross-cutting cases (cite a guardrail or NFR, no story) | 36 |
| Cases tied to a Playwright test by ID (first match) | 160 |
| Cases tied to a Vitest test by title (no Playwright) | 134 |
| Cases documented as not automatable here, with reason | 9 |
| Last result (2026-12-04) | 286 Passed, 8 Passed in part, 4 Covered by PERF-2, 3 Manual, 2 Not run, 0 Failed. Passed means a real passing test carries the case id (not that the test asserts everything in the case). Of the 286 Passed cases: 128 rest on unit tests only, 16 UI-targeted cases have no end-to-end test, 50 share their tests with other case ids. 8 more are Passed in part. |

### Review and limits (honest notes)

- **Human review.** Approval at the project gates is recorded in `planning/approval-log.md`; a line-by-line review of each test case is not recorded (not measured).
- **Independent review.** The reviewer role exists (`.agents/skills/reviewer.md`), and `planning/reviews/independent-review-1.md` reviewed the built product; a separate independent review of the test-case files is not recorded.
- **Acceptance-criteria link.** After the ID fixes of 2026-12-04 (`../03-traceability/id-fixes.md`, CHG-013, owner approval pending) all 210 acceptance criteria name an existing case of their own story (checked by `build-rtm.mjs --check`). 16 criteria are covered only in part by their case (id-fixes section 6).
- **Execution coverage.** The last results were written on 2026-12-04 from the real runs (Playwright 246 tests, Vitest 1,253 tests, PERF-2). 2 cases are Not run (TC-PRF-004 NBomber, TC-PRF-005 30-minute soak) and 3 are manual because the product lacks the feature or hook (TC-PAT-026, TC-ISO-003) or a real desktop is needed (TC-TS-006). Passing by id shows a test carrying the id passed, not that the test asserts everything the case describes.
- **Regenerate.** `node deliverables/02-ai-test-design/tools/build-test-design-docs.mjs` rebuilds both documents from the case files and `testing/automation-coverage-map.md`.

## How to read

Start with `test-scenarios.md` for the module view and use `test-cases-catalogue.md` to look up a single case. Traceability to requirements and results is in `../03-traceability/`.
