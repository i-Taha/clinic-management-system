// Builds dashboard-data.json and dashboard.html from recorded figures.
// Usage: node build-dashboard.mjs <stats.json> <defects.json>
// stats.json and defects.json are produced by scripts that parse the source files (traceability matrix,
// test-case files, bug log, reviews, known issues). Nothing here runs any test.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const stats = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const defects = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const GENERATED = '2026-12-04';

const S = {
  fix2: 'CLINIC\\planning\\module-reports\\FIX-2.md',
  fix1: 'CLINIC\\planning\\module-reports\\FIX-1.md',
  e2e1: 'CLINIC\\planning\\module-reports\\E2E-1.md',
  integ: 'CLINIC\\planning\\module-reports\\INTEGRATION-1.md',
  perf1: 'CLINIC\\planning\\module-reports\\PERF-1.md',
  ter: 'CLINIC\\testing\\test-execution-report.md',
  trace: 'CLINIC\\testing\\traceability-matrix.md (parsed by script)',
  tcs: 'CLINIC\\testing\\test-cases\\*.md (parsed by script)',
  bugs: 'CLINIC\\bugs\\bug-log.md (parsed by script)',
  review: 'CLINIC\\planning\\reviews\\independent-review-1.md and FIX-2.md (parsed by script)',
  ki: 'CLINIC\\bugs\\known-issues-and-risks.md (parsed by script)',
  vitestFiles: 'script count of *.test.ts(x) files under CLINIC\\src',
};

const tr = stats.trace;
const tcAll = stats.tc;
const modOrder = ['AUT', 'PAT', 'APT', 'VIS', 'RX', 'BIL', 'INV', 'RPT', 'AUD', 'SET'];
const vitestFolder = { AUT: 'auth', PAT: 'patients', APT: 'appointments', VIS: 'visits', RX: 'prescriptions', BIL: 'billing', INV: 'inventory', RPT: 'reports', AUD: 'audit', SET: 'settings' };
// E2E per module: TER-001 passed counts plus the 11 tests re-enabled in FIX-1 (AUT +10, VIS +1)
const e2eTer = { AUT: [54, 10], PAT: [20, 0], APT: [12, 1], VIS: [21, 1], RX: [10, 0], BIL: [14, 0], INV: [12, 0], RPT: [10, 0], AUD: [7, 0], SET: [9, 0] };
const e2eNow = { AUT: 64, VIS: 22 };
const modules = modOrder.map((m) => {
  const t = tr.mod[m];
  const c = tcAll.bymod[m];
  const vf = stats.vitestStatic.vt[vitestFolder[m]];
  const e2ePassed = e2eNow[m] ?? e2eTer[m][0];
  const e2eSkipped = m === 'APT' ? 1 : 0;
  return {
    module: m, stories: t.stories, acs: t.acs, testCases: t.tcs,
    catalogueCases: c.total, casesPassedRecorded: c.passed, casesPassedInPart: c.part, casesNotRun: c.notrun,
    e2ePassed, e2eSkipped, e2eFailed: 0, vitestFiles: vf.files,
  };
});
const e2eOther = { acc: 15, shellSmokeAndLogin: 15 };
const vitestOther = { app: stats.vitestStatic.vt['app/tests'].files, shared: Object.entries(stats.vitestStatic.vt).filter(([k]) => k.startsWith('shared/')).reduce((a, [, v]) => a + v.files, 0) };

const F = defects.F;
const cnt = (a, k) => a.reduce((m, x) => ((m[x[k]] = (m[x[k]] || 0) + 1), m), {});
const fSev = cnt(F, 'sev'), bSev = cnt(defects.bugs, 'sev');

const productSev = { Critical: 0, High: 0, Medium: (bSev.Medium || 0) + (fSev.Medium || 0) + 1, Low: (bSev.Low || 0) + (fSev.Low || 0) + 1, Info: fSev.Info || 0, Unrated: 7 };
const productStatus = { 'Closed or fixed': 16, 'Partly fixed': 2, Open: 15, Accepted: 1 };

const data = {
  generatedOn: GENERATED,
  generatedNote: 'Generated from recorded files on 2026-12-04. No test was run to produce this dashboard.',
  coverage: {
    requirementsFR: { value: 65, source: 'CLINIC/specs/ba/requirements.md (counted by script)', note: 'old matrix covers 58 FR ids for the 58 functional stories' },
    stories: { value: tr.stories, functional: tr.stories - 7, technical: 7, withAtLeastOneTestCase: 65, source: S.trace },
    acceptanceCriteria: { value: tr.acs, source: S.trace, note: 'expanded from AC ranges; technical stories TS-001..007 have none' },
    testCases: { value: tcAll.total, storyLinked: tr.storyTCs, crossCutting: tcAll.total - tr.storyTCs, source: S.tcs },
    testCasesAutomationTarget: { value: tcAll.total - 2, manualOnly: 1, manualPlusScript: 1, source: S.tcs, note: 'column Automation of the case files; 247 have an automated target' },
    testCasesLastResult: { passed: tcAll.lastResult.Passed, passedInPart: tcAll.lastResult['Passed in part'], skipped: tcAll.lastResult.Skipped, defect: tcAll.lastResult.Defect, notRun: tcAll.lastResult.Not, source: S.tcs, note: 'last-result cells written before FIX-1, partly stale' },
    storiesByTraceStatus: { ...tr.status, source: S.trace, note: 'pre-FIX-1 statuses, partly stale (4 Failed refer to fixed bugs)' },
    automatedTests: { vitest: 1209, playwrightE2E: 211, source: 'see suites' },
  },
  suites: [
    { id: 'vitest', name: 'Unit and API (Vitest)', total: 1209, passed: 1209, failed: 0, skipped: 0, files: 98, date: '2026-11-15', duration: 'not measured', source: S.fix2, history: [{ run: 'INTEGRATION-1', files: 94, tests: 1184 }, { run: 'FIX-1', files: 97, tests: 1198 }, { run: 'FIX-2', files: 98, tests: 1209 }] },
    { id: 'e2e', name: 'E2E UI (Playwright TypeScript, POM)', total: 211, passed: 210, failed: 0, skipped: 1, date: '2026-11-15', duration: '5.9 min (FIX-2 run)', source: S.fix2 + '; ' + S.fix1, history: [{ run: 'E2E-1 final run A', passed: 199, skipped: 12 }, { run: 'FIX-1', passed: 210, skipped: 1 }, { run: 'FIX-2', passed: 210, skipped: 1 }] },
  ],
  modules,
  moduleOther: { e2e: e2eOther, vitestFiles: vitestOther, source: S.ter + ' plus ' + S.fix1 + ' (E2E per module derived); ' + S.vitestFiles },
  failuresAndSkipped: {
    failedInLastRuns: 0,
    skipped: [{ test: 'TC-APT-016 (check-in of a scheduled appointment)', count: 1, reason: 'conditional: needs a free slot later today; runs happened on a Sunday', source: S.fix1 }],
    previouslySkippedNowPassing: { count: 11, ids: 'BUG-004 x1, BUG-005 x9, BUG-006 x1 (test.fixme removed in FIX-1)', source: S.fix1 },
  },
  defects: {
    bugLog: { total: defects.bugs.length, bySeverity: bSev, byStatus: { Closed: 3, 'Fixed, verification pending': 3 }, source: S.bugs },
    independentReview: { total: F.length, bySeverity: fSev, byStatus: { Fixed: 7, Open: 12 }, source: S.review },
    perfFindings: { total: 7, byStatus: { Fixed: 2, 'Partly fixed': 2, Open: 2, Accepted: 1 }, source: S.ki },
    knownIssues: { total: 22, byStatus: { Open: 16, Accepted: 5, Mitigated: 1 }, source: S.ki },
    productFindings: { total: 34, bySeverity: productSev, byStatus: productStatus, source: 'bug log + review F + PERF + FIX-2 extras (2), derived in defect-analysis.md' },
    bySource: [
      { source: 'Developer checks (Sprint 0)', count: 3 }, { source: 'E2E tests (E2E-1)', count: 3 }, { source: 'Load tests (PERF)', count: 7 },
      { source: 'Independent review (F)', count: 19 }, { source: 'Remediation (FIX-2)', count: 2 },
    ],
  },
  performance: {
    budgets: [
      { id: 1, budget: 'Cold start under 5 s', result: '5 starts 0.64 to 9.94 s (one outlier); 32 others 0.55 to 4.69 s', status: 'partial' },
      { id: 2, budget: 'Idle memory under 250 MB', result: '87 to 89 MB', status: 'pass' },
      { id: 3, budget: 'Memory under load under 500 MB (25 users)', result: 'peaks 366 to 483 MB; 200 users 562 MB', status: 'pass' },
      { id: 4, budget: 'Error rate under 1 %', result: '0 % except PF-07 10.6 %; fails beyond about 85 users', status: 'partial' },
      { id: 5, budget: 'p95 under 300 ms typical', result: 'booking, invoice pass; login 464 ms (PBKDF2 by design)', status: 'partial' },
      { id: 6, budget: 'p95 under 500 ms search, dashboard, report (25 users)', result: 'reports 305 to 421 ms pass; patient search 891 ms and PF-07 about 8 s fail', status: 'partial' },
      { id: 7, budget: 'Mixed day, 25 users (PF-06)', result: 'p95 1,295 ms (JMeter), 2.6 s (NBomber)', status: 'fail' },
      { id: 8, budget: 'Soak 30 min', result: 'not run (10-minute soaks only)', status: 'not run' },
    ],
    counts: { pass: 2, partial: 4, fail: 1, notRun: 1 },
    note: 'Load budgets were not re-measured after the FIX-1 performance fixes (single-user timings only). Dataset: 10,030 patients, about 20 % of the target volume.',
    source: S.perf1,
  },
  inconsistencies: [
    'test-execution-report.md (TER-001), traceability-matrix.md and test-case cells still show 199 passed / 12 skipped and BUG-004..006 open; FIX-1 and FIX-2 record 210 passed / 1 skipped and the bugs fixed.',
    'BUG-004..006 are Fixed but not yet Verified in the lifecycle.',
    'KI-18 says 10 lint warnings; the current baseline is 83.',
  ],
};

fs.writeFileSync(path.join(here, 'dashboard-data.json'), JSON.stringify(data, null, 2) + '\n');

// ---------- HTML ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pct = (a, b) => (b === 0 ? '0' : ((a / b) * 100).toFixed(1));

function stackedBar(parts, total, label) {
  // parts: [{v, cls, name}] drawn left to right inside a 100-unit-wide track
  let x = 0;
  const rects = parts.filter((p) => p.v > 0).map((p) => {
    const w = (p.v / total) * 100;
    const r = `<rect x="${x.toFixed(2)}" y="0" width="${w.toFixed(2)}" height="14" class="${p.cls}"><title>${esc(p.name)}: ${p.v}</title></rect>`;
    x += w; return r;
  }).join('');
  return `<svg class="bar" viewBox="0 0 100 14" preserveAspectRatio="none" role="img" aria-label="${esc(label)}"><rect x="0" y="0" width="100" height="14" class="track"/>${rects}</svg>`;
}
function hbars(items, aria) {
  const max = Math.max(...items.map((i) => i.v), 1);
  const rows = items.map((it, i) => {
    const w = (it.v / max) * 100;
    return `<g transform="translate(0 ${i * 26})"><text x="0" y="15" class="lbl">${esc(it.label)}</text><rect x="120" y="3" width="${(w * 1.4).toFixed(1)}" height="16" class="${it.cls}" rx="2"/><text x="${(124 + w * 1.4).toFixed(1)}" y="16" class="val">${it.v}</text></g>`;
  }).join('');
  return `<svg class="hbars" viewBox="0 0 300 ${items.length * 26}" role="img" aria-label="${esc(aria)}">${rows}</svg>`;
}
const kv = (rows) => `<dl class="kv">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const badge = (s) => {
  const m = { pass: ['PASS', 'b-pass', '&#10003;'], partial: ['PARTLY', 'b-warn', '&#9680;'], fail: ['FAIL', 'b-fail', '&#10007;'], 'not run': ['NOT RUN', 'b-none', '&#9675;'] }[s];
  return `<span class="badge ${m[1]}"><span aria-hidden="true">${m[2]}</span> ${m[0]}</span>`;
};
const tile = (big, label, sub, cls = '') => `<div class="tile ${cls}"><div class="big">${big}</div><div class="tl">${esc(label)}</div><div class="sub">${esc(sub)}</div></div>`;

const suiteRows = data.suites.map((s) => {
  const rate = pct(s.passed, s.total);
  const execRate = pct(s.passed, s.total - s.skipped);
  return `<tr><th scope="row">${esc(s.name)}</th><td class="num">${s.total}</td><td class="num">${s.passed}</td><td class="num">${s.failed}</td><td class="num">${s.skipped}</td><td class="num">${rate} %<br><span class="muted">${execRate} % of executed</span></td><td>${stackedBar([{ v: s.passed, cls: 'f-pass', name: 'passed' }, { v: s.failed, cls: 'f-fail', name: 'failed' }, { v: s.skipped, cls: 'f-skip', name: 'skipped' }], s.total, `${s.name}: ${s.passed} passed, ${s.failed} failed, ${s.skipped} skipped of ${s.total}`)}</td><td>${esc(s.date)}<br><span class="muted">${esc(s.duration)}</span></td><td class="src">${esc(s.source)}</td></tr>`;
}).join('');

const modRows = modules.map((m) => `<tr><th scope="row">${m.module}</th><td class="num">${m.stories}</td><td class="num">${m.acs}</td><td class="num">${m.testCases}</td><td class="num">${m.casesPassedRecorded}${m.casesPassedInPart ? ' (+' + m.casesPassedInPart + ' partly)' : ''}</td><td class="num">${m.casesNotRun}</td><td class="num">${m.e2ePassed}</td><td class="num">${m.e2eSkipped}</td><td class="num">${m.vitestFiles}</td></tr>`).join('');
const sum = (k) => modules.reduce((a, m) => a + m[k], 0);

const perfRows = data.performance.budgets.map((b) => `<tr><th scope="row">${b.id}. ${esc(b.budget)}</th><td>${badge(b.status)}</td><td>${esc(b.result)}</td></tr>`).join('');

const sevItems = (o, cls) => [['Critical', 'c-crit'], ['High', 'c-high'], ['Medium', 'c-med'], ['Low', 'c-low'], ['Info', 'c-info'], ['Unrated', 'c-none']].filter(([k]) => o[k] !== undefined).map(([k, c]) => ({ label: k, v: o[k], cls: cls || c }));
const prodSevSvg = hbars(sevItems(productSev), 'Product-side findings by severity: Critical 0, High 0, Medium ' + productSev.Medium + ', Low ' + productSev.Low + ', Info ' + productSev.Info + ', unrated ' + productSev.Unrated);
const statusSvg = hbars([
  { label: 'Closed or fixed', v: 16, cls: 'c-ok' }, { label: 'Partly fixed', v: 2, cls: 'c-low' }, { label: 'Open', v: 15, cls: 'c-fail' }, { label: 'Accepted', v: 1, cls: 'c-none' },
], 'Product-side findings by status: 16 closed or fixed, 2 partly fixed, 15 open, 1 accepted');
const sourceSvg = hbars(data.defects.bySource.map((s) => ({ label: s.source.slice(0, 20), v: s.count, cls: 'c-info' })), 'Findings by source');

const css = `
:root{--bg:#f6f7f9;--card:#fff;--text:#1b1f24;--muted:#556070;--line:#d5dae1;--pass:#17713a;--fail:#b42318;--warn:#8a5a00;--info:#0b5cad;--none:#6b7684;--passbg:#e3f4e8;--failbg:#fde7e5;--warnbg:#fff1d6;--nonebg:#eceff3;--accent:#0b5cad}
:root[data-theme="dark"]{--bg:#12161b;--card:#1a2027;--text:#e8ecf1;--muted:#a1acba;--line:#323b46;--pass:#5bd083;--fail:#ff8d82;--warn:#f0b84a;--info:#7fb8f5;--none:#9aa5b3;--passbg:#173324;--failbg:#3d1a17;--warnbg:#3b2d0f;--nonebg:#262d36;--accent:#7fb8f5}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#12161b;--card:#1a2027;--text:#e8ecf1;--muted:#a1acba;--line:#323b46;--pass:#5bd083;--fail:#ff8d82;--warn:#f0b84a;--info:#7fb8f5;--none:#9aa5b3;--passbg:#173324;--failbg:#3d1a17;--warnbg:#3b2d0f;--nonebg:#262d36;--accent:#7fb8f5}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
.skip{position:absolute;left:-999px;top:0;background:var(--accent);color:#fff;padding:8px 12px}.skip:focus{left:8px;top:8px;z-index:10}
header,main,footer{max-width:1180px;margin:0 auto;padding:0 16px}
header{padding-top:20px;padding-bottom:4px}h1{font-size:1.6rem;margin:0 0 4px}h2{font-size:1.2rem;margin:0 0 12px}h3{font-size:1rem;margin:16px 0 6px}
.note{color:var(--muted);margin:0}.muted{color:var(--muted);font-size:.85em}
nav ul{list-style:none;display:flex;flex-wrap:wrap;gap:6px 14px;padding:0;margin:10px 0}nav a{color:var(--accent)}
a:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
section{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px;margin:16px 0}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}
.tile{border:1px solid var(--line);border-radius:8px;padding:12px;background:var(--bg)}.tile .big{font-size:1.7rem;font-weight:700;line-height:1.1}.tile .tl{font-weight:600}.tile .sub{color:var(--muted);font-size:.85rem}
.tile.ok .big{color:var(--pass)}.tile.bad .big{color:var(--fail)}.tile.warn .big{color:var(--warn)}
.table-wrap{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:.9rem}
th,td{border-bottom:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top}thead th{background:var(--bg);position:sticky;top:0}
th[scope=row]{font-weight:600}td.num{text-align:right;font-variant-numeric:tabular-nums}td.src{color:var(--muted);font-size:.78rem;word-break:break-word;max-width:260px}
.grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px}
.kv{margin:0}.kv div{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid var(--line);padding:4px 0}.kv dt{color:var(--muted)}.kv dd{margin:0;font-weight:600;text-align:right}
svg.bar{width:150px;height:14px;display:block;border-radius:3px}svg.hbars{width:100%;max-width:420px;height:auto}
.track{fill:var(--nonebg)}.f-pass,.c-ok{fill:var(--pass)}.f-fail,.c-fail,.c-crit,.c-high{fill:var(--fail)}.f-skip,.c-low{fill:var(--warn)}.c-med{fill:#c4630a}.c-info{fill:var(--info)}.c-none{fill:var(--none)}
.lbl,.val{fill:var(--text);font-size:11px;font-family:inherit}.val{font-weight:700}
.badge{display:inline-block;padding:1px 8px;border-radius:99px;font-weight:700;font-size:.78rem;white-space:nowrap}
.b-pass{background:var(--passbg);color:var(--pass)}.b-fail{background:var(--failbg);color:var(--fail)}.b-warn{background:var(--warnbg);color:var(--warn)}.b-none{background:var(--nonebg);color:var(--none)}
ul.plain{margin:6px 0;padding-left:20px}
details{margin-top:8px}summary{cursor:pointer;font-weight:600}
footer{padding-bottom:28px;color:var(--muted);font-size:.85rem}
.warnbox{border-left:4px solid var(--warn);background:var(--warnbg);padding:8px 12px;border-radius:4px}
@media (max-width:640px){body{font-size:15px}h1{font-size:1.3rem}.tile .big{font-size:1.4rem}}
@media print{nav,.skip{display:none}section{break-inside:avoid}}
`;

const totalTests = 1209 + 211;
const html = `<!doctype html>
<html lang="en" data-theme-auto>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>Clinic Quality Dashboard</title>
<style>${css}</style>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header>
<h1>Clinic Management System: quality dashboard</h1>
<p class="note" id="generated">${esc(data.generatedNote)}</p>
<p class="note">Every figure comes from a recorded file (source shown in each table and in <code>dashboard-data.json</code>). Where something was not measured it says so.</p>
<nav aria-label="Sections"><ul>
<li><a href="#summary">Summary</a></li><li><a href="#coverage">Coverage</a></li><li><a href="#suites">Pass rate by suite</a></li><li><a href="#modules">Modules</a></li><li><a href="#failures">Failures and skipped</a></li><li><a href="#defects">Defects</a></li><li><a href="#perf">Performance</a></li><li><a href="#issues">Source inconsistencies</a></li>
</ul></nav>
</header>
<main id="main">

<section id="summary" aria-labelledby="h-summary"><h2 id="h-summary">Summary</h2>
<div class="tiles">
${tile('1209 / 1209', 'Vitest unit and API', '98 files, all passed (FIX-2)', 'ok')}
${tile('210 / 211', 'Playwright E2E', '0 failed, 1 skipped (TC-APT-016)', 'ok')}
${tile('0', 'Critical or High findings', 'none in any source', 'ok')}
${tile('15', 'Open product findings', '1 Medium, 9 Low, 3 Info, 2 unrated', 'warn')}
${tile('2 of 8', 'Performance budgets met', '4 partly, 1 failed, 1 not run', 'bad')}
</div>
<p class="note" style="margin-top:10px">${totalTests} automated tests in the last recorded runs: ${1209 + 210} passed, 1 skipped, 0 failed.</p>
</section>

<section id="coverage" aria-labelledby="h-cov"><h2 id="h-cov">Coverage</h2>
<div class="grid2">
<div><h3>Specification to test</h3>
${kv([
  ['Requirements (FR ids)', data.coverage.requirementsFR.value],
  ['User stories (58 functional + 7 technical)', data.coverage.stories.value],
  ['Stories with at least 1 test case', '65 of 65 (100 %)'],
  ['Acceptance criteria (functional stories)', data.coverage.acceptanceCriteria.value],
  ['Test cases in catalogue', `${data.coverage.testCases.value} (${data.coverage.testCases.storyLinked} story-linked, ${data.coverage.testCases.crossCutting} cross-cutting)`],
  ['Cases with an automation target', `${data.coverage.testCasesAutomationTarget.value} of ${data.coverage.testCases.value}`],
])}
<p class="muted">Sources: traceability matrix and test-case files (parsed by script).</p></div>
<div><h3>Execution status of the 249 cases (recorded last result)</h3>
${stackedBar([{ v: 114, cls: 'f-pass', name: 'Passed' }, { v: 1, cls: 'f-skip', name: 'Passed in part' }, { v: 1, cls: 'f-skip', name: 'Skipped' }, { v: 1, cls: 'f-fail', name: 'Defect' }, { v: 132, cls: 'track', name: 'Not run' }], 249, 'Test case last result: 114 passed, 1 passed in part, 1 skipped, 1 defect, 132 not run')}
${kv([['Passed', '114 (45.8 %)'], ['Passed in part / skipped / defect', '1 / 1 / 1'], ['Not run', '132 (53.0 %): TS 18, SEC 14, ISO 5, DEP 4, PRF 5, ACC 5 and module gaps']])}
<p class="muted">Cells predate FIX-1 and are partly stale. Stories by trace status: Passed ${tr.status.Passed}, In progress ${tr.status['In progress']}, Failed ${tr.status.Failed} (fixed bugs, stale), Planned ${tr.status.Planned}.</p></div>
<div><h3>Automated tests</h3>
${kv([['Vitest unit and API', '1209'], ['Playwright E2E (TypeScript)', '211']])}
</div></div>
</section>

<section id="suites" aria-labelledby="h-suites"><h2 id="h-suites">Pass rate by suite</h2>
<div class="table-wrap"><table><caption class="muted">Passed = passed / total; skipped tests are shown separately.</caption>
<thead><tr><th scope="col">Suite</th><th scope="col">Total</th><th scope="col">Passed</th><th scope="col">Failed</th><th scope="col">Skipped</th><th scope="col">Pass rate</th><th scope="col">Chart</th><th scope="col">Date, duration</th><th scope="col">Source</th></tr></thead>
<tbody>${suiteRows}</tbody></table></div>
<p class="muted">E2E history: E2E-1 199 passed / 12 skipped, FIX-1 210 / 1, FIX-2 210 / 1. Vitest history: 1184, 1198, 1209 tests.</p>
</section>

<section id="modules" aria-labelledby="h-mod"><h2 id="h-mod">Results per module</h2>
<div class="table-wrap"><table><caption class="muted">E2E per module is derived (TER-001 table plus the 11 tests re-enabled in FIX-1). Vitest counts per module are not recorded, so test files are shown. Cases passed = recorded last result in the case files.</caption>
<thead><tr><th scope="col">Module</th><th scope="col">Stories</th><th scope="col">ACs</th><th scope="col">Cases</th><th scope="col">Cases passed</th><th scope="col">Cases not run</th><th scope="col">E2E passed</th><th scope="col">E2E skipped</th><th scope="col">Vitest files</th></tr></thead>
<tbody>${modRows}
<tr><th scope="row">Total</th><td class="num">${sum('stories')}</td><td class="num">${sum('acs')}</td><td class="num">${sum('testCases')}</td><td class="num">${sum('casesPassedRecorded')}</td><td class="num">${sum('casesNotRun')}</td><td class="num">${sum('e2ePassed')}</td><td class="num">${sum('e2eSkipped')}</td><td class="num">${sum('vitestFiles')}</td></tr></tbody></table></div>
<p class="muted">Not in the module rows: E2E accessibility (axe) 15 passed, shell smoke and data-driven login 15 passed (E2E total 210 = ${sum('e2ePassed')} + 30); Vitest app ${vitestOther.app} files and shared ${vitestOther.shared} files (98 = ${sum('vitestFiles')} + ${vitestOther.app} + ${vitestOther.shared}). Module story and case totals exclude the 7 technical stories (18 cases) and 35 cross-cutting cases.</p>
</section>

<section id="failures" aria-labelledby="h-fail"><h2 id="h-fail">Failures and skipped</h2>
<ul class="plain">
<li><strong>Failed tests in the last recorded runs: 0</strong> (Vitest, E2E).</li>
<li><strong>Skipped: 1.</strong> TC-APT-016 (check-in of a scheduled appointment): conditional, needs a free slot later today; the runs happened on a Sunday (FIX-1).</li>
<li><strong>Previously skipped, now passing:</strong> 11 tests marked <code>test.fixme</code> for BUG-004 (1), BUG-005 (9), BUG-006 (1); fixed in FIX-1.</li>
<li>Not covered by any automation: break-glass UI, backup restore and tamper cases, lockout and idle expiry on the server, security payload suites, browsers other than Chromium (E2E-1).</li>
</ul></section>

<section id="defects" aria-labelledby="h-def"><h2 id="h-def">Defects</h2>
<p class="warnbox">No Critical or High defect found.</p>
<div class="grid2">
<div><h3>Product-side findings by severity (34)</h3>${prodSevSvg}<p class="muted">Bug log 6 + review F-01..F-19 19 + PERF 7 (unrated, priority only) + 2 from FIX-2.</p></div>
<div><h3>Product-side findings by status (34)</h3>${statusSvg}<p class="muted">Open: F-02 (Medium), 9 Low, 3 Info, PERF-03, PERF-07.</p></div>
<div><h3>Bug log (6)</h3>${kv([['Low', bSev.Low], ['Medium', bSev.Medium], ['Closed', 3], ['Fixed, verification pending (BUG-004..006)', 3]])}</div>
<div><h3>Independent review 1 (19)</h3>${kv([['Medium / Low / Info', `${fSev.Medium} / ${fSev.Low} / ${fSev.Info}`], ['Fixed (FIX-2)', 7], ['Open', 12]])}</div>
<div><h3>Findings by source</h3>${sourceSvg}</div>
<div><h3>Known issues (22) and PERF (7)</h3>${kv([['KI open / accepted / mitigated', '16 / 5 / 1'], ['PERF fixed / partly / open / accepted', '2 / 2 / 2 / 1']])}</div>
</div>
<p class="muted">Details: deliverables 08-defect-management (defect-reports.md, defect-analysis.md).</p>
</section>

<section id="perf" aria-labelledby="h-perf"><h2 id="h-perf">Performance budget status</h2>
<div class="table-wrap"><table><thead><tr><th scope="col">Budget</th><th scope="col">Status</th><th scope="col">Measured</th></tr></thead><tbody>${perfRows}</tbody></table></div>
<p class="muted">${esc(data.performance.note)} Source: ${esc(S.perf1)}.</p>
</section>


<section id="issues" aria-labelledby="h-inc"><h2 id="h-inc">Inconsistencies between source files</h2>
<ul class="plain">${data.inconsistencies.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></section>

<section aria-labelledby="h-data"><h2 id="h-data">Embedded data</h2>
<details><summary>Show the data behind this page (JSON, same as dashboard-data.json)</summary><pre id="json-view" tabindex="0" style="overflow:auto;max-height:320px;font-size:.78rem"></pre></details>
<p class="muted" id="check">Data check: pending (needs JavaScript).</p></section>
</main>
<footer><p>Generated from files on ${GENERATED}. Clinic Management System, version 0.1.0, synthetic data only. Works offline; no external resources.</p></footer>
<script type="application/json" id="dashboard-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
<script>
(function () {
  'use strict';
  var el = document.getElementById('dashboard-data');
  var out = document.getElementById('check');
  try {
    var d = JSON.parse(el.textContent);
    var passed = 0, total = 0;
    d.suites.forEach(function (s) { passed += s.passed; total += s.total; });
    document.getElementById('json-view').textContent = JSON.stringify(d, null, 2);
    document.getElementById('generated').textContent = d.generatedNote;
    out.textContent = 'Data check: OK. ' + d.suites.length + ' suites, ' + passed + ' of ' + total + ' tests passed, generated on ' + d.generatedOn + '.';
  } catch (e) {
    out.textContent = 'Data check: FAILED (' + e.message + '). The tables above are static and remain valid.';
  }
})();
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(here, 'dashboard.html'), html);
console.log('written', html.length, 'bytes');
