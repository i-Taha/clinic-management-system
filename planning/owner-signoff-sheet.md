# Owner sign-off sheet (decisions only the project owner can make)

Prepared 2026-12-04. Nothing on this sheet is decided yet. `planning/approval-log.md` records only your real decisions: when you have ticked your choices here, tell me "record my decisions" and I will copy them into the approval log with the date. The third column is my recommendation for an educational project with synthetic data; it is advice, not an approval.

## A. Decisions
| ID | Decision | My recommendation | Your decision (tick one) |
|----|----------|-------------------|--------------------------|
| DEC-01 | Passwords stored with salted PBKDF2-HMAC-SHA256 (600,000 iterations) instead of plain "SHA-256" | **Approve.** Plain SHA-256 is weak; this is still SHA-256 based | [ ] Approve  [ ] Reject  [ ] Change: |
| DEC-02 | Tamper-evident audit log (HMAC hash chain, ADR-010) | **Approve** | [ ] Approve  [ ] Reject  [ ] Change: |
| DEC-03 | No HTTPS on localhost (loopback only) | **Approve** for local use; any network use needs HTTPS first | [ ] Approve  [ ] Reject  [ ] Change: |
| DEC-04 | Clinical reference data stays labelled sample/placeholder (ICD-10 subset, vitals ranges, no max prescription duration) | **Approve** for a demo; real use needs approved sources | [ ] Approve  [ ] Reject  [ ] Change: |
| DEC-05 | Tax rate 0% by default (configurable) | **Approve** | [ ] Approve  [ ] Reject  [ ] Change: |
| DEC-06 | Break-glass emergency access built but switched off by default | **Approve** | [ ] Approve  [ ] Reject  [ ] Change: |
| DEC-07 | Clarification questions CQ-020 to CQ-023 handled by the documented defaults | **Approve** | [ ] Approve  [ ] Reject  [ ] Change: |
| DEC-08 | Nurses can read visit note text | **Approve** (needed for care); alternative: hide note bodies | [ ] Approve  [ ] Reject  [ ] Change: |
| DEC-09 | Only expired stock blocks dispensing (near-expiry only warns) | **Approve** | [ ] Approve  [ ] Reject  [ ] Change: |
| DEC-10 | Who may void an invoice: Admin and Billing Clerk (as built) or Admin only (business rule BR-BIL-07) | **Admin only** is safer; say "Admin only" and I will change the code and tests | [ ] As built  [ ] Admin only |
| DEC-12 | Push the project to a private GitHub repository | Your choice; the remote already holds the earlier commits, and newer commits are local | [ ] Push now  [ ] Not yet |
| DEC-13 | Accept change requests CHG-001 to CHG-012 (and the new CHG-013 for test-case and ID fixes) | **Approve** | [ ] Approve  [ ] Reject  [ ] Change: |
| DEC-14 | Master key protection: (a) I add Windows DPAPI wrapping (about 1 to 2 hours, with tests) or (b) accept file permissions plus BitLocker disk encryption for the demo | **(a)** if you want the security story to be strong; **(b)** is acceptable for a demo | [ ] (a) DPAPI  [ ] (b) accept |
| DEC-15 | Naming-rule interpretation (function-typed variables may be camelCase) | **Approve** | [ ] Approve  [ ] Reject  [ ] Change: |
| DEC-16 | Login p95 of 464 ms versus the 300 ms budget (caused by the deliberate password hashing cost) | **Waive** the login budget; keep re-measuring the others | [ ] Waive  [ ] Keep budget |
| DEC-17 | Signing a note does not complete the visit; no-show default; queue refresh 10 s; tax rounding half-up | **Approve** | [ ] Approve  [ ] Reject  [ ] Change: |
| DEC-18 | Audit and record retention default 10 years (state not specified), no automatic purge | **Approve** | [ ] Approve  [ ] Reject  [ ] Change: |

## B. Gates (what you would be signing)
| Gate | What it covers | Where to review | Your decision |
|------|----------------|-----------------|---------------|
| 1 | Constitution, guardrails | `specs/constitution.md`, `specs/guardrails.md` | [ ] Approve  [ ] Changes needed |
| 2 | Requirements, stories, acceptance criteria | `deliverables/01-specifications/` | [ ] Approve  [ ] Changes needed |
| 3 | Architecture and ADRs | `specs/architecture.md`, `architecture/adr/` | [ ] Approve  [ ] Changes needed |
| 4 | Data model | `specs/data-model.md`, `specs/database-schema.sql` | [ ] Approve  [ ] Changes needed |
| 5 | Security design, threat model, compliance matrix | `specs/security-design.md`, `threat-model.md`, `compliance-matrix.md` | [ ] Approve  [ ] Changes needed |
| 6 | Design system | `docs/design-system.md` | [ ] Approve  [ ] Changes needed |
| 7 | Sprint plan, backlog, risks | `deliverables/06-orchestration/evidence/` | [ ] Approve  [ ] Changes needed |
| 8 | Sprint acceptance (S0 to S7) | `planning/sprint-reports.md`, `planning/retrospectives/` | [ ] Approve all  [ ] Per sprint: |
| 9 | QA results | `deliverables/07-test-execution/` (refreshed after the full re-run) | [ ] Approve  [ ] Changes needed |
| 10 | Final demonstration | `deliverables/10-final-demonstration/` | [ ] Approve  [ ] Changes needed |
| 11 | GitHub push | see DEC-12 | [ ] Approve  [ ] Not yet |

## C. What I cannot do for you
Sign any gate, decide any item above, or provide a human review or legal opinion. Items marked "I will change" (DEC-10, DEC-14) are done only after you choose.
