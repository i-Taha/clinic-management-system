# Velocity

Owner: Project Manager.

## Method
- Velocity = sum of story points of stories **accepted** (meeting Definition of Done and approved at Gate 8) in the sprint. Partially done stories count 0.
- Story points are relative size, not hours.
- Planning velocity for sprint N+1 = average of the last 3 sprints (after 3 sprints exist); until then use the assumption below.

## Initial assumption (no history; AI-simulated team, modest scope per sprint)
| Item | Value | Reason |
|------|-------|--------|
| Planning range | 30 to 38 points | Stories are small (2 to 8 pts), one developer-agent plus tester-agent per sprint with review and security activities |
| Planning target | 34 points | Midpoint |
| S0 expectation | 26 points | Setup-heavy, calibration sprint |
| Confidence | Low until S1 closes | Re-estimate after S0 and S1 |

## Re-planning triggers
- Measured velocity < 30 for a sprint: re-plan the next two sprints and move P2/P3 stories later.
- Measured velocity > 38 for two sprints: consider pulling forward P2 stories.
- Any sprint with > 20% carry-over: review estimation and DoR quality in the retrospective.

## History
| Sprint | Planned | Accepted | Carry-over | Notes |
|--------|---------|----------|------------|-------|
| S0 | 26 | | | |
| S1 | 37 | | | |
| S2 | 37 | | | |
| S3 | 37 | | | |
| S4 | 35 | | | |
| S5 | 35 | | | |
| S6 | 23 | | | |
