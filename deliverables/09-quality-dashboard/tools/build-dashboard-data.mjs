#!/usr/bin/env node
// Parses the project result and source files and writes deliverables/09-quality-dashboard/dashboard-data.json.
// Usage: node deliverables/09-quality-dashboard/tools/build-dashboard-data.mjs     (then build-dashboard.mjs makes dashboard.html)
// No external packages. Read-only on every source. Nothing here runs a test; it reads result files.
//
// Sources: specs/ba/{requirements,user-stories,acceptance-criteria}.md, testing/test-cases/tc-*.md (last results),
//   deliverables/03-traceability/{rtm.csv, coverage-summary.md}, testing/traceability-matrix.md,
//   testing/automation/test-results/junit.xml, planning/demo-showcase/vitest-results.json, planning/module-reports/PERF-2.md,
//   bugs/bug-log.md, bugs/known-issues-and-risks.md, planning/reviews/independent-review-1.md, planning/module-reports/FIX-2.md, FIX-3.md,
//   testing/automation-coverage-map.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const OUT = path.resolve(HERE, '..');
const exists = (p) => fs.existsSync(path.join(ROOT, p));
const rd = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n').replace(/^\uFEFF/, '');
const unxml = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const strip = (s) => String(s).replace(/\*\*/g, '').replace(/`/g, '').trim();
const cnt = (arr, f) => { const o = {}; for (const x of arr) { const k = f(x); o[k] = (o[k] || 0) + 1; } return o; };
const SRC = {
  junit: 'testing/automation/test-results/junit.xml', vitest: 'planning/demo-showcase/vitest-results.json', perf2: 'planning/module-reports/PERF-2.md', bugs: 'bugs/bug-log.md', ki: 'bugs/known-issues-and-risks.md',
  review: 'planning/reviews/independent-review-1.md', fix2: 'planning/module-reports/FIX-2.md', fix3: 'planning/module-reports/FIX-3.md', cases: 'testing/test-cases/tc-*.md', rtm: 'deliverables/03-traceability/rtm.csv and coverage-summary.md',
  matrix: 'testing/traceability-matrix.md', map: 'testing/automation-coverage-map.md', req: 'specs/ba/requirements.md', stories: 'specs/ba/user-stories.md', acs: 'specs/ba/acceptance-criteria.md',
};
const MODS = ['AUT', 'PAT', 'APT', 'VIS', 'RX', 'BIL', 'INV', 'RPT', 'AUD', 'SET'];
const missing = Object.entries({ junit: SRC.junit, vitest: SRC.vitest, perf2: SRC.perf2, bugs: SRC.bugs }).filter(([, p]) => !exists(p));
if (missing.length) { console.error('Missing source file(s): ' + missing.map(([, p]) => p).join(', ')); process.exit(1); }

// ---------- specification counts ----------
const frIds = new Set(rd(SRC.req).match(/^\| (FR-[A-Z]+-\d+) \|/gm)?.map((x) => x.slice(2, -2)) || []);
const storyHeads = [...rd(SRC.stories).matchAll(/^## ((?:US-[A-Z]+-\d+)|TS-\d+) — /gm)].map((m) => m[1]);
const storyPoints = [...rd(SRC.stories).matchAll(/^\| Story points \| (\d+) \|/gm)].reduce((a, m) => a + +m[1], 0);
const acIds = [...new Set(rd(SRC.acs).match(/AC-[A-Z]+-\d+-\d+/g) || [])];
const modOfStory = (s) => (s.startsWith('TS-') ? 'TS' : s.split('-')[1]);

// ---------- test cases ----------
const caseFiles = fs.readdirSync(path.join(ROOT, 'testing/test-cases')).filter((f) => /^tc-.*\.md$/.test(f)).sort();
const cases = [];
for (const f of caseFiles) for (const l of rd('testing/test-cases/' + f).split('\n')) {
  if (!l.startsWith('| TC-')) continue; const c = l.split('|').slice(1, -1).map((x) => x.trim()); if (c.length !== 10) continue;
  const st = c[1].match(/^((?:US-[A-Z]+-\d+)|TS-\d+)\s*\//);
  cases.push({ id: c[0], group: c[0].split('-')[1], story: st ? st[1] : null, type: c[3], pri: c[4], target: c[8], result: c[9] });
}
const norm = (r) => /^Passed in part/.test(r) ? 'Passed in part' : /^Passed/.test(r) ? 'Passed' : /^Failed/.test(r) ? 'Failed' : /^Skipped/.test(r) ? 'Skipped' : /^Covered by PERF/.test(r) ? 'Covered by PERF-2' : /^Manual/.test(r) ? 'Manual / not automatable' : /^Defect/.test(r) ? 'Defect-linked' : /^Not run/.test(r) ? 'Not run' : 'Other';
for (const c of cases) c.res = norm(c.result);
const lastResult = cnt(cases, (c) => c.res);
const lrs = JSON.parse(rd('deliverables/03-traceability/last-results-summary.json')); // written by update-results.mjs (evidence levels)
if (!lrs.evidenceStatement) throw new Error('last-results-summary.json has no evidenceStatement; run update-results.mjs first');
const resultDates = cnt(cases.filter((c) => c.res === 'Passed'), (c) => (c.result.match(/\b20\d\d-\d\d-\d\d\b/) || ['no date'])[0]);

// RTM output
const csvRows = exists('deliverables/03-traceability/rtm.csv') ? rd('deliverables/03-traceability/rtm.csv').split('\n').slice(1).filter(Boolean) : [];
const rtmCovSum = exists('deliverables/03-traceability/coverage-summary.md') ? rd('deliverables/03-traceability/coverage-summary.md') : '';
const rtm = {
  csvRows: csvRows.length, consistencyClean: /Consistency verdict: \*\*CLEAN/.test(rtmCovSum),
  acsWithCorrectCase: +((rtmCovSum.match(/ACs with a correct, existing TC of the same story \| (\d+) \|/) || [])[1] || 0),
  casesNotInPlaywrightTitle: +((rtmCovSum.match(/Test cases not in any Playwright test title \| (\d+) \|/) || [])[1] || 0),
  casesWithNoStaticReference: +((rtmCovSum.match(/\d+ are in a Vitest title, (\d+) have no automated reference/) || [])[1] || 0),
  playwrightStaticTitles: +((rtmCovSum.match(/\((\d+) static test titles in (\d+) files\)/) || [])[1] || 0),
  playwrightCasesByTitle: +((rtmCovSum.match(/Playwright: (\d+) of \d+ cases tied/) || [])[1] || 0),
  vitestCasesByTitle: +((rtmCovSum.match(/Vitest: (\d+) cases tied/) || [])[1] || 0),
};
// automation map
const mapText = exists(SRC.map) ? rd(SRC.map) : '';
const mapCounts = (() => { const g = (re) => +((mapText.match(re) || [])[1] || 0); return { playwright: g(/\| Playwright \(test title carries the TC id\) \| (\d+) \|/), vitest: g(/\| Vitest \(test title carries the TC id\) \| (\d+) \|/), manual: g(/\| Not automatable here, documented reason \(non-automated.json\) \| (\d+) \|/), none: g(/\| No automation and no documented reason \| (\d+) \|/) }; })();

// traceability matrix: story status
const storyStatus = {}; for (const l of rd(SRC.matrix).split('\n')) { const c = l.split('|').map((x) => x.trim()); if (/^(US-[A-Z]+-\d+|TS-\d+)$/.test(c[1] || '') && c.length >= 17) storyStatus[c[1]] = c[15]; }
const matrixTotal = +((rd(SRC.matrix).match(/Total test cases[^:]*: (\d+)/) || [])[1] || 0);

// ---------- Playwright junit ----------
const xml = rd(SRC.junit);
const head = xml.match(/<testsuites[^>]*tests="(\d+)"[^>]*failures="(\d+)"[^>]*skipped="(\d+)"[^>]*errors="(\d+)"[^>]*time="([\d.]+)"/);
const bySpec = []; const skippedTests = [];
for (const m of xml.matchAll(/<testsuite name="([^"]*)"[^>]*?tests="(\d+)" failures="(\d+)" skipped="(\d+)"[^>]*?time="([\d.]+)"[^>]*>([\s\S]*?)<\/testsuite>/g)) {
  const name = unxml(m[1]).split('\\').join('/'); bySpec.push({ spec: name, tests: +m[2], failed: +m[3], skipped: +m[4], seconds: +(+m[5]).toFixed(1) });
  for (const t of m[6].matchAll(/<testcase name="([^"]*)"[^>]*?(?:\/>|>([\s\S]*?)<\/testcase>)/g)) if (/<skipped/.test(t[2] || '')) skippedTests.push({ spec: name, test: unxml(t[1]).replace(/\s@\S+/g, '').trim().slice(0, 200) });
}
const caseCount = (xml.match(/<testcase /g) || []).length;
const pw = { total: +head[1], failed: +head[2], skipped: +head[3], errors: +head[4], seconds: +head[5], passed: +head[1] - +head[2] - +head[3] - +head[4], testcaseElements: caseCount, files: bySpec.length };
const SPEC_MOD = { auth: 'AUT', account: 'AUT', users: 'AUT', rbac: 'AUT', patients: 'PAT', appointments: 'APT', visits: 'VIS', prescriptions: 'RX', billing: 'BIL', inventory: 'INV', reports: 'RPT', audit: 'AUD', settings: 'SET', 'settings-modules': 'SET', accessibility: 'ACC', 'ux-accessibility': 'ACC', security: 'SEC', 'module-gaps': 'Module gaps', 'data-provider': 'Shell, data-driven', 'login-data-driven': 'Shell, data-driven', 'app-shell': 'Shell, data-driven' };
const e2eByModule = {};
for (const s of bySpec) { const k = SPEC_MOD[path.basename(s.spec).replace(/\.spec\.ts$/, '')] || 'Other'; const o = (e2eByModule[k] ??= { tests: 0, passed: 0, skipped: 0, failed: 0 }); o.tests += s.tests; o.failed += s.failed; o.skipped += s.skipped; o.passed += s.tests - s.failed - s.skipped; }
const pwSpecTotals = bySpec.reduce((a, s) => a + s.tests, 0);

// ---------- Vitest ----------
const vj = JSON.parse(rd(SRC.vitest));
const vitest = { files: vj.testResults.length, total: vj.numTotalTests, passed: vj.numPassedTests, failed: vj.numFailedTests, skipped: (vj.numPendingTests || 0) + (vj.numTodoTests || 0), success: vj.success, seconds: +((Math.max(...vj.testResults.map((f) => f.endTime)) - vj.startTime) / 1000).toFixed(1), startTime: new Date(vj.startTime).toISOString() };
const vArea = {};
for (const f of vj.testResults) { const p = f.name.split('\\').join('/'); const i = p.indexOf('/src/'); const parts = p.slice(i + 5).split('/'); const k = parts[0] === 'modules' ? parts[1] : parts[0] === 'shared' ? 'shared' : parts[0]; const o = (vArea[k] ??= { files: 0, tests: 0, failed: 0 }); o.files++; o.tests += f.assertionResults.length; o.failed += f.assertionResults.filter((a) => a.status === 'failed').length; }
const V_MOD = { auth: 'AUT', patients: 'PAT', appointments: 'APT', visits: 'VIS', prescriptions: 'RX', billing: 'BIL', inventory: 'INV', reports: 'RPT', audit: 'AUD', settings: 'SET', app: 'App shell', shared: 'Shared kernel' };
const vitestByModule = {}; for (const [k, v] of Object.entries(vArea)) vitestByModule[V_MOD[k] || k] = v;

// ---------- modules table ----------
const modRows = MODS.map((m) => {
  const cs = cases.filter((c) => c.group === m); const stories = storyHeads.filter((s) => modOfStory(s) === m);
  const e = e2eByModule[m] || { tests: 0, passed: 0, skipped: 0, failed: 0 }; const v = vitestByModule[m] || { files: 0, tests: 0 };
  return { module: m, stories: stories.length, acs: acIds.filter((a) => a.split('-')[1] === m).length, cases: cs.length, casesPassed: cs.filter((c) => c.res === 'Passed').length, casesInPart: cs.filter((c) => c.res === 'Passed in part').length, casesOther: cs.filter((c) => !['Passed', 'Passed in part'].includes(c.res)).length, storiesPassed: stories.filter((s) => storyStatus[s] === 'Passed').length, e2eTests: e.tests, e2ePassed: e.passed, e2eSkipped: e.skipped, vitestFiles: v.files, vitestTests: v.tests };
});
const groupRows = ['TS', 'SEC', 'ACC', 'ISO', 'DEP', 'PRF'].map((g) => { const cs = cases.filter((c) => c.group === g); return { group: g, cases: cs.length, results: cnt(cs, (c) => c.res) }; });

// ---------- defects ----------
const bugLog = rd(SRC.bugs); const bugs = [];
for (const l of bugLog.split('\n')) { const m = l.match(/^\| (BUG-\d+) \| (.*?) \| (.*?) \| (Low|Medium|High|Critical) \| (P\d) \| (.*?) \| /); if (m) bugs.push({ id: m[1], title: m[2], module: m[3], severity: m[4], priority: m[5], status: m[6].replace(/\s*\(.*\)/, '') }); }
const rev = rd(SRC.review); const F = [];
for (const l of rev.split('\n')) { const m = l.match(/^\| (F-\d\d) \| (Medium|Low|Info|High|Critical) \| /); if (m) F.push({ id: m[1], severity: m[2], status: 'Open' }); }
for (const l of rev.slice(rev.indexOf('## Remediation status')).split('\n')) { const m = l.match(/^\| (F-[^|]*) \| (Fixed|Open[^|]*) \| /); if (!m) continue; for (const x of m[1].matchAll(/F-(\d\d)(?:\s+to\s+F-(\d\d))?/g)) for (let n = +x[1]; n <= (x[2] ? +x[2] : +x[1]); n++) { const f = F.find((q) => q.id === 'F-' + String(n).padStart(2, '0')); if (f) f.status = m[2].startsWith('Fixed') ? 'Fixed' : 'Open'; } }
const extras = []; for (const l of (rd(SRC.fix2).split('## Defects / risks found')[1] || '').split(/^## /m)[0].split('\n')) { const m = l.match(/^- (Medium|Low):\s*(.*)$/); if (m) extras.push({ severity: m[1], status: /Fixed here/i.test(m[2]) ? 'Fixed' : 'Open' }); }
const ki = rd(SRC.ki); const KI = [], PERF = [];
for (const l of ki.split('\n')) { const c = l.split(/(?<!\\)\|/).map((x) => x.trim()); if (/^KI-\d+$/.test(c[1] || '') && c.length >= 10) KI.push({ id: c[1], status: c[8].split(/[ (]/)[0] }); if (/^PERF-\d+$/.test(c[1] || '') && c.length >= 10) PERF.push({ id: c[1] }); }
const perf2 = rd(SRC.perf2);
{ const line = (perf2.match(/^PERF-01 .*$/m) || [''])[0]; for (const p of line.replace(/\.$/, '').split(/,\s*(?=PERF-\d\d)/)) { const m = p.match(/^(PERF-\d\d)\s+(.*)$/); const x = PERF.find((q) => q.id === m?.[1]); if (x) { x.status = m[2].trim(); x.state = /^Fixed/.test(m[2]) ? 'Fixed' : /^Partly/.test(m[2]) ? 'Partly fixed' : /^Accepted/.test(m[2]) ? 'Accepted' : 'Open'; } } }
const items = [...bugs.map((b) => ({ g: 'bug', sev: b.severity, st: ['Closed', 'Verified', 'Fixed'].includes(b.status) ? 'Resolved' : 'Open' })), ...F.map((f) => ({ g: 'review', sev: f.severity, st: f.status === 'Fixed' ? 'Resolved' : 'Open' })), ...extras.map((x) => ({ g: 'fix2', sev: x.severity, st: x.status === 'Fixed' ? 'Resolved' : 'Open' })), ...PERF.map((p) => ({ g: 'perf', sev: 'Unrated', st: p.state === 'Fixed' ? 'Resolved' : p.state || 'Open' }))];
const defects = {
  bugLog: { total: bugs.length, bySeverity: cnt(bugs, (b) => b.severity), byStatus: cnt(bugs, (b) => b.status), list: bugs.map((b) => ({ id: b.id, title: b.title, severity: b.severity, status: b.status })), source: SRC.bugs },
  independentReview: { total: F.length, bySeverity: cnt(F, (f) => f.severity), byStatus: cnt(F, (f) => f.status), source: SRC.review + ' (findings and remediation table)' },
  fix2Extras: { total: extras.length, byStatus: cnt(extras, (x) => x.status), source: SRC.fix2 },
  perfFindings: { total: PERF.length, byStatus: cnt(PERF, (p) => p.state || 'Open'), list: PERF.map((p) => ({ id: p.id, status: p.status })), source: SRC.ki + ' and ' + SRC.perf2 + ' (Status of PERF items)' },
  knownIssues: { total: KI.length, byStatus: cnt(KI, (k) => k.status), source: SRC.ki },
  product: { total: items.length, bySeverity: cnt(items, (i) => i.sev), byState: cnt(items, (i) => i.st), openBySeverity: cnt(items.filter((i) => i.st === 'Open'), (i) => i.sev), bySource: [{ source: 'Bug log (BUG-001..008)', count: bugs.length }, { source: 'Independent review (F-01..F-19)', count: F.length }, { source: 'Load tests (PERF-01..07)', count: PERF.length }, { source: 'Remediation (FIX-2 extras)', count: extras.length }], source: 'bug log + review F + PERF + FIX-2 extras (derived, same rule as deliverables/08-defect-management)' },
};
const criticalOrHigh = items.filter((i) => i.sev === 'Critical' || i.sev === 'High').length;

// ---------- performance (PERF-2 summary table) ----------
const perfRows = [];
{ const a = perf2.indexOf('## Before and after'); const b = perf2.indexOf('### Verdict per budget');
  for (const l of perf2.slice(a, b).split('\n')) { if (!l.startsWith('|') || /^\|[- |]+\|$/.test(l) || /^\| Metric/.test(l)) continue; const c = l.split(/(?<!\\)\|/).slice(1, -1).map((x) => x.trim()); if (c.length < 5) continue;
    const v = c[4]; const status = /^Met/.test(v) ? 'pass' : /^Missed/.test(v) ? 'fail' : /^Partly/.test(v) ? 'partial' : 'info'; perfRows.push({ metric: c[0], perf1: c[1], perf2: c[2], budget: c[3], verdict: v.length > 170 ? v.slice(0, 167).replace(/\s+\S*$/, '') + '...' : v, status }); } }
const perfCounts = cnt(perfRows, (r) => r.status);
const notMeasuredLine = (perf2.match(/Not measured: ([^.\n]*)\./) || [])[1] || '';
const perfEnv = { patients: (perf2.match(/(\d[\d,]*) patients/) || [])[1], appointments: (perf2.match(/(\d[\d,]*) appointments/) || [])[1], invoices: (perf2.match(/(\d[\d,]*) invoices/) || [])[1], users: 25 };
const verdictMissed = perfRows.filter((r) => r.status === 'fail').map((r) => r.metric);

// ---------- not measured ----------
const notMeasured = [
  ...notMeasuredLine.split(/,\s*/).filter(Boolean).map((t) => ({ item: t.trim(), source: SRC.perf2 })),
  { item: 'Spike, stress and NBomber runs after the performance fixes (only 25-user JMeter runs were repeated)', source: SRC.perf2 + ' (Method and Caveats)' },
  { item: 'Repeat runs and confidence intervals for the performance results (single run per profile, shared machine)', source: SRC.perf2 + ' (Caveats)' },
  { item: 'Code coverage percentage (no coverage run is recorded; `npm run test:coverage` exists)', source: 'no coverage folder or report in the project' },
  { item: 'Browsers other than Chromium (the Playwright projects use Desktop Chrome only)', source: 'testing/automation/playwright.config.ts' },
  { item: 'The real secret scan (gitleaks is not installed; TC-TS-012 and TC-TS-020 prove the wiring only)', source: 'planning/module-reports/E2E-2.md' },
  { item: 'A live run of scripts\\backup-clinic.bat with a real administrator login', source: SRC.fix3 + ' (Not done / notes)' },
  { item: 'Human review of the test cases, human audit and legal review (all reviews were done by AI agents)', source: SRC.review + ' and deliverables/05-ai-agents' },
  { item: 'Flakiness over repeated runs (one full run on the final build; earlier runs were not repeated for this dashboard)', source: SRC.junit },
];

// ---------- inconsistencies (computed) ----------
const inc = [];
if (pw.testcaseElements !== pw.total) inc.push(`junit.xml header says ${pw.total} tests but contains ${pw.testcaseElements} testcase elements.`);
if (pwSpecTotals !== pw.total) inc.push(`junit.xml: sum of per-file tests ${pwSpecTotals} differs from the header ${pw.total}.`);
if (matrixTotal && matrixTotal !== cases.length) inc.push(`testing/traceability-matrix.md says ${matrixTotal} test cases; the case files hold ${cases.length}.`);
for (const m of bugLog.matchAll(/(\d+) tests?[:,]? (\d+) passed, (\d+) failed, (\d+) skipped/g)) if (+m[1] === 246 && (+m[2] !== pw.passed || +m[4] !== pw.skipped)) inc.push(`bugs/bug-log.md cites an earlier full run (${m[1]} tests: ${m[2]} passed, ${m[3]} failed, ${m[4]} skipped); the final junit shows ${pw.passed} passed, ${pw.failed} failed, ${pw.skipped} skipped. The BUG-007 test passes in the final run.`);
{ const k18 = (ki.match(/KI-18 \| Quality \| (\d+) lint warnings/) || [])[1]; const f3 = (rd(SRC.fix3).match(/lint`?: 0 errors, (\d+) warnings/) || [])[1]; if (k18 && f3 && k18 !== f3) inc.push(`KI-18 records ${k18} lint warnings; FIX-3 records ${f3} (0 errors). The count changes with each change set.`); }
if (rtm.playwrightStaticTitles && rtm.playwrightStaticTitles !== pw.total) inc.push(`Playwright: ${rtm.playwrightStaticTitles} test() declarations in the specs (static scan) versus ${pw.total} tests at run time (loops generate the rest).`);
if (rtm.casesWithNoStaticReference !== undefined && mapCounts.none === 0 && rtm.casesWithNoStaticReference > mapCounts.manual) inc.push(`The RTM static scan finds ${rtm.casesWithNoStaticReference} cases without a Playwright or it() title reference; the coverage map finds ${mapCounts.none} without any automation and ${mapCounts.manual} documented as not automatable. The difference are cases whose ids sit in describe or generated titles.`);
{ const passedNoDate = cases.filter((c) => c.res === 'Passed' && !/2026-12-04/.test(c.result)).length; if (passedNoDate) inc.push(`${passedNoDate} cases are Passed with a result date other than 2026-12-04 (stale cell).`); }
if (vitest.total !== vitest.passed + vitest.failed + vitest.skipped) inc.push('Vitest JSON totals do not add up.');
{ const f3v = (rd(SRC.fix3).match(/(\d+) files, (\d+) tests, all passed/) || []); if (f3v[1] && (+f3v[1] !== vitest.files || +f3v[2] !== vitest.total)) inc.push(`FIX-3 records ${f3v[1]} files / ${f3v[2]} tests; the re-run shows ${vitest.files} / ${vitest.total} (FIX-4 added tests after FIX-3: showcase hiding by id, controlled-item dispense guard).`); }
const incUnique = [...new Set(inc)];
if (!incUnique.length) incUnique.push('No mismatch found by the automatic checks.');

// ---------- assemble ----------
const generatedOn = new Date().toISOString().slice(0, 10);
const data = {
  generatedOn,
  generatedNote: `Generated on ${generatedOn} by deliverables/09-quality-dashboard/tools/build-dashboard-data.mjs from the project files. No test was run to produce it; it reads the recorded results (Playwright junit.xml, vitest JSON, PERF-2).`,
  coverage: {
    requirementsFR: { value: frIds.size, source: SRC.req + ' (distinct FR ids)' },
    stories: { value: storyHeads.length, functional: storyHeads.filter((s) => s.startsWith('US-')).length, technical: storyHeads.filter((s) => s.startsWith('TS-')).length, points: storyPoints, source: SRC.stories },
    acceptanceCriteria: { value: acIds.length, withCorrectCase: rtm.acsWithCorrectCase, source: SRC.acs + '; ' + SRC.rtm },
    testCases: { value: cases.length, storyLinked: cases.filter((c) => c.story).length, crossCutting: cases.filter((c) => !c.story).length, source: SRC.cases },
    storiesByStatus: { ...cnt(Object.values(storyStatus), (s) => s), withAtLeastOneCase: new Set(cases.map((c) => c.story).filter(Boolean)).size, source: SRC.matrix },
    automation: { ...mapCounts, source: SRC.map },
    rtm: { ...rtm, source: SRC.rtm },
  },
  lastResult: { evidenceStatement: lrs.evidenceStatement, evidence: lrs.evidence, counts: lastResult, total: cases.length, passedDates: resultDates, source: SRC.cases + ' (written by deliverables/03-traceability/tools/update-results.mjs)' },
  suites: [
    { id: 'vitest', name: 'Unit and API (Vitest)', total: vitest.total, passed: vitest.passed, failed: vitest.failed, skipped: vitest.skipped, files: vitest.files, date: vitest.startTime.slice(0, 10), duration: `${vitest.seconds} s of test time`, source: SRC.vitest },
    { id: 'e2e', name: 'E2E UI (Playwright, POM, Chromium)', total: pw.total, passed: pw.passed, failed: pw.failed, skipped: pw.skipped, files: pw.files, date: (xml.match(/timestamp="(\d{4}-\d\d-\d\d)/) || [])[1] || 'unknown', duration: `${(pw.seconds / 60).toFixed(1)} min`, source: SRC.junit },
    { id: 'cases', name: 'Test cases (last result in the case files)', total: cases.length, passed: lastResult.Passed || 0, failed: lastResult.Failed || 0, skipped: 0, notPassed: cases.length - (lastResult.Passed || 0) - (lastResult.Failed || 0), date: '2026-12-04', duration: 'not applicable', source: SRC.cases, note: `${lastResult['Passed in part'] || 0} passed in part, ${lastResult['Covered by PERF-2'] || 0} covered by PERF-2, ${lastResult['Manual / not automatable'] || 0} manual, ${lastResult['Not run'] || 0} not run` },
  ],
  e2eBySpec: bySpec, e2eByModule, vitestByModule,
  modules: modRows, groups: groupRows,
  failuresAndSkipped: { failedTests: pw.failed + vitest.failed, skipped: skippedTests, source: SRC.junit },
  defects, criticalOrHigh,
  performance: { run: 'PERF-2, 2026-12-04, 25 users', env: perfEnv, rows: perfRows, counts: perfCounts, missed: verdictMissed, note: 'One run per profile on a shared machine; the dataset is about 20 % of the 50,000-patient target.', source: SRC.perf2 },
  notMeasured,
  inconsistencies: incUnique,
};
fs.writeFileSync(path.join(OUT, 'dashboard-data.json'), JSON.stringify(data, null, 2) + '\n');
console.log(JSON.stringify({ written: 'dashboard-data.json', cases: cases.length, lastResult, pw, vitest: { files: vitest.files, total: vitest.total, passed: vitest.passed }, defects: { bugs: bugs.length, product: items.length, criticalOrHigh }, perfCounts, notMeasured: notMeasured.length, inconsistencies: incUnique }, null, 1));
