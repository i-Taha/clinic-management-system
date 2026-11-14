# Breach Response Procedure (template)

Purpose: support the HIPAA Breach Notification Rule (45 CFR Part 164 Subpart D). This is a technical-team template, **not legal advice**; the clinic's privacy officer and legal counsel must adopt and adapt it. Verify current requirements with HHS before use.

## 1. Definitions
- **Security incident:** attempted or successful unauthorized access, use, disclosure, modification or destruction of information, or interference with system operations.
- **Breach:** unauthorized acquisition, access, use or disclosure of unsecured PHI that compromises its privacy or security, unless a documented risk assessment shows a low probability of compromise.

## 2. Roles
Privacy Officer (decision owner) · Security Officer (technical lead) · Admin (executes technical steps) · Legal counsel.

## 3. Steps
1. **Detect and report** — anyone who suspects an incident reports it immediately to the Security Officer. Sources: audit alerts, integrity-check failure (M9), lockout spikes, lost device, misdirected print/export.
2. **Contain** — disable affected accounts, stop the app (`scripts\stop-clinic.bat`), isolate the machine, preserve evidence (copy DB and audit log read-only; do not wipe).
3. **Assess** — use the audit log to determine who, what, when, how many patients, what data types; check whether data was encrypted (PHI fields are AES-256-GCM encrypted at rest; encryption state of the exposed copy matters).
4. **Risk assessment** — document the four factors: nature/extent of PHI, unauthorized person, whether PHI was actually acquired/viewed, extent mitigated. Record the conclusion.
5. **Notify (if a breach is determined)** — timelines and recipients (individuals, HHS, media for large breaches) are set by the Rule and any stricter state law; confirm with counsel. Do not rely on this template for deadlines.
6. **Remediate** — rotate keys and passwords, patch, restore from verified backup if needed, retrain staff.
7. **Document** — keep incident records for at least 6 years (45 CFR §164.316(b)(2); confirm state rules).
8. **Review** — root cause, update risk register (`planning/risk-register.md`) and guardrails if needed.

## 4. Incident record template
| Field | Value |
|-------|-------|
| Incident ID | |
| Date/time detected | |
| Reported by | |
| Description | |
| Systems/modules affected | |
| PHI types and approximate patient count | |
| Containment actions and time | |
| Risk assessment result | |
| Notification decision and dates | |
| Remediation | |
| Closed date / approver | |
