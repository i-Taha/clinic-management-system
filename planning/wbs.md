# Work Breakdown Structure (WBS)

Owner: Project Manager · Version 0.1

```
1 Clinic Management System
├── 1.1 Governance and Specification
│   ├── 1.1.1 Constitution, guardrails, compliance article
│   ├── 1.1.2 Requirements, stories, acceptance criteria, NFRs
│   ├── 1.1.3 Architecture, ADRs, data model, ERD, API spec
│   ├── 1.1.4 Security design, threat model, HIPAA matrix
│   └── 1.1.5 UX design system and prototype
├── 1.2 Planning and Management
│   ├── 1.2.1 Backlog, sprint plan, risk register, dependency matrix
│   ├── 1.2.2 Sprint execution management and reporting
│   └── 1.2.3 Change control, approvals, project state
├── 1.3 Foundation (S0)
│   ├── 1.3.1 Repo, tooling, lint naming rules, hooks
│   ├── 1.3.2 Module loader and fault isolation
│   ├── 1.3.3 One-click launcher and health
│   ├── 1.3.4 Synthetic data and seeds
│   ├── 1.3.5 CI skeleton
│   └── 1.3.6 UI shell and design system
├── 1.4 Core Platform (S1)
│   ├── 1.4.1 M1 Authentication, RBAC, users
│   ├── 1.4.2 M9 Audit log (hash chain)
│   ├── 1.4.3 PHI encryption at rest (US-SET-005)
│   └── 1.4.4 Playwright framework base (TS-007)
├── 1.5 Feature Modules (S2 to S6)
│   ├── 1.5.1 M2 Patients
│   ├── 1.5.2 M3 Appointments
│   ├── 1.5.3 M4 Clinical Visits
│   ├── 1.5.4 M5 Prescriptions and Lab
│   ├── 1.5.5 M6 Billing
│   ├── 1.5.6 M7 Inventory/Pharmacy
│   ├── 1.5.7 M8 Reports and Dashboard
│   ├── 1.5.8 M9 completion (viewer, verify, export)
│   └── 1.5.9 M10 Settings, backup, restore
├── 1.6 Quality Engineering
│   ├── 1.6.1 Test plan, cases (separate files), traceability
│   ├── 1.6.2 Playwright POM automation (data.json driven)
│   ├── 1.6.3 API, integration, contract tests
│   ├── 1.6.4 Accessibility testing
│   ├── 1.6.5 JMeter load tests
│   ├── 1.6.6 NBomber load/stress/soak tests
│   ├── 1.6.7 Bug log and known-issues log
│   └── 1.6.8 Security testing and scans
├── 1.7 Documentation
│   ├── 1.7.1 software-requirements.txt (install guides)
│   ├── 1.7.2 Local deployment guide, configuration, backup/restore guide
│   ├── 1.7.3 User guide, technical documentation
│   └── 1.7.4 Breach response procedure, risk analysis template, credentials file
└── 1.8 Release and Delivery (S7, S8)
    ├── 1.8.1 Hardening and regression
    ├── 1.8.2 Clean-machine deployment verification
    ├── 1.8.3 Final demo and approvals
    └── 1.8.4 GitHub push (after approval) and handover
```

Mapping: WBS 1.3 -> S0 (26 pts) · 1.4 -> S1 (37) · 1.5 -> S2 to S6 (167) · 1.6 and 1.8.1 -> S7 · 1.8.2 to 1.8.4 -> S8.
