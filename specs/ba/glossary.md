# Glossary

Status: DRAFT v0.1 (pending Gate 2)

| Term | Meaning |
|------|---------|
| ADR | Architecture Decision Record: a short document recording a significant technical decision, options and reason |
| AC | Acceptance criterion, written as Given-When-Then |
| Addendum | A dated, authored addition to a signed clinical note; the original is never changed |
| Audit log | Append-only record of who did what to which data and when |
| Break-glass | Logged emergency override of access restrictions with a mandatory reason |
| Controlled substance | A drug flagged as controlled; prescribing and dispensing are not supported in the MVP |
| CMS | Clinic Management System (this project) |
| DoD / DoR | Definition of Done / Definition of Ready |
| ePHI | Electronic protected health information |
| FEFO | First-expired, first-out: dispense the batch with the earliest expiry first |
| FR / NFR | Functional / Non-functional requirement |
| Guardrail | An enforceable, testable rule in `specs/guardrails.md` |
| HIPAA | US Health Insurance Portability and Accountability Act and its Privacy, Security and Breach Notification Rules |
| ICD-10 | International Classification of Diseases, 10th revision diagnosis codes; only a local subset from an official list is used |
| Invoice states | Draft, Issued, PartiallyPaid, Paid, Voided |
| Minimum necessary | Principle that each role sees only the PHI it needs |
| MRN | Medical record number: auto-generated, unique, immutable patient identifier |
| PBKDF2-HMAC-SHA256 | Password hashing construction (salted, iterated SHA-256) used to meet the SHA-256 requirement |
| PHI | Protected health information: individually identifiable health data |
| POM | Page Object Model: automation pattern with one class per page or component |
| RBAC | Role-based access control |
| Reference machine | 4 CPU cores, 8 GB RAM, no GPU, Windows 10/11, offline |
| SIMULATED | Label for features that imitate an external service (for example card payment) |
| Slot | The smallest bookable appointment time unit (default 15 minutes) |
| Soft delete / deactivate | Marking a record inactive instead of physically removing it |
| Synthetic data | Fictional generated data that does not describe real people |
| Visit | A clinical encounter linking one patient and one doctor; states Open and Signed |
| WCAG 2.1 AA | Web Content Accessibility Guidelines level targeted for the UI |
