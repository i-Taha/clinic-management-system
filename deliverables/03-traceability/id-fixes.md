# ID fixes and additions (tester agent)

Status: made by the tester agent, **pending owner approval** (change log entry CHG-013). The edits described here changed no product behaviour or code; the "Last result" cells were rewritten afterwards by `update-results.mjs` (see section 7). Generated from the actual edits; the consistency check is `node deliverables/03-traceability/tools/build-rtm.mjs`.

## 1. Summary

| Measure | Before | After |
|---|---|---|
| ACs naming a TC that does not exist | 11 | 0 |
| ACs naming a TC of another story | 47 | 0 |
| ACs with a correct, existing TC of the same story | 152 of 210 | 210 of 210 |
| ACs whose reference text changed (including added second cases) | - | 157 |
| Test cases in the catalogue | 249 | 303 (302 added by this work plus a row for TC-ACC-000, added later) |
| Cross-cutting cases with a guardrail / NFR id in "Story / Req" | 0 of 35 (placeholder `G-xx / NFR`) | 35 of 35 |
| Stories with fewer cases than ACs | 8 | 1 (US-APT-006: 3 cases, 4 ACs; AC-3 and AC-4 are both covered by TC-APT-022) |

New cases by module: TS 8, AUT 7, AUD 2, PAT 11, APT 4, VIS 5, RX 3, BIL 6, INV 2, RPT 4, SET 1 (total 53).

## 2. Acceptance-criteria references corrected

Only the TC reference inside the parentheses of the AC line changed. The AC text, type and ID are untouched. The header sentence of `acceptance-criteria.md` was reworded from "exactly one test case" to "one or more".

| File | AC | Before | After | Reason |
|---|---|---|---|---|
| specs/ba/acceptance-criteria.md | AC-TS-001-1 | TC-DEP-001 | TC-TS-002 | Named TC belongs to cross-cutting; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-TS-001-2 | TC-DEP-002 | TC-TS-019 | Named TC belongs to cross-cutting; re-pointed to a new case added for this AC |
| specs/ba/acceptance-criteria.md | AC-TS-001-3 | TC-DEP-003 | TC-TS-020 | Named TC belongs to cross-cutting; re-pointed to a new case added for this AC |
| specs/ba/acceptance-criteria.md | AC-TS-002-1 | TC-ISO-001 | TC-TS-021 | Named TC belongs to cross-cutting; re-pointed to a new case added for this AC |
| specs/ba/acceptance-criteria.md | AC-TS-002-2 | TC-ISO-002 | TC-TS-005 | Named TC belongs to cross-cutting; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-TS-002-3 | TC-ISO-003 | TC-TS-022 | Named TC belongs to cross-cutting; re-pointed to a new case added for this AC |
| specs/ba/acceptance-criteria.md | AC-TS-003-1 | TC-DEP-004 | TC-TS-006 | Named TC belongs to cross-cutting; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-TS-003-2 | TC-DEP-005 | TC-TS-007 | Named TC does not exist; re-pointed to the existing case of the same story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-TS-003-3 | TC-DEP-006 | TC-TS-023 | Named TC does not exist; re-pointed to a new case of the same story |
| specs/ba/acceptance-criteria.md | AC-TS-004-1 | TC-DEP-007 | TC-TS-009 | Named TC does not exist; re-pointed to the existing case of the same story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-TS-004-2 | TC-DEP-008 | TC-TS-010 | Named TC does not exist; re-pointed to the existing case of the same story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-TS-005-1 | TC-DEP-009 | TC-TS-011 | Named TC does not exist; re-pointed to the existing case of the same story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-TS-005-2 | TC-DEP-010 | TC-TS-024 | Named TC does not exist; re-pointed to a new case of the same story |
| specs/ba/acceptance-criteria.md | AC-TS-006-1 | TC-ACC-001 | TC-TS-015 | Named TC belongs to cross-cutting; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-TS-006-2 | TC-ACC-002 | TC-TS-014 | Named TC belongs to cross-cutting; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-TS-006-3 | TC-ACC-003 | TC-TS-025 | Named TC belongs to cross-cutting; re-pointed to a new case added for this AC |
| specs/ba/acceptance-criteria.md | AC-TS-007-1 | TC-DEP-011 | TC-TS-016, TC-TS-018 | Named TC does not exist; re-pointed to the existing case of the same story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-TS-007-2 | TC-DEP-012 | TC-TS-017 | Named TC does not exist; re-pointed to the existing case of the same story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-TS-007-3 | TC-DEP-013 | TC-TS-026 | Named TC does not exist; re-pointed to a new case of the same story |
| specs/ba/acceptance-criteria.md | AC-AUT-001-3 | TC-AUT-003 | TC-AUT-029 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-AUT-002-1 | TC-AUT-005 | TC-AUT-030 | Named TC belongs to US-AUT-001; re-pointed to a new case added for this AC |
| specs/ba/acceptance-criteria.md | AC-AUT-002-2 | TC-AUT-006 | TC-AUT-031 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-AUT-002-3 | TC-AUT-007 | TC-AUT-009 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-AUT-002-4 | TC-AUT-008 | TC-AUT-006 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-AUT-002-5 | TC-AUT-009 | TC-AUT-032 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-AUT-003-3 | TC-AUT-012 | TC-AUT-033 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-AUT-004-1 | TC-AUT-015 | TC-AUT-016 | Named TC belongs to US-AUT-003; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-AUT-004-2 | TC-AUT-016 | TC-AUT-018 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-AUT-004-4 | TC-AUT-018 | TC-AUT-019 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-AUT-004-5 | TC-AUT-019 | TC-AUT-018 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-AUT-005-1 | TC-AUT-020 | TC-AUT-021 | Named TC belongs to US-AUT-004; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-AUT-005-2 | TC-AUT-021 | TC-AUT-023 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-AUT-005-3 | TC-AUT-022 | TC-AUT-024 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-AUT-005-4 | TC-AUT-023 | TC-AUT-034 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-AUT-006-1 | TC-AUT-024 | TC-AUT-025, TC-AUT-028 | Named TC belongs to US-AUT-005; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-AUT-006-2 | TC-AUT-025 | TC-AUT-026 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-AUT-006-3 | TC-AUT-026 | TC-AUT-027 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-AUT-006-4 | TC-AUT-027 | TC-AUT-035 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-AUD-001-1 | TC-AUD-001 | TC-AUD-002 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-AUD-001-2 | TC-AUD-002 | TC-AUD-001 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-AUD-001-3 | TC-AUD-003 | TC-AUD-003, TC-AUD-005 | Same-story case kept; added the further case(s) that also test this AC |
| specs/ba/acceptance-criteria.md | AC-AUD-001-4 | TC-AUD-004 | TC-AUD-015 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-AUD-001-5 | TC-AUD-005 | TC-AUD-004 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-AUD-002-4 | TC-AUD-009 | TC-AUD-016 | Named TC belongs to US-AUD-003; re-pointed to a new case added for this AC |
| specs/ba/acceptance-criteria.md | AC-AUD-003-1 | TC-AUD-010 | TC-AUD-009 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-AUD-003-2 | TC-AUD-011 | TC-AUD-010 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-AUD-003-3 | TC-AUD-012 | TC-AUD-011 | Named TC belongs to US-AUD-004; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-AUD-004-1 | TC-AUD-013 | TC-AUD-012 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-AUD-004-3 | TC-AUD-015 | TC-AUD-013 | Named TC does not exist; re-pointed to the existing case of the same story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-PAT-001-1 | TC-PAT-001 | TC-PAT-001, TC-PAT-005 | Same-story case kept; added the further case(s) that also test this AC |
| specs/ba/acceptance-criteria.md | AC-PAT-001-3 | TC-PAT-003 | TC-PAT-004 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-PAT-001-4 | TC-PAT-004 | TC-PAT-003 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-PAT-002-1 | TC-PAT-005 | TC-PAT-006 | Named TC belongs to US-PAT-001; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-PAT-002-4 | TC-PAT-008 | TC-PAT-009 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-PAT-002-5 | TC-PAT-009 | TC-PAT-028 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-PAT-003-2 | TC-PAT-011 | TC-PAT-029 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-PAT-003-3 | TC-PAT-012 | TC-PAT-030 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-PAT-004-1 | TC-PAT-013 | TC-PAT-013, TC-PAT-015 | Same-story case kept; added the further case(s) that also test this AC |
| specs/ba/acceptance-criteria.md | AC-PAT-004-2 | TC-PAT-014 | TC-PAT-031 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-PAT-004-3 | TC-PAT-015 | TC-PAT-014 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-PAT-005-2 | TC-PAT-017 | TC-PAT-032 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-PAT-005-3 | TC-PAT-018 | TC-PAT-033 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-PAT-006-1 | TC-PAT-020 | TC-PAT-020, TC-PAT-021 | Same-story case kept; added the further case(s) that also test this AC |
| specs/ba/acceptance-criteria.md | AC-PAT-006-2 | TC-PAT-021 | TC-PAT-020 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-PAT-006-3 | TC-PAT-022 | TC-PAT-034 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-PAT-006-4 | TC-PAT-023 | TC-PAT-035 | Named TC belongs to US-PAT-007; re-pointed to a new case added for this AC |
| specs/ba/acceptance-criteria.md | AC-PAT-007-1 | TC-PAT-024 | TC-PAT-023 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-PAT-007-2 | TC-PAT-025 | TC-PAT-036 | Named TC belongs to US-PAT-008; re-pointed to a new case added for this AC |
| specs/ba/acceptance-criteria.md | AC-PAT-008-1 | TC-PAT-026 | TC-PAT-025 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-PAT-008-2 | TC-PAT-027 | TC-PAT-037 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-PAT-008-3 | TC-PAT-028 | TC-PAT-038 | Named TC does not exist; re-pointed to a new case of the same story |
| specs/ba/acceptance-criteria.md | AC-APT-001-1 | TC-APT-001 | TC-APT-001, TC-APT-004 | Same-story case kept; added the further case(s) that also test this AC |
| specs/ba/acceptance-criteria.md | AC-APT-001-2 | TC-APT-002 | TC-APT-003 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-APT-001-3 | TC-APT-003 | TC-APT-002 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-APT-002-1 | TC-APT-004 | TC-APT-005 | Named TC belongs to US-APT-001; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-APT-002-2 | TC-APT-005 | TC-APT-006 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-APT-002-3 | TC-APT-006 | TC-APT-023 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-APT-003-1 | TC-APT-008 | TC-APT-009 | Named TC belongs to US-APT-002; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-APT-003-2 | TC-APT-009 | TC-APT-010, TC-APT-011 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-APT-003-3 | TC-APT-010 | TC-APT-024 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-APT-004-1 | TC-APT-011 | TC-APT-013, TC-APT-015 | Named TC belongs to US-APT-003; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-APT-004-2 | TC-APT-012 | TC-APT-014 | Named TC belongs to US-APT-003; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-APT-004-3 | TC-APT-013 | TC-APT-025 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-APT-005-1 | TC-APT-014 | TC-APT-017, TC-APT-018 | Named TC belongs to US-APT-004; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-APT-005-2 | TC-APT-015 | TC-APT-016 | Named TC belongs to US-APT-004; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-APT-005-3 | TC-APT-016 | TC-APT-026 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-APT-005-4 | TC-APT-017 | TC-APT-019 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-APT-006-1 | TC-APT-018 | TC-APT-020 | Named TC belongs to US-APT-005; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-APT-006-2 | TC-APT-019 | TC-APT-021 | Named TC belongs to US-APT-005; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-APT-006-3 | TC-APT-020 | TC-APT-022 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-APT-006-4 | TC-APT-021 | TC-APT-022 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-VIS-001-3 | TC-VIS-003 | TC-VIS-002 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-VIS-002-1 | TC-VIS-004 | TC-VIS-005 | Named TC belongs to US-VIS-001; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-VIS-002-2 | TC-VIS-005 | TC-VIS-006 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-VIS-002-3 | TC-VIS-006 | TC-VIS-007 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-VIS-003-1 | TC-VIS-007 | TC-VIS-008 | Named TC belongs to US-VIS-002; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-VIS-003-2 | TC-VIS-008 | TC-VIS-019 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-VIS-003-3 | TC-VIS-009 | TC-VIS-020 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-VIS-004-1 | TC-VIS-010 | TC-VIS-011 | Named TC belongs to US-VIS-003; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-VIS-004-2 | TC-VIS-011 | TC-VIS-021 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-VIS-005-1 | TC-VIS-013 | TC-VIS-014 | Named TC belongs to US-VIS-004; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-VIS-005-2 | TC-VIS-014 | TC-VIS-022 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-VIS-006-1 | TC-VIS-016 | TC-VIS-017 | Named TC belongs to US-VIS-005; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-VIS-006-2 | TC-VIS-017 | TC-VIS-023 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-RX-001-3 | TC-RX-003 | TC-RX-016 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-RX-001-4 | TC-RX-004 | TC-RX-003 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-RX-002-1 | TC-RX-005 | TC-RX-005, TC-RX-006 | Same-story case kept; added the further case(s) that also test this AC |
| specs/ba/acceptance-criteria.md | AC-RX-002-2 | TC-RX-006 | TC-RX-007 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-RX-002-3 | TC-RX-007 | TC-RX-008 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-RX-003-1 | TC-RX-008 | TC-RX-009, TC-RX-010 | Named TC belongs to US-RX-002; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-RX-003-2 | TC-RX-009 | TC-RX-017 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-RX-004-1 | TC-RX-010 | TC-RX-011 | Named TC belongs to US-RX-003; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-RX-004-2 | TC-RX-011 | TC-RX-012 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-RX-005-1 | TC-RX-012 | TC-RX-013 | Named TC belongs to US-RX-004; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-RX-005-2 | TC-RX-013 | TC-RX-014 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-RX-005-3 | TC-RX-014 | TC-RX-018 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-BIL-001-3 | TC-BIL-003 | TC-BIL-004 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-BIL-001-4 | TC-BIL-004 | TC-BIL-026 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-BIL-002-1 | TC-BIL-005 | TC-BIL-006 | Named TC belongs to US-BIL-001; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-BIL-002-2 | TC-BIL-006 | TC-BIL-007 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-BIL-002-3 | TC-BIL-007 | TC-BIL-008 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-BIL-002-4 | TC-BIL-008 | TC-BIL-027 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-BIL-003-1 | TC-BIL-009 | TC-BIL-010, TC-BIL-013 | Named TC belongs to US-BIL-002; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-BIL-003-2 | TC-BIL-010 | TC-BIL-011 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-BIL-003-4 | TC-BIL-012 | TC-BIL-028 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-BIL-004-1 | TC-BIL-013 | TC-BIL-014 | Named TC belongs to US-BIL-003; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-BIL-004-2 | TC-BIL-014 | TC-BIL-015 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-BIL-004-3 | TC-BIL-015 | TC-BIL-016 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-BIL-004-4 | TC-BIL-016 | TC-BIL-029 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-BIL-005-1 | TC-BIL-017 | TC-BIL-018 | Named TC belongs to US-BIL-004; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-BIL-005-2 | TC-BIL-018 | TC-BIL-030 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-BIL-005-3 | TC-BIL-019 | TC-BIL-019, TC-BIL-020 | Same-story case kept; added the further case(s) that also test this AC |
| specs/ba/acceptance-criteria.md | AC-BIL-006-1 | TC-BIL-020 | TC-BIL-021 | Named TC belongs to US-BIL-005; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-BIL-006-2 | TC-BIL-021 | TC-BIL-022 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-BIL-006-3 | TC-BIL-022 | TC-BIL-023 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-BIL-007-1 | TC-BIL-023 | TC-BIL-024 | Named TC belongs to US-BIL-006; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-BIL-007-2 | TC-BIL-024 | TC-BIL-031 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-INV-001-3 | TC-INV-003 | TC-INV-019 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-INV-003-1 | TC-INV-007 | TC-INV-007, TC-INV-008 | Same-story case kept; added the further case(s) that also test this AC |
| specs/ba/acceptance-criteria.md | AC-INV-003-2 | TC-INV-008 | TC-INV-009 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-INV-004-4 | TC-INV-013 | TC-INV-020 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-INV-005-1 | TC-INV-015 | TC-INV-016 | Named TC belongs to US-INV-004; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-INV-005-2 | TC-INV-016 | TC-INV-017 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-INV-005-3 | TC-INV-017 | TC-INV-018 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-RPT-001-3 | TC-RPT-003 | TC-RPT-012 | Named TC belongs to US-RPT-002; re-pointed to a new case added for this AC |
| specs/ba/acceptance-criteria.md | AC-RPT-002-1 | TC-RPT-004 | TC-RPT-003 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-RPT-002-2 | TC-RPT-005 | TC-RPT-013 | Named TC belongs to US-RPT-003; re-pointed to a new case added for this AC |
| specs/ba/acceptance-criteria.md | AC-RPT-003-1 | TC-RPT-006 | TC-RPT-005 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-RPT-003-2 | TC-RPT-007 | TC-RPT-014 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-RPT-005-3 | TC-RPT-011 | TC-RPT-015 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |
| specs/ba/acceptance-criteria.md | AC-SET-004-1 | TC-SET-009 | TC-SET-009, TC-SET-012 | Same-story case kept; added the further case(s) that also test this AC |
| specs/ba/acceptance-criteria.md | AC-SET-005-1 | TC-SET-012 | TC-SET-013 | Named TC belongs to US-SET-004; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-SET-005-2 | TC-SET-013 | TC-SET-014 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-SET-005-3 | TC-SET-014 | TC-SET-015 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text |
| specs/ba/acceptance-criteria.md | AC-SET-006-1 | TC-SET-015 | TC-SET-017 | Named TC belongs to US-SET-005; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-SET-006-2 | TC-SET-016 | TC-SET-018 | Named TC belongs to US-SET-005; re-pointed to the case of its own story that tests this AC |
| specs/ba/acceptance-criteria.md | AC-SET-006-3 | TC-SET-017 | TC-SET-019 | Named TC was in the same story but tests a different behaviour; re-pointed to the case that matches the AC text (new case added) |

## 3. Test cases added (53 cases; they were "Not run" when added, all now carry real results from 2026-12-04, see the case files)

Same table format and columns as the existing rows; IDs continue each file's numbering; each case is placed under its story heading. Where an AC is ambiguous the note is in the Expected result cell ("Note: ...").

| File | New ID | Story | Added for | Title |
|---|---|---|---|---|
| testing/test-cases/tc-isolation-deployment.md | TC-TS-019 | TS-001 | AC-TS-001-2 | Lint fails on PascalCase variable name |
| testing/test-cases/tc-isolation-deployment.md | TC-TS-020 | TS-001 | AC-TS-001-3 | Pre-commit hook blocks a staged secret-like string |
| testing/test-cases/tc-isolation-deployment.md | TC-TS-021 | TS-002 | AC-TS-002-1 | Module whose load function throws is marked degraded and others keep responding |
| testing/test-cases/tc-isolation-deployment.md | TC-TS-022 | TS-002 | AC-TS-002-3 | Circular dependency between two modules fails the dependency check |
| testing/test-cases/tc-isolation-deployment.md | TC-TS-023 | TS-003 | AC-TS-003-3 | Second launch does not start a second instance |
| testing/test-cases/tc-isolation-deployment.md | TC-TS-024 | TS-005 | AC-TS-005-2 | Lint error fails the workflow at the lint stage and nothing is deployed |
| testing/test-cases/tc-isolation-deployment.md | TC-TS-025 | TS-006 | AC-TS-006-3 | Shell pages have no critical or serious axe violations |
| testing/test-cases/tc-isolation-deployment.md | TC-TS-026 | TS-007 | AC-TS-007-3 | Changing baseUrl in data.json is picked up by every test |
| testing/test-cases/tc-auth.md | TC-AUT-029 | US-AUT-001 | AC-AUT-001-3 | Deactivated user gets the same generic login error |
| testing/test-cases/tc-auth.md | TC-AUT-030 | US-AUT-002 | AC-AUT-002-1 | Doctor can request a patient's visits via the API |
| testing/test-cases/tc-auth.md | TC-AUT-031 | US-AUT-002 | AC-AUT-002-2 | Receptionist calling a clinical-notes endpoint directly gets 403 and is audited |
| testing/test-cases/tc-auth.md | TC-AUT-032 | US-AUT-002 | AC-AUT-002-5 | Newly added endpoint without a permission mapping is denied by default |
| testing/test-cases/tc-auth.md | TC-AUT-033 | US-AUT-003 | AC-AUT-003-3 | Last active Admin cannot be deactivated |
| testing/test-cases/tc-auth.md | TC-AUT-034 | US-AUT-005 | AC-AUT-005-4 | Activity before the timeout extends the idle timer |
| testing/test-cases/tc-auth.md | TC-AUT-035 | US-AUT-006 | AC-AUT-006-4 | Access is revoked when the break-glass window ends |
| testing/test-cases/tc-audit.md | TC-AUD-015 | US-AUD-001 | AC-AUD-001-4 | Failed audit write rejects the PHI action |
| testing/test-cases/tc-audit.md | TC-AUD-016 | US-AUD-002 | AC-AUD-002-4 | Opening the audit viewer is itself audited |
| testing/test-cases/tc-patients.md | TC-PAT-028 | US-PAT-002 | AC-PAT-002-5 | Search records a SEARCH audit event without the search values |
| testing/test-cases/tc-patients.md | TC-PAT-029 | US-PAT-003 | AC-PAT-003-2 | MRN stays read-only on edit |
| testing/test-cases/tc-patients.md | TC-PAT-030 | US-PAT-003 | AC-PAT-003-3 | Stale edit shows a conflict and overwrites nothing |
| testing/test-cases/tc-patients.md | TC-PAT-031 | US-PAT-004 | AC-PAT-004-2 | No matching patient gives no duplicate warning |
| testing/test-cases/tc-patients.md | TC-PAT-032 | US-PAT-005 | AC-PAT-005-2 | Explicit No known allergies is shown on the banner |
| testing/test-cases/tc-patients.md | TC-PAT-033 | US-PAT-005 | AC-PAT-005-3 | Allergy with empty substance rejected |
| testing/test-cases/tc-patients.md | TC-PAT-034 | US-PAT-006 | AC-PAT-006-3 | Deactivation blocked while future appointments exist |
| testing/test-cases/tc-patients.md | TC-PAT-035 | US-PAT-006 | AC-PAT-006-4 | Non-Admin deactivation returns 403 |
| testing/test-cases/tc-patients.md | TC-PAT-036 | US-PAT-007 | AC-PAT-007-2 | Missing acknowledgment shows a banner but does not block work |
| testing/test-cases/tc-patients.md | TC-PAT-037 | US-PAT-008 | AC-PAT-008-2 | Doctor sees full clinical and demographic data |
| testing/test-cases/tc-patients.md | TC-PAT-038 | US-PAT-008 | AC-PAT-008-3 | Masked value is absent from the API response |
| testing/test-cases/tc-appointments.md | TC-APT-023 | US-APT-002 | AC-APT-002-3 | Booking for a deactivated patient rejected |
| testing/test-cases/tc-appointments.md | TC-APT-024 | US-APT-003 | AC-APT-003-3 | Cancelling a Completed appointment rejected |
| testing/test-cases/tc-appointments.md | TC-APT-025 | US-APT-004 | AC-APT-004-3 | Adjacent back-to-back slots are both accepted |
| testing/test-cases/tc-appointments.md | TC-APT-026 | US-APT-005 | AC-APT-005-3 | Queue board refreshes automatically within 30 seconds |
| testing/test-cases/tc-visits.md | TC-VIS-019 | US-VIS-003 | AC-VIS-003-2 | Nurse cannot write clinical notes (403) while vitals entry works |
| testing/test-cases/tc-visits.md | TC-VIS-020 | US-VIS-003 | AC-VIS-003-3 | Signing with an empty chief complaint reports the missing field |
| testing/test-cases/tc-visits.md | TC-VIS-021 | US-VIS-004 | AC-VIS-004-2 | A different Doctor cannot sign the note |
| testing/test-cases/tc-visits.md | TC-VIS-022 | US-VIS-005 | AC-VIS-005-2 | Empty addendum rejected |
| testing/test-cases/tc-visits.md | TC-VIS-023 | US-VIS-006 | AC-VIS-006-2 | Billing Clerk requesting visit history gets 403 |
| testing/test-cases/tc-prescriptions.md | TC-RX-016 | US-RX-001 | AC-RX-001-3 | Controlled-flagged drug is blocked with a not-supported message |
| testing/test-cases/tc-prescriptions.md | TC-RX-017 | US-RX-003 | AC-RX-003-2 | Billing Clerk print request returns 403 |
| testing/test-cases/tc-prescriptions.md | TC-RX-018 | US-RX-005 | AC-RX-005-3 | Corrected lab result keeps the previous value in history |
| testing/test-cases/tc-billing.md | TC-BIL-026 | US-BIL-001 | AC-BIL-001-4 | Deactivating a used service leaves past invoices unchanged |
| testing/test-cases/tc-billing.md | TC-BIL-027 | US-BIL-002 | AC-BIL-002-4 | Issued invoice cannot be edited; only Admin can void |
| testing/test-cases/tc-billing.md | TC-BIL-028 | US-BIL-003 | AC-BIL-003-4 | Tax rate 0 adds no tax |
| testing/test-cases/tc-billing.md | TC-BIL-029 | US-BIL-004 | AC-BIL-004-4 | Simulated decline leaves the balance unchanged |
| testing/test-cases/tc-billing.md | TC-BIL-030 | US-BIL-005 | AC-BIL-005-2 | Outstanding list shows invoices with balance amounts |
| testing/test-cases/tc-billing.md | TC-BIL-031 | US-BIL-007 | AC-BIL-007-2 | Draft invoice prints with a DRAFT mark |
| testing/test-cases/tc-inventory.md | TC-INV-019 | US-INV-001 | AC-INV-001-3 | Deactivated item cannot be prescribed and history is kept |
| testing/test-cases/tc-inventory.md | TC-INV-020 | US-INV-004 | AC-INV-004-4 | Controlled-flagged item cannot be dispensed |
| testing/test-cases/tc-reports.md | TC-RPT-012 | US-RPT-001 | AC-RPT-001-3 | Dashboards at 25 concurrent users stay under p95 500 ms |
| testing/test-cases/tc-reports.md | TC-RPT-013 | US-RPT-002 | AC-RPT-002-2 | End date before start date rejected |
| testing/test-cases/tc-reports.md | TC-RPT-014 | US-RPT-003 | AC-RPT-003-2 | Revenue is net of approved refunds |
| testing/test-cases/tc-reports.md | TC-RPT-015 | US-RPT-005 | AC-RPT-005-3 | Print view shows a print-friendly layout |
| testing/test-cases/tc-settings.md | TC-SET-019 | US-SET-006 | AC-SET-006-3 | No automatic purge occurs in the MVP |

## 4. Cross-cutting cases: guardrail / NFR reference

The "Story / Req" cell of the 35 cross-cutting cases held the placeholder `G-xx / NFR` (SEC, ACC) or `NFR / TS` (ISO, DEP, PRF). It now lists the guardrail and/or NFR ids, comma separated (`G-nn`, `NFR-nnn`). Guardrail ids come from `specs/guardrails.md`, NFR ids from `specs/ba/non-functional-requirements.md`. SEC-002 and SEC-004 have no dedicated NFR; the nearest one is used (NFR-020 input validation, NFR-014 session / headers).

| File | Case | Before | After | Reason |
|---|---|---|---|---|
| testing/test-cases/tc-accessibility.md | TC-ACC-001 | G-xx / NFR | G-24, NFR-017 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-accessibility.md | TC-ACC-002 | G-xx / NFR | G-24, NFR-017 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-accessibility.md | TC-ACC-003 | G-xx / NFR | G-24, NFR-017 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-accessibility.md | TC-ACC-004 | G-xx / NFR | G-24, NFR-017 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-accessibility.md | TC-ACC-005 | G-xx / NFR | G-24, NFR-018 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-accessibility.md | TC-ACC-006 | G-xx / NFR | G-24, NFR-019 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-accessibility.md | TC-ACC-007 | G-xx / NFR | G-24, NFR-017 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-isolation-deployment.md | TC-ISO-001 | NFR / TS | G-26, NFR-021 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-isolation-deployment.md | TC-ISO-002 | NFR / TS | G-26, NFR-021 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-isolation-deployment.md | TC-ISO-003 | NFR / TS | G-26, NFR-021 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-isolation-deployment.md | TC-ISO-004 | NFR / TS | G-26, NFR-021 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-isolation-deployment.md | TC-ISO-005 | NFR / TS | G-26, NFR-021 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-isolation-deployment.md | TC-DEP-001 | NFR / TS | NFR-010, NFR-024 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-isolation-deployment.md | TC-DEP-002 | NFR / TS | NFR-001, NFR-010 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-isolation-deployment.md | TC-DEP-003 | NFR / TS | G-05, NFR-022 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-isolation-deployment.md | TC-DEP-004 | NFR / TS | NFR-024 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-isolation-deployment.md | TC-PRF-001 | NFR / TS | NFR-001 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-isolation-deployment.md | TC-PRF-002 | NFR / TS | NFR-002, NFR-003 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-isolation-deployment.md | TC-PRF-003 | NFR / TS | NFR-004, NFR-005 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-isolation-deployment.md | TC-PRF-004 | NFR / TS | NFR-005, NFR-007 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-isolation-deployment.md | TC-PRF-005 | NFR / TS | NFR-008 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-security.md | TC-SEC-001 | G-xx / NFR | NFR-020 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-security.md | TC-SEC-002 | G-xx / NFR | NFR-020 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-security.md | TC-SEC-003 | G-xx / NFR | NFR-014 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-security.md | TC-SEC-004 | G-xx / NFR | NFR-014 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-security.md | TC-SEC-005 | G-xx / NFR | NFR-014 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-security.md | TC-SEC-006 | G-xx / NFR | G-30, NFR-012 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-security.md | TC-SEC-007 | G-xx / NFR | G-16, NFR-011 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-security.md | TC-SEC-008 | G-xx / NFR | G-06, NFR-016 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-security.md | TC-SEC-009 | G-xx / NFR | NFR-012 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-security.md | TC-SEC-010 | G-xx / NFR | G-06, NFR-016 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-security.md | TC-SEC-011 | G-xx / NFR | G-13, NFR-012 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-security.md | TC-SEC-012 | G-xx / NFR | NFR-014 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-security.md | TC-SEC-013 | G-xx / NFR | G-18, NFR-027 | Placeholder replaced by the guardrail / NFR the case verifies |
| testing/test-cases/tc-security.md | TC-SEC-014 | G-xx / NFR | G-13, NFR-012 | Placeholder replaced by the guardrail / NFR the case verifies |

## 5. Other documents brought in line (derived from the case files and the AC file)

AC and TC lists per story were regenerated; "Last result", result text, status and defect columns were not touched. The matrix total changed from 249 to 302 cases. In `testing/traceability-matrix.md` the TS rows now carry their FR and AC range (before: "-" and "n/a (technical)").

| File | Story / FR and field | Before | After |
|---|---|---|---|
| testing/traceability-matrix.md | TS-001 FR | - | FR-TS-001 |
| testing/traceability-matrix.md | TS-001 AC | n/a (technical) | AC-TS-001-1 .. AC-TS-001-3 |
| testing/traceability-matrix.md | TS-001 TC | TC-TS-001, TC-TS-002, TC-TS-003 | TC-TS-001, TC-TS-002, TC-TS-003, TC-TS-019, TC-TS-020 |
| testing/traceability-matrix.md | TS-002 FR | - | FR-TS-002 |
| testing/traceability-matrix.md | TS-002 AC | n/a (technical) | AC-TS-002-1 .. AC-TS-002-3 |
| testing/traceability-matrix.md | TS-002 TC | TC-TS-004, TC-TS-005 | TC-TS-004, TC-TS-005, TC-TS-021, TC-TS-022 |
| testing/traceability-matrix.md | TS-003 FR | - | FR-TS-003 |
| testing/traceability-matrix.md | TS-003 AC | n/a (technical) | AC-TS-003-1 .. AC-TS-003-3 |
| testing/traceability-matrix.md | TS-003 TC | TC-TS-006, TC-TS-007, TC-TS-008 | TC-TS-006, TC-TS-007, TC-TS-008, TC-TS-023 |
| testing/traceability-matrix.md | TS-004 FR | - | FR-TS-004 |
| testing/traceability-matrix.md | TS-004 AC | n/a (technical) | AC-TS-004-1 .. AC-TS-004-2 |
| testing/traceability-matrix.md | TS-005 FR | - | FR-TS-005 |
| testing/traceability-matrix.md | TS-005 AC | n/a (technical) | AC-TS-005-1 .. AC-TS-005-2 |
| testing/traceability-matrix.md | TS-005 TC | TC-TS-011, TC-TS-012 | TC-TS-011, TC-TS-012, TC-TS-024 |
| testing/traceability-matrix.md | TS-006 FR | - | FR-TS-006 |
| testing/traceability-matrix.md | TS-006 AC | n/a (technical) | AC-TS-006-1 .. AC-TS-006-3 |
| testing/traceability-matrix.md | TS-006 TC | TC-TS-013, TC-TS-014, TC-TS-015 | TC-TS-013, TC-TS-014, TC-TS-015, TC-TS-025 |
| testing/traceability-matrix.md | TS-007 FR | - | FR-TS-007 |
| testing/traceability-matrix.md | TS-007 AC | n/a (technical) | AC-TS-007-1 .. AC-TS-007-3 |
| testing/traceability-matrix.md | TS-007 TC | TC-TS-016, TC-TS-017, TC-TS-018 | TC-TS-016, TC-TS-017, TC-TS-018, TC-TS-026 |
| testing/traceability-matrix.md | US-AUT-001 AC | AC-AUT-001-1 .. AC-AUT-001-3 | AC-AUT-001-1 .. AC-AUT-001-4 |
| testing/traceability-matrix.md | US-AUT-001 TC | TC-AUT-001, TC-AUT-002, TC-AUT-003, TC-AUT-004, TC-AUT-005 | TC-AUT-001, TC-AUT-002, TC-AUT-003, TC-AUT-004, TC-AUT-005, TC-AUT-029 |
| testing/traceability-matrix.md | US-AUT-002 AC | AC-AUT-002-1 .. AC-AUT-002-2 | AC-AUT-002-1 .. AC-AUT-002-5 |
| testing/traceability-matrix.md | US-AUT-002 TC | TC-AUT-006, TC-AUT-007, TC-AUT-008, TC-AUT-009 | TC-AUT-006, TC-AUT-007, TC-AUT-008, TC-AUT-009, TC-AUT-030, TC-AUT-031, TC-AUT-032 |
| testing/traceability-matrix.md | US-AUT-003 AC | AC-AUT-003-1 .. AC-AUT-003-3 | AC-AUT-003-1 .. AC-AUT-003-5 |
| testing/traceability-matrix.md | US-AUT-003 TC | TC-AUT-010, TC-AUT-011, TC-AUT-012, TC-AUT-013, TC-AUT-014, TC-AUT-015 | TC-AUT-010, TC-AUT-011, TC-AUT-012, TC-AUT-013, TC-AUT-014, TC-AUT-015, TC-AUT-033 |
| testing/traceability-matrix.md | US-AUT-004 AC | AC-AUT-004-1 .. AC-AUT-004-3 | AC-AUT-004-1 .. AC-AUT-004-5 |
| testing/traceability-matrix.md | US-AUT-005 AC | AC-AUT-005-1 .. AC-AUT-005-3 | AC-AUT-005-1 .. AC-AUT-005-4 |
| testing/traceability-matrix.md | US-AUT-005 TC | TC-AUT-021, TC-AUT-022, TC-AUT-023, TC-AUT-024 | TC-AUT-021, TC-AUT-022, TC-AUT-023, TC-AUT-024, TC-AUT-034 |
| testing/traceability-matrix.md | US-AUT-006 AC | AC-AUT-006-1 .. AC-AUT-006-2 | AC-AUT-006-1 .. AC-AUT-006-4 |
| testing/traceability-matrix.md | US-AUT-006 TC | TC-AUT-025, TC-AUT-026, TC-AUT-027, TC-AUT-028 | TC-AUT-025, TC-AUT-026, TC-AUT-027, TC-AUT-028, TC-AUT-035 |
| testing/traceability-matrix.md | US-AUD-001 AC | AC-AUD-001-1 .. AC-AUD-001-2 | AC-AUD-001-1 .. AC-AUD-001-5 |
| testing/traceability-matrix.md | US-AUD-001 TC | TC-AUD-001, TC-AUD-002, TC-AUD-003, TC-AUD-004, TC-AUD-005 | TC-AUD-001, TC-AUD-002, TC-AUD-003, TC-AUD-004, TC-AUD-005, TC-AUD-015 |
| testing/traceability-matrix.md | US-AUD-002 AC | AC-AUD-002-1 .. AC-AUD-002-3 | AC-AUD-002-1 .. AC-AUD-002-4 |
| testing/traceability-matrix.md | US-AUD-002 TC | TC-AUD-006, TC-AUD-007, TC-AUD-008 | TC-AUD-006, TC-AUD-007, TC-AUD-008, TC-AUD-016 |
| testing/traceability-matrix.md | US-AUD-004 AC | AC-AUD-004-1 .. AC-AUD-004-2 | AC-AUD-004-1 .. AC-AUD-004-3 |
| testing/traceability-matrix.md | US-PAT-001 AC | AC-PAT-001-1 .. AC-PAT-001-3 | AC-PAT-001-1 .. AC-PAT-001-4 |
| testing/traceability-matrix.md | US-PAT-002 AC | AC-PAT-002-1 .. AC-PAT-002-3 | AC-PAT-002-1 .. AC-PAT-002-5 |
| testing/traceability-matrix.md | US-PAT-002 TC | TC-PAT-006, TC-PAT-007, TC-PAT-008, TC-PAT-009 | TC-PAT-006, TC-PAT-007, TC-PAT-008, TC-PAT-009, TC-PAT-028 |
| testing/traceability-matrix.md | US-PAT-003 AC | AC-PAT-003-1 .. AC-PAT-003-2 | AC-PAT-003-1 .. AC-PAT-003-3 |
| testing/traceability-matrix.md | US-PAT-003 TC | TC-PAT-010, TC-PAT-011, TC-PAT-012 | TC-PAT-010, TC-PAT-011, TC-PAT-012, TC-PAT-029, TC-PAT-030 |
| testing/traceability-matrix.md | US-PAT-004 AC | AC-PAT-004-1 .. AC-PAT-004-2 | AC-PAT-004-1 .. AC-PAT-004-3 |
| testing/traceability-matrix.md | US-PAT-004 TC | TC-PAT-013, TC-PAT-014, TC-PAT-015 | TC-PAT-013, TC-PAT-014, TC-PAT-015, TC-PAT-031 |
| testing/traceability-matrix.md | US-PAT-005 AC | AC-PAT-005-1 .. AC-PAT-005-3 | AC-PAT-005-1 .. AC-PAT-005-4 |
| testing/traceability-matrix.md | US-PAT-005 TC | TC-PAT-016, TC-PAT-017, TC-PAT-018, TC-PAT-019 | TC-PAT-016, TC-PAT-017, TC-PAT-018, TC-PAT-019, TC-PAT-032, TC-PAT-033 |
| testing/traceability-matrix.md | US-PAT-006 AC | AC-PAT-006-1 .. AC-PAT-006-2 | AC-PAT-006-1 .. AC-PAT-006-4 |
| testing/traceability-matrix.md | US-PAT-006 TC | TC-PAT-020, TC-PAT-021, TC-PAT-022 | TC-PAT-020, TC-PAT-021, TC-PAT-022, TC-PAT-034, TC-PAT-035 |
| testing/traceability-matrix.md | US-PAT-007 TC | TC-PAT-023, TC-PAT-024 | TC-PAT-023, TC-PAT-024, TC-PAT-036 |
| testing/traceability-matrix.md | US-PAT-008 AC | AC-PAT-008-1 .. AC-PAT-008-2 | AC-PAT-008-1 .. AC-PAT-008-3 |
| testing/traceability-matrix.md | US-PAT-008 TC | TC-PAT-025, TC-PAT-026, TC-PAT-027 | TC-PAT-025, TC-PAT-026, TC-PAT-027, TC-PAT-037, TC-PAT-038 |
| testing/traceability-matrix.md | US-APT-002 AC | AC-APT-002-1 .. AC-APT-002-3 | AC-APT-002-1 .. AC-APT-002-4 |
| testing/traceability-matrix.md | US-APT-002 TC | TC-APT-005, TC-APT-006, TC-APT-007, TC-APT-008 | TC-APT-005, TC-APT-006, TC-APT-007, TC-APT-008, TC-APT-023 |
| testing/traceability-matrix.md | US-APT-003 AC | AC-APT-003-1 .. AC-APT-003-2 | AC-APT-003-1 .. AC-APT-003-3 |
| testing/traceability-matrix.md | US-APT-003 TC | TC-APT-009, TC-APT-010, TC-APT-011, TC-APT-012 | TC-APT-009, TC-APT-010, TC-APT-011, TC-APT-012, TC-APT-024 |
| testing/traceability-matrix.md | US-APT-004 AC | AC-APT-004-1 | AC-APT-004-1 .. AC-APT-004-3 |
| testing/traceability-matrix.md | US-APT-004 TC | TC-APT-013, TC-APT-014, TC-APT-015 | TC-APT-013, TC-APT-014, TC-APT-015, TC-APT-025 |
| testing/traceability-matrix.md | US-APT-005 AC | AC-APT-005-1 .. AC-APT-005-2 | AC-APT-005-1 .. AC-APT-005-4 |
| testing/traceability-matrix.md | US-APT-005 TC | TC-APT-016, TC-APT-017, TC-APT-018, TC-APT-019 | TC-APT-016, TC-APT-017, TC-APT-018, TC-APT-019, TC-APT-026 |
| testing/traceability-matrix.md | US-APT-006 AC | AC-APT-006-1 .. AC-APT-006-2 | AC-APT-006-1 .. AC-APT-006-4 |
| testing/traceability-matrix.md | US-VIS-002 AC | AC-VIS-002-1 .. AC-VIS-002-2 | AC-VIS-002-1 .. AC-VIS-002-3 |
| testing/traceability-matrix.md | US-VIS-003 TC | TC-VIS-008, TC-VIS-009, TC-VIS-010 | TC-VIS-008, TC-VIS-009, TC-VIS-010, TC-VIS-019, TC-VIS-020 |
| testing/traceability-matrix.md | US-VIS-004 AC | AC-VIS-004-1 .. AC-VIS-004-2 | AC-VIS-004-1 .. AC-VIS-004-3 |
| testing/traceability-matrix.md | US-VIS-004 TC | TC-VIS-011, TC-VIS-012, TC-VIS-013 | TC-VIS-011, TC-VIS-012, TC-VIS-013, TC-VIS-021 |
| testing/traceability-matrix.md | US-VIS-005 AC | AC-VIS-005-1 .. AC-VIS-005-2 | AC-VIS-005-1 .. AC-VIS-005-3 |
| testing/traceability-matrix.md | US-VIS-005 TC | TC-VIS-014, TC-VIS-015, TC-VIS-016 | TC-VIS-014, TC-VIS-015, TC-VIS-016, TC-VIS-022 |
| testing/traceability-matrix.md | US-VIS-006 TC | TC-VIS-017, TC-VIS-018 | TC-VIS-017, TC-VIS-018, TC-VIS-023 |
| testing/traceability-matrix.md | US-RX-001 AC | AC-RX-001-1 .. AC-RX-001-3 | AC-RX-001-1 .. AC-RX-001-4 |
| testing/traceability-matrix.md | US-RX-001 TC | TC-RX-001, TC-RX-002, TC-RX-003, TC-RX-004 | TC-RX-001, TC-RX-002, TC-RX-003, TC-RX-004, TC-RX-016 |
| testing/traceability-matrix.md | US-RX-002 AC | AC-RX-002-1 .. AC-RX-002-2 | AC-RX-002-1 .. AC-RX-002-3 |
| testing/traceability-matrix.md | US-RX-003 AC | AC-RX-003-1 | AC-RX-003-1 .. AC-RX-003-2 |
| testing/traceability-matrix.md | US-RX-003 TC | TC-RX-009, TC-RX-010 | TC-RX-009, TC-RX-010, TC-RX-017 |
| testing/traceability-matrix.md | US-RX-005 TC | TC-RX-013, TC-RX-014, TC-RX-015 | TC-RX-013, TC-RX-014, TC-RX-015, TC-RX-018 |
| testing/traceability-matrix.md | US-BIL-001 AC | AC-BIL-001-1 .. AC-BIL-001-3 | AC-BIL-001-1 .. AC-BIL-001-4 |
| testing/traceability-matrix.md | US-BIL-001 TC | TC-BIL-001, TC-BIL-002, TC-BIL-003, TC-BIL-004, TC-BIL-005 | TC-BIL-001, TC-BIL-002, TC-BIL-003, TC-BIL-004, TC-BIL-005, TC-BIL-026 |
| testing/traceability-matrix.md | US-BIL-002 AC | AC-BIL-002-1 .. AC-BIL-002-2 | AC-BIL-002-1 .. AC-BIL-002-4 |
| testing/traceability-matrix.md | US-BIL-002 TC | TC-BIL-006, TC-BIL-007, TC-BIL-008, TC-BIL-009 | TC-BIL-006, TC-BIL-007, TC-BIL-008, TC-BIL-009, TC-BIL-027 |
| testing/traceability-matrix.md | US-BIL-003 AC | AC-BIL-003-1 .. AC-BIL-003-2 | AC-BIL-003-1 .. AC-BIL-003-4 |
| testing/traceability-matrix.md | US-BIL-003 TC | TC-BIL-010, TC-BIL-011, TC-BIL-012, TC-BIL-013 | TC-BIL-010, TC-BIL-011, TC-BIL-012, TC-BIL-013, TC-BIL-028 |
| testing/traceability-matrix.md | US-BIL-004 AC | AC-BIL-004-1 .. AC-BIL-004-2 | AC-BIL-004-1 .. AC-BIL-004-4 |
| testing/traceability-matrix.md | US-BIL-004 TC | TC-BIL-014, TC-BIL-015, TC-BIL-016, TC-BIL-017 | TC-BIL-014, TC-BIL-015, TC-BIL-016, TC-BIL-017, TC-BIL-029 |
| testing/traceability-matrix.md | US-BIL-005 AC | AC-BIL-005-1 .. AC-BIL-005-2 | AC-BIL-005-1 .. AC-BIL-005-3 |
| testing/traceability-matrix.md | US-BIL-005 TC | TC-BIL-018, TC-BIL-019, TC-BIL-020 | TC-BIL-018, TC-BIL-019, TC-BIL-020, TC-BIL-030 |
| testing/traceability-matrix.md | US-BIL-006 AC | AC-BIL-006-1 .. AC-BIL-006-2 | AC-BIL-006-1 .. AC-BIL-006-3 |
| testing/traceability-matrix.md | US-BIL-007 TC | TC-BIL-024, TC-BIL-025 | TC-BIL-024, TC-BIL-025, TC-BIL-031 |
| testing/traceability-matrix.md | US-INV-001 TC | TC-INV-001, TC-INV-002, TC-INV-003 | TC-INV-001, TC-INV-002, TC-INV-003, TC-INV-019 |
| testing/traceability-matrix.md | US-INV-003 AC | AC-INV-003-1 .. AC-INV-003-2 | AC-INV-003-1 .. AC-INV-003-3 |
| testing/traceability-matrix.md | US-INV-004 AC | AC-INV-004-1 .. AC-INV-004-3 | AC-INV-004-1 .. AC-INV-004-5 |
| testing/traceability-matrix.md | US-INV-004 TC | TC-INV-010, TC-INV-011, TC-INV-012, TC-INV-013, TC-INV-014, TC-INV-015 | TC-INV-010, TC-INV-011, TC-INV-012, TC-INV-013, TC-INV-014, TC-INV-015, TC-INV-020 |
| testing/traceability-matrix.md | US-INV-005 AC | AC-INV-005-1 .. AC-INV-005-2 | AC-INV-005-1 .. AC-INV-005-3 |
| testing/traceability-matrix.md | US-RPT-001 AC | AC-RPT-001-1 .. AC-RPT-001-2 | AC-RPT-001-1 .. AC-RPT-001-3 |
| testing/traceability-matrix.md | US-RPT-001 TC | TC-RPT-001, TC-RPT-002 | TC-RPT-001, TC-RPT-002, TC-RPT-012 |
| testing/traceability-matrix.md | US-RPT-002 TC | TC-RPT-003, TC-RPT-004 | TC-RPT-003, TC-RPT-004, TC-RPT-013 |
| testing/traceability-matrix.md | US-RPT-003 TC | TC-RPT-005, TC-RPT-006, TC-RPT-007 | TC-RPT-005, TC-RPT-006, TC-RPT-007, TC-RPT-014 |
| testing/traceability-matrix.md | US-RPT-005 AC | AC-RPT-005-1 .. AC-RPT-005-2 | AC-RPT-005-1 .. AC-RPT-005-3 |
| testing/traceability-matrix.md | US-RPT-005 TC | TC-RPT-009, TC-RPT-010, TC-RPT-011 | TC-RPT-009, TC-RPT-010, TC-RPT-011, TC-RPT-015 |
| testing/traceability-matrix.md | US-SET-003 AC | AC-SET-003-1 .. AC-SET-003-2 | AC-SET-003-1 .. AC-SET-003-3 |
| testing/traceability-matrix.md | US-SET-004 AC | AC-SET-004-1 .. AC-SET-004-2 | AC-SET-004-1 .. AC-SET-004-3 |
| testing/traceability-matrix.md | US-SET-005 AC | AC-SET-005-1 .. AC-SET-005-2 | AC-SET-005-1 .. AC-SET-005-3 |
| testing/traceability-matrix.md | US-SET-006 AC | AC-SET-006-1 .. AC-SET-006-2 | AC-SET-006-1 .. AC-SET-006-3 |
| testing/traceability-matrix.md | US-SET-006 TC | TC-SET-017, TC-SET-018 | TC-SET-017, TC-SET-018, TC-SET-019 |
| specs/ba/requirements.md | FR-TS-001 section 7 TC | TC-DEP-001..TC-DEP-003 | TC-TS-001..TC-TS-003, TC-TS-019..TC-TS-020 |
| specs/ba/requirements.md | FR-TS-002 section 7 TC | TC-ISO-001..TC-ISO-003 | TC-TS-004..TC-TS-005, TC-TS-021..TC-TS-022 |
| specs/ba/requirements.md | FR-TS-003 section 7 TC | TC-DEP-004..TC-DEP-006 | TC-TS-006..TC-TS-008, TC-TS-023 |
| specs/ba/requirements.md | FR-TS-004 section 7 TC | TC-DEP-007..TC-DEP-008 | TC-TS-009..TC-TS-010 |
| specs/ba/requirements.md | FR-TS-005 section 7 TC | TC-DEP-009..TC-DEP-010 | TC-TS-011..TC-TS-012, TC-TS-024 |
| specs/ba/requirements.md | FR-TS-006 section 7 TC | TC-ACC-001..TC-ACC-003 | TC-TS-013..TC-TS-015, TC-TS-025 |
| specs/ba/requirements.md | FR-TS-007 section 7 TC | TC-DEP-011..TC-DEP-013 | TC-TS-016..TC-TS-018, TC-TS-026 |
| specs/ba/requirements.md | FR-AUT-001 section 7 TC | TC-AUT-001..TC-AUT-004 | TC-AUT-001..TC-AUT-005, TC-AUT-029 |
| specs/ba/requirements.md | FR-AUT-002 section 7 TC | TC-AUT-005..TC-AUT-009 | TC-AUT-006..TC-AUT-009, TC-AUT-030..TC-AUT-032 |
| specs/ba/requirements.md | FR-AUT-003 section 7 TC | TC-AUT-010..TC-AUT-014 | TC-AUT-010..TC-AUT-015, TC-AUT-033 |
| specs/ba/requirements.md | FR-AUT-004 section 7 TC | TC-AUT-015..TC-AUT-019 | TC-AUT-016..TC-AUT-020 |
| specs/ba/requirements.md | FR-AUT-005 section 7 TC | TC-AUT-020..TC-AUT-023 | TC-AUT-021..TC-AUT-024, TC-AUT-034 |
| specs/ba/requirements.md | FR-AUT-006 section 7 TC | TC-AUT-024..TC-AUT-027 | TC-AUT-025..TC-AUT-028, TC-AUT-035 |
| specs/ba/requirements.md | FR-AUD-001 section 7 TC | TC-AUD-001..TC-AUD-005 | TC-AUD-001..TC-AUD-005, TC-AUD-015 |
| specs/ba/requirements.md | FR-AUD-002 section 7 TC | TC-AUD-006..TC-AUD-009 | TC-AUD-006..TC-AUD-008, TC-AUD-016 |
| specs/ba/requirements.md | FR-AUD-003 section 7 TC | TC-AUD-010..TC-AUD-012 | TC-AUD-009..TC-AUD-011 |
| specs/ba/requirements.md | FR-AUD-004 section 7 TC | TC-AUD-013..TC-AUD-015 | TC-AUD-012..TC-AUD-014 |
| specs/ba/requirements.md | FR-PAT-001 section 7 TC | TC-PAT-001..TC-PAT-004 | TC-PAT-001..TC-PAT-005 |
| specs/ba/requirements.md | FR-PAT-002 section 7 TC | TC-PAT-005..TC-PAT-009 | TC-PAT-006..TC-PAT-009, TC-PAT-028 |
| specs/ba/requirements.md | FR-PAT-003 section 7 TC | TC-PAT-010..TC-PAT-012 | TC-PAT-010..TC-PAT-012, TC-PAT-029..TC-PAT-030 |
| specs/ba/requirements.md | FR-PAT-004 section 7 TC | TC-PAT-013..TC-PAT-015 | TC-PAT-013..TC-PAT-015, TC-PAT-031 |
| specs/ba/requirements.md | FR-PAT-005 section 7 TC | TC-PAT-016..TC-PAT-019 | TC-PAT-016..TC-PAT-019, TC-PAT-032..TC-PAT-033 |
| specs/ba/requirements.md | FR-PAT-006 section 7 TC | TC-PAT-020..TC-PAT-023 | TC-PAT-020..TC-PAT-022, TC-PAT-034..TC-PAT-035 |
| specs/ba/requirements.md | FR-PAT-007 section 7 TC | TC-PAT-024..TC-PAT-025 | TC-PAT-023..TC-PAT-024, TC-PAT-036 |
| specs/ba/requirements.md | FR-PAT-008 section 7 TC | TC-PAT-026..TC-PAT-028 | TC-PAT-025..TC-PAT-027, TC-PAT-037..TC-PAT-038 |
| specs/ba/requirements.md | FR-APT-001 section 7 TC | TC-APT-001..TC-APT-003 | TC-APT-001..TC-APT-004 |
| specs/ba/requirements.md | FR-APT-002 section 7 TC | TC-APT-004..TC-APT-007 | TC-APT-005..TC-APT-008, TC-APT-023 |
| specs/ba/requirements.md | FR-APT-003 section 7 TC | TC-APT-008..TC-APT-010 | TC-APT-009..TC-APT-012, TC-APT-024 |
| specs/ba/requirements.md | FR-APT-004 section 7 TC | TC-APT-011..TC-APT-013 | TC-APT-013..TC-APT-015, TC-APT-025 |
| specs/ba/requirements.md | FR-APT-005 section 7 TC | TC-APT-014..TC-APT-017 | TC-APT-016..TC-APT-019, TC-APT-026 |
| specs/ba/requirements.md | FR-APT-006 section 7 TC | TC-APT-018..TC-APT-021 | TC-APT-020..TC-APT-022 |
| specs/ba/requirements.md | FR-VIS-001 section 7 TC | TC-VIS-001..TC-VIS-003 | TC-VIS-001..TC-VIS-004 |
| specs/ba/requirements.md | FR-VIS-002 section 7 TC | TC-VIS-004..TC-VIS-006 | TC-VIS-005..TC-VIS-007 |
| specs/ba/requirements.md | FR-VIS-003 section 7 TC | TC-VIS-007..TC-VIS-009 | TC-VIS-008..TC-VIS-010, TC-VIS-019..TC-VIS-020 |
| specs/ba/requirements.md | FR-VIS-004 section 7 TC | TC-VIS-010..TC-VIS-012 | TC-VIS-011..TC-VIS-013, TC-VIS-021 |
| specs/ba/requirements.md | FR-VIS-005 section 7 TC | TC-VIS-013..TC-VIS-015 | TC-VIS-014..TC-VIS-016, TC-VIS-022 |
| specs/ba/requirements.md | FR-VIS-006 section 7 TC | TC-VIS-016..TC-VIS-017 | TC-VIS-017..TC-VIS-018, TC-VIS-023 |
| specs/ba/requirements.md | FR-RX-001 section 7 TC | TC-RX-001..TC-RX-004 | TC-RX-001..TC-RX-004, TC-RX-016 |
| specs/ba/requirements.md | FR-RX-002 section 7 TC | TC-RX-005..TC-RX-007 | TC-RX-005..TC-RX-008 |
| specs/ba/requirements.md | FR-RX-003 section 7 TC | TC-RX-008..TC-RX-009 | TC-RX-009..TC-RX-010, TC-RX-017 |
| specs/ba/requirements.md | FR-RX-004 section 7 TC | TC-RX-010..TC-RX-011 | TC-RX-011..TC-RX-012 |
| specs/ba/requirements.md | FR-RX-005 section 7 TC | TC-RX-012..TC-RX-014 | TC-RX-013..TC-RX-015, TC-RX-018 |
| specs/ba/requirements.md | FR-BIL-001 section 7 TC | TC-BIL-001..TC-BIL-004 | TC-BIL-001..TC-BIL-005, TC-BIL-026 |
| specs/ba/requirements.md | FR-BIL-002 section 7 TC | TC-BIL-005..TC-BIL-008 | TC-BIL-006..TC-BIL-009, TC-BIL-027 |
| specs/ba/requirements.md | FR-BIL-003 section 7 TC | TC-BIL-009..TC-BIL-012 | TC-BIL-010..TC-BIL-013, TC-BIL-028 |
| specs/ba/requirements.md | FR-BIL-004 section 7 TC | TC-BIL-013..TC-BIL-016 | TC-BIL-014..TC-BIL-017, TC-BIL-029 |
| specs/ba/requirements.md | FR-BIL-005 section 7 TC | TC-BIL-017..TC-BIL-019 | TC-BIL-018..TC-BIL-020, TC-BIL-030 |
| specs/ba/requirements.md | FR-BIL-006 section 7 TC | TC-BIL-020..TC-BIL-022 | TC-BIL-021..TC-BIL-023 |
| specs/ba/requirements.md | FR-BIL-007 section 7 TC | TC-BIL-023..TC-BIL-024 | TC-BIL-024..TC-BIL-025, TC-BIL-031 |
| specs/ba/requirements.md | FR-INV-001 section 7 TC | TC-INV-001..TC-INV-003 | TC-INV-001..TC-INV-003, TC-INV-019 |
| specs/ba/requirements.md | FR-INV-004 section 7 TC | TC-INV-010..TC-INV-014 | TC-INV-010..TC-INV-015, TC-INV-020 |
| specs/ba/requirements.md | FR-INV-005 section 7 TC | TC-INV-015..TC-INV-017 | TC-INV-016..TC-INV-018 |
| specs/ba/requirements.md | FR-RPT-001 section 7 TC | TC-RPT-001..TC-RPT-003 | TC-RPT-001..TC-RPT-002, TC-RPT-012 |
| specs/ba/requirements.md | FR-RPT-002 section 7 TC | TC-RPT-004..TC-RPT-005 | TC-RPT-003..TC-RPT-004, TC-RPT-013 |
| specs/ba/requirements.md | FR-RPT-003 section 7 TC | TC-RPT-006..TC-RPT-007 | TC-RPT-005..TC-RPT-007, TC-RPT-014 |
| specs/ba/requirements.md | FR-RPT-005 section 7 TC | TC-RPT-009..TC-RPT-011 | TC-RPT-009..TC-RPT-011, TC-RPT-015 |
| specs/ba/requirements.md | FR-SET-004 section 7 TC | TC-SET-009..TC-SET-011 | TC-SET-009..TC-SET-012 |
| specs/ba/requirements.md | FR-SET-005 section 7 TC | TC-SET-012..TC-SET-014 | TC-SET-013..TC-SET-016 |
| specs/ba/requirements.md | FR-SET-006 section 7 TC | TC-SET-015..TC-SET-017 | TC-SET-017..TC-SET-019 |
| specs/ba/user-stories.md | TS-001 Related test scenarios | \| Related test scenarios \| TC-DEP-001, TC-DEP-002, TC-DEP-003 \| | \| Related test scenarios \| TC-TS-001, TC-TS-002, TC-TS-003, TC-TS-019, TC-TS-020 \| |
| specs/ba/user-stories.md | TS-002 Related test scenarios | \| Related test scenarios \| TC-ISO-001, TC-ISO-002, TC-ISO-003 \| | \| Related test scenarios \| TC-TS-004, TC-TS-005, TC-TS-021, TC-TS-022 \| |
| specs/ba/user-stories.md | TS-003 Related test scenarios | \| Related test scenarios \| TC-DEP-004, TC-DEP-005, TC-DEP-006 \| | \| Related test scenarios \| TC-TS-006, TC-TS-007, TC-TS-008, TC-TS-023 \| |
| specs/ba/user-stories.md | TS-004 Related test scenarios | \| Related test scenarios \| TC-DEP-007, TC-DEP-008 \| | \| Related test scenarios \| TC-TS-009, TC-TS-010 \| |
| specs/ba/user-stories.md | TS-005 Related test scenarios | \| Related test scenarios \| TC-DEP-009, TC-DEP-010 \| | \| Related test scenarios \| TC-TS-011, TC-TS-012, TC-TS-024 \| |
| specs/ba/user-stories.md | TS-006 Related test scenarios | \| Related test scenarios \| TC-ACC-001, TC-ACC-002, TC-ACC-003 \| | \| Related test scenarios \| TC-TS-013, TC-TS-014, TC-TS-015, TC-TS-025 \| |
| specs/ba/user-stories.md | TS-007 Related test scenarios | \| Related test scenarios \| TC-DEP-011, TC-DEP-012, TC-DEP-013 \| | \| Related test scenarios \| TC-TS-016, TC-TS-017, TC-TS-018, TC-TS-026 \| |
| specs/ba/user-stories.md | US-AUT-001 Related test scenarios | \| Related test scenarios \| TC-AUT-001, TC-AUT-002, TC-AUT-003, TC-AUT-004 \| | \| Related test scenarios \| TC-AUT-001, TC-AUT-002, TC-AUT-003, TC-AUT-004, TC-AUT-005, TC-AUT-029 \| |
| specs/ba/user-stories.md | US-AUT-002 Related test scenarios | \| Related test scenarios \| TC-AUT-005, TC-AUT-006, TC-AUT-007, TC-AUT-008, TC-AUT-009 \| | \| Related test scenarios \| TC-AUT-006, TC-AUT-007, TC-AUT-008, TC-AUT-009, TC-AUT-030, TC-AUT-031, TC-AUT-032 \| |
| specs/ba/user-stories.md | US-AUT-003 Related test scenarios | \| Related test scenarios \| TC-AUT-010, TC-AUT-011, TC-AUT-012, TC-AUT-013, TC-AUT-014 \| | \| Related test scenarios \| TC-AUT-010, TC-AUT-011, TC-AUT-012, TC-AUT-013, TC-AUT-014, TC-AUT-015, TC-AUT-033 \| |
| specs/ba/user-stories.md | US-AUT-004 Related test scenarios | \| Related test scenarios \| TC-AUT-015, TC-AUT-016, TC-AUT-017, TC-AUT-018, TC-AUT-019 \| | \| Related test scenarios \| TC-AUT-016, TC-AUT-017, TC-AUT-018, TC-AUT-019, TC-AUT-020 \| |
| specs/ba/user-stories.md | US-AUT-005 Related test scenarios | \| Related test scenarios \| TC-AUT-020, TC-AUT-021, TC-AUT-022, TC-AUT-023 \| | \| Related test scenarios \| TC-AUT-021, TC-AUT-022, TC-AUT-023, TC-AUT-024, TC-AUT-034 \| |
| specs/ba/user-stories.md | US-AUT-006 Related test scenarios | \| Related test scenarios \| TC-AUT-024, TC-AUT-025, TC-AUT-026, TC-AUT-027 \| | \| Related test scenarios \| TC-AUT-025, TC-AUT-026, TC-AUT-027, TC-AUT-028, TC-AUT-035 \| |
| specs/ba/user-stories.md | US-AUD-001 Related test scenarios | \| Related test scenarios \| TC-AUD-001, TC-AUD-002, TC-AUD-003, TC-AUD-004, TC-AUD-005 \| | \| Related test scenarios \| TC-AUD-001, TC-AUD-002, TC-AUD-003, TC-AUD-004, TC-AUD-005, TC-AUD-015 \| |
| specs/ba/user-stories.md | US-AUD-002 Related test scenarios | \| Related test scenarios \| TC-AUD-006, TC-AUD-007, TC-AUD-008, TC-AUD-009 \| | \| Related test scenarios \| TC-AUD-006, TC-AUD-007, TC-AUD-008, TC-AUD-016 \| |
| specs/ba/user-stories.md | US-AUD-003 Related test scenarios | \| Related test scenarios \| TC-AUD-010, TC-AUD-011, TC-AUD-012 \| | \| Related test scenarios \| TC-AUD-009, TC-AUD-010, TC-AUD-011 \| |
| specs/ba/user-stories.md | US-AUD-004 Related test scenarios | \| Related test scenarios \| TC-AUD-013, TC-AUD-014, TC-AUD-015 \| | \| Related test scenarios \| TC-AUD-012, TC-AUD-013, TC-AUD-014 \| |
| specs/ba/user-stories.md | US-PAT-001 Related test scenarios | \| Related test scenarios \| TC-PAT-001, TC-PAT-002, TC-PAT-003, TC-PAT-004 \| | \| Related test scenarios \| TC-PAT-001, TC-PAT-002, TC-PAT-003, TC-PAT-004, TC-PAT-005 \| |
| specs/ba/user-stories.md | US-PAT-002 Related test scenarios | \| Related test scenarios \| TC-PAT-005, TC-PAT-006, TC-PAT-007, TC-PAT-008, TC-PAT-009 \| | \| Related test scenarios \| TC-PAT-006, TC-PAT-007, TC-PAT-008, TC-PAT-009, TC-PAT-028 \| |
| specs/ba/user-stories.md | US-PAT-003 Related test scenarios | \| Related test scenarios \| TC-PAT-010, TC-PAT-011, TC-PAT-012 \| | \| Related test scenarios \| TC-PAT-010, TC-PAT-011, TC-PAT-012, TC-PAT-029, TC-PAT-030 \| |
| specs/ba/user-stories.md | US-PAT-004 Related test scenarios | \| Related test scenarios \| TC-PAT-013, TC-PAT-014, TC-PAT-015 \| | \| Related test scenarios \| TC-PAT-013, TC-PAT-014, TC-PAT-015, TC-PAT-031 \| |
| specs/ba/user-stories.md | US-PAT-005 Related test scenarios | \| Related test scenarios \| TC-PAT-016, TC-PAT-017, TC-PAT-018, TC-PAT-019 \| | \| Related test scenarios \| TC-PAT-016, TC-PAT-017, TC-PAT-018, TC-PAT-019, TC-PAT-032, TC-PAT-033 \| |
| specs/ba/user-stories.md | US-PAT-006 Related test scenarios | \| Related test scenarios \| TC-PAT-020, TC-PAT-021, TC-PAT-022, TC-PAT-023 \| | \| Related test scenarios \| TC-PAT-020, TC-PAT-021, TC-PAT-022, TC-PAT-034, TC-PAT-035 \| |
| specs/ba/user-stories.md | US-PAT-007 Related test scenarios | \| Related test scenarios \| TC-PAT-024, TC-PAT-025 \| | \| Related test scenarios \| TC-PAT-023, TC-PAT-024, TC-PAT-036 \| |
| specs/ba/user-stories.md | US-PAT-008 Related test scenarios | \| Related test scenarios \| TC-PAT-026, TC-PAT-027, TC-PAT-028 \| | \| Related test scenarios \| TC-PAT-025, TC-PAT-026, TC-PAT-027, TC-PAT-037, TC-PAT-038 \| |
| specs/ba/user-stories.md | US-APT-001 Related test scenarios | \| Related test scenarios \| TC-APT-001, TC-APT-002, TC-APT-003 \| | \| Related test scenarios \| TC-APT-001, TC-APT-002, TC-APT-003, TC-APT-004 \| |
| specs/ba/user-stories.md | US-APT-002 Related test scenarios | \| Related test scenarios \| TC-APT-004, TC-APT-005, TC-APT-006, TC-APT-007 \| | \| Related test scenarios \| TC-APT-005, TC-APT-006, TC-APT-007, TC-APT-008, TC-APT-023 \| |
| specs/ba/user-stories.md | US-APT-003 Related test scenarios | \| Related test scenarios \| TC-APT-008, TC-APT-009, TC-APT-010 \| | \| Related test scenarios \| TC-APT-009, TC-APT-010, TC-APT-011, TC-APT-012, TC-APT-024 \| |
| specs/ba/user-stories.md | US-APT-004 Related test scenarios | \| Related test scenarios \| TC-APT-011, TC-APT-012, TC-APT-013 \| | \| Related test scenarios \| TC-APT-013, TC-APT-014, TC-APT-015, TC-APT-025 \| |
| specs/ba/user-stories.md | US-APT-005 Related test scenarios | \| Related test scenarios \| TC-APT-014, TC-APT-015, TC-APT-016, TC-APT-017 \| | \| Related test scenarios \| TC-APT-016, TC-APT-017, TC-APT-018, TC-APT-019, TC-APT-026 \| |
| specs/ba/user-stories.md | US-APT-006 Related test scenarios | \| Related test scenarios \| TC-APT-018, TC-APT-019, TC-APT-020, TC-APT-021 \| | \| Related test scenarios \| TC-APT-020, TC-APT-021, TC-APT-022 \| |
| specs/ba/user-stories.md | US-VIS-001 Related test scenarios | \| Related test scenarios \| TC-VIS-001, TC-VIS-002, TC-VIS-003 \| | \| Related test scenarios \| TC-VIS-001, TC-VIS-002, TC-VIS-003, TC-VIS-004 \| |
| specs/ba/user-stories.md | US-VIS-002 Related test scenarios | \| Related test scenarios \| TC-VIS-004, TC-VIS-005, TC-VIS-006 \| | \| Related test scenarios \| TC-VIS-005, TC-VIS-006, TC-VIS-007 \| |
| specs/ba/user-stories.md | US-VIS-003 Related test scenarios | \| Related test scenarios \| TC-VIS-007, TC-VIS-008, TC-VIS-009 \| | \| Related test scenarios \| TC-VIS-008, TC-VIS-009, TC-VIS-010, TC-VIS-019, TC-VIS-020 \| |
| specs/ba/user-stories.md | US-VIS-004 Related test scenarios | \| Related test scenarios \| TC-VIS-010, TC-VIS-011, TC-VIS-012 \| | \| Related test scenarios \| TC-VIS-011, TC-VIS-012, TC-VIS-013, TC-VIS-021 \| |
| specs/ba/user-stories.md | US-VIS-005 Related test scenarios | \| Related test scenarios \| TC-VIS-013, TC-VIS-014, TC-VIS-015 \| | \| Related test scenarios \| TC-VIS-014, TC-VIS-015, TC-VIS-016, TC-VIS-022 \| |
| specs/ba/user-stories.md | US-VIS-006 Related test scenarios | \| Related test scenarios \| TC-VIS-016, TC-VIS-017 \| | \| Related test scenarios \| TC-VIS-017, TC-VIS-018, TC-VIS-023 \| |
| specs/ba/user-stories.md | US-RX-001 Related test scenarios | \| Related test scenarios \| TC-RX-001, TC-RX-002, TC-RX-003, TC-RX-004 \| | \| Related test scenarios \| TC-RX-001, TC-RX-002, TC-RX-003, TC-RX-004, TC-RX-016 \| |
| specs/ba/user-stories.md | US-RX-002 Related test scenarios | \| Related test scenarios \| TC-RX-005, TC-RX-006, TC-RX-007 \| | \| Related test scenarios \| TC-RX-005, TC-RX-006, TC-RX-007, TC-RX-008 \| |
| specs/ba/user-stories.md | US-RX-003 Related test scenarios | \| Related test scenarios \| TC-RX-008, TC-RX-009 \| | \| Related test scenarios \| TC-RX-009, TC-RX-010, TC-RX-017 \| |
| specs/ba/user-stories.md | US-RX-004 Related test scenarios | \| Related test scenarios \| TC-RX-010, TC-RX-011 \| | \| Related test scenarios \| TC-RX-011, TC-RX-012 \| |
| specs/ba/user-stories.md | US-RX-005 Related test scenarios | \| Related test scenarios \| TC-RX-012, TC-RX-013, TC-RX-014 \| | \| Related test scenarios \| TC-RX-013, TC-RX-014, TC-RX-015, TC-RX-018 \| |
| specs/ba/user-stories.md | US-BIL-001 Related test scenarios | \| Related test scenarios \| TC-BIL-001, TC-BIL-002, TC-BIL-003, TC-BIL-004 \| | \| Related test scenarios \| TC-BIL-001, TC-BIL-002, TC-BIL-003, TC-BIL-004, TC-BIL-005, TC-BIL-026 \| |
| specs/ba/user-stories.md | US-BIL-002 Related test scenarios | \| Related test scenarios \| TC-BIL-005, TC-BIL-006, TC-BIL-007, TC-BIL-008 \| | \| Related test scenarios \| TC-BIL-006, TC-BIL-007, TC-BIL-008, TC-BIL-009, TC-BIL-027 \| |
| specs/ba/user-stories.md | US-BIL-003 Related test scenarios | \| Related test scenarios \| TC-BIL-009, TC-BIL-010, TC-BIL-011, TC-BIL-012 \| | \| Related test scenarios \| TC-BIL-010, TC-BIL-011, TC-BIL-012, TC-BIL-013, TC-BIL-028 \| |
| specs/ba/user-stories.md | US-BIL-004 Related test scenarios | \| Related test scenarios \| TC-BIL-013, TC-BIL-014, TC-BIL-015, TC-BIL-016 \| | \| Related test scenarios \| TC-BIL-014, TC-BIL-015, TC-BIL-016, TC-BIL-017, TC-BIL-029 \| |
| specs/ba/user-stories.md | US-BIL-005 Related test scenarios | \| Related test scenarios \| TC-BIL-017, TC-BIL-018, TC-BIL-019 \| | \| Related test scenarios \| TC-BIL-018, TC-BIL-019, TC-BIL-020, TC-BIL-030 \| |
| specs/ba/user-stories.md | US-BIL-006 Related test scenarios | \| Related test scenarios \| TC-BIL-020, TC-BIL-021, TC-BIL-022 \| | \| Related test scenarios \| TC-BIL-021, TC-BIL-022, TC-BIL-023 \| |
| specs/ba/user-stories.md | US-BIL-007 Related test scenarios | \| Related test scenarios \| TC-BIL-023, TC-BIL-024 \| | \| Related test scenarios \| TC-BIL-024, TC-BIL-025, TC-BIL-031 \| |
| specs/ba/user-stories.md | US-INV-001 Related test scenarios | \| Related test scenarios \| TC-INV-001, TC-INV-002, TC-INV-003 \| | \| Related test scenarios \| TC-INV-001, TC-INV-002, TC-INV-003, TC-INV-019 \| |
| specs/ba/user-stories.md | US-INV-004 Related test scenarios | \| Related test scenarios \| TC-INV-010, TC-INV-011, TC-INV-012, TC-INV-013, TC-INV-014 \| | \| Related test scenarios \| TC-INV-010, TC-INV-011, TC-INV-012, TC-INV-013, TC-INV-014, TC-INV-015, TC-INV-020 \| |
| specs/ba/user-stories.md | US-INV-005 Related test scenarios | \| Related test scenarios \| TC-INV-015, TC-INV-016, TC-INV-017 \| | \| Related test scenarios \| TC-INV-016, TC-INV-017, TC-INV-018 \| |
| specs/ba/user-stories.md | US-RPT-001 Related test scenarios | \| Related test scenarios \| TC-RPT-001, TC-RPT-002, TC-RPT-003 \| | \| Related test scenarios \| TC-RPT-001, TC-RPT-002, TC-RPT-012 \| |
| specs/ba/user-stories.md | US-RPT-002 Related test scenarios | \| Related test scenarios \| TC-RPT-004, TC-RPT-005 \| | \| Related test scenarios \| TC-RPT-003, TC-RPT-004, TC-RPT-013 \| |
| specs/ba/user-stories.md | US-RPT-003 Related test scenarios | \| Related test scenarios \| TC-RPT-006, TC-RPT-007 \| | \| Related test scenarios \| TC-RPT-005, TC-RPT-006, TC-RPT-007, TC-RPT-014 \| |
| specs/ba/user-stories.md | US-RPT-005 Related test scenarios | \| Related test scenarios \| TC-RPT-009, TC-RPT-010, TC-RPT-011 \| | \| Related test scenarios \| TC-RPT-009, TC-RPT-010, TC-RPT-011, TC-RPT-015 \| |
| specs/ba/user-stories.md | US-SET-004 Related test scenarios | \| Related test scenarios \| TC-SET-009, TC-SET-010, TC-SET-011 \| | \| Related test scenarios \| TC-SET-009, TC-SET-010, TC-SET-011, TC-SET-012 \| |
| specs/ba/user-stories.md | US-SET-005 Related test scenarios | \| Related test scenarios \| TC-SET-012, TC-SET-013, TC-SET-014 \| | \| Related test scenarios \| TC-SET-013, TC-SET-014, TC-SET-015, TC-SET-016 \| |
| specs/ba/user-stories.md | US-SET-006 Related test scenarios | \| Related test scenarios \| TC-SET-015, TC-SET-016, TC-SET-017 \| | \| Related test scenarios \| TC-SET-017, TC-SET-018, TC-SET-019 \| |

## 6. Mapped to an existing case, with a partial match or a difference to confirm

These ACs now point at an existing case whose title or steps cover the AC only in part, or differ from it. No case was rewritten (an existing case is not edited here); the owner or BA should confirm or ask for a new case.

| AC | Case | Difference |
|---|---|---|
| AC-AUT-004-5 | TC-AUT-018 | AC lists lengths 11, 12 and 128; the case checks 11 and 12 only (128 not covered). |
| AC-AUT-004-2 | TC-AUT-018 | Same case also checks the length rule; the "field error states the rule" wording is not asserted. |
| AC-AUT-006-1, -3 | TC-AUT-025, TC-AUT-027, TC-AUT-028 | AC names Doctor (break-glass) and Receptionist (403); the cases use Nurse and Billing Clerk. |
| AC-AUD-004-3 | TC-AUD-013 | AC says non-Admin; the case calls the export as Doctor. |
| AC-AUD-002-1 | TC-AUD-006 | AC mentions 50 entries per page; the case does not assert paging. |
| AC-AUT-003-4 | TC-AUT-013 | AC says the temporary password is shown once; the case does not assert it. |
| AC-APT-006-3, -4 | TC-APT-022 | AC says no-show after the **start** time; the case (and BR-APT) say after slot **end** (CHG-012 records the implementation uses start plus grace). BA to decide. |
| AC-INV-001-2 | TC-INV-002 | AC says duplicate name and form; the case checks duplicate SKU. |
| AC-INV-002-3 | TC-INV-006 | AC says a batch received with expiry today is rejected; the case dispenses from such a batch. |
| AC-INV-005-3 | TC-INV-018 | AC expects an empty state; the case expects the item not listed. |
| AC-SET-001-2 | TC-SET-002 | AC example is slot length 0; the case uses tax-rate bounds (same rule, different field). |
| AC-SET-003-2 | TC-SET-007 | AC adds "no partial file remains"; the case does not assert it. |
| AC-AUT-001-1 | TC-AUT-001 | AC also expects a login audit event; the case does not assert it (see TC-AUD-001). |
| AC-AUT-004-4 | TC-AUT-019 | AC says the attempt is counted as a failed attempt; the case does not assert it. |
| AC-BIL-002-1 | TC-BIL-006 | AC says Signed visit; the case says completed visit (see AC-VIS-004-1 deviation in CHG-012). |
| AC-VIS-003-1 | TC-VIS-008 | AC says draft saved automatically and each save audited; the case saves manually. |

## 7. Remaining findings

- **ACs naming a missing TC or a TC of another story: 0.**
- Resolved: `TC-ACC-000` (scanner sanity test) now has a case row in `tc-accessibility.md`; the catalogue has 303 cases.
- 48 cases that have a story are named by no AC of their own story (extra coverage such as boundary and RBAC variants). That is information, not an error; the full list is in `coverage-summary.md` 2.4.
- Story US-APT-006 has 3 cases for 4 ACs; TC-APT-022 covers both AC-3 and AC-4 (see section 6).
- The partial matches in section 6 need an owner or BA decision.
- Resolved: the `data.json` keys the new cases needed now exist (second doctor account, controlled and deactivated probe items, decline outcome, conflict message); the "key to be added" notes were removed from the case rows.
- Resolved: `deliverables/02-ai-test-design/test-cases-catalogue.md` is regenerated from the case files (303 cases) by `build-test-design-docs.mjs`.
- Superseded: the "Last result" cells were later rewritten by `update-results.mjs` from the 2026-12-04 runs (286 Passed, 8 Passed in part, 4 Covered by PERF-2, 3 Manual, 2 Not run, 0 Failed). Passed means a real passing test carries the case id. Owner approval of CHG-013 is still pending.
