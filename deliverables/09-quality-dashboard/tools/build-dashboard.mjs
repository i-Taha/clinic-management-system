#!/usr/bin/env node
// Renders deliverables/09-quality-dashboard/dashboard.html from dashboard-data.json (written by build-dashboard-data.mjs).
// Usage: node deliverables/09-quality-dashboard/tools/build-dashboard.mjs
// No external packages. The page is one self-contained file: inline CSS, JS and SVG, no network access, no external reference.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '..');
const data = JSON.parse(fs.readFileSync(path.join(OUT, 'dashboard-data.json'), 'utf8'));
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pct = (a, b) => (b === 0 ? '0.0' : ((a / b) * 100).toFixed(1));
const n = (x) => Number(x || 0).toLocaleString('en-US');

function stackedBar(parts, total, label) {
  let x = 0;
  const rects = parts.filter((p) => p.v > 0).map((p) => { const w = (p.v / total) * 100; const r = `<rect x="${x.toFixed(2)}" y="0" width="${w.toFixed(2)}" height="14" class="${p.cls}"><title>${esc(p.name)}: ${p.v}</title></rect>`; x += w; return r; }).join('');
  return `<svg class="bar" viewBox="0 0 100 14" preserveAspectRatio="none" role="img" aria-label="${esc(label)}"><rect x="0" y="0" width="100" height="14" class="track"/>${rects}</svg>`;
}
function hbars(items, aria) {
  const max = Math.max(...items.map((i) => i.v), 1);
  const rows = items.map((it, i) => { const w = (it.v / max) * 100; return `<g transform="translate(0 ${i * 26})"><text x="0" y="15" class="lbl">${esc(it.label)}</text><rect x="120" y="3" width="${(w * 1.4).toFixed(1)}" height="16" class="${it.cls}" rx="2"/><text x="${(124 + w * 1.4).toFixed(1)}" y="16" class="val">${it.v}</text></g>`; }).join('');
  return `<svg class="hbars" viewBox="0 0 300 ${items.length * 26}" role="img" aria-label="${esc(aria)}">${rows}</svg>`;
}
const kv = (rows) => `<dl class="kv">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const badge = (s) => { const m = { pass: ['MET', 'b-pass', '&#10003;'], partial: ['PARTLY', 'b-warn', '&#9680;'], fail: ['MISSED', 'b-fail', '&#10007;'], info: ['INFO', 'b-none', '&#9675;'] }[s] || ['?', 'b-none', '?']; return `<span class="badge ${m[1]}"><span aria-hidden="true">${m[2]}</span> ${m[0]}</span>`; };
const tile = (big, label, sub, cls = '') => `<div class="tile ${cls}"><div class="big">${big}</div><div class="tl">${esc(label)}</div><div class="sub">${esc(sub)}</div></div>`;

const cov = data.coverage, lr = data.lastResult.counts, d = data.defects, perf = data.performance;
const vit = data.suites.find((s) => s.id === 'vitest'), e2e = data.suites.find((s) => s.id === 'e2e');
const L = (k) => lr[k] || 0;
const tcTotal = data.lastResult.total;

const suiteRows = data.suites.map((s) => {
  const exec = s.total - (s.skipped || 0);
  const parts = s.id === 'cases'
    ? [{ v: s.passed, cls: 'f-pass', name: 'Passed' }, { v: s.failed, cls: 'f-fail', name: 'Failed' }, { v: s.notPassed, cls: 'f-skip', name: 'Not passed (in part, covered by PERF-2, manual, not run)' }]
    : [{ v: s.passed, cls: 'f-pass', name: 'passed' }, { v: s.failed, cls: 'f-fail', name: 'failed' }, { v: s.skipped, cls: 'f-skip', name: 'skipped' }];
  return `<tr><th scope="row">${esc(s.name)}${s.note ? `<br><span class="muted">${esc(s.note)}</span>` : ''}</th><td class="num">${n(s.total)}</td><td class="num">${n(s.passed)}</td><td class="num">${n(s.failed)}</td><td class="num">${s.id === 'cases' ? n(s.notPassed) + ' not passed' : n(s.skipped)}</td><td class="num">${pct(s.passed, s.total)} %${s.id !== 'cases' && s.skipped ? `<br><span class="muted">${pct(s.passed, exec)} % of executed</span>` : ''}</td><td>${stackedBar(parts, s.total, `${s.name}: ${s.passed} passed of ${s.total}`)}</td><td>${esc(s.date)}<br><span class="muted">${esc(s.duration)}</span></td><td class="src">${esc(s.source)}</td></tr>`;
}).join('');

const modRows = data.modules.map((m) => `<tr><th scope="row">${m.module}</th><td class="num">${m.stories}</td><td class="num">${m.acs}</td><td class="num">${m.cases}</td><td class="num">${m.casesPassed}${m.casesInPart ? ' (+' + m.casesInPart + ' in part)' : ''}</td><td class="num">${m.casesOther}</td><td class="num">${m.storiesPassed} of ${m.stories}</td><td class="num">${m.e2ePassed} of ${m.e2eTests}</td><td class="num">${m.vitestTests} (${m.vitestFiles} files)</td></tr>`).join('');
const sumM = (k) => data.modules.reduce((a, m) => a + m[k], 0);
const groupRows = data.groups.map((g) => `<tr><th scope="row">${g.group}</th><td class="num">${g.cases}</td><td>${Object.entries(g.results).map(([k, v]) => `${v} ${esc(k)}`).join(', ')}</td></tr>`).join('');
const e2eOther = Object.entries(data.e2eByModule).filter(([k]) => !data.modules.some((m) => m.module === k)).map(([k, v]) => `${esc(k)} ${v.passed} of ${v.tests}`).join('; ');
const vitOther = Object.entries(data.vitestByModule).filter(([k]) => !data.modules.some((m) => m.module === k)).map(([k, v]) => `${esc(k)} ${v.tests} tests in ${v.files} files`).join('; ');

const perfRows = perf.rows.map((r) => `<tr><th scope="row">${esc(r.metric)}</th><td>${esc(r.perf1)}</td><td>${esc(r.perf2)}</td><td>${esc(r.budget)}</td><td>${badge(r.status)}<br><span class="muted">${esc(r.verdict)}</span></td></tr>`).join('');
const sevOrder = ['Critical', 'High', 'Medium', 'Low', 'Info', 'Unrated'];
const sevCls = { Critical: 'c-crit', High: 'c-high', Medium: 'c-med', Low: 'c-low', Info: 'c-info', Unrated: 'c-none' };
const prodSev = d.product.bySeverity;
const sevSvg = hbars(sevOrder.filter((k) => prodSev[k] !== undefined || k === 'Critical' || k === 'High').map((k) => ({ label: k, v: prodSev[k] || 0, cls: sevCls[k] })), 'Product-side findings by severity: ' + sevOrder.map((k) => `${k} ${prodSev[k] || 0}`).join(', '));
const st = d.product.byState;
const stSvg = hbars([{ label: 'Resolved', v: st.Resolved || 0, cls: 'c-ok' }, { label: 'Partly fixed', v: st['Partly fixed'] || 0, cls: 'c-low' }, { label: 'Open', v: st.Open || 0, cls: 'c-fail' }, { label: 'Accepted', v: st.Accepted || 0, cls: 'c-none' }], `Product-side findings by status: resolved ${st.Resolved || 0}, partly fixed ${st['Partly fixed'] || 0}, open ${st.Open || 0}, accepted ${st.Accepted || 0}`);
const srcSvg = hbars(d.product.bySource.map((s) => ({ label: s.source.slice(0, 22), v: s.count, cls: 'c-info' })), 'Findings by source');
const bugList = d.bugLog.list.map((b) => `<tr><th scope="row">${b.id}</th><td>${esc(b.title)}</td><td>${b.severity}</td><td>${esc(b.status)}</td></tr>`).join('');
const openSev = d.product.openBySeverity;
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

const totalTests = vit.total + e2e.total, totalPassed = vit.passed + e2e.passed, totalSkipped = (vit.skipped || 0) + (e2e.skipped || 0), totalFailed = vit.failed + e2e.failed;
const perfMissed = perf.rows.filter((r) => r.status === 'fail');
const openProd = st.Open || 0;
const openSevText = sevOrder.filter((k) => openSev[k]).map((k) => `${openSev[k]} ${k}`).join(', ');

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
<p class="note">Every figure comes from a recorded file (source shown in each table and in <code>dashboard-data.json</code>). Where something was not measured it says so. Rebuild: <code>npm run deliverables:dashboard</code>.</p>
<nav aria-label="Sections"><ul>
<li><a href="#summary">Summary</a></li><li><a href="#coverage">Coverage</a></li><li><a href="#suites">Pass rate by suite</a></li><li><a href="#modules">Modules</a></li><li><a href="#failures">Failures and skipped</a></li><li><a href="#defects">Defects</a></li><li><a href="#perf">Performance</a></li><li><a href="#notmeasured">Not measured</a></li><li><a href="#issues">Source inconsistencies</a></li>
</ul></nav>
</header>
<main id="main">

<section id="summary" aria-labelledby="h-summary"><h2 id="h-summary">Summary</h2>
<div class="tiles">
${tile(`${n(vit.passed)} / ${n(vit.total)}`, 'Vitest unit and API', `${vit.files} files, ${vit.failed} failed, ${vit.skipped || 0} skipped`, vit.failed ? 'bad' : 'ok')}
${tile(`${e2e.passed} / ${e2e.total}`, 'Playwright E2E', `${e2e.failed} failed, ${e2e.skipped} skipped, ${e2e.duration}`, e2e.failed ? 'bad' : 'ok')}
${tile(`${L('Passed')} / ${tcTotal}`, 'Test cases Passed', `${L('Passed in part')} in part, ${L('Covered by PERF-2')} covered by PERF-2, ${L('Manual / not automatable')} manual, ${L('Not run')} not run, ${L('Failed')} failed`, 'ok')}
${tile(String(d.bugLog.total), 'Bugs logged', `${Object.entries(d.bugLog.byStatus).map(([k, v]) => v + ' ' + k).join(', ')}`, 'ok')}
${tile(String(data.criticalOrHigh), 'Critical or High findings', 'none in any source', data.criticalOrHigh ? 'bad' : 'ok')}
${tile(String(openProd), 'Open product findings', openSevText, 'warn')}
${tile(`${perf.counts.fail || 0} missed`, 'Performance budgets (25 users)', `${perf.counts.pass || 0} met of ${perf.rows.length - (perf.counts.info || 0)} rated; missed: ${perf.missed.join('; ') || 'none'}`, perf.counts.fail ? 'warn' : 'ok')}
</div>
<p class="note" style="margin-top:10px"><strong>What Passed means.</strong> ${esc(data.lastResult.evidenceStatement)}</p>
<p class="note" style="margin-top:10px">${n(totalTests)} automated tests in the last recorded runs: ${n(totalPassed)} passed, ${totalSkipped} skipped, ${totalFailed} failed. Not measured: load above 25 users, 30-minute soak, 50,000-patient volume (see the list below).</p>
</section>

<section id="coverage" aria-labelledby="h-cov"><h2 id="h-cov">Coverage</h2>
<div class="grid2">
<div><h3>Specification to test</h3>
${kv([
  ['Requirements (FR ids)', cov.requirementsFR.value],
  [`User stories (${cov.stories.functional} functional + ${cov.stories.technical} technical)`, `${cov.stories.value} (${cov.stories.points} points)`],
  ['Stories with at least 1 test case', `${cov.storiesByStatus.withAtLeastOneCase} of ${cov.stories.value}`],
  ['Acceptance criteria', cov.acceptanceCriteria.value],
  ['ACs naming an existing case of their own story', `${cov.acceptanceCriteria.withCorrectCase} of ${cov.acceptanceCriteria.value}`],
  ['Test cases in the catalogue', `${cov.testCases.value} (${cov.testCases.storyLinked} story-linked, ${cov.testCases.crossCutting} cross-cutting)`],
  ['RTM consistency check', cov.rtm.consistencyClean ? 'clean (0 mismatches)' : 'NOT clean'],
])}
<p class="muted">Sources: ${esc(cov.acceptanceCriteria.source)}; ${esc(cov.testCases.source)}.</p></div>
<div><h3>Last result of the ${tcTotal} cases</h3>
${stackedBar([{ v: L('Passed'), cls: 'f-pass', name: 'Passed' }, { v: L('Passed in part'), cls: 'f-skip', name: 'Passed in part' }, { v: L('Covered by PERF-2'), cls: 'c-info', name: 'Covered by PERF-2' }, { v: L('Manual / not automatable'), cls: 'c-none', name: 'Manual / not automatable' }, { v: L('Not run'), cls: 'track', name: 'Not run' }, { v: L('Failed'), cls: 'f-fail', name: 'Failed' }], tcTotal, 'Test case last result')}
${kv(Object.entries(lr).map(([k, v]) => [k, `${v} (${pct(v, tcTotal)} %)`]))}
<p class="muted">Written by update-results.mjs from the 2026-12-04 runs. A case is Passed only when every test carrying its id passed. ${esc(data.lastResult.evidenceStatement)} Stories by status: ${Object.entries(cov.storiesByStatus).filter(([k]) => ['Passed', 'In progress', 'Not run', 'Failed'].includes(k)).map(([k, v]) => `${esc(k)} ${v}`).join(', ')}.</p></div>
<div><h3>Automation by case</h3>
${kv([['Playwright test carries the id', cov.automation.playwright], ['Vitest title carries the id (no Playwright)', cov.automation.vitest], ['Documented as not automatable here', cov.automation.manual], ['No automation and no reason', cov.automation.none]])}
<p class="muted">Source: ${esc(cov.automation.source)}. Static title scan (RTM): ${cov.rtm.playwrightCasesByTitle} cases by Playwright title, ${cov.rtm.vitestCasesByTitle} by Vitest title.</p></div>
</div>
</section>

<section id="suites" aria-labelledby="h-suites"><h2 id="h-suites">Pass rate by suite</h2>
<div class="table-wrap"><table><caption class="muted">Passed = passed / total; skipped tests are shown separately.</caption>
<thead><tr><th scope="col">Suite</th><th scope="col">Total</th><th scope="col">Passed</th><th scope="col">Failed</th><th scope="col">Skipped</th><th scope="col">Pass rate</th><th scope="col">Chart</th><th scope="col">Date, duration</th><th scope="col">Source</th></tr></thead>
<tbody>${suiteRows}</tbody></table></div>
<p class="muted">E2E spec files: ${data.e2eBySpec.length}. Performance pass rate is in the performance section (budget status, not a test count).</p>
</section>

<section id="modules" aria-labelledby="h-mod"><h2 id="h-mod">Results per module</h2>
<div class="table-wrap"><table><caption class="muted">Cases by id prefix; E2E tests by spec file; Vitest tests by source folder (all from the result files).</caption>
<thead><tr><th scope="col">Module</th><th scope="col">Stories</th><th scope="col">ACs</th><th scope="col">Cases</th><th scope="col">Cases passed</th><th scope="col">Other results</th><th scope="col">Stories passed</th><th scope="col">E2E passed</th><th scope="col">Vitest tests</th></tr></thead>
<tbody>${modRows}
<tr><th scope="row">Total</th><td class="num">${sumM('stories')}</td><td class="num">${sumM('acs')}</td><td class="num">${sumM('cases')}</td><td class="num">${sumM('casesPassed')}</td><td class="num">${sumM('casesOther') + sumM('casesInPart')}</td><td class="num">${sumM('storiesPassed')}</td><td class="num">${sumM('e2ePassed')} of ${sumM('e2eTests')}</td><td class="num">${sumM('vitestTests')}</td></tr></tbody></table></div>
<p class="muted">Not in the module rows: E2E ${e2eOther}; Vitest ${vitOther}. Technical stories (TS) and cross-cutting groups:</p>
<div class="table-wrap"><table><thead><tr><th scope="col">Group</th><th scope="col">Cases</th><th scope="col">Last results</th></tr></thead><tbody>${groupRows}</tbody></table></div>
</section>

<section id="failures" aria-labelledby="h-fail"><h2 id="h-fail">Failures and skipped</h2>
<ul class="plain">
<li><strong>Failed tests in the last recorded runs: ${data.failuresAndSkipped.failedTests}</strong> (Vitest ${vit.failed}, Playwright ${e2e.failed}).</li>
${data.failuresAndSkipped.skipped.map((s) => `<li><strong>Skipped:</strong> ${esc(s.test)} (${esc(s.spec)}): conditional on a free slot later the same day.</li>`).join('')}
<li>Cases not Passed: ${esc(Object.entries(lr).filter(([k]) => k !== 'Passed').map(([k, v]) => `${v} ${k}`).join(', '))}.</li>
</ul></section>

<section id="defects" aria-labelledby="h-def"><h2 id="h-def">Defects</h2>
<p class="warnbox">${data.criticalOrHigh ? 'Critical or High findings exist.' : 'No Critical or High defect found in any source.'}</p>
<div class="grid2">
<div><h3>Product-side findings by severity (${d.product.total})</h3>${sevSvg}<p class="muted">${esc(d.product.source)}. PERF findings carry a priority, not a severity (shown as Unrated).</p></div>
<div><h3>Product-side findings by status (${d.product.total})</h3>${stSvg}<p class="muted">Open: ${esc(openSevText)}.</p></div>
<div><h3>Bug log (${d.bugLog.total} bugs)</h3>${kv([...Object.entries(d.bugLog.bySeverity).map(([k, v]) => [k, v]), ...Object.entries(d.bugLog.byStatus).map(([k, v]) => ['Status ' + k, v])])}</div>
<div><h3>Independent review 1 (${d.independentReview.total})</h3>${kv([['Medium / Low / Info', `${d.independentReview.bySeverity.Medium || 0} / ${d.independentReview.bySeverity.Low || 0} / ${d.independentReview.bySeverity.Info || 0}`], ['Fixed (FIX-2)', d.independentReview.byStatus.Fixed || 0], ['Open', d.independentReview.byStatus.Open || 0]])}</div>
<div><h3>Findings by source</h3>${srcSvg}</div>
<div><h3>Known issues (${d.knownIssues.total}) and PERF (${d.perfFindings.total})</h3>${kv([['KI by status', Object.entries(d.knownIssues.byStatus).map(([k, v]) => `${v} ${esc(k)}`).join(', ')], ['PERF after PERF-2', Object.entries(d.perfFindings.byStatus).map(([k, v]) => `${v} ${esc(k)}`).join(', ')], ['FIX-2 extras', Object.entries(d.fix2Extras.byStatus).map(([k, v]) => `${v} ${esc(k)}`).join(', ')]])}</div>
</div>
<div class="table-wrap"><table><caption class="muted">Bug log (${esc(d.bugLog.source)})</caption><thead><tr><th scope="col">ID</th><th scope="col">Title</th><th scope="col">Severity</th><th scope="col">Status</th></tr></thead><tbody>${bugList}</tbody></table></div>
<p class="muted">Details: deliverables 08-defect-management (defect-reports.md, defect-analysis.md).</p>
</section>

<section id="perf" aria-labelledby="h-perf"><h2 id="h-perf">Performance budget status (${esc(perf.run)})</h2>
<p class="note">${perf.counts.pass || 0} metrics met, ${perf.counts.fail || 0} missed, ${perf.counts.info || 0} informational. Missed: ${esc(perf.missed.join('; ') || 'none')}. Dataset: ${esc(perf.env.patients || '?')} patients, ${esc(perf.env.appointments || '?')} appointments, ${esc(perf.env.invoices || '?')} invoices.</p>
<div class="table-wrap"><table><thead><tr><th scope="col">Metric (25 users, p95 ms unless stated)</th><th scope="col">PERF-1</th><th scope="col">PERF-2</th><th scope="col">Budget</th><th scope="col">Verdict</th></tr></thead><tbody>${perfRows}</tbody></table></div>
<p class="muted">${esc(perf.note)} Source: ${esc(perf.source)}.</p>
</section>

<section id="notmeasured" aria-labelledby="h-nm"><h2 id="h-nm">Not measured</h2>
<ul class="plain">${data.notMeasured.map((x) => `<li>${esc(x.item)} <span class="muted">(source: ${esc(x.source)})</span></li>`).join('')}</ul></section>

<section id="issues" aria-labelledby="h-inc"><h2 id="h-inc">Inconsistencies between source files</h2>
<ul class="plain">${data.inconsistencies.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></section>

<section aria-labelledby="h-data"><h2 id="h-data">Embedded data</h2>
<details><summary>Show the data behind this page (JSON, same as dashboard-data.json)</summary><pre id="json-view" tabindex="0" style="overflow:auto;max-height:320px;font-size:.78rem"></pre></details>
<p class="muted" id="check">Data check: pending (needs JavaScript).</p></section>
</main>
<footer><p>Generated on ${esc(data.generatedOn)}. Clinic Management System, version 0.1.0, synthetic data only. Works offline; no external resources.</p></footer>
<script type="application/json" id="dashboard-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
<script>
(function () {
  'use strict';
  var el = document.getElementById('dashboard-data');
  var out = document.getElementById('check');
  try {
    var d = JSON.parse(el.textContent);
    var passed = 0, total = 0;
    d.suites.forEach(function (s) { if (s.id !== 'cases') { passed += s.passed; total += s.total; } });
    document.getElementById('json-view').textContent = JSON.stringify(d, null, 2);
    document.getElementById('generated').textContent = d.generatedNote;
    out.textContent = 'Data check: OK. ' + d.suites.length + ' suites, ' + passed + ' of ' + total + ' automated tests passed, ' + d.lastResult.counts.Passed + ' of ' + d.lastResult.total + ' cases passed, generated on ' + d.generatedOn + '.';
  } catch (e) {
    out.textContent = 'Data check: FAILED (' + e.message + '). The tables above are static and remain valid.';
  }
})();
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(OUT, 'dashboard.html'), html);
console.log('written dashboard.html', html.length, 'bytes');
