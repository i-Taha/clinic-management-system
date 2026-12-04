#!/usr/bin/env node
// Rebuilds deliverables/03-traceability/{RTM.md, rtm.csv, coverage-summary.md} from the project sources.
// Usage (from anywhere):  node deliverables/03-traceability/tools/build-rtm.mjs [--check]
//   --check  exit code 1 when the consistency report is not clean (CI friendly).
// No external packages. Read-only on every source; writes only the three output files next to this tool.
//
// Sources: specs/ba/{requirements,user-stories,acceptance-criteria,non-functional-requirements}.md, specs/guardrails.md,
//          testing/test-cases/tc-*.md, testing/automation/tests/**/*.spec.ts, src/**/*.test.ts,
//          bugs/bug-log.md, testing/traceability-matrix.md.
// Rules:   the "Story / Req" column of a case file decides which story a case belongs to. A case whose cell holds no
//          US-/TS- id but a guardrail / NFR / BR id is cross-cutting. Last results are copied, never changed.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const OUT = path.resolve(HERE, '..');
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const read = (rp) => fs.readFileSync(path.join(ROOT, rp), 'utf8').replace(/\r\n/g, '\n').replace(/^﻿/, '');
const walk = (dir, test, acc = []) => {
  if (!fs.existsSync(dir)) return acc;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git' || e.name === 'dist') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, test, acc); else if (test(p)) acc.push(p);
  }
  return acc;
};

const MODULES = [
  ['AUT', 'M1 Authentication & Users'], ['PAT', 'M2 Patients'], ['APT', 'M3 Appointments'], ['VIS', 'M4 Clinical Visits'],
  ['RX', 'M5 Prescriptions & Lab orders'], ['BIL', 'M6 Billing & Invoicing'], ['INV', 'M7 Inventory / Pharmacy'],
  ['RPT', 'M8 Reports & Dashboard'], ['AUD', 'M9 Audit & Compliance'], ['SET', 'M10 Settings & Backup'], ['TS', 'Technical stories (TS)'],
];
const modOfStory = (s) => (s.startsWith('TS-') ? 'TS' : s.split('-')[1]);

// ---------- number helpers ----------
const num = (id) => parseInt(id.match(/(\d+)$/)[1], 10);
const prefixOf = (id) => id.replace(/-\d+$/, '');
function compress(ids) { // TC-X-001, TC-X-002, TC-X-004 -> "TC-X-001..TC-X-002, TC-X-004"
  const sorted = [...new Set(ids)].sort((a, b) => (prefixOf(a) === prefixOf(b) ? num(a) - num(b) : a.localeCompare(b)));
  const out = []; let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && prefixOf(sorted[j + 1]) === prefixOf(sorted[i]) && num(sorted[j + 1]) === num(sorted[j]) + 1) j++;
    out.push(j - i >= 1 ? `${sorted[i]}..${sorted[j]}` : sorted[i]); i = j + 1;
  }
  return out.join(', ');
}
function expand(text) { // "A..B", "A .. B", "A, B" -> list of ids (same prefix ranges only)
  const ids = []; const re = /([A-Z]+(?:-[A-Z]+)?-\d+(?:-\d+)?)(?:\s*\.\.\s*([A-Z]+(?:-[A-Z]+)?-\d+(?:-\d+)?))?/g; let m;
  while ((m = re.exec(text))) {
    if (!m[2]) { ids.push(m[1]); continue; }
    const a = m[1], b = m[2]; const pa = a.replace(/-\d+$/, ''); const n1 = num(a), n2 = num(b);
    const width = a.match(/(\d+)$/)[1].length;
    for (let n = n1; n <= n2; n++) ids.push(`${pa}-${String(n).padStart(width, '0')}`);
  }
  return ids;
}

// ---------- parse sources ----------
// Requirements (FR rows)
const frs = []; // {id, desc, role, pri, sprint, module}
{
  let mod = null;
  for (const l of read('specs/ba/requirements.md').split('\n')) {
    const h = l.match(/^### (?:M\d+ .*\((\w+)\)|Technical requirements \((TS)\))/); if (h) { mod = h[1] || h[2]; continue; }
    const m = l.match(/^\| (FR-[A-Z]+-\d+) \| (.*?) \| ([^|]*) \| (P\d) \| (S\d) \|/); if (m) frs.push({ id: m[1], desc: m[2], role: m[3].trim(), pri: m[4], sprint: m[5], module: mod });
  }
}
// Stories
const stories = {}; // id -> {id,title,fr,acIds,pri,pts,sprint,module}
{
  const t = read('specs/ba/user-stories.md'); const parts = t.split(/^## (?=(?:US-[A-Z]+-\d+|TS-\d+) )/m).slice(1);
  for (const p of parts) {
    const h = p.match(/^((?:US-[A-Z]+-\d+)|TS-\d+) — (.*)/); if (!h) continue;
    const f = (name) => { const m = p.match(new RegExp(`^\\| ${name} \\| (.*?) \\|\\s*$`, 'm')); return m ? m[1].trim() : ''; };
    stories[h[1]] = { id: h[1], title: h[2].trim(), fr: f('Requirement'), acIds: (f('Acceptance criteria').match(/AC-[A-Z]+-\d+-\d+/g) || []), pri: f('Priority'), pts: f('Story points'), sprint: f('Sprint'), module: modOfStory(h[1]), listedTcs: expand(f('Related test scenarios')).filter((x) => x.startsWith('TC-')) };
  }
}
// Acceptance criteria
const acs = []; // {id, story, type, tcs, text}
{
  let story = null;
  for (const l of read('specs/ba/acceptance-criteria.md').split('\n')) {
    const h = l.match(/^## ((?:US-[A-Z]+-\d+)|TS-\d+)/); if (h) { story = h[1]; continue; }
    const m = l.match(/^- \*\*(AC-[A-Z]+-\d+-\d+)\*\* \(([^,)]+)(?:, ([^)]*))?\)\s+—\s+(.*)$/); if (!m) continue;
    acs.push({ id: m[1], story, type: m[2].trim(), tcs: (m[3] || '').split(/,\s*/).filter(Boolean), text: m[4] });
  }
}
// Test cases
const tcs = []; // {id,file,line,storyCell,story,xref,fr,title,type,pri,pre,auto,result,resultNorm,cross}
{
  const files = fs.readdirSync(path.join(ROOT, 'testing/test-cases')).filter((f) => /^tc-.*\.md$/.test(f)).sort();
  for (const f of files) {
    read('testing/test-cases/' + f).split('\n').forEach((l, i) => {
      if (!l.startsWith('| TC-')) return;
      const c = l.split('|').slice(1, -1).map((x) => x.trim());
      if (c.length !== 10) { tcs.push({ id: c[0], file: f, line: i + 1, malformed: true, cols: c.length }); return; }
      const storyCell = c[1]; const st = storyCell.match(/^((?:US-[A-Z]+-\d+)|TS-\d+)\s*\/\s*(\S+)/);
      const refs = storyCell.match(/\b(?:G-\d{2}|NFR-\d{3}|BR-[A-Z]+-\d{2})\b/g) || [];
      tcs.push({ id: c[0], file: f, line: i + 1, storyCell, story: st ? st[1] : null, fr: st && st[2] !== '-' ? st[2] : '', refs, title: c[2], type: c[3], pri: c[4], pre: c[5], auto: c[8], result: c[9], resultNorm: normResult(c[9]) });
    });
  }
}
function normResult(r) {
  if (/^Passed in part/i.test(r)) return 'Passed in part'; if (/^Passed/i.test(r)) return 'Passed'; if (/^Skipped/i.test(r)) return 'Skipped';
  if (/^Failed/i.test(r)) return 'Failed'; if (/^Covered by PERF/i.test(r)) return 'Covered by PERF-2'; if (/^Manual/i.test(r)) return 'Manual / not automatable';
  if (/^Defect/i.test(r)) return 'Defect-linked'; if (/^Not run/i.test(r)) return 'Not run'; return 'Other: ' + r;
}
// Guardrails and NFR ids
const guardIds = new Set((read('specs/guardrails.md').match(/^\| (G-\d{2}) \|/gm) || []).map((x) => x.match(/G-\d{2}/)[0]));
const nfrIds = new Set((read('specs/ba/non-functional-requirements.md').match(/^\| (NFR-\d{3}) \|/gm) || []).map((x) => x.match(/NFR-\d{3}/)[0]));
const brIds = new Set((read('specs/ba/business-rules.md').match(/^\| (BR-[A-Z]+-\d{2}) \|/gm) || []).map((x) => x.match(/BR-[A-Z]+-\d{2}/)[0]));

// Automated tests: Playwright (testing/automation/tests) and Vitest (src/**/*.test.ts), static scan of test titles
function readTitle(rest, quote) {
  let out = '';
  for (let k = 0; k < rest.length; k++) {
    const ch = rest[k];
    if (ch === '\\') { out += rest[k + 1] ?? ''; k++; continue; }
    if (ch === quote) return out;
    out += ch;
  }
  return out;
}
function scan(files, kindPattern) {
  const out = [];
  const same = new RegExp('^\\s*(' + kindPattern + ')\\(\\s*([\'"`])(.*)$');
  const wrapped = new RegExp('^\\s*(' + kindPattern + ')\\(\\s*$');
  for (const p of files) {
    const lines = fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n').split('\n');
    for (let i = 0; i < lines.length; i++) {
      let m = lines[i].match(same);
      if (!m) {
        const m2 = lines[i].match(wrapped); const n = m2 && (lines[i + 1] || '').match(/^\s*(['"`])(.*)$/);
        if (!n) continue; m = [m2[0], m2[1], n[1], n[2]];
      }
      out.push({ file: rel(p), line: i + 1, kind: m[1], title: readTitle(m[3], m[2]) });
    }
  }
  return out;
}
const pwFiles = walk(path.join(ROOT, 'testing/automation/tests'), (p) => p.endsWith('.spec.ts'));
const pw = scan(pwFiles, 'test(?:\\.(?:fixme|skip))?');
const vtFiles = walk(path.join(ROOT, 'src'), (p) => p.endsWith('.test.ts'));
const vt = scan(vtFiles, '(?:it|test)');
const tcRe = /\bTC-[A-Z]+-\d+\b/g;
const pwBy = {}, vtBy = {};
for (const t of pw) for (const id of new Set(t.title.match(tcRe) || [])) (pwBy[id] ??= []).push(t);
for (const t of vt) for (const id of new Set(t.title.match(tcRe) || [])) (vtBy[id] ??= []).push(t);

// Bugs
const bugs = {}; // id -> {id,title,area,sev,status,tcs}
{
  const t = read('bugs/bug-log.md');
  for (const l of t.split('\n')) { const m = l.match(/^\| (BUG-\d+) \| (.*?) \| (.*?) \| (\w+) \| P\d \| (.*?) \|/); if (m) bugs[m[1]] = { id: m[1], title: m[2], area: m[3], sev: m[4], status: m[5], tcs: new Set() }; }
  for (const sec of t.split(/^### (?=BUG-\d+)/m).slice(1)) {
    const id = sec.match(/^(BUG-\d+)/)[1]; const link = sec.match(/^- Linked test case[^\n]*/m);
    if (link && bugs[id]) for (const x of link[0].match(tcRe) || []) bugs[id].tcs.add(x);
  }
}
const bugsOfTc = (tc) => { const s = new Set(); for (const b of Object.values(bugs)) if (b.tcs.has(tc.id)) s.add(b.id); for (const x of tc.result.match(/BUG-\d+/g) || []) s.add(x); return [...s].sort(); };

// ---------- derived data ----------
const tcById = {}; const dup = [];
for (const t of tcs) { if (t.malformed) continue; if (tcById[t.id]) dup.push([t.id, tcById[t.id], t]); else tcById[t.id] = t; }
for (const t of tcs) if (!t.malformed) t.cross = !t.story;
const goodTcs = tcs.filter((t) => !t.malformed);
const storyIds = Object.keys(stories);
const tcsOfStory = (s) => goodTcs.filter((t) => t.story === s);
const acsOfStory = (s) => acs.filter((a) => a.story === s);
const acNamers = {}; for (const a of acs) for (const t of a.tcs) (acNamers[t] ??= []).push(a.id);
const dupAc = []; { const seen = {}; for (const a of acs) { if (seen[a.id]) dupAc.push(a.id); seen[a.id] = 1; } }

// consistency: AC -> TC
const acMissing = [], acOther = [], acNone = [], acOk = [];
for (const a of acs) {
  if (!a.tcs.length) { acNone.push(a); continue; }
  const bad = [];
  for (const t of a.tcs) { const c = tcById[t]; if (!c) bad.push({ t, why: 'does not exist' }); else if (c.story !== a.story) bad.push({ t, why: c.story ? `belongs to ${c.story}` : 'cross-cutting case (no story)' }); }
  if (!bad.length) acOk.push(a); else if (bad.some((b) => b.why === 'does not exist')) acMissing.push({ a, bad }); else acOther.push({ a, bad });
}
const tcNoAc = goodTcs.filter((t) => t.story && !(acNamers[t.id] || []).some((id) => acs.find((a) => a.id === id)?.story === t.story));
const storiesNoAc = storyIds.filter((s) => !acsOfStory(s).length);
const storiesNoTc = storyIds.filter((s) => !tcsOfStory(s).length);
const fewer = storyIds.filter((s) => tcsOfStory(s).length < acsOfStory(s).length);
const unknownStoryRefs = goodTcs.filter((t) => t.story && !stories[t.story]);
const frIds = new Set(frs.map((f) => f.id));
const frNoStory = frs.filter((f) => !storyIds.some((s) => stories[s].fr === f.id));
const storyNoFr = storyIds.filter((s) => !frIds.has(stories[s].fr));
const storyAcListMismatch = storyIds.filter((s) => compress(stories[s].acIds) !== compress(acsOfStory(s).map((a) => a.id)));
const xcNoRef = goodTcs.filter((t) => t.cross && !t.refs.length);
const xcUnknownRef = []; for (const t of goodTcs.filter((x) => x.cross)) for (const r of t.refs) if (!(guardIds.has(r) || nfrIds.has(r) || brIds.has(r))) xcUnknownRef.push([t.id, r]);
const pwUnknown = Object.keys(pwBy).filter((id) => !tcById[id]); const vtUnknown = Object.keys(vtBy).filter((id) => !tcById[id]);
const pwNoId = pw.filter((t) => !/\bTC-[A-Z]+-\d+\b/.test(t.title));
const unknownIds = [
  ...acs.flatMap((a) => a.tcs.filter((t) => !tcById[t]).map((t) => `${a.id} -> ${t} (no such case)`)),
  ...pwUnknown.map((id) => `Playwright title -> ${id} (not in the case files)`), ...vtUnknown.map((id) => `Vitest title -> ${id} (not in the case files)`),
  ...unknownStoryRefs.map((t) => `${t.id} -> story ${t.story} (not in user-stories.md)`),
  ...xcUnknownRef.map(([t, r]) => `${t} -> ${r} (not in guardrails / NFR / business rules)`),
];
const malformed = tcs.filter((t) => t.malformed);

// consistency of other documents: testing/traceability-matrix.md and requirements.md section 7
const docDiffs = [];
{
  const mt = read('testing/traceability-matrix.md').split('\n');
  for (const l of mt) {
    const c = l.split('|').map((x) => x.trim()); if (!/^(US-[A-Z]+-\d+|TS-\d+)$/.test(c[1] || '')) continue;
    const s = c[1]; const acCell = c[7], tcCell = c[8];
    const a1 = compress(expand(acCell).filter((x) => x.startsWith('AC-'))), a2 = compress(acsOfStory(s).map((a) => a.id));
    if (a1 !== a2) docDiffs.push(`testing/traceability-matrix.md ${s} ACs: "${acCell}" vs computed "${a2}"`);
    const t1 = compress(expand(tcCell)), t2 = compress(tcsOfStory(s).map((t) => t.id));
    if (t1 !== t2) docDiffs.push(`testing/traceability-matrix.md ${s} TCs: "${tcCell}" vs computed "${t2}"`);
  }
  const mm = read('testing/traceability-matrix.md').match(/Total test cases[^:]*: (\d+)/); if (mm && +mm[1] !== goodTcs.length) docDiffs.push(`testing/traceability-matrix.md total test cases ${mm[1]} vs computed ${goodTcs.length}`);
  const rq = read('specs/ba/requirements.md').split('\n');
  for (const l of rq) {
    const c = l.split('|').map((x) => x.trim()); if (!/^FR-/.test(c[1] || '') || !/^(US-|TS-)/.test(c[2] || '')) continue;
    const s = c[2];
    if (compress(expand(c[3])) !== compress(acsOfStory(s).map((a) => a.id))) docDiffs.push(`specs/ba/requirements.md s7 ${c[1]} ACs: "${c[3]}" vs computed "${compress(acsOfStory(s).map((a) => a.id))}"`);
    if (compress(expand(c[4])) !== compress(tcsOfStory(s).map((t) => t.id))) docDiffs.push(`specs/ba/requirements.md s7 ${c[1]} TCs: "${c[4]}" vs computed "${compress(tcsOfStory(s).map((t) => t.id))}"`);
  }
  for (const s of storyIds) if (compress(stories[s].listedTcs) !== compress(tcsOfStory(s).map((t) => t.id))) docDiffs.push(`specs/ba/user-stories.md ${s} Related test scenarios: "${compress(stories[s].listedTcs)}" vs computed "${compress(tcsOfStory(s).map((t) => t.id))}"`);
}

const mismatches = acMissing.length + acOther.length;
const clean = !mismatches && !acNone.length && !dup.length && !dupAc.length && !unknownIds.length && !malformed.length && !xcNoRef.length && !docDiffs.length && !storiesNoAc.length && !storiesNoTc.length && !frNoStory.length && !storyNoFr.length && !storyAcListMismatch.length;

// ---------- formatting helpers ----------
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|');
const cut = (s, n) => (s.length > n ? s.slice(0, n - 3) + '...' : s);
const today = new Date().toISOString().slice(0, 10);
const counts = (arr) => { const m = {}; for (const x of arr) m[x] = (m[x] || 0) + 1; return Object.entries(m).sort((a, b) => b[1] - a[1]); };
const resultSummary = (list) => counts(list.map((t) => t.resultNorm)).map(([k, v]) => `${v} ${k}`).join(', ') || '-';
const firstAuto = (t) => { const a = pwBy[t.id]; if (!a) return null; return a[0]; };
const autoCell = (t) => { const a = pwBy[t.id]; if (!a) return `- (target ${t.auto})`; const x = a[0]; return `\`${path.basename(x.file)}\`: ${esc(cut(x.title.replace(/\s@\S+.*$/, ''), 70))}${a.length > 1 ? ` (+${a.length - 1})` : ''}`; };
const unitCell = (t) => { const a = vtBy[t.id]; return a ? [...new Set(a.map((x) => x.file.replace(/^src\//, '')))].join('; ') : ''; };
const bugStatus = (id) => (bugs[id] ? `${id}: ${bugs[id].status}` : id);
const acRange = (s) => { const l = acsOfStory(s).map((a) => a.id); return l.length ? compress(l).replace(/(AC-[A-Z]+-\d+-)(\d+)\.\.AC-[A-Z]+-\d+-(\d+)/g, '$1$2..$3') + ` (${l.length})` : '-'; };

const pwTotal = pw.length, vtTotal = vt.length;
const autoPw = goodTcs.filter((t) => pwBy[t.id]); const autoVt = goodTcs.filter((t) => vtBy[t.id]);
const autoAny = goodTcs.filter((t) => pwBy[t.id] || vtBy[t.id]); const autoNone = goodTcs.filter((t) => !pwBy[t.id] && !vtBy[t.id]);
const storyTcs = goodTcs.filter((t) => t.story), crossTcs = goodTcs.filter((t) => t.cross);
const resultCounts = counts(goodTcs.map((t) => t.resultNorm));
const lastResultsSummary = JSON.parse(read('deliverables/03-traceability/last-results-summary.json')); // written by update-results.mjs
const evidenceStatement = lastResultsSummary.evidenceStatement || 'Passed means a real passing test carries the case id.';

// ---------- RTM.md ----------
let R = [];
R.push(`# Requirements Traceability Matrix (RTM)`, '',
  `Chain: **requirement (FR) -> user story -> acceptance criteria (AC) -> test case (TC) -> automated test -> last result -> defect.** Generated by \`deliverables/03-traceability/tools/build-rtm.mjs\` on ${today} from \`specs/ba/requirements.md\`, \`user-stories.md\`, \`acceptance-criteria.md\`, \`testing/test-cases/tc-*.md\`, \`testing/automation/tests/**/*.spec.ts\`, \`src/**/*.test.ts\` and \`bugs/bug-log.md\`. Do not edit by hand: change the sources and re-run the script. Machine-readable twin: \`rtm.csv\` (one row per test case). Gaps and the consistency report: \`coverage-summary.md\`.`, '',
  '## 1. Key figures', '', '| Item | Value |', '|---|---|',
  `| Functional requirements | ${frs.length} |`, `| User stories (${storyIds.filter((s) => s.startsWith('US')).length} US + ${storyIds.filter((s) => s.startsWith('TS')).length} TS) | ${storyIds.length} |`,
  `| Acceptance criteria | ${acs.length} |`, `| Test cases (clinic) | ${goodTcs.length} |`,
  `| of which linked to a story / requirement | ${storyTcs.length} |`, `| of which cross-cutting (cite a guardrail, NFR or business rule; no FR) | ${crossTcs.length} |`,
  `| ACs whose named TC is missing or belongs to another story | ${mismatches} |`,
  `| Playwright spec files / \`test()\` titles found | ${pwFiles.length} / ${pwTotal} (static count; loops generate more at run time) |`,
  `| Vitest files / \`it()\` titles found | ${vtFiles.length} / ${vtTotal} |`,
  `| Test cases whose ID appears in a Playwright title | ${autoPw.length} of ${goodTcs.length} |`, `| Test cases whose ID appears in a Vitest title | ${autoVt.length} of ${goodTcs.length} |`,
  `| Test cases with no automated reference at all | ${autoNone.length} |`,
  `| Last result recorded in the case files | ${resultCounts.map(([k, v]) => `${k}: ${v}`).join(', ')} |`, '',
  '**Result evidence.** "Last result" is copied from the case files; those cells are written by `deliverables/03-traceability/tools/update-results.mjs` from the Playwright junit (2026-12-04) and the vitest JSON (2026-12-04), never by hand. Run that script before this one. ' + evidenceStatement, '',
  '## 2. Legend and ID conventions', '',
  '- `AC-<MOD>-NNN-n`: acceptance criterion n of story `US-<MOD>-NNN` (or `TS-NNN`). Each AC names one or more test cases in its parentheses; the AC-to-TC link is verified against the case files (section 2 of `coverage-summary.md`).',
  '- A test case belongs to a story through the **"Story / Req" column of its case file** (authoritative). Cross-cutting cases (SEC, ACC, ISO, DEP, PRF) hold guardrail / NFR ids (`G-nn`, `NFR-nnn`) in that column instead of a story.',
  '- "Automated" = the TC ID appears in a Playwright `test(...)` title (spec file shown). "Unit/API" = the ID appears in a Vitest `it(...)` title under `src/`.',
  '- Result values: Passed, Passed in part, Failed, Skipped, Covered by PERF-2, Manual / not automatable, Not run (as recorded; Defect-linked kept for old cells).', '',
  `## 3. Requirement-level matrix (${frs.length} rows)`, '');
for (const [code, name] of MODULES) {
  const rows = frs.filter((f) => f.module === code); if (!rows.length) continue;
  R.push(`### ${name}`, '', '| FR | Story | Pri | Pts | ACs (count) | Test cases | Automated (Playwright) | Last result | Defects (status) |', '|---|---|---|---|---|---|---|---|---|');
  for (const f of rows) {
    const s = storyIds.find((x) => stories[x].fr === f.id); const st = stories[s]; const tl = tcsOfStory(s);
    const bs = [...new Set(tl.flatMap(bugsOfTc))];
    R.push(`| ${f.id} | ${s} | ${st.pri} | ${st.pts} | ${acRange(s)} | ${compress(tl.map((t) => t.id)) || '-'} | ${tl.filter((t) => pwBy[t.id]).length} of ${tl.length} | ${resultSummary(tl)} | ${bs.length ? bs.map(bugStatus).join('; ') : '-'} |`);
  }
  R.push('');
}
R.push(`## 4. Test-case-level matrix (${goodTcs.length} rows)`, '', 'Columns: TC, short title, type, priority, story, ACs that name this TC (own story only; "*" marks an AC of another story, which is a mismatch), Playwright test, Vitest files, last result, defects.', '');
for (const [code, name] of MODULES) {
  const rows = storyTcs.filter((t) => modOfStory(t.story) === code); if (!rows.length) continue;
  R.push(`### ${name}`, '', '| TC | Title | Type | Pri | Story | ACs naming the TC | Playwright test | Vitest | Result | Defects |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const t of rows) {
    const named = (acNamers[t.id] || []).map((id) => (acs.find((a) => a.id === id).story === t.story ? id : id + '*'));
    const b = bugsOfTc(t);
    R.push(`| ${t.id} | ${esc(cut(t.title, 58))} | ${t.type} | ${t.pri} | ${t.story} | ${named.join(', ') || '-'} | ${autoCell(t)} | ${esc(unitCell(t)) || '-'} | ${t.resultNorm} | ${b.length ? b.join(', ') : '-'} |`);
  }
  R.push('');
}
R.push('### Cross-cutting cases (security, accessibility, isolation, deployment, performance)', '', 'These cases cite a guardrail (`G-nn`), NFR (`NFR-nnn`) or business rule in the "Story / Req" column instead of a story, so they have no FR in the chain.', '', '| TC | Title | Type | Pri | Guardrail / NFR | Playwright test | Vitest | Result |', '|---|---|---|---|---|---|---|---|');
for (const t of crossTcs) R.push(`| ${t.id} | ${esc(cut(t.title, 58))} | ${t.type} | ${t.pri} | ${t.refs.join(', ') || '**none**'} | ${autoCell(t)} | ${esc(unitCell(t)) || '-'} | ${t.resultNorm} |`);
R.push('', '## 5. Source conventions that affect the matrix', '',
  '| # | Convention | Handling |', '|---|---|---|',
  '| 1 | The AC file numbers criteria 1..n per story; each AC names its test case(s) in parentheses. | The script checks every named TC exists and belongs to the same story (consistency report in `coverage-summary.md`). |',
  '| 2 | Technical stories TS-001..007 own the cases `TC-TS-nnn`; the `TC-DEP`, `TC-ISO`, `TC-ACC`, `TC-PRF`, `TC-SEC` cases are cross-cutting and cite G-/NFR- ids. | Linked by the "Story / Req" column. |',
  '| 3 | Playwright titles start with the TC ID; a test is linked to every TC ID in its title. Titles without a TC ID are listed in `coverage-summary.md`. | Static scan of `test(` titles, so loops count once. |',
  '| 4 | Vitest titles that contain a TC ID are linked the same way (static scan of `it(` titles). | File-level reference in the "Vitest" column. |',
  '| 5 | Result vocabulary in the case files is free text. | Normalised to Passed / Passed in part / Failed / Skipped / Covered by PERF-2 / Manual / not automatable / Not run; original text kept in `rtm.csv`. |', '');
fs.writeFileSync(path.join(OUT, 'RTM.md'), R.join('\n'), 'utf8');

// ---------- rtm.csv ----------
const q = (v) => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const head = ['module', 'fr_id', 'story_id', 'story_title', 'story_priority', 'story_points', 'story_ac_ids', 'story_ac_count', 'tc_id', 'tc_title', 'tc_type', 'tc_priority', 'tc_automation_target', 'guardrail_nfr_refs', 'ac_ids_naming_tc', 'ac_ids_other_story', 'automated_playwright', 'spec_file', 'spec_test_title', 'spec_line', 'automated_vitest', 'vitest_files', 'last_result', 'last_result_detail', 'defect_ids', 'defect_status'];
const csv = [head.join(',')];
const order = [...storyTcs].sort((a, b) => MODULES.findIndex((m) => m[0] === modOfStory(a.story)) - MODULES.findIndex((m) => m[0] === modOfStory(b.story)) || a.file.localeCompare(b.file) || a.line - b.line).concat(crossTcs);
for (const t of order) {
  const s = stories[t.story]; const named = acNamers[t.id] || []; const own = named.filter((id) => acs.find((a) => a.id === id).story === t.story); const other = named.filter((id) => !own.includes(id));
  const p = pwBy[t.id] || []; const v = vtBy[t.id] || []; const b = bugsOfTc(t);
  csv.push([t.cross ? 'XC-' + t.id.split('-')[1] : modOfStory(t.story), t.fr, t.story || t.refs.join(';') || 'G-xx', s?.title, s?.pri, s?.pts, s ? s.acIds.join(';') : '', s ? acsOfStory(t.story).length : '', t.id, t.title, t.type, t.pri, t.auto, t.cross ? t.refs.join(';') : '', own.join(';'), other.join(';'), p.length ? 'yes' : 'no', [...new Set(p.map((x) => x.file.replace('testing/automation/', '')))].join(';'), p.map((x) => x.title).join(' || '), p.map((x) => x.line).join(';'), v.length ? 'yes' : 'no', [...new Set(v.map((x) => x.file))].join(';'), t.resultNorm, t.result, b.join(';'), b.map((x) => bugs[x]?.status || '').join(';')].map(q).join(','));
}
fs.writeFileSync(path.join(OUT, 'rtm.csv'), '﻿' + csv.join('\n') + '\n', 'utf8');

// ---------- coverage-summary.md ----------
const S = [];
const tbl = (h, rows) => { S.push('| ' + h.join(' | ') + ' |', '|' + h.map(() => '---').join('|') + '|'); for (const r of rows) S.push('| ' + r.map(esc).join(' | ') + ' |'); S.push(''); };
S.push('# Coverage summary and gaps', '', `Generated by \`deliverables/03-traceability/tools/build-rtm.mjs\` on ${today}. All counts are computed from the source files; gaps are reported as found, nothing is adjusted. Re-run the script after any change to the specs, case files or tests.`, '', '## 1. Headline numbers', '', '| Check | Count | Result |', '|---|---|---|');
const hr = (label, n, ok = 'none', bad = 'listed below') => S.push(`| ${label} | ${n} | ${n === 0 ? ok : bad} |`);
hr('Requirements (FR) without a user story', frNoStory.length); hr('User stories whose Requirement field points to an unknown FR', storyNoFr.length);
hr('User stories without acceptance criteria', storiesNoAc.length); hr('User stories without any test case (story column of case files)', storiesNoTc.length);
hr('User stories whose AC list differs from the AC file', storyAcListMismatch.length);
hr('ACs with no TC named', acNone.length); hr('ACs naming a TC that does not exist', acMissing.length); hr('ACs naming a TC that belongs to another story / is cross-cutting', acOther.length);
S.push(`| ACs with a correct, existing TC of the same story | ${acOk.length} | of ${acs.length} |`);
hr('Test cases (with a story) that no AC of their own story names', tcNoAc.length, 'none', 'info: extra coverage, listed in 2.4');
hr('Stories with fewer test cases than acceptance criteria', fewer.length, 'none', 'info: a case can cover several ACs, see 3');
S.push(`| Test cases with no story (cross-cutting) | ${crossTcs.length} | all cite a guardrail / NFR / BR: ${xcNoRef.length === 0 ? 'yes' : 'NO, ' + xcNoRef.length + ' do not'} |`);
hr('Duplicate test case IDs', dup.length); hr('Duplicate AC IDs', dupAc.length); hr('Unknown IDs (AC -> TC, tests -> TC, TC -> story / guardrail / NFR)', unknownIds.length); hr('Malformed case rows (not 10 columns)', malformed.length);
hr('Differences between sources and testing/traceability-matrix.md, requirements.md s7, user-stories.md', docDiffs.length);
S.push(`| Test cases not in any Playwright test title | ${goodTcs.length - autoPw.length} | ${goodTcs.filter((t) => !pwBy[t.id] && vtBy[t.id]).length} are in a Vitest title, ${autoNone.length} have no automated reference (listed in 4) |`);
S.push(`| Playwright tests without a TC ID in the title | ${pwNoId.length} | listed in 4 |`, `| TC IDs in Playwright / Vitest titles that are not in the catalogue | ${pwUnknown.length + vtUnknown.length} | ${[...pwUnknown, ...vtUnknown].join(', ') || 'none'} |`, '');
S.push(`Consistency verdict: **${clean ? 'CLEAN (0 mismatches, 0 gaps in the checks above)' : mismatches === 0 ? 'AC-to-TC mismatches: 0; other findings remain, see below' : mismatches + ' AC-to-TC mismatches, see section 2'}**.`, '');
S.push('## 2. Consistency report', '', '### 2.1 ACs naming a TC that does not exist', '');
if (acMissing.length) tbl(['AC', 'Story', 'Named TC', 'Type'], acMissing.map(({ a, bad }) => [a.id, a.story, bad.map((b) => b.t).join(', '), a.type])); else S.push('None.', '');
S.push('### 2.2 ACs naming a TC that belongs to another story or to no story', '');
if (acOther.length) tbl(['AC', 'Story', 'Named TC', 'Why'], acOther.map(({ a, bad }) => [a.id, a.story, bad.map((b) => b.t).join(', '), bad.map((b) => b.why).join('; ')])); else S.push('None.', '');
S.push('### 2.3 ACs with no TC named', ''); if (acNone.length) tbl(['AC', 'Story'], acNone.map((a) => [a.id, a.story])); else S.push('None.', '');
S.push('### 2.4 Test cases that no AC of their own story names (extra coverage, not an error)', '');
if (tcNoAc.length) tbl(['TC', 'Story', 'Title'], tcNoAc.map((t) => [t.id, t.story, cut(t.title, 80)])); else S.push('None.', '');
S.push('### 2.5 Duplicates', ''); if (dup.length || dupAc.length) { tbl(['ID', 'Where'], [...dup.map(([id, a, b]) => [id, `${a.file}:${a.line} and ${b.file}:${b.line}`]), ...dupAc.map((id) => [id, 'acceptance-criteria.md'])]); } else S.push('No duplicate TC or AC IDs.', '');
S.push('### 2.6 Unknown IDs', ''); if (unknownIds.length) { for (const u of unknownIds) S.push('- ' + u); S.push(''); } else S.push('None.', '');
S.push('### 2.7 Cross-cutting cases and their guardrail / NFR reference', '');
tbl(['Prefix', 'Cases', 'References cited'], ['SEC', 'ACC', 'ISO', 'DEP', 'PRF'].map((p) => { const l = crossTcs.filter((t) => t.id.startsWith('TC-' + p + '-')); return [p, l.length, [...new Set(l.flatMap((t) => t.refs))].sort().join(', ') || 'none']; }));
if (xcNoRef.length) S.push('Cross-cutting cases without any reference: ' + xcNoRef.map((t) => t.id).join(', '), '');
S.push('### 2.8 Other documents versus the sources', '');
if (docDiffs.length) { for (const d of docDiffs) S.push('- ' + d); S.push(''); } else S.push('`testing/traceability-matrix.md` (AC and TC lists per story, total), `specs/ba/requirements.md` section 7 and the "Related test scenarios" of `specs/ba/user-stories.md` agree with the case files and the AC file.', '');
S.push('## 3. Stories with fewer test cases than acceptance criteria', '');
if (fewer.length) tbl(['Story', 'ACs', 'Cases', 'Note'], fewer.map((s) => [s, acsOfStory(s).length, tcsOfStory(s).length, 'AC to TC links: ' + acsOfStory(s).map((a) => `${a.id.replace(/^AC-/, '')}=${a.tcs.map((x) => x.replace(/^TC-/, '')).join('+')}`).join('; ')])); else S.push('None.', '');
S.push('## 4. Automation', '', `Playwright: ${autoPw.length} of ${goodTcs.length} cases tied to a test by ID (${pwTotal} static test titles in ${pwFiles.length} files). Vitest: ${autoVt.length} cases tied by ID (${vtTotal} static titles in ${vtFiles.length} files). Union: ${autoAny.length}; no automated reference: ${autoNone.length}.`, '');
S.push('### 4.1 Cases by automation target and automated reference', ''); {
  const tg = {}; for (const t of goodTcs) { const k = t.auto; tg[k] ??= { n: 0, pw: 0, vt: 0, none: 0 }; tg[k].n++; if (pwBy[t.id]) tg[k].pw++; if (vtBy[t.id]) tg[k].vt++; if (!pwBy[t.id] && !vtBy[t.id]) tg[k].none++; }
  tbl(['Target (case file)', 'Cases', 'In Playwright title', 'In Vitest title', 'No reference'], Object.entries(tg).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => [k, v.n, v.pw, v.vt, v.none]));
}
S.push('### 4.2 Cases with no automated reference', '', 'Grouped by prefix; the target column of the case file says how each is meant to be automated.', '');
for (const p of [...new Set(autoNone.map((t) => t.id.split('-').slice(0, 2).join('-')))]) { const l = autoNone.filter((t) => t.id.startsWith(p + '-')); S.push(`- **${p}** (${l.length}): ${compress(l.map((t) => t.id))}`); }
S.push('', '### 4.3 Playwright tests without a TC ID in the title', ''); if (pwNoId.length) tbl(['File', 'Line', 'Title'], pwNoId.map((t) => [path.basename(t.file), t.line, cut(t.title, 90)])); else S.push('None.', '');
S.push('### 4.4 Skipped or fixme Playwright tests', ''); { const sk = pw.filter((t) => t.kind !== 'test'); if (sk.length) tbl(['File', 'Line', 'Kind', 'Title'], sk.map((t) => [path.basename(t.file), t.line, t.kind, cut(t.title, 80)])); else S.push('None.', ''); }
S.push('## 5. Results and defects', '', 'Results are copied from the case files (refreshed by update-results.mjs from the 2026-12-04 Playwright and vitest results; this script does not change them). ' + evidenceStatement, '');
tbl(['Recorded last result', 'Cases'], resultCounts);
tbl(['Defect', 'Severity', 'Area', 'Status in bug log', 'Linked cases'], Object.values(bugs).map((b) => [b.id, b.sev, b.area, b.status, [...new Set([...b.tcs, ...goodTcs.filter((t) => (t.result.match(/BUG-\d+/g) || []).includes(b.id)).map((t) => t.id)])].join(', ') || '-']));
S.push('## 6. Out of the RTM scope', '', '- Performance cases are shown as "Covered by PERF-2" only where PERF-2 measured the budget; their evidence is the run ids in the case cell, not an automated test in this repository.', '- The RTM links by ID and by static title scan; it does not prove that a test asserts what its case describes (partial coverage of an AC by its case is noted in `id-fixes.md`).', '');
fs.writeFileSync(path.join(OUT, 'coverage-summary.md'), S.join('\n'), 'utf8');

// ---------- console ----------
console.log(JSON.stringify({ fr: frs.length, stories: storyIds.length, acs: acs.length, tcs: goodTcs.length, storyTcs: storyTcs.length, crossTcs: crossTcs.length, acOk: acOk.length, acMissing: acMissing.length, acOther: acOther.length, acNone: acNone.length, tcNoAc: tcNoAc.length, fewer: fewer.length, dupTc: dup.length, dupAc: dupAc.length, unknownIds: unknownIds.length, docDiffs: docDiffs.length, xcNoRef: xcNoRef.length, playwrightTitles: pwTotal, vitestTitles: vtTotal, tcInPlaywright: autoPw.length, tcInVitest: autoVt.length, tcNoAuto: autoNone.length, pwNoId: pwNoId.length, clean }, null, 1));
if (process.argv.includes('--check') && !clean) process.exit(1);
