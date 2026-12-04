#!/usr/bin/env node
// Rewrites ONLY the "Last result" cell (last column) of every case row in testing/test-cases/tc-*.md from real results.
// Usage:  node deliverables/03-traceability/tools/update-results.mjs [--dry]
// No external packages. Does not run any test; it only reads result files.
//
// Sources (read only):
//   testing/automation/test-results/junit.xml            Playwright run (test names carry the TC ids)
//   planning/demo-showcase/vitest-results.json           vitest --reporter=json output (titles carry the TC ids)
//   testing/automation/tools/non-automated.json          reasons why a case is manual / not automatable
//   planning/module-reports/PERF-2.md                    performance re-measurement (cases listed in PERF2 below)
// Rules:
//   * A case is Passed only when every real test whose title carries its id passed (all must pass).
//   * E2E result wins the label when both levels exist; a failing or skipped test of either level lowers it.
//   * No test and no other evidence: Not run (or Manual / not automatable with the documented reason).
// Output: testing/test-cases/tc-*.md (last-result cells), deliverables/03-traceability/last-results-summary.json

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const DRY = process.argv.includes('--dry');
const DATE = '2026-12-04';
const TC_RE = /\bTC-[A-Z]{2,4}-\d{3}\b/g;
const rd = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');

// ---------- Playwright junit ----------
const unxml = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&');
const e2e = {}; // tc -> [{name,status,reason}]
let e2eTotals = { tests: 0, passed: 0, failed: 0, skipped: 0 };
{
  const xml = rd('testing/automation/test-results/junit.xml');
  const re = /<testcase name="([^"]*)"[^>]*?(?:\/>|>([\s\S]*?)<\/testcase>)/g; let m;
  while ((m = re.exec(xml))) {
    const name = unxml(m[1]); const body = m[2] || '';
    const status = /<failure|<error/.test(body) ? 'failed' : /<skipped/.test(body) ? 'skipped' : 'passed';
    e2eTotals.tests++; e2eTotals[status]++;
    const reason = status === 'skipped' ? (body.match(/<skipped[^>]*message="([^"]*)"/) || [])[1] || '' : '';
    const ids = new Set(name.match(TC_RE) || []);
    for (const id of ids) (e2e[id] ??= []).push({ name, status, reason: unxml(reason), shared: ids.size > 1 });
  }
}
const head = rd('testing/automation/test-results/junit.xml').match(/<testsuites[^>]*tests="(\d+)"[^>]*failures="(\d+)"[^>]*skipped="(\d+)"/);
const junitHeader = head ? { tests: +head[1], failures: +head[2], skipped: +head[3] } : null;

// ---------- Vitest json ----------
const unit = {}; let unitTotals = { files: 0, tests: 0, passed: 0, failed: 0, skipped: 0 };
{
  const j = JSON.parse(rd('planning/demo-showcase/vitest-results.json'));
  for (const f of j.testResults || []) {
    unitTotals.files++;
    for (const a of f.assertionResults || []) {
      const status = a.status === 'passed' ? 'passed' : a.status === 'failed' ? 'failed' : 'skipped';
      unitTotals.tests++; unitTotals[status]++;
      const full = a.fullName || [...(a.ancestorTitles || []), a.title].join(' ');
      const ids = new Set(full.match(TC_RE) || []);
      for (const id of ids) (unit[id] ??= []).push({ name: full, status, file: path.relative(ROOT, f.name || '').split(path.sep).join('/'), shared: ids.size > 1 });
    }
  }
}

// ---------- manual reasons and PERF-2 ----------
const manual = JSON.parse(rd('testing/automation/tools/non-automated.json'));
const shortReason = (s) => { const first = s.split(/(?<=\.)\s/)[0].replace(/\|/g, '/').trim(); return first.length > 150 ? first.slice(0, 147).replace(/\s+\S*$/, '') + '...' : first; };
const perf2Text = rd('planning/module-reports/PERF-2.md');
// Cases whose budget PERF-2 measured (budgets in PERF-2.md "Verdict per budget"); NBomber and soak were not re-run.
const PERF2 = {
  'TC-PRF-001': 'run id coldstart-20261204-190321, 5 starts 0.57 to 1.23 s, budget < 5 s met',
  'TC-PRF-002': 'idle 80.4 to 81.3 MB, peak 420 MB at 25 users, budgets met; run ids jmeter-load25-pf05-20261204-190614, jmeter-load25-pf07-20261204-190614',
  'TC-PRF-003': 'run ids jmeter-load25-pf0{1,2,4,5,7}-20261204-190614, jmeter-load25-pf03-20261204-193322, jmeter-mixed25-pf06-20261204-193322; all met except login p95 318 ms vs 300 ms (PBKDF2)',
  'TC-RPT-012': 'run id jmeter-load25-pf05-20261204-190614, admin dashboard only (not every role) p95 335 ms vs 500 ms met',
};
const SKIP_REASON = { 'TC-APT-016': 'E2E conditional on a free slot later the same day; skipped, see TC-APT-016 in the Playwright spec' };
const NOT_RUN_REASON = {
  'TC-PRF-004': 'NBomber was not re-run in PERF-2; PERF-1 only',
  'TC-PRF-005': '30-minute soak not done; 10-minute soaks only (PERF-1)',
};
// Cases whose passing test(s) verify only part of the case (independent reviews R2-01, R2-04, R2-08): the label is lowered
// from Passed to Passed in part. A failing test still shows Failed; this only applies when the tests say Passed.
const PARTIAL_OVERRIDE = {
  'TC-BIL-027': 'Passed in part (spec conflict, DEC-10 pending)',
  'TC-TS-020': 'Passed in part (wiring checked, tool not installed here)',
  'TC-TS-012': 'Passed in part (wiring checked, tool not installed here)',
  'TC-TS-024': 'Passed in part (wiring checked, workflow not run on a runner)',
  'TC-TS-023': 'Passed in part (lock helper tested, launcher script not run)',
  'TC-BIL-028': 'Passed in part (tax function tested, settings and invoice path not)',
  'TC-SET-019': 'Passed in part (no aged record or scheduled job in the test)',
};
if (!perf2Text.includes('Verdict per budget')) throw new Error('PERF-2.md has no verdict section; check the PERF2 table in this script');

// ---------- decide ----------
const sum = (arr) => ({ n: arr.length, p: arr.filter((x) => x.status === 'passed').length, f: arr.filter((x) => x.status === 'failed').length, s: arr.filter((x) => x.status === 'skipped').length });
function decide(id) {
  const d = decideRaw(id);
  if (d.kind === 'Passed' && PARTIAL_OVERRIDE[id]) return { ...d, kind: 'Passed in part', text: PARTIAL_OVERRIDE[id] };
  return d;
}
function decideRaw(id) {
  const E = e2e[id] || [], U = unit[id] || [];
  const e = sum(E), u = sum(U);
  const detail = [];
  if (e.n) detail.push(`E2E ${e.p}/${e.n}`); if (u.n) detail.push(`unit ${u.p}/${u.n}`);
  const bad = e.f + u.f;
  if (bad) return { kind: 'Failed', text: `Failed (${[e.n ? `E2E ${e.f} of ${e.n}` : '', u.n ? `unit ${u.f} of ${u.n}` : ''].filter(Boolean).join(', ')} ${DATE})`, tests: e.n + u.n };
  if (e.n && e.p === e.n && (!u.n || u.p === u.n)) return { kind: 'Passed', level: 'E2E', text: `Passed (E2E ${DATE})`, tests: e.n + u.n };
  if (!e.n && u.n && u.p === u.n) return { kind: 'Passed', level: 'unit', text: `Passed (unit ${DATE})`, tests: u.n };
  if (e.n || u.n) {
    const skips = E.concat(U).filter((x) => x.status === 'skipped');
    if (e.p + u.p === 0) return { kind: 'Skipped', text: `Skipped (${[e.n ? 'E2E' : '', u.n ? 'unit' : ''].filter(Boolean).join(' + ')} ${DATE}: ${skips[0]?.reason || SKIP_REASON[id] || 'precondition not met at run time, test skipped'})`.replace(/\|/g, '/'), tests: e.n + u.n };
    return { kind: 'Passed in part', text: `Passed in part (${detail.join(', ')} ${DATE}; ${skips.length} skipped${SKIP_REASON[id] ? ': ' + SKIP_REASON[id] : ''})`, tests: e.n + u.n };
  }
  if (PERF2[id]) return { kind: 'Covered by PERF-2', text: `Covered by PERF-2 (${PERF2[id]})`, tests: 0 };
  if (NOT_RUN_REASON[id]) return { kind: 'Not run', text: `Not run (${NOT_RUN_REASON[id]})`, tests: 0 };
  if (manual[id]) return { kind: 'Manual', text: `Manual / not automatable (${shortReason(manual[id])})`, tests: 0 };
  return { kind: 'Not run', text: 'Not run', tests: 0 };
}

// ---------- rewrite ----------
const dir = path.join(ROOT, 'testing/test-cases');
const files = fs.readdirSync(dir).filter((f) => /^tc-.*\.md$/.test(f)).sort();
const caseInfo = {}; const counts = {}; const perFile = {}; const multi = []; const changes = []; const downgrades = []; const seen = new Set();
let rows = 0, cellsChanged = 0;
for (const f of files) {
  const raw = fs.readFileSync(path.join(dir, f), 'utf8'); const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const lines = raw.split(/\r?\n/);
  const out = lines.map((line) => {
    const m = line.match(/^\| (TC-[A-Z]{2,4}-\d{3}) \|/); if (!m) return line;
    const id = m[1]; rows++; seen.add(id);
    const cells = line.split('|'); // ['', id, ..., result, '']
    if (cells.length < 4) return line;
    const old = cells[cells.length - 2].trim();
    const d = decide(id);
    const st = (cells[2] || '').trim().match(/^((?:US-[A-Z]+-\d+)|TS-\d+)\s*\//);
    const target = (cells[cells.length - 3] || '').trim();
    caseInfo[id] = { story: st ? st[1] : null, kind: d.kind, target };
    counts[d.kind] = (counts[d.kind] || 0) + 1; (perFile[f] ??= {})[d.kind] = (perFile[f][d.kind] || 0) + 1;
    const nE = (e2e[id] || []).length, nU = (unit[id] || []).length;
    if (nE + nU > 1) multi.push({ id, e2e: nE, unit: nU, e2ePassed: (e2e[id] || []).filter((x) => x.status === 'passed').length, unitPassed: (unit[id] || []).filter((x) => x.status === 'passed').length, result: d.kind });
    if (/^Passed/.test(old) && d.kind !== 'Passed') downgrades.push({ id, old, now: d.text });
    if (old !== d.text) { cellsChanged++; changes.push(id); }
    cells[cells.length - 2] = ' ' + d.text + ' ';
    return cells.join('|');
  });
  if (!DRY) fs.writeFileSync(path.join(dir, f), out.join(eol));
}

// ---------- testing/traceability-matrix.md: story rows (Test cases, Result, Defects, Status), cross-cutting rows, total ----------
const bugLog = rd('bugs/bug-log.md'); const bugStatus = {}; const bugTcs = {};
for (const l of bugLog.split('\n')) { const m = l.match(/^\| (BUG-\d+) \| .*? \| .*? \| \w+ \| P\d \| (.*?) \|/); if (m) bugStatus[m[1]] = m[2].replace(/\s*\(.*\)/, ''); }
for (const sec of bugLog.split(/^### (?=BUG-\d+)/m).slice(1)) { const id = sec.match(/^(BUG-\d+)/)[1]; const link = sec.match(/^- Linked test case[^\n]*/m); bugTcs[id] = new Set(link ? link[0].match(TC_RE) || [] : []); }
const byStory = {}; const cross = {};
for (const [id, i] of Object.entries(caseInfo)) { if (i.story) (byStory[i.story] ??= []).push(id); else (cross[id.split('-')[1]] ??= []).push(id); }
const idCmp = (a, b) => a.localeCompare(b);
const mpath = path.join(ROOT, 'testing/traceability-matrix.md');
const storyStatus = {};
let mtx = fs.readFileSync(mpath, 'utf8'); const meol = mtx.includes('\r\n') ? '\r\n' : '\n';
mtx = mtx.split(/\r?\n/).map((line) => {
  const c = line.split('|'); const sid = (c[1] || '').trim();
  if (/^(US-[A-Z]+-\d+|TS-\d+)$/.test(sid) && c.length >= 17) {
    const ids = (byStory[sid] || []).sort(idCmp); const kinds = ids.map((x) => caseInfo[x].kind);
    const n = ids.length; const k = (name) => kinds.filter((x) => x === name).length;
    const parts = [`${k('Passed')} passed`]; if (k('Passed in part')) parts.push(`${k('Passed in part')} in part`); if (k('Failed')) parts.push(`${k('Failed')} failed`); if (k('Skipped')) parts.push(`${k('Skipped')} skipped`); if (k('Covered by PERF-2')) parts.push(`${k('Covered by PERF-2')} covered by PERF-2`); if (k('Manual')) parts.push(`${k('Manual')} manual`); if (k('Not run')) parts.push(`${k('Not run')} not run`);
    const status = !n ? 'Not run' : k('Failed') ? 'Failed' : k('Passed') === n ? 'Passed' : (k('Passed') + k('Passed in part') + k('Covered by PERF-2')) > 0 ? 'In progress' : 'Not run';
    storyStatus[sid] = status;
    const bugs = Object.keys(bugTcs).filter((b) => ids.some((x) => bugTcs[b].has(x))).map((b) => `${b} (${bugStatus[b] || '?'})`);
    c[8] = ' ' + ids.join(', ') + ' '; c[13] = ` 2026-12-04: ${parts.join(', ')} of ${n} TCs `; c[14] = ' ' + (bugs.join('; ') || '-') + ' '; c[15] = ` ${status} `;
    return c.join('|');
  }
  const ar = line.match(/^\| (SEC|ACC|ISO|DEP|PRF) \|/);
  if (ar && c.length >= 5) { c[3] = ' ' + (cross[ar[1]] || []).sort(idCmp).join(', ') + ' '; return c.join('|'); }
  if (/^Total test cases/.test(line)) return `Total test cases (story-linked + cross-cutting): ${rows}`;
  return line;
}).join(meol);
mtx = mtx.replace(/the Result\/Defects\/Status columns of automated stories carry the REAL result of the E2E-1 Playwright run \(2026-11-15\); stories without automation stay Planned \/ Not run\./, 'the Result/Defects/Status columns carry the REAL results of 2026-12-04 (Playwright junit 246 tests, vitest 1,248 tests, PERF-2), written by deliverables/03-traceability/tools/update-results.mjs. Status: Passed = every case of the story passed; In progress = some passed; Not run = none passed; Failed = a test failed.');
if (!DRY) fs.writeFileSync(mpath, mtx);
const storyStatusCounts = {}; for (const v of Object.values(storyStatus)) storyStatusCounts[v] = (storyStatusCounts[v] || 0) + 1;
// Evidence levels of the cases labelled Passed: what kind of test carries the id.
const evidence = { passedLabel: 0, e2eAndUnit: 0, e2eOnly: 0, unitOnly: 0, uiTargetUnitOnly: [], uiPlusApiTargetUnitOnly: 0, sharedTestsOnly: 0, singleTest: 0 };
for (const [id, i] of Object.entries(caseInfo)) {
  if (i.kind !== 'Passed') continue;
  const E = e2e[id] || [], U = unit[id] || []; const all = E.concat(U);
  evidence.passedLabel++;
  if (E.length && U.length) evidence.e2eAndUnit++; else if (E.length) evidence.e2eOnly++; else evidence.unitOnly++;
  if (!E.length && i.target === 'UI') evidence.uiTargetUnitOnly.push(id);
  if (!E.length && i.target === 'UI+API') evidence.uiPlusApiTargetUnitOnly++;
  if (all.length && all.every((x) => x.shared)) evidence.sharedTestsOnly++;
  if (all.length === 1) evidence.singleTest++;
}
const evidenceStatement = `Passed means a real passing test carries the case id (not that the test asserts everything in the case). Of the ${counts['Passed'] || 0} Passed cases: ${evidence.unitOnly} rest on unit tests only, ${evidence.uiTargetUnitOnly.length} UI-targeted cases have no end-to-end test, ${evidence.sharedTestsOnly} share their tests with other case ids. ${counts['Passed in part'] || 0} more are Passed in part.`;
const orphanIds = [...new Set([...Object.keys(e2e), ...Object.keys(unit)])].filter((id) => !seen.has(id));
const summary = {
  generatedBy: 'deliverables/03-traceability/tools/update-results.mjs', date: DATE, dry: DRY,
  sources: { playwright: 'testing/automation/test-results/junit.xml', vitest: 'planning/demo-showcase/vitest-results.json', manual: 'testing/automation/tools/non-automated.json', perf: 'planning/module-reports/PERF-2.md' },
  playwright: { ...e2eTotals, junitHeader }, vitest: unitTotals,
  cases: rows, cellsChanged, evidenceStatement, evidence, storyStatusCounts, storyStatus, byResult: counts, byFile: perFile,
  casesWithSeveralTests: multi, downgradedFromPassed: downgrades, tcIdsInTestsButNotInCatalogue: orphanIds,
};
if (!DRY) fs.writeFileSync(path.join(ROOT, 'deliverables/03-traceability/last-results-summary.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify({ ...summary, casesWithSeveralTests: `${multi.length} cases (all must pass; ${multi.filter((x) => x.result !== 'Passed').length} not fully passed)`, downgradedFromPassed: downgrades.length + ' (' + downgrades.map((d) => d.id).join(', ') + ')', byFile: undefined, storyStatus: undefined }, null, 1));
