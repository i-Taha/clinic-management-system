# 03 Traceability

## Purpose

Shows, for every requirement, which story, acceptance criteria, test cases and automated tests verify it, what the last recorded result was, and where the gaps are. The numbers are derived by script from the real project files; where a source did not give a figure it says "not measured".

## Index

| File | Content |
|---|---|
| `RTM.md` | Full matrix: FR -> story -> ACs -> test cases -> Playwright test -> result -> defects (requirement level, test-case level, cross-cutting cases), plus the ID-convention differences |
| `rtm.csv` | Same data, one row per test case (303 rows, 26 columns, UTF-8 with BOM for Excel) |
| `id-fixes.md` | Every ID change made by the tester agent: AC references, new cases, cross-cutting references, synchronised documents (pending owner approval) |
| `tools/update-results.mjs` | Node script (no packages) that writes the "Last result" cell of every case in `testing/test-cases/tc-*.md` from the Playwright junit and the vitest JSON (2026-12-04), and the Result and Status columns of `testing/traceability-matrix.md`; also writes `last-results-summary.json` (counts, cases with several tests, downgrades). Run it first |
| `last-results-summary.json` | Output of `update-results.mjs`: result counts, 126 cases with several tests, stories by status |
| `tools/build-rtm.mjs` | Node script (no packages) that regenerates RTM.md, rtm.csv and coverage-summary.md and prints the consistency report; `--check` exits 1 if not clean |
| `coverage-summary.md` | Gap analysis with exact counts and lists; verification of the old `testing/traceability-matrix.md` |

## Headline results

| Measure | Value |
|---|---|
| FR / stories / ACs / clinic TCs | 65 / 65 / 210 / 303 (267 story-linked, 36 cross-cutting) |
| FR without story; story without AC; story without TC | 0; 0; 0 |
| ACs naming a missing TC / a TC of another story | 0 / 0 (of 210; was 11 / 47, see id-fixes.md) |
| Cases tied to a Playwright test by ID (static title scan) | 160 of 303 |
| Cases tied to a Vitest `it()` title | 214 of 303 |
| Cases with no automated reference in a static title scan | 14 (9 documented as manual / performance, plus TC-APT-004, TC-APT-020, TC-AUT-031, TC-SET-002, TC-SET-013, whose ids sit in `describe` or generated titles that the vitest JSON does see) |
| Last result in the case files (2026-12-04) | 286 Passed, 8 Passed in part, 4 Covered by PERF-2, 3 Manual / not automatable, 2 Not run, 0 Failed. Passed means a real passing test carries the case id (not that the test asserts everything in the case). Of the 286 Passed cases: 128 rest on unit tests only, 16 UI-targeted cases have no end-to-end test, 50 share their tests with other case ids. 8 more are Passed in part. |
| Stories by status (`testing/traceability-matrix.md`) | 56 Passed, 9 In progress, 0 Failed |
| Consistency check | `node deliverables/03-traceability/tools/build-rtm.mjs --check` exits 0 (clean) |

## How to read

1. Start at `RTM.md` section 3 to follow one requirement across; section 4 gives the case-level detail.
2. Read `coverage-summary.md` before relying on the matrix: it lists what is **not** traced or **not** automated.
3. Use `rtm.csv` for filtering and pivots. Columns include `ac_ids_other_story` (ID-drift hints) and `last_result_detail` (original text).
4. Results are those recorded in the case files, written by `tools/update-results.mjs` from the 2026-12-04 Playwright run (246 tests: 245 passed, 1 skipped) and vitest run (1,253 tests passed) and PERF-2. A case is Passed only when every real test whose title carries its id passed.
5. Regenerate in this order: `node deliverables/03-traceability/tools/update-results.mjs`, then `build-rtm.mjs` (npm script `deliverables:traceability` does both).

## ID conventions in one table

| Item | Pattern | Example |
|---|---|---|
| Requirement | FR-<MOD>-NNN, FR-TS-NNN | FR-AUT-001 |
| Story | US-<MOD>-NNN, TS-NNN (same number as the FR) | US-AUT-001 |
| Acceptance criterion | AC-<MOD>-NNN-n | AC-AUT-001-1 |
| Clinic test case | TC-<MOD>-NNN (TC-TS, SEC, ACC, ISO, DEP, PRF for technical and cross-cutting) | TC-AUT-001 |
| Playwright test | test title starts with the TC ID | test('TC-AUT-001 valid login ...') |
| Defect | BUG-nnn | BUG-005 |

The differences between sources and how they were resolved are in `RTM.md` section 5.
