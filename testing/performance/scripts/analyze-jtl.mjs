// Summarises a JMeter .jtl (CSV) and an optional process-sample CSV (sample-process.ps1) into JSON + Markdown.
// Usage: node analyze-jtl.mjs <results.jtl> [--mem mem.csv] [--bucket 30] [--out summary]   (writes summary.json / summary.md)
// Percentiles are exact (sorted), computed per label and overall; error = JMeter "success=false" (status or envelope assertion).
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const file = args[0];
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const bucketSec = Number(opt('--bucket', 30));
const memFile = opt('--mem', null);
const outBase = opt('--out', file.replace(/\.[^.]+$/, '') + '-summary');

function ParseCsvLine(line) {
  const out = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i += 1; } else if (ch === '"') quoted = false; else cur += ch;
    } else if (ch === '"') quoted = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out;
}

const lines = readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean);
const header = ParseCsvLine(lines[0]);
const ix = Object.fromEntries(header.map((h, i) => [h, i]));
const rows = lines.slice(1).map((l) => {
  const c = ParseCsvLine(l);
  return { ts: Number(c[ix.timeStamp]), el: Number(c[ix.elapsed]), label: c[ix.label], code: c[ix.responseCode], ok: c[ix.success] === 'true', threads: Number(c[ix.allThreads]) };
});
if (rows.length === 0) throw new Error('no samples');

const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))];
function Stats(list) {
  const t = list.map((r) => r.el).sort((a, b) => a - b);
  const start = Math.min(...list.map((r) => r.ts));
  const end = Math.max(...list.map((r) => r.ts + r.el));
  const errors = list.filter((r) => !r.ok).length;
  return {
    samples: list.length, errors, errorPct: +((100 * errors) / list.length).toFixed(2),
    meanMs: +(t.reduce((a, b) => a + b, 0) / t.length).toFixed(1), p50: pct(t, 50), p90: pct(t, 90), p95: pct(t, 95), p99: pct(t, 99), maxMs: t[t.length - 1],
    throughputPerSec: +(list.length / Math.max(1, (end - start) / 1000)).toFixed(2),
  };
}

const byLabel = {};
for (const r of rows) (byLabel[r.label] ??= []).push(r);
const labels = Object.fromEntries(Object.entries(byLabel).map(([k, v]) => [k, Stats(v)]));
const codes = {};
for (const r of rows.filter((x) => !x.ok)) { const key = `${r.label} -> ${r.code}`; codes[key] = (codes[key] ?? 0) + 1; }

const t0 = Math.min(...rows.map((r) => r.ts));
const buckets = {};
for (const r of rows) (buckets[Math.floor((r.ts - t0) / 1000 / bucketSec)] ??= []).push(r);
const timeline = Object.entries(buckets).sort((a, b) => a[0] - b[0]).map(([b, list]) => {
  const t = list.map((r) => r.el).sort((x, y) => x - y);
  return { tSec: Number(b) * bucketSec, activeUsers: Math.max(...list.map((r) => r.threads)), samples: list.length, rps: +(list.length / bucketSec).toFixed(1), p95: pct(t, 95), errPct: +((100 * list.filter((r) => !r.ok).length) / list.length).toFixed(2) };
});

let mem = null;
if (memFile) {
  const m = readFileSync(memFile, 'utf8').split(/\r?\n/).filter(Boolean).slice(1).map((l) => l.split(',')).map((c) => ({ t: Number(c[1]), ws: Number(c[3]), pv: Number(c[4]), cpu: Number(c[5]), core: Number(c[6]) }));
  if (m.length > 1) {
    const n = m.length;
    const mx = m.reduce((a, r) => a + r.t, 0) / n;
    const my = m.reduce((a, r) => a + r.ws, 0) / n;
    const slope = m.reduce((a, r) => a + (r.t - mx) * (r.ws - my), 0) / m.reduce((a, r) => a + (r.t - mx) ** 2, 0); // MB per sec
    const half = Math.floor(n / 2);
    const avg = (arr, k) => arr.reduce((a, r) => a + r[k], 0) / arr.length;
    mem = {
      samples: n, startWsMB: m[0].ws, endWsMB: m[n - 1].ws, peakWsMB: Math.max(...m.map((r) => r.ws)), peakPrivateMB: Math.max(...m.map((r) => r.pv)),
      avgWsFirstHalfMB: +avg(m.slice(0, half), 'ws').toFixed(1), avgWsSecondHalfMB: +avg(m.slice(half), 'ws').toFixed(1), slopeMBperMin: +(slope * 60).toFixed(3),
      avgCpuPctMachine: +avg(m, 'cpu').toFixed(1), peakCpuPctMachine: Math.max(...m.map((r) => r.cpu)), avgCpuPctOneCore: +avg(m, 'core').toFixed(1), peakCpuPctOneCore: Math.max(...m.map((r) => r.core)),
    };
  }
}

const summary = { file, overall: Stats(rows), labels, errorCodes: codes, timeline, memory: mem };
writeFileSync(outBase + '.json', JSON.stringify(summary, null, 2));

const row = (k, s) => `| ${k} | ${s.samples} | ${s.errorPct}% | ${s.meanMs} | ${s.p50} | ${s.p95} | ${s.p99} | ${s.maxMs} | ${s.throughputPerSec} |`;
let md = `## ${file}\n\n| Label | Samples | Err % | Mean ms | p50 | p95 | p99 | Max | req/s |\n|---|---|---|---|---|---|---|---|---|\n`;
md += row('**OVERALL**', summary.overall) + '\n' + Object.entries(labels).map(([k, s]) => row(k, s)).join('\n') + '\n';
if (Object.keys(codes).length) md += `\nErrors: ${Object.entries(codes).map(([k, v]) => `${k} x${v}`).join('; ')}\n`;
if (mem) md += `\nProcess: WS start ${mem.startWsMB} MB, end ${mem.endWsMB} MB, peak ${mem.peakWsMB} MB (private peak ${mem.peakPrivateMB}); trend ${mem.slopeMBperMin} MB/min (1st half avg ${mem.avgWsFirstHalfMB}, 2nd half ${mem.avgWsSecondHalfMB}); CPU avg ${mem.avgCpuPctOneCore}% of one core (peak ${mem.peakCpuPctOneCore}%), ${mem.avgCpuPctMachine}% of machine.\n`;
md += `\n| t (s) | users | samples | req/s | p95 ms | err % |\n|---|---|---|---|---|---|\n` + timeline.map((b) => `| ${b.tSec} | ${b.activeUsers} | ${b.samples} | ${b.rps} | ${b.p95} | ${b.errPct} |`).join('\n') + '\n';
writeFileSync(outBase + '.md', md);
console.log(md.split('\n').slice(0, 4 + Object.keys(labels).length + 2).join('\n'));
if (mem) console.log(JSON.stringify(mem));
