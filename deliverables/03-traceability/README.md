# 03 Traceability

## Purpose

Shows, for every requirement, which story, acceptance criteria, test cases and automated tests verify it, what the last recorded result was, and where the gaps are. The numbers are derived by script from the real project files; where a source did not give a figure it says "not measured".

## Index

| File | Content |
|---|---|
| `RTM.md` | Full matrix: FR -> story -> ACs -> test cases -> Playwright test -> result -> defects (requirement level, test-case level, cross-cutting cases), plus the ID-convention differences |
| `rtm.csv` | Same data, one row per test case (302 rows, 26 columns, UTF-8 with BOM for Excel) |
| `id-fixes.md` | Every ID change made by the tester agent: AC references, new cases, cross-cutting references, synchronised documents (pending owner approval) |
| `tools/build-rtm.mjs` | Node script (no packages) that regenerates RTM.md, rtm.csv and coverage-summary.md and prints the consistency report; `--check` exits 1 if not clean |
| `coverage-summary.md` | Gap analysis with exact counts and lists; verification of the old `testing/traceability-matrix.md` |

## Headline results

| Measure | Value |
|---|---|
| FR / stories / ACs / clinic TCs | 65 / 65 / 210 / 302 |
| FR without story; story without AC; story without TC | 0; 0; 0 |
| ACs naming a missing TC / a TC of another story | 0 / 0 (of 210; was 11 / 47, see id-fixes.md) |
| Cases tied to a Playwright test by ID | 136 of 302 (re-run the tool for current figures) |
| Cases with no automated reference at all (Playwright or Vitest title) | 83 |

## How to read

1. Start at `RTM.md` section 3 to follow one requirement across; section 4 gives the case-level detail.
2. Read `coverage-summary.md` before relying on the matrix: it lists what is **not** traced or **not** automated.
3. Use `rtm.csv` for filtering and pivots. Columns include `ac_ids_other_story` (ID-drift hints) and `last_result_detail` (original text).
4. Results are those recorded in the case files (E2E-1 run, 2026-11-15) for the clinic.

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
