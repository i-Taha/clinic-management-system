# Deliverable 9: Quality Dashboard (Clinic Management System)

Rebuilt on 2026-12-04 from the final-build results. No test is run by the builders; they read the recorded result files.

| File | Content |
|------|---------|
| `dashboard.html` | ONE self-contained static page (inline CSS, JS and SVG; no external library, CDN or network access). Open it by double-clicking. Accessible (skip link, headings, table captions, text labels next to colours), responsive, light and dark through `prefers-color-scheme`. |
| `dashboard-data.json` | All figures with their source file; identical to the JSON embedded in the HTML (`<script type="application/json" id="dashboard-data">`). |
| `tools/build-dashboard-data.mjs` | Node script (no packages) that parses the sources itself (case files, RTM output, bug log, known issues, review findings, Playwright junit, vitest JSON, PERF-2 summary table) and writes `dashboard-data.json`. |
| `tools/build-dashboard.mjs` | Node script that renders `dashboard.html` from `dashboard-data.json` (moved here from the folder root; it no longer needs hand-made input files). |

Regenerate: `npm run deliverables:dashboard` (after `npm run deliverables:traceability` if the case results changed; the Playwright junit and the vitest JSON must be current, see `../07-test-execution/how-to-reproduce.md`).

Shows: coverage (65 requirements, 65 stories, 210 acceptance criteria, 303 test cases, RTM consistency), pass rate by suite (Vitest 1,253 of 1,253; Playwright 245 of 246 with 1 skipped; 286 of 303 cases Passed with the other results listed), results per module, failures and skipped, defects (8 bugs; 36 product-side findings; none Critical or High), performance budget status from PERF-2 (25 users; one miss, login p95), an explicit "not measured" list, and source inconsistencies found by the script. Passed means a real passing test carries the case id (not that the test asserts everything in the case). Of the 286 Passed cases: 128 rest on unit tests only, 16 UI-targeted cases have no end-to-end test, 50 share their tests with other case ids. 8 more are Passed in part.

Verified offline with a Node script that parsed the inline JSON, compared it with `dashboard-data.json` (equal), checked tag balance, ran the inline script against a stub document (data check OK) and confirmed there is no external reference (no src or href other than anchors, no http or https URL, no @import or url()). `deliverables/**` stays excluded from ESLint.
