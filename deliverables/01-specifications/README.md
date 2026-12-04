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

## How to read

- **IDs.** Module codes: M1 AUT, M2 PAT, M3 APT, M4 VIS, M5 RX, M6 BIL, M7 INV, M8 RPT, M9 AUD, M10 SET. A story `US-PAT-001` maps one to one to requirement `FR-PAT-001`. Technical stories use `TS-nnn` / `FR-TS-nnn`. Acceptance criteria use `AC-<MOD>-NNN-n`.
- **Priority** P1 (must) to P3 (could); **points** are story points on the Fibonacci scale; **sprint** S0..S5 is the planned sprint.
- The links to test cases and results are in `../02-ai-test-design/` and `../03-traceability/`.
- Source files are DRAFT v0.1 (pending Gate 2) in the BA folder; wording here is copied or shortened, never invented.
