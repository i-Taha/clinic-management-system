# Velocity and Burndown

Owner: Project Manager · 2026-11-15. Replaces the empty tables in `velocity.md` and `burndown.md` for reporting purposes (those files keep the method and the planned burndown). Story points are relative effort, not hours. Per the method, **velocity counts only accepted stories (Gate 8)**.

## 1. Accepted velocity
| Sprint | Planned pts | Accepted pts (velocity) |
|--------|-------------|--------------------------|
| S0 | 26 | **0** |
| S1 | 37 | **0** |
| S2 | 37 | **0** |
| S3 | 37 | **0** |
| S4 | 35 | **0** |
| S5 | 35 | **0** |
| S6 | 23 | **0** |
| S7 | 0 | 0 |
| **Total** | 230 | **0** |

No Gate 8 approval exists, so a valid velocity cannot be stated. The planning assumption (30 to 38 per sprint, target 34) has therefore **not been validated or refuted**. Re-planning triggers in `velocity.md` cannot be evaluated.

## 2. Delivered (built and tested, not accepted) points
Derived by summing the points of the stories that module reports mark Done or Partial, using the point values in `product-backlog.md` and the CHG-001 planned sprint (unapproved). This is **not** velocity and must not be used to forecast.

| Sprint | Planned | Delivered Done | Delivered Partial | Notes |
|--------|---------|----------------|--------------------|-------|
| S0 | 26 | 26 | 0 | one session, 2026-11-14 |
| S1 | 37 | 37 | 0 | TS-007 framework complete; its login specs were skipped until E2E-1 |
| S2 | 37 | 35 | 2 (US-PAT-006) | |
| S3 | 37 | 37 | 0 | VIS-002 on SAMPLE data |
| S4 | 35 | 35 | 0 | tax at 0 |
| S5 | 35 | 35 | 0 | AUT-006 disabled by default |
| S6 | 23 | 23 | 0 | |
| S7 | 0 | 0 | 0 | hardening: no points |
| Total | 230 | 228 | 2 | |

Several "Done" stories carry caveats (listed in `product-backlog.md` section A); counting them as delivered is the developers' status, not an accepted status.

## 3. Burndown (remaining points)
"Accepted remaining" starts at 230 and only falls with accepted stories, so it is **still 230**. "Delivered remaining" subtracts stories reported Done only.

| Point in time | Planned remaining (CHG-001) | Delivered remaining (not accepted) | Accepted remaining |
|---------------|------------------------------|-------------------------------------|---------------------|
| Start | 230 | 230 | 230 |
| End S0 | 204 | 204 | 230 |
| End S1 | 167 | 167 | 230 |
| End S2 | 130 | 132 (2 partial pts remain) | 230 |
| End S3 | 93 | 95 | 230 |
| End S4 | 58 | 60 | 230 |
| End S5 | 23 | 25 | 230 |
| End S6 | 0 | 2 | 230 |
| End S7 | 0 | 2 | 230 |

The "delivered" column is a cumulative reading by planned sprint. In reality the sprints were not completed in sequence: all modules were built within about one day (2026-11-14 to 2026-11-15) in parallel. Dates of individual sprint ends: not measured.

```mermaid
xychart-beta
    title "Remaining points: planned vs accepted"
    x-axis ["Start","S0","S1","S2","S3","S4","S5","S6"]
    y-axis "Points" 0 --> 240
    line [230,204,167,130,93,58,23,0]
    line [230,230,230,230,230,230,230,230]
```
(First line planned, second line accepted. The delivered-not-accepted line follows the planned line within 2 points.)

## 4. Time and estimation evidence
- S0: about 85 minutes actual vs 15 to 25 minutes estimated (project owner's figure, not in repo files). Points were never converted to hours; this is an estimation-quality signal only.
- S1 to S7 durations per sprint: **not measured**. Hardening passes ran 2026-11-14 23:00 (E2E) through 2026-11-15; PERF-1 run folders are stamped 2026-11-14 23:29 to 2026-11-15 02:10 (E2E and PERF overlapped on the same machine).
- Defect and fix work (BUG-004..006, PERF-01/02/05/06) carries no story points and is excluded from velocity.

## 5. Scope changes
No scope added or removed in points. Items added as non-story work: performance and test carry-over (`product-backlog.md` section B). Total scope remains 230 pts (CHG-001 unapproved).

## 6. What would make velocity measurable
Gate 8 decisions per sprint (or one explicit human decision to accept S0 to S7 as delivered), an independent review, and the DoD items still missing (Playwright per story was met only through E2E-1; demos not given).
