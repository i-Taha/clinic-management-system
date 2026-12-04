# 02 AI-assisted test design

## What this folder holds

| File | Content |
|---|---|
| `test-scenarios.md` | Scenario view per module M1..M10 (5 to 12 scenarios each) with the test case IDs that realise them |
| `test-cases-catalogue.md` | Index of all 249 clinic test cases with totals by module, type, priority, automation status and last result |

## How the test design was done

The 249 test cases in `testing/test-cases/` (13 files, one per module plus security, accessibility and isolation/deployment) were produced by an AI agent working in the **Tester / QA Automation Engineer** role, as AI-assisted test design: the human owner set the rules and approved the work at gates, the agent drafted the cases.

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
| Test cases produced | 249 |
| Cases linked to a story | 214 |
| Cross-cutting cases (cite a guardrail or NFR, no story) | 35 |
| Cases tied to a Playwright test by ID | 117 |

### Review and limits (honest notes)

- **Human review.** Approval at the project gates is recorded in `planning/approval-log.md`; a line-by-line review of each test case is not recorded (not measured).
- **Independent review.** The reviewer role exists (`.agents/skills/reviewer.md`), and `planning/reviews/independent-review-1.md` reviewed the built product; a separate independent review of the test-case files is not recorded.
- **Acceptance-criteria link.** The case files predate the final AC numbering: the TC ID printed in each AC does not match the case files for many criteria (see `../03-traceability/coverage-summary.md`). The story-to-case link is reliable; the AC-to-case link by ID is not.
- **Execution coverage.** Only the UI suite was executed and reported; 132 of 249 cases are recorded as "Not run" (API, unit, security scans, performance and isolation cases among them).

## How to read

Start with `test-scenarios.md` for the module view and use `test-cases-catalogue.md` to look up a single case. Traceability to requirements and results is in `../03-traceability/`.
