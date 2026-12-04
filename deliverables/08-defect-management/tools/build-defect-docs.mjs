#!/usr/bin/env node
// Regenerates deliverables/08-defect-management/defect-reports.md and defect-analysis.md from the project sources.
// Usage: node deliverables/08-defect-management/tools/build-defect-docs.mjs
// No external packages. Read-only on every source.
// Sources: bugs/bug-log.md, planning/reviews/independent-review-1.md (findings + remediation table),
//          planning/module-reports/FIX-2.md ("Defects / risks found"), bugs/known-issues-and-risks.md (KI, PERF),
//          planning/module-reports/PERF-2.md ("Status of PERF items"), planning/module-reports/FIX-3.md.
// Counts are computed. Module and root-cause groupings are a judgement of the QA engineer: they live in MODULE and CAUSE below.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const OUT = path.resolve(HERE, '..');
const rd = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const cut = (s, n) => (s.length > n ? s.slice(0, n - 3).replace(/\s+\S*$/, '') + '...' : s);
const strip = (s) => s.replace(/\*\*/g, '').replace(/`/g, '');
const DATE = '2026-12-04';

// ---------- bugs ----------
const bugLog = rd('bugs/bug-log.md');
const bugs = [];
for (const l of bugLog.split('\n')) {
  const m = l.match(/^\| (BUG-\d+) \| (.*?) \| (.*?) \| (Low|Medium|High|Critical) \| (P\d) \| (.*?) \| (.*?) \| (.*?) \| (.*?) \|/);
  if (m) bugs.push({ id: m[1], title: m[2], module: m[3], sev: m[4], pri: m[5], status: m[6], owner: m[7], sprint: m[8] });
}
for (const sec of bugLog.split(/^### (?=BUG-\d+)/m).slice(1)) {
  const id = sec.match(/^(BUG-\d+)/)[1]; const b = bugs.find((x) => x.id === id); if (!b) continue;
  const f = (re) => (sec.match(re) || [])[1]?.trim() || '';
  b.found = f(/^- Found by \/ date \/ sprint:\s*(.*)$/m);
  const ev = sec.match(/^- (?:Fix evidence|Evidence|Regression test added)[^:]*:\s*(.*)$/gm) || [];
  b.evidence = strip((ev[ev.length - 1] || '').replace(/^- [^:]*:\s*/, ''));
  b.tcs = [...new Set((f(/^- Linked test case[^:]*:\s*(.*)$/m).match(/TC-[A-Z]+-\d+/g)) || [])];
}
const bugState = (s) => (/^Closed/.test(s) ? 'Closed' : /^Verified/.test(s) ? 'Verified' : /^Fixed/.test(s) ? 'Fixed' : 'Open');

// ---------- review ----------
const rev = rd('planning/reviews/independent-review-1.md');
const F = [];
for (const l of rev.split('\n')) { const m = l.match(/^\| (F-\d\d) \| (Medium|Low|Info|High|Critical) \| (.*?) \| /); if (m) F.push({ id: m[1], sev: m[2], where: m[3] }); }
const remSection = rev.slice(rev.indexOf('## Remediation status'));
const expandF = (cell) => { const ids = []; const re = /F-(\d\d)(?:\s+to\s+F-(\d\d))?/g; let m; while ((m = re.exec(cell))) { const a = +m[1], b = m[2] ? +m[2] : a; for (let n = a; n <= b; n++) ids.push('F-' + String(n).padStart(2, '0')); } return ids; };
for (const l of remSection.split('\n')) {
  const m = l.match(/^\| (F-[^|]*) \| (Fixed|Open|Partly[^|]*) \| ([^|]*) \| (.*) \|$/); if (!m) continue;
  for (const id of expandF(m[1])) { const f = F.find((x) => x.id === id); if (f) { f.status = m[2].trim(); f.date = m[3].trim(); f.note = strip(m[4]).trim(); } }
}
const F_TITLE = {
  'F-01': 'Malformed percent-encoded path trips a module circuit breaker (500, repeatable 503 for 30 s)', 'F-02': 'Master key stored as plain base64 file, DPAPI wrapping not implemented', 'F-03': 'Restore does not verify the audit chain or compare the manifest head hash',
  'F-04': 'Admin can set another user\'s password and then read PHI (no forced change on create)', 'F-05': 'Route-authorization self-check not run at startup', 'F-06': 'Service-level denials (note, prescription, report) not audited',
  'F-07': 'Account enumeration: locked account answers 423, unknown user 401', 'F-08': 'Login rate limit keyed by IP only (clinic-wide lockout)', 'F-09': 'Settings shown (session timeout, lockout, min length) are not applied',
  'F-10': 'Free-text reasons and some C3 values stored in plaintext', 'F-11': 'Tax calculation intermediate products can exceed 2^53 for absurd invoices', 'F-12': 'Expiry boundary mismatch between service and DB trigger',
  'F-13': '`backup.directory` accepts any absolute path', 'F-14': '`/api/health` unauthenticated and returns module detail', 'F-15': '`NODE_ENV=test` lowers PBKDF2 and disables rate limiting',
  'F-16': 'Seeded demo accounts not forced to change password, no warning', 'F-17': 'No object-level scope: any Doctor/Nurse reads any patient (role-only)', 'F-18': 'Audit chain cannot detect deletion of newest rows (known limitation)', 'F-19': 'Lint warnings in src (limits exceeded)',
};

// ---------- FIX-2 extras ----------
const fix2 = rd('planning/module-reports/FIX-2.md');
const extras = [];
{ const sec = fix2.split('## Defects / risks found')[1]?.split(/^## /m)[0] || '';
  for (const l of sec.split('\n')) { const m = l.match(/^- (Medium|Low):\s*(.*)$/); if (m) extras.push({ id: 'FIX2-X' + (extras.length + 1), sev: m[1], text: strip(m[2]), status: /Fixed here/i.test(m[2]) ? 'Fixed' : 'Open' }); } }

// ---------- known issues and PERF ----------
const ki = rd('bugs/known-issues-and-risks.md');
const KI = [], PERF = [];
for (const l of ki.split('\n')) {
  const c = l.split(/(?<!\\)\|/).map((x) => x.trim());
  if (/^KI-\d+$/.test(c[1] || '') && c.length >= 10) KI.push({ id: c[1], type: c[2], desc: strip(c[3]), owner: c[7], status: c[8] });
  if (/^PERF-\d+$/.test(c[1] || '') && c.length >= 10) PERF.push({ id: c[1], type: c[2], desc: strip(c[3]), status1: strip(c[8]) });
}
const perf2 = rd('planning/module-reports/PERF-2.md');
{ const line = (perf2.match(/^PERF-01 .*$/m) || [''])[0]; const parts = line.replace(/\.$/, '').split(/,\s*(?=PERF-\d\d)/);
  for (const p of parts) { const m = p.match(/^(PERF-\d\d)\s+(.*)$/); const x = PERF.find((q) => q.id === m?.[1]); if (x) x.status = m[2].trim(); } }
for (const p of PERF) { p.state = /^Fixed/.test(p.status) ? 'Fixed' : /^Partly/.test(p.status) ? 'Partly fixed' : /^Accepted/.test(p.status) ? 'Accepted' : 'Open'; }

// ---------- unified list ----------
const items = [];
for (const b of bugs) items.push({ id: b.id, group: 'Bug log', sev: b.sev, state: ['Closed', 'Verified', 'Fixed'].includes(bugState(b.status)) ? 'Resolved' : 'Open', raw: b.status });
for (const f of F) items.push({ id: f.id, group: 'Review F', sev: f.sev, state: f.status === 'Fixed' ? 'Resolved' : 'Open', raw: f.status });
for (const x of extras) items.push({ id: x.id, group: 'FIX-2', sev: x.sev, state: x.status === 'Fixed' ? 'Resolved' : 'Open', raw: x.status });
for (const p of PERF) items.push({ id: p.id, group: 'PERF', sev: 'Unrated', state: p.state === 'Fixed' ? 'Resolved' : p.state, raw: p.status });
const count = (arr, k) => { const o = {}; for (const x of arr) o[x[k]] = (o[x[k]] || 0) + 1; return o; };
const SEVS = ['Critical', 'High', 'Medium', 'Low', 'Info', 'Unrated'];
const GROUPS = ['Bug log', 'Review F', 'FIX-2', 'PERF'];

const MODULE = { Platform: ['BUG-001', 'BUG-002', 'BUG-003', 'BUG-004', 'BUG-005', 'BUG-008', 'F-01', 'F-02', 'F-05', 'F-08', 'F-14', 'F-15', 'PERF-03', 'PERF-05'], AUT: ['F-04', 'F-07', 'F-16', 'PERF-04'], SET: ['F-03', 'F-09', 'F-13', 'FIX2-X1', 'FIX2-X2'], 'Cross-cutting (several modules)': ['F-06', 'F-10', 'F-17', 'F-19'], BIL: ['F-11'], INV: ['F-12'], AUD: ['F-18'], APT: ['PERF-01'], PAT: ['PERF-02', 'BUG-007'], RPT: ['PERF-06'], VIS: ['BUG-006'], 'Test process (no module)': ['PERF-07'] };
const CAUSE = { 'Security or audit control missing or incomplete': ['F-02', 'F-03', 'F-04', 'F-05', 'F-06', 'F-07', 'F-08', 'F-10', 'F-13', 'F-14', 'F-15', 'F-16', 'F-18'], 'Performance and capacity': ['PERF-01', 'PERF-02', 'PERF-03', 'PERF-04', 'PERF-06'], 'UI logic, routing, validation feedback and access gating': ['BUG-001', 'BUG-004', 'BUG-005', 'BUG-006', 'BUG-007', 'F-09'], 'Robustness and error handling': ['F-01', 'F-11', 'F-12', 'PERF-05'], 'Configuration, build, scripts and documentation': ['BUG-002', 'BUG-003', 'BUG-008'], 'Integration gap or approximation': ['FIX2-X1', 'FIX2-X2'], 'Design decision or code quality': ['F-17', 'F-19'], 'Test gap': ['PERF-07'] };
const ids = new Set(items.map((i) => i.id));
for (const [name, map] of [['MODULE', MODULE], ['CAUSE', CAUSE]]) {
  const seen = Object.values(map).flat(); const missing = [...ids].filter((i) => !seen.includes(i)); const extra = seen.filter((i) => !ids.has(i)); const dup = seen.filter((i, n) => seen.indexOf(i) !== n);
  if (missing.length || extra.length || dup.length) { console.error(`${name} mapping out of date. Missing: ${missing}; unknown: ${extra}; duplicates: ${dup}. Edit build-defect-docs.mjs.`); process.exit(1); }
}

// ---------- numbers ----------
const total = items.length;
const bySevGroup = (g, s) => items.filter((i) => i.group === g && i.sev === s).length;
const sevTotal = count(items, 'sev');
const stateTotal = count(items, 'state');
const bugSev = count(bugs, 'sev');
const bugStates = count(bugs.map((b) => ({ s: bugState(b.status) })), 's');
const openItems = items.filter((i) => i.state === 'Open');
const openBySev = count(openItems, 'sev');
const kiStatus = count(KI.map((k) => ({ s: k.status.split(/[ (]/)[0] })), 's');
const perfState = count(PERF, 'state');
const fixedF = F.filter((f) => f.status === 'Fixed').map((f) => f.id);
const openF = F.filter((f) => f.status !== 'Fixed').map((f) => f.id);
const sevCell = (g, s) => bySevGroup(g, s);

// ---------- defect-reports.md ----------
const R = [];
R.push('# Defect reports', '', `Generated by \`deliverables/08-defect-management/tools/build-defect-docs.mjs\` on ${DATE} from \`bugs/bug-log.md\`, \`planning/reviews/independent-review-1.md\` (findings and "Remediation status" table), \`planning/module-reports/FIX-2.md\`, \`FIX-3.md\`, \`PERF-2.md\` and \`bugs/known-issues-and-risks.md\`. Counts are computed by the script; do not edit by hand.`, '',
  'Severity scale (from `bug-log.md`): Critical = PHI exposure, security bypass, data loss, audit integrity broken, app cannot start; High = major feature unusable, wrong money or clinical data; Medium = feature impaired, workaround exists; Low = cosmetic or minor. Review findings add "Info". PERF findings carry a priority (P2, P3), not a severity.', '',
  `## 1. Bug log (\`bugs/bug-log.md\`): ${bugs.length} bugs`, '', '| ID | Title | Module / story | Severity | Priority | Status | Found by | Fix or verification evidence |', '|----|-------|----------------|----------|----------|--------|----------|------------------------------|');
for (const b of bugs) R.push(`| ${b.id} | ${esc(b.title)} | ${esc(b.module)} | ${b.sev} | ${b.pri} | ${esc(b.status)} | ${esc(cut(b.found, 70))} | ${esc(cut(b.evidence, 230))} |`);
R.push('', `Status counts: ${Object.entries(bugStates).map(([k, v]) => `${k} ${v}`).join(', ')}. Severity: ${Object.entries(bugSev).map(([k, v]) => `${k} ${v}`).join(', ')}; Critical 0, High 0. BUG-004, BUG-005 and BUG-006 were fixed in FIX-1 (2026-11-15) and Verified on 2026-12-04 by the full end-to-end run; BUG-007 and BUG-008 were found in E2E-2 and fixed in FIX-3 (\`planning/module-reports/FIX-3.md\`, Vitest 103 files / 1,248 tests passed, targeted Playwright 55 passed). The final full Playwright run on 2026-12-04 (246 tests, 245 passed, 0 failed, 1 skipped) contains the BUG-007 test unchanged and passing.`, '');
R.push(`Additional items found while fixing (\`FIX-2.md\` "Defects / risks found"), not in \`bug-log.md\`:`, '');
for (const x of extras) R.push(`- ${x.sev}, ${x.status === 'Fixed' ? 'fixed in FIX-2' : 'open'}: ${esc(cut(x.text, 260))}`);
R.push('', 'Observations from E2E-1 deliberately not logged as defects (`E2E-1.md`): 3-session cap eviction (KI-21), invoice editor double-click race (KI-22), raw lowercase status badges on prescriptions and labs, nurse role has no dashboard (permission matrix). Discrepancy found in E2E-2 and fixed as wording (FIX-3): TC-APT-022 said "after slot end" while BR-APT-07 says after the start time.', '');
R.push(`## 2. Independent review 1 findings F-01..F-19 (\`independent-review-1.md\`, 2026-11-15): ${F.length} findings`, '', `Status comes from the "Remediation status" table of the review and \`FIX-2.md\`: ${fixedF.length} fixed (${fixedF.join(', ')}), ${openF.length} open (${openF.join(', ')}). The fixes are verified by unit and API tests (Vitest 1,248 passed in the final run); the malformed-URI, altered-audit-log restore and wrong-author tests were not re-run against a live \`dist\` server in FIX-2.`, '', '| ID | Title | Severity | Location | Status | Remediation note |', '|----|-------|----------|----------|--------|------------------|');
for (const f of F) R.push(`| ${f.id} | ${esc(F_TITLE[f.id] || '')} | ${f.sev} | ${esc(cut(strip(f.where), 60))} | ${esc(f.status === 'Fixed' ? 'Fixed ' + f.date + ' (FIX-2)' : 'Open')} | ${esc(f.status === 'Fixed' ? cut(f.note, 200) : f.note.startsWith('Not') ? f.note : '-')} |`);
R.push('', 'Review verdict: approve with conditions for the local demo with synthetic data; not recommended for real PHI until F-02, F-03, F-04, F-16 are closed (F-03, F-04, F-16 are fixed in code; F-02 remains open).', '');
R.push(`## 3. Known issues KI-01..KI-${KI[KI.length - 1].id.slice(3)} (\`bugs/known-issues-and-risks.md\`): ${KI.length} items`, '', 'Limitations and anticipated risks, "not defects yet". Status as recorded.', '', '| ID | Type | Description | Owner | Status |', '|----|------|-------------|-------|--------|');
for (const k of KI) R.push(`| ${k.id} | ${esc(k.type)} | ${esc(cut(k.desc, 150))} | ${esc(k.owner)} | ${esc(k.status)} |`);
R.push('', 'Stale entry: KI-18 says 83 lint warnings; later runs recorded 85 to 98 (0 errors; `FIX-3.md`: 98). KI-23 (showcase role) was added by CHG-014 and is open until the owner approves the change.', '');
R.push('## 4. Performance findings PERF-01..PERF-07 (PERF-1 found them, PERF-2 re-measured them on 2026-12-04)', '', '| ID | Type | Description | Status after PERF-2 |', '|----|------|-------------|---------------------|');
for (const p of PERF) R.push(`| ${p.id} | ${esc(p.type)} | ${esc(cut(p.desc, 150))} | ${esc(p.status)} |`);
R.push('', 'Evidence: `planning/module-reports/PERF-1.md`, `PERF-2.md`, `testing/performance/reports/`. PERF-2 measured 25 users only; spike, stress, the 30-minute soak and the 50,000-patient volume were not run, so PERF-03, PERF-05 and PERF-07 carry that qualifier. The one budget miss at 25 users is login p95 318 ms against 300 ms (PBKDF2 by design, PERF-04 accepted).', '');
R.push('## 5. Review findings carried as known issues (REV1-*)', '', 'Open findings of review 1 that FIX-2 did not attempt: REV1-F02, REV1-F08, REV1-F09, REV1-F10 (same items as F-02, F-08, F-09, F-10; REV1-F02 shares its root cause with KI-17). They are counted once, as F-xx, in `defect-analysis.md`.', '');
fs.writeFileSync(path.join(OUT, 'defect-reports.md'), R.join('\n'));

// ---------- defect-analysis.md ----------
const A = [];
const row = (label, cells) => `| ${label} | ${cells.join(' | ')} |`;
A.push('# Defect analysis', '', `Generated by \`deliverables/08-defect-management/tools/build-defect-docs.mjs\` on ${DATE}. Counts are computed from \`bugs/bug-log.md\`, \`planning/reviews/independent-review-1.md\` with its remediation table, \`bugs/known-issues-and-risks.md\`, \`FIX-2.md\` and \`PERF-2.md\`. Root-cause and module groupings are the QA engineer's classification (judgement; edit the MODULE and CAUSE maps in the script). Row-level detail: \`defect-reports.md\`.`, '',
  '## 1. Population and definitions', '', '| Group | Count | What it is |', '|-------|-------|------------|',
  `| Bug-log bugs (BUG-001..${bugs[bugs.length - 1].id.slice(4)}) | ${bugs.length} | confirmed defects: Developer 3 (Sprint 0), Tester 5 (E2E-1: 3, E2E-2: 2) |`,
  `| Independent review findings F-01..F-19 | ${F.length} | static and dynamic security and quality review of the product |`,
  `| Load-test findings PERF-01..PERF-07 | ${PERF.length} | 3 "defects", 3 "risks", 1 test gap (rated by priority, not severity); status after PERF-2 |`,
  `| Found during remediation (FIX-2) | ${extras.length} | ${extras.map((x) => x.sev).join(', ')}; listed in \`FIX-2.md\` only |`,
  `| **Product-side findings** | **${total}** | the four groups above |`, `| Known issues KI-01..KI-${KI[KI.length - 1].id.slice(3)} | ${KI.length} | limitations and anticipated risks, "not defects yet"; analysed in section 8 |`, '');
A.push('## 2. By severity', '', '| Severity | Bug log | Review F | FIX-2 | PERF (priority) | Product total |', '|----------|---------|----------|-------|-----------------|---------------|');
for (const s of SEVS) A.push(row(s, [sevCell('Bug log', s), sevCell('Review F', s), sevCell('FIX-2', s), sevCell('PERF', s), sevTotal[s] || 0]));
A.push(row('**Total**', GROUPS.map((g) => `**${items.filter((i) => i.group === g).length}**`).concat([`**${total}**`])), '', `No Critical or High finding in any source. The release rule in \`bug-log.md\` (Critical or High open block release) is not triggered; the review's separate conditions for real PHI remain (F-02 open).`, '');
A.push('## 3. By status', '', '| Group | Resolved (Closed, Verified, Fixed) | Partly fixed | Open | Accepted | Notes |', '|-------|------------------------------------|--------------|------|----------|-------|');
const g = (name, st) => items.filter((i) => i.group === name && i.state === st).length;
A.push(`| Bug log (${bugs.length}) | ${g('Bug log', 'Resolved')} (${Object.entries(bugStates).map(([k, v]) => `${k} ${v}`).join(', ')}) | 0 | ${g('Bug log', 'Open')} | 0 | BUG-004..006 verified by the 2026-12-04 E2E run; BUG-007 and BUG-008 fixed in FIX-3 (their tests pass in the final runs) |`);
A.push(`| Review F (${F.length}) | ${g('Review F', 'Resolved')} (${fixedF.join(', ')}) | 0 | ${g('Review F', 'Open')} (${openF.join(', ')}) | 0 | fixes verified by unit and API tests, not against a live \`dist\` server; F-04 and F-16 have documented residual gaps |`);
A.push(`| PERF (${PERF.length}) | ${PERF.filter((p) => p.state === 'Fixed').length} (${PERF.filter((p) => p.state === 'Fixed').map((p) => p.id).join(', ')}) | ${PERF.filter((p) => p.state === 'Partly fixed').length} (${PERF.filter((p) => p.state === 'Partly fixed').map((p) => p.id).join(', ')}) | ${PERF.filter((p) => p.state === 'Open').length} (${PERF.filter((p) => p.state === 'Open').map((p) => p.id).join(', ')}) | ${PERF.filter((p) => p.state === 'Accepted').length} (${PERF.filter((p) => p.state === 'Accepted').map((p) => p.id).join(', ')}) | re-measured at 25 users in PERF-2; "fixed" is at 25 users only for PERF-03 and PERF-05 (capacity above 25 users unproven) |`);
A.push(`| FIX-2 extras (${extras.length}) | ${g('FIX-2', 'Resolved')} | 0 | ${g('FIX-2', 'Open')} | 0 | the open one is the Low approximation in the audit-loss warning |`);
A.push(`| **Product total (${total})** | **${stateTotal.Resolved || 0}** | **${stateTotal['Partly fixed'] || 0}** | **${stateTotal.Open || 0}** | **${stateTotal.Accepted || 0}** | |`, '');
A.push(`Open product findings by severity (${openItems.length}): ${SEVS.filter((s) => openBySev[s]).map((s) => `${s} ${openBySev[s]} (${openItems.filter((i) => i.sev === s).map((i) => i.id).join(', ')})`).join('; ')}. Resolved ${stateTotal.Resolved} of ${total} (${((stateTotal.Resolved / total) * 100).toFixed(0)} %), partly fixed ${stateTotal['Partly fixed'] || 0}, open ${stateTotal.Open || 0}, accepted ${stateTotal.Accepted || 0}.`, '');
A.push('Resolved by severity: ' + ['Medium', 'Low', 'Info'].map((s) => `${s} ${items.filter((i) => i.sev === s && i.state === 'Resolved').length} of ${sevTotal[s] || 0}`).join('; ') + '.', '');
const srcRows = [
  ['Developer browser and script checks, Sprint 0 (BUG-001..003)', ['BUG-001', 'BUG-002', 'BUG-003']], ['E2E testing, Playwright pass E2E-1 (BUG-004..006)', ['BUG-004', 'BUG-005', 'BUG-006']],
  ['E2E testing, Playwright and Vitest pass E2E-2 (BUG-007, BUG-008)', ['BUG-007', 'BUG-008']], ['Load testing, JMeter and NBomber (PERF-01..07)', PERF.map((p) => p.id)],
  ['Independent security and quality review (F-01..F-19)', F.map((f) => f.id)], ['Remediation work (FIX-2)', extras.map((x) => x.id)],
];
A.push('## 4. By source (where the defect was found)', '', '| Source | Product findings | Critical / High | Medium | Low | Info | Unrated |', '|--------|------------------|-----------------|--------|-----|------|---------|');
for (const [name, list] of srcRows) { const sub = items.filter((i) => list.includes(i.id)); A.push(`| ${name} | ${sub.length} | ${sub.filter((i) => i.sev === 'Critical' || i.sev === 'High').length} | ${sub.filter((i) => i.sev === 'Medium').length} | ${sub.filter((i) => i.sev === 'Low').length} | ${sub.filter((i) => i.sev === 'Info').length} | ${sub.filter((i) => i.sev === 'Unrated').length} |`); }
A.push('| Vitest unit and API tests | 0 logged | - | - | - | - | - |', '', 'Vitest: no defect is attributed to it in the logs (1,253 tests; whether tests failed and were fixed during development is not recorded, "not measured"). BUG-008 was first captured by a Vitest `it.fails` test in E2E-2.', '');
A.push('## 5. By module (product findings, grouping by primary module)', '', '| Module / area | Findings | IDs |', '|---------------|----------|-----|');
for (const [m, l] of Object.entries(MODULE).sort((a, b) => b[1].length - a[1].length)) A.push(`| ${m} | ${l.length} | ${l.join(', ')} |`);
A.push(`| **Total** | **${total}** | |`, '', `RX has no finding of its own (touched by F-06, F-10, F-17). The platform layer holds ${MODULE.Platform.length} of ${total} (${((MODULE.Platform.length / total) * 100).toFixed(0)} %); the business modules PAT, APT, VIS, RX, BIL, INV show few functional defects (BUG-006, BUG-007, F-11, F-12 and performance items), consistent with 1,253 unit and API tests and 246 E2E tests.`, '');
A.push('## 6. By root-cause category (judgement)', '', '| Category | Count | IDs |', '|----------|-------|-----|');
for (const [m, l] of Object.entries(CAUSE).sort((a, b) => b[1].length - a[1].length)) A.push(`| ${m} | ${l.length} | ${l.join(', ')} |`);
A.push(`| **Total** | **${total}** | |`, '');
A.push('## 7. Defect detection by phase', '', '| Phase | Findings | Observation |', '|-------|----------|-------------|',
  '| Development (Sprint 0, manual checks) | 3 | cheap fixes found by the developer\'s own browser and script runs; only one has an automated regression test (BUG-002) |',
  '| Unit and API tests (Vitest) | 0 logged | strong regression net (1,253 tests), no defects attributed |',
  '| E2E UI tests (E2E-1) | 3 | UI-layer defects that unit tests could not see (routing, UI gate, message mapping) |',
  '| E2E and tooling tests (E2E-2) | 2 | a missing inline error on a required field (accessibility test) and a deployment guide naming scripts that did not exist (tooling test); both only found once the gap-closing tests existed |',
  '| Performance tests | 7 | capacity and robustness findings; only found by load tests; PERF-2 shows 4 fixed, 1 partly, 1 accepted, 1 open |',
  '| Independent review | 19 | 6 Medium security gaps (audit, restore, admin, route self-check, denial audit, circuit breaker) that no test had covered |',
  '| Remediation | 2 | found while fixing F-03 (manifest head hash) and in the restore audit warning |', '',
  `Reading: automated functional testing found ${bugs.length} confirmed bugs in total; the independent review and load tests found the more severe items. The E2E-2 gap-closing pass (security, accessibility, tooling and deployment cases) added two real defects, which supports adding negative and abuse tests early. No defect escaped to production: there is no production release (synthetic data, local demo).`, '');
A.push(`## 8. Known issues (KI-01..KI-${KI[KI.length - 1].id.slice(3)})`, '', `Status as recorded: ${Object.entries(kiStatus).map(([k, v]) => `${k} ${v}`).join(', ')} (of ${KI.length}). Open ones that are security or compliance topics: KI-01 (hashing decision needing approval), KI-05, KI-06, KI-07, KI-14, KI-17 (key protection), KI-23 (showcase role, demo only). KI-17 is the same issue as F-02 (counted once). KI-18 is stale (lint warning count).`, '');
A.push('## 9. Lessons', '',
  `1. A single independent review found 19 items, 6 of them Medium, that 1,209 unit tests and 211 E2E tests of that time had not exposed: security-control tests (negative and abuse cases) were missing. E2E-2 then added security, isolation and accessibility tests (303 cases, 294 automated by id or title).`,
  '2. UI authorization was gated at module level (BUG-005) while the server enforced permissions; server-side deny-by-default prevented any data exposure, so the defect was Medium and not High.',
  '3. Performance defects needed a representative data volume (10,000 patients); they would not show on the 20-patient E2E seed. PERF-2 confirmed the fixes at 25 users (patient search p95 891 to 52 ms, front-desk list 8,972 to 113 ms) but load tests need a quiet machine and a correct data generator (the first PERF-2 passes had a test-data defect: slots for a doctor without a schedule).',
  '4. Test-data and framework issues (3-session cap, KI-21) cost time as flakiness; they were fixed at the root, not with sleeps.',
  '5. Several fixes are verified only by unit or API tests, not against a running built app (F-01, F-03, F-06). Status documents drift: the traceability matrix, TER-001 and the case files showed pre-fix states until the 2026-12-04 refresh; generating them by script (`update-results.mjs`, `build-rtm.mjs`) removes that drift.', '');
A.push('## 10. Recommendations', '', '| # | Recommendation | Addresses |', '|---|----------------|-----------|',
  '| 1 | Decide F-02/KI-17 (DPAPI or formal BitLocker acceptance recorded in the approval log) before any real PHI | F-02 |',
  '| 2 | Re-test F-01, F-03, F-06 against a live `dist` instance | F-01, 03, 06 |',
  '| 3 | Repeat PERF-2 on a quiet machine (check the 503 SERVER_BUSY stalls), add stress and spike runs after the fixes, the 30-minute soak and the 50,000-patient volume | PERF-03, PERF-05, PERF-07 |',
  '| 4 | Fix the open Low items in batches: login rate limit keying (F-08), dead settings (F-09), plaintext reasons (F-10), BigInt tax rounding (F-11), expiry trigger (F-12), backup path allow-list (F-13), health detail (F-14), NODE_ENV guard (F-15) | open F items |',
  '| 5 | Add a release checklist item and a production guard for `npm run seed` (F-16 remainder); keep `DEMO_SHOWCASE_ENABLED` false outside demos (KI-23) | F-16, KI-23 |',
  '| 6 | Run a real `scripts\\backup-clinic.bat` with an admin login once (only its content is tested) | BUG-008 follow-up |',
  '| 7 | When a new defect appears, log it in `bugs/bug-log.md` at once with evidence, and add a regression test (`defect-process.md`) | process |', '');
fs.writeFileSync(path.join(OUT, 'defect-analysis.md'), A.join('\n'));
console.log(JSON.stringify({ bugs: bugs.length, bugSev, bugStates, reviewF: F.length, fixedF: fixedF.length, openF: openF.length, perfState, extras: extras.length, productTotal: total, sevTotal, stateTotal, openBySev, ki: KI.length, kiStatus }));
