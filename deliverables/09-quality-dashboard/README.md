# Deliverable 9: Quality Dashboard (Clinic Management System)

Generated from files on 2026-12-04. No test was run.

| File | Content |
|------|---------|
| `dashboard.html` | ONE self-contained static page (inline CSS, JS and SVG; no external library, CDN or network access). Open it by double-clicking. Accessible (skip link, headings, table captions, text labels next to colours), responsive, light and dark through `prefers-color-scheme`. |
| `dashboard-data.json` | All figures with their source file; identical to the JSON embedded in the HTML (`<script type="application/json" id="dashboard-data">`). |
| `build-dashboard.mjs` | Script that wrote the two files above from the parsed clinic sources (`node build-dashboard.mjs <stats.json> <defects.json>`). |

Shows: coverage (58 requirements, 65 stories, 133 acceptance criteria, 249 test cases, automated tests), pass rate by suite (Vitest 1209/1209, E2E 210/211 with 1 skipped), results per module, failures and skipped, defects by severity and status, performance budget status (2 pass, 4 partly, 1 fail, 1 not run), source inconsistencies.

Verified offline with a Node script that parsed the inline JSON, compared it with `dashboard-data.json`, checked tag balance, ran the inline script against a stub document and confirmed there is no external reference.
