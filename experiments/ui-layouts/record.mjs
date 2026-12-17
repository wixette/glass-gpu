// Records one real cube frame for the layout mockups, cycle by cycle, with the engine of
// ../coalescing (Standard, lines of 8 words, queues of 16). `node experiments/ui-layouts/record.mjs`
import { readFileSync, writeFileSync } from 'node:fs';
import { createEngine, PRESETS, OPS } from '../coalescing/engine.js';
import { workloads, KERNELS, CUBE } from '../perf-test/workloads.js';
const here = new URL('.', import.meta.url), sources = Object.fromEntries(KERNELS.map((n) => [n, readFileSync(new URL(`../isa-check/kernels/${n}.asm`, here), 'utf8')]));
const cfg = { ...PRESETS.Standard, merge: 8, qcap: 16 }, W = cfg.cores * cfg.warps, e = createEngine(cfg), w = workloads(sources, cfg.blocksize);
const LD = OPS.indexOf('LD'), ST = OPS.indexOf('ST'), ISSUED = 1, READY = 2, MEMORY = 3, RESULT = 4, FULL = 5, BRANCH = 6; // 0: empty
const states = [], queues = [], issues = [], placed = [], launches = [], pixelCycle = new Int32Array(1024).fill(-1), pixelSlot = new Uint8Array(1024), first = new Int32Array(W).fill(-1);
w.cubeSetup(e); const log = new Int32Array(4e6); e.record(log); let read = 0, program, current;
const stepped = {
  mem: e.mem,
  begin(p, args, threads, size) { program = p; current = { name: Object.keys(w.K).find((k) => w.K[k].program === p), start: e.cycle, threads }; launches.push(current); first.fill(-1); e.begin(p, args, threads, size); },
  run() {
    for (;;) {
      const c = e.cycle, done = e.run(1), s = e.snapshot(), [, , index, busy, live, next, , wake, , , , ready, loads] = s.state, row = new Uint8Array(W), issued = new Map();
      for (; read < e.recorded; read += 4) issued.set(log[read + 1] >> 16, [log[read + 1] & 0xffff, log[read + 2]]);
      for (let i = 0; i < W; i++) {
        const t0 = i * cfg.lanes; if (busy[i] && first[i] !== index[t0]) { first[i] = index[t0]; placed.push(c, i, index[t0]); }
        if (issued.has(i)) { const [pc, mask] = issued.get(i); row[i] = ISSUED; issues.push(c, (i << 16) | pc, mask); continue; }
        if (!busy[i]) continue; if (live[i] === 0) { row[i] = MEMORY; continue; } if (wake[i] > c) { row[i] = BRANCH; continue; }
        const p = next[i] * 8, rs = i * 32, need = [program[p + 1], program[p + 3], program[p + 4], program[p + 7]];
        row[i] = need.some((r) => loads[rs + r]) ? MEMORY : need.some((r) => ready[rs + r] > c) ? RESULT : READY;
      }
      for (let k = 0; k < cfg.cores; k++) if (e.why[c * cfg.cores + k] === 4) for (let i = k * cfg.warps; i < (k + 1) * cfg.warps; i++) if (row[i] === READY && [LD, ST].includes(program[next[i] * 8])) row[i] = FULL;
      states.push(row); queues.push(Uint8Array.from({ length: cfg.channels }, (_, m) => e.depth[c * cfg.channels + m]));
      if (current.name === 'raster') for (let i = 0; i < 1024; i++) if (pixelCycle[i] < 0 && s.mem[CUBE.image + i]) { pixelCycle[i] = c; pixelSlot[i] = first.findIndex((f) => f === (i & ~7)); }
      if (done) { current.end = e.cycle; return 1; }
    }
  },
};
w.cubeFrame(stepped, 0.6);
const b64 = (a) => Buffer.from(a.buffer ?? a, a.byteOffset ?? 0, a.byteLength).toString('base64'), flat = (rows) => Uint8Array.from(rows.flatMap((r) => [...r]));
// checks: the recording agrees with the engine's own totals
const count = (k) => states.reduce((n, r) => n + r.filter((v) => v === k).length, 0);
if (count(ISSUED) !== e.totals[0] || [...pixelCycle].some((c) => c < 0) || pixelSlot.some((s) => s > 15)) throw new Error('recording is wrong');
const data = { cycles: e.cycle, launches, states: b64(flat(states)), queues: b64(flat(queues)), issues: b64(Int32Array.from(issues)), placed: b64(Int32Array.from(placed)), pixelCycle: b64(pixelCycle), pixelSlot: b64(pixelSlot), image: b64(e.mem.slice(CUBE.image, CUBE.image + 1024)), source: Object.fromEntries(launches.map((l) => [l.name, w.K[l.name].source.map((t) => t.replace(/\s+/g, ' '))])) };
writeFileSync(new URL('data.js', here), `// Written by record.mjs: one cube frame, cycle by cycle.\nwindow.DATA = ${JSON.stringify(data)};\n`);
console.log(`${e.cycle} cycles, ${e.totals[0]} instructions issued, ${launches.map((l) => `${l.name} ${l.start}-${l.end}`).join(', ')}; states: ${[0, 1, 2, 3, 4, 5, 6].map(count).join(' ')}`);
