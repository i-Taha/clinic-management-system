# Test Cases - Cross-cutting Security

Format (master prompt 12.2): ID, requirement/story, title, type (Pos/Neg/Bnd/Sec/A11y), priority, preconditions + **data.json reference**, steps, expected result, automation target, last result.

Rules: all data comes from `testing/automation/testdata/data.json` (keys shown); messages are referenced by key under `messages.*` (text lives only in data.json). Last result is `Not run` until execution. AC mapping: `AC-<MOD>-NNN-1` = main success, `-2` = negative, `-3` = boundary/exception (to be reconciled with `specs/ba/acceptance-criteria.md` at Gate 2).


| ID | Story / Req | Title | Type | Pri | Preconditions and data reference (data.json keys) | Steps | Expected result | Automation | Last result |
|----|-------------|-------|------|-----|------------------------------------------------|-------|-----------------|-----------|-------------|
| TC-SEC-001 | G-xx / NFR | SQL injection across all text inputs and query params | Sec | P1 | securityPayloads.sqli | Send payloads to each endpoint | No SQL error, no extra data, 400/empty | API | Not run |
| TC-SEC-002 | G-xx / NFR | Stored XSS in patient name/notes is encoded on render | Sec | P1 | securityPayloads.xss | Save payload; view in lists, print, reports | Rendered as text; no script execution | UI | Not run |
| TC-SEC-003 | G-xx / NFR | CSRF token required on state-changing requests | Sec | P1 | - | POST without/with wrong token | 403 | API | Not run |
| TC-SEC-004 | G-xx / NFR | Security headers present (helmet set) | Sec | P1 | - | Read response headers | CSP, X-Content-Type-Options, frame protections present | API | Not run |
| TC-SEC-005 | G-xx / NFR | Session cookie flags HttpOnly, SameSite=Strict | Sec | P1 | - | Inspect Set-Cookie | Flags present | API | Not run |
| TC-SEC-006 | G-xx / NFR | Login rate limiting | Sec | P1 | - | Burst of login requests | 429 after limit | API | Not run |
| TC-SEC-007 | G-xx / NFR | Server listens on 127.0.0.1 only (G-16) | Sec | P1 | - | Connect via machine LAN IP | Connection refused | API | Not run |
| TC-SEC-008 | G-xx / NFR | No PHI/passwords/tokens in logs (G-06) | Sec | P1 | users.* ; patients.valid[0] | Exercise flows; grep logs | No matches | API | Not run |
| TC-SEC-009 | G-xx / NFR | Password hashes stored in required format (SHA-256 PBKDF2 construction) | Sec | P1 | - | Read users table | Salted, iterated format; no plaintext | API | Not run |
| TC-SEC-010 | G-xx / NFR | Errors expose no stack traces or SQL | Sec | P1 | - | Trigger server error | Generic message with correlation id | API | Not run |
| TC-SEC-011 | G-xx / NFR | IDOR: changing ids in URLs cannot reach data outside role permission | Sec | P1 | users.* | Iterate ids across roles | 403/404 | API | Not run |
| TC-SEC-012 | G-xx / NFR | Session fixation: new session id after login | Sec | P2 | - | Compare cookie before/after | Changed | API | Not run |
| TC-SEC-013 | G-xx / NFR | Dependency audit has no high/critical (G-18) | Sec | P1 | - | npm audit | None or documented exception | Static | Not run |
| TC-SEC-014 | G-xx / NFR | Deny-by-default: every route in route table has an explicit permission | Sec | P1 | - | Route inventory test | No unprotected route besides login/health | Unit | Not run |
