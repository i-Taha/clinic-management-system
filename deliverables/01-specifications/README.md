# 01 Specifications / User stories

## Purpose

This folder presents the requirement side of the Clinic Management System (CMS) test effort: what the product must do (user stories and acceptance criteria). It is a read-only digest of the authoritative sources; nothing here replaces them.

## Index

| File | Content | Source |
|---|---|---|
| `user-stories.md` | All 65 clinic stories (230 points) grouped by module, with role / want / benefit, priority, points, AC IDs and counts, and a per-module summary | `specs/ba/user-stories.md`, `specs/ba/acceptance-criteria.md` |
| `acceptance-criteria-summary.md` | Counts of the 210 acceptance criteria per module and type, examples, link to the full file | `specs/ba/acceptance-criteria.md` |

## Key figures (script-derived)

| Item | Count |
|---|---|
| Clinic stories (58 US + 7 TS) | 65 |
| Story points | 230 |
| Functional requirements (FR) in `requirements.md` | 65 |
| Acceptance criteria | 210 |
| Test cases written for them (`testing/test-cases/`) | 303 (see `../02-ai-test-design/`) |

Re-checked by script on 2026-12-04 against `specs/ba/user-stories.md`, `acceptance-criteria.md` and `requirements.md` (65 stories, 230 points, 65 FR, 210 AC); the counts did not change since the first version of this folder. Every AC names a test case that exists and belongs to its story (`../03-traceability/coverage-summary.md`).

## How to read

- **IDs.** Module codes: M1 AUT, M2 PAT, M3 APT, M4 VIS, M5 RX, M6 BIL, M7 INV, M8 RPT, M9 AUD, M10 SET. A story `US-PAT-001` maps one to one to requirement `FR-PAT-001`. Technical stories use `TS-nnn` / `FR-TS-nnn`. Acceptance criteria use `AC-<MOD>-NNN-n`.
- **Priority** P1 (must) to P3 (could); **points** are story points on the Fibonacci scale; **sprint** S0..S5 is the planned sprint.
- The links to test cases and results are in `../02-ai-test-design/` and `../03-traceability/`.
- Source files are DRAFT v0.1 (pending Gate 2) in the BA folder; wording here is copied or shortened, never invented.
