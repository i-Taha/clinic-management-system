# Release Plan

Owner: Project Manager · Status: DRAFT (Gate 7)

## 1. Release scope
Release 1.0 (MVP): modules M1 to M10 as in the backlog (230 points). Out of scope: insurance claims, real payment gateway, SMS/email, patient portal, telemedicine, HL7/FHIR, e-prescribing transmission, cloud sync, multi-clinic, mobile.

## 2. Milestones
| Milestone | Sprint | Evidence |
|-----------|--------|----------|
| M-A Planning package approved | pre-S0 | Gates 1 to 7 in approval log; implementation approval phrase |
| M-B Skeleton running | S0 | One-click start, health OK |
| M-C Secure core | S1 | Roles, audit, encryption base |
| M-D Patient and scheduling | S2 | Registration and booking demo |
| M-E Clinical flow | S3 | Signed note and prescription |
| M-F Revenue flow | S4 | Invoice and payment |
| M-G Pharmacy and backup | S5 | Dispensing, backup |
| M-H Feature complete | S6 | Reports, restore |
| M-I Release candidate | S7 | Regression, performance, security sign-off |
| M-J Release 1.0 | S8 | Gates 9, 10, 11 approved; GitHub push |

## 3. Release criteria
- All P1 stories accepted; P2/P3 accepted or explicitly deferred with approval.
- No open critical/high defects; medium defects documented.
- Performance targets met (start < 5 s, idle RAM < 250 MB, p95 < 500 ms at 25 users, error rate < 1%) or exceptions approved.
- Security review signed off; `npm audit` clean of high/critical or exception approved; secret scan clean.
- HIPAA Technical Safeguards Compliance Matrix complete with the disclaimer and legal-review recommendation.
- Clean-machine setup using `setup-clinic.bat` and `start-clinic.bat` verified; restore test passed.
- Documentation complete: local deployment guide, user guide, technical documentation, software requirements file, credentials file.

## 4. Release steps
1. Create `release/1.0` from `develop`; freeze scope.
2. Run full regression, load/stress/soak, security checks.
3. Fix defects; re-test.
4. Final demo; human approval (Gates 9, 10).
5. Pre-push checks: no secrets, no database/key/backup files, README present.
6. **After Gate 11 approval only:** push to private repo `clinic-management-system`, tag `v1.0.0`, merge to `main`.
7. Handover documentation and final report.

## 5. Rollback and recovery
Local-only app: keep the previous release folder and the last encrypted backup; restore procedure in `docs/backup-restore-guide.md`.

## 6. Deployment strategy
Local Windows machine only. No cloud or production deployment without separate explicit approval (Gate 12, only if requested).
