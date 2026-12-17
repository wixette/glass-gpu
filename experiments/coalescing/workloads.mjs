// C21: the workloads' cycles with each way of merging requests, and queue sizes. `node experiments/coalescing/workloads.mjs`
import { readFileSync } from 'node:fs'; const D = new URL('../', import.meta.url).pathname;
const old = await import(D + 'perf-test/engine.js'), M = await import('./engine.js'), { workloads, KERNELS, hash } = await import(D + 'perf-test/workloads.js');
const src = Object.fromEntries(KERNELS.map((n) => [n, readFileSync(D + `isa-check/kernels/${n}.asm`, 'utf8')])), rows = [];
const run = (E, c, w) => { const out = {}; for (const [k, set, go, n] of [['cube', w.cubeSetup, (e, i) => w.cubeFrame(e, i * 0.7), 6], ['train', w.mlpSetup, (e) => w.trainStep(e), 3], ['infer', w.mlpSetup, (e) => w.infer(e), 1]]) {
  const e = E.createEngine(c); set(e); for (let i = 0; i < n; i++) go(e, i); const t = [0, 1, 2, 3, 4, 5].map((x) => { let s = 0; for (let j = 0; j < c.cores; j++) s += e.totals[16 + j * 8 + x]; return s; }), a = t.reduce((x, y) => x + y);
  out[k] = { cycles: Math.round(e.cycle / n), issued: Math.round(100 * t[0] / a), mem: Math.round(100 * t[2] / a), full: Math.round(100 * t[4] / a), tx: Math.round(e.totals[4] / n), h: hash(e.mem) }; } return out; };
// the old engine, as a check that 'none' is the same machine
{ const c = { ...M.PRESETS.Standard }, w = workloads(src, 32), a = run(old, c, w), b = run(M, { ...c, merge: 'none', qcap: 64 }, w); console.log('merge none, queue 64 equals the old engine:', ['cube', 'train', 'infer'].every((k) => a[k].cycles === b[k].cycles && a[k].h === b[k].h)); }
for (const p of ['Tiny', 'Standard', 'Big']) for (const merge of ['none', 'word', 4, 8]) for (const qcap of merge === 8 ? [8, 16, 32, 64] : [64]) {
  const c = { ...M.PRESETS[p], channels: p === 'Big' ? 32 : 4, merge, qcap }, w = workloads(src, c.blocksize), o = run(M, c, w); rows.push({ preset: p, merge: String(merge), queue: qcap, ...Object.fromEntries(['cube', 'train', 'infer'].map((k) => [k, `${o[k].cycles} (${o[k].issued}/${o[k].mem}/${o[k].full})`])), same: ['cube', 'train', 'infer'].map((k) => o[k].h).join() }); }
const ref = Object.fromEntries(rows.filter((r) => r.merge === 'none').map((r) => [r.preset, r.same]));
console.table(rows.map((r) => ({ ...r, same: r.same === ref[r.preset] })));
