# Clarification Questions

Status: DRAFT v0.1 · Statuses: Open, Answered, Pending Approval, Approved, Rejected, Not Applicable. Fields: Question ID, Question, Reason, Impact, Status, Human response, Approval status.

| ID | Question | Reason | Impact | Status | Human response | Approval status |
|----|----------|--------|--------|--------|----------------|-----------------|
| CQ-001 | Is the deployment one clinic on one machine with users taking turns? | Defines architecture and concurrency | Architecture, performance targets | Answered | Single machine, local, not client-server (human brief) | Approved |
| CQ-002 | Which modules are in the MVP? | Scope | Backlog, sprints | Answered | Patients and appointments; clinical visits and prescriptions; billing; inventory/pharmacy (plus login/roles, audit, reports) | Approved |
| CQ-003 | Which technology ecosystem? | Constraint on architect | ADR-001 | Answered | Well-known JS stack, browser-based, no obscure stacks | Approved |
| CQ-004 | How must passwords be stored? | Security | Auth design | Answered | SHA-256; implemented as salted PBKDF2-HMAC-SHA256 | Approved |
| CQ-005 | GitHub visibility? | Privacy of code | Release gate | Answered | Private | Approved |
| CQ-006 | What data may be used? | Privacy | Tests, demos | Answered | Synthetic only | Approved |
| CQ-007 | How should admin credentials work? | Usability | Seed, docs | Answered | Easy credentials in one documented file (local demo only) | Approved |
| CQ-008 | Currency, language, date format? | Localization | UI, billing | Answered | USD, English, US format (assumed, A7) | Approved |
| CQ-009 | Clinic size and type? | Performance sizing | NFR targets | Answered | General practice, about 3 doctors, about 100 patients/day | Approved |
| CQ-010 | Branding? | UI | Design system | Answered | Neutral placeholder name; logo configurable | Approved |
| CQ-011 | Controlled substances, mental-health or SUD records? | Legal scope (DEA, 42 CFR Part 2) | RX, INV | Answered | Not handled in MVP; controlled items blocked | Approved |
| CQ-012 | Which US state? | Retention and privacy law | BR-SET-04, BR-PAT-09 | Answered | Unknown; retention configurable, default 10 years | Approved |
| CQ-013 | Repository name? | Release | GitHub step | Answered | clinic-management-system | Approved |
| CQ-014 | Backup location? | Recovery | US-SET-003 | Answered | Local folder, configurable (default Documents\ClinicBackups), encrypted | Approved |
| CQ-015 | Performance budget acceptable? | Targets | NFR-001 to NFR-009 | Answered | Approved as is | Approved |
| CQ-016 | Are modules M1-M10 correct with nothing dropped or added? | Scope | Backlog | Answered | Approved as is | Approved |
| CQ-017 | Any must-have or forbidden libraries? | Constraints | ADRs | Answered | None; only well-known mainstream tools | Approved |
| CQ-018 | What exactly may break-glass override, given that all clinical roles can already access all patients by role? (Proposed: records flagged restricted, for example staff members who are also patients.) | Feature is meaningless without a defined restriction | US-AUT-006, BR-AUT-08, patient data model | Open | - | Pending - feature disabled until answered |
| CQ-019 | Which sales-tax rate (if any) applies to clinic services? Are medical services tax-exempt in the clinic's state? | Depends on state and service; not assumed | US-BIL-003, BR-BIL-03 | Open | - | Pending - tax rate 0 until answered |
| CQ-020 | Who supplies and approves the default vitals plausibility limits and the maximum prescription duration? (Proposed: a clinician approves values from a cited source; until then only numeric and positive checks apply.) | AI must not invent clinical values (G-12) | US-VIS-001, US-RX-001, BR-VIS-02, BR-RX-05 | Open | - | Pending |
| CQ-021 | Which official ICD-10 code list and subset size should be loaded? (Proposed: official CMS ICD-10-CM list, subset chosen by a Doctor.) | AI must not invent codes | US-VIS-002, BR-VIS-03, seed data | Open | - | Pending |
| CQ-022 | Approve the role-to-field visibility matrix for PHI masking (drafted in security design at Gate 5)? | Minimum necessary | US-PAT-008, BR-PAT-07 | Open | - | Pending Gate 5 |
| CQ-023 | Confirm the proposed assumptions A14 to A34 (see assumptions log), or change any? | Safe defaults need confirmation | Business rules, acceptance criteria | Open | - | Pending Gate 2 |
