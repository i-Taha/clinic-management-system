# Test Matrix

Coverage of test types per module (counts of test cases from `testing/test-cases/`). Updated by script/manually at each sprint.

| Module | Stories | Pos | Neg | Bnd | Sec | Unit | API | UI | Total |
|--------|---------|-----|-----|-----|-----|------|-----|----|-------|
| AUT | 6 | 11 | 11 | 4 | 2 | 1 | 18 | 16 | 28 |
| PAT | 8 | 12 | 11 | 3 | 1 | 1 | 18 | 15 | 27 |
| APT | 6 | 10 | 9 | 2 | 1 | 1 | 16 | 8 | 22 |
| VIS | 6 | 7 | 9 | 2 | 0 | 1 | 14 | 8 | 18 |
| RX | 5 | 8 | 5 | 2 | 0 | 0 | 8 | 10 | 15 |
| BIL | 7 | 11 | 10 | 4 | 0 | 3 | 23 | 8 | 25 |
| INV | 5 | 7 | 7 | 3 | 1 | 1 | 14 | 8 | 18 |
| RPT | 5 | 6 | 3 | 1 | 1 | 0 | 7 | 5 | 11 |
| AUD | 4 | 6 | 5 | 2 | 1 | 0 | 12 | 5 | 14 |
| SET | 6 | 8 | 6 | 2 | 2 | 1 | 13 | 6 | 18 |
| TS | 7 | 10 | 7 | 0 | 1 | 4 | 4 | 4 | 18 |

Cross-cutting: SEC 14 · ACC 7 · ISO 5 · DEP 4 · PRF 5.

## Role x feature access matrix to verify (negative RBAC tests)

Authoritative permission matrix lives in `specs/security-design.md`; each denial listed there must have an API test (`TC-AUT` RBAC cases + `TC-SEC` IDOR/deny-by-default cases).

## Browser / environment matrix

| Item | Values |
|------|--------|
| Browsers | Chromium (primary), Microsoft Edge (smoke), Firefox/WebKit (optional nightly) |
| Viewports | 1920x1080, 1366x768, 1024x768 (tablet) |
| OS | Windows 10/11 |
| Reference machine | 4 cores, 8 GB RAM, no GPU |
