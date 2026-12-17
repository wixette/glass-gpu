// Records the data the page mockups replay, with the engine of ../coalescing. `node experiments/ui-pages/record.mjs`
// - one cube frame, cycle by cycle, on three machines: Standard, Standard with one warp per core, and Big;
// - 60 whole frames of the turning cube on Standard (pictures and cycle counts only).
import { readFileSync, writeFileSync } from 'node:fs';
import { createEngine, PRESETS, OPS } from '../coalescing/engine.js';
import { workloads, KERNELS, CUBE } from '../perf-test/workloads.js';
const here = new URL('.', import.meta.url), sources = Object.fromEntries(KERNELS.map((n) => [n, readFileSync(new URL(`../isa-check/kernels/${n}.asm`, here), 'utf8')]));
const LD = OPS.indexOf('LD'), ST = OPS.indexOf('ST'), ISSUED = 1, READY = 2, MEMORY = 3, RESULT = 4, FULL = 5, BRANCH = 6, ANGLE = 0.6; // state 0: empty
const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const nibbles = (a) => Uint8Array.from({ length: Math.ceil(a.length / 2) }, (_, i) => a[2 * i] | ((a[2 * i + 1] ?? 0) << 4));

function record(name, cfg) {
  const { cores, warps, lanes, channels } = cfg, W = cores * warps, e = createEngine(cfg), w = workloads(sources, cfg.blocksize), ring = e.why.length / cores;
  const states = [], queues = [], pcs = [], masks = [], placed = [], launches = [], pixelCycle = new Int32Array(1024).fill(-1), pixelSlot = new Uint8Array(1024), first = new Int32Array(W).fill(-1);
  w.cubeSetup(e); const log = new Int32Array(4e6); e.record(log); let read = 0, program, current;
  w.cubeFrame({
    mem: e.mem,
    begin(p, args, threads, size) { program = p; current = { name: Object.keys(w.K).find((k) => w.K[k].program === p), start: e.cycle }; launches.push(current); first.fill(-1); e.begin(p, args, threads, size); },
    run() {
      for (;;) {
        const c = e.cycle, done = e.run(1), s = e.snapshot(), [, , index, busy, live, next, , wake, , , , ready, loads] = s.state, at = states.length, issued = new Map();
        for (; read < e.recorded; read += 4) issued.set(log[read + 1] >> 16, [log[read + 1] & 0xffff, log[read + 2]]);
        for (let i = 0; i < W; i++) {
          const t0 = i * lanes; if (busy[i] && first[i] !== index[t0]) { first[i] = index[t0]; placed.push(c, i, index[t0]); }
          if (issued.has(i)) { const [pc, mask] = issued.get(i); states.push(ISSUED); pcs.push(pc); masks.push(mask); continue; }
          if (!busy[i]) { states.push(0); continue; } if (live[i] === 0) { states.push(MEMORY); continue; } if (wake[i] > c) { states.push(BRANCH); continue; }
          const p = next[i] * 8, rs = i * 32, need = [program[p + 1], program[p + 3], program[p + 4], program[p + 7]];
          states.push(need.some((r) => loads[rs + r]) ? MEMORY : need.some((r) => ready[rs + r] > c) ? RESULT : READY);
        }
        for (let k = 0; k < cores; k++) if (e.why[(c % ring) * cores + k] === 4) for (let i = k * warps; i < (k + 1) * warps; i++) if (states[at + i] === READY && [LD, ST].includes(program[next[i] * 8])) states[at + i] = FULL;
        for (let m = 0; m < channels; m++) queues.push(e.depth[(c % ring) * channels + m]);
        if (current.name === 'raster') for (let i = 0; i < 1024; i++) if (pixelCycle[i] < 0 && s.mem[CUBE.image + i]) { pixelCycle[i] = c; pixelSlot[i] = first.findIndex((f) => f === i - (i % lanes)); }
        if (done) { current.end = e.cycle; return 1; }
      }
    },
  }, ANGLE);
  const issues = states.filter((v) => v === ISSUED).length; // the recording must agree with the engine's own totals
  if (issues !== e.totals[0] || pixelCycle.some((c) => c < 0) || pixelSlot.some((s) => s >= W) || Math.max(...queues.slice(0, 1e5)) > 255 || Math.max(...pcs.slice(0, 1e5)) > 255) throw new Error(`${name}: the recording is wrong`);
  console.log(`${name}: ${e.cycle} cycles, ${issues} instructions, ${launches.map((l) => `${l.name} ${l.start}-${l.end}`).join(', ')}`);
  return { cores, warps, lanes, channels, end: e.cycle, launches, states: b64(nibbles(states)), queues: b64(Uint8Array.from(queues)), pcs: b64(Uint8Array.from(pcs)), masks: b64(lanes > 8 ? Int32Array.from(masks) : Uint8Array.from(masks)), placed: b64(Int32Array.from(placed)), pixelCycle: b64(pixelCycle), pixelSlot: b64(pixelSlot), image: e.mem.slice(CUBE.image, CUBE.image + 1024) };
}

const std = { ...PRESETS.Standard, merge: 8, qcap: 16 };
const runs = { std: record('std', std), one: record('one', { ...std, warps: 1, blocksize: 8 }), big: record('big', { ...PRESETS.Big, channels: 32, merge: 8, qcap: 32 }) };
const same = runs.std.image; for (const r of Object.values(runs)) { if (r.image.some((v, i) => v !== same[i])) throw new Error('the three machines drew different pictures'); delete r.image; }

const e = createEngine(std), w = workloads(sources, std.blocksize), colors = [], spin = new Uint8Array(60 * 1024), cycles = [], spans = []; w.cubeSetup(e);
for (let i = 0; i < 60; i++) { const c = e.cycle, at = []; w.cubeFrame({ mem: e.mem, begin: (...a) => (at.push(e.cycle - c), e.begin(...a)), run: (n) => e.run(n) }, ANGLE + (i * Math.PI) / 30); spans.push(at); cycles.push(e.cycle - c); for (let p = 0; p < 1024; p++) { const v = e.mem[CUBE.image + p]; let k = colors.indexOf(v); if (k < 0) k = colors.push(v) - 1; spin[i * 1024 + p] = k; } }
if (colors.length > 255 || cycles[0] !== runs.std.end) throw new Error('the turning cube is wrong');
const source = Object.fromEntries(runs.std.launches.map((l) => [l.name, w.K[l.name].source.map((t) => t.replace(/;.*/, '').replace(/\s+/g, ' ').trim())]));
writeFileSync(new URL('data.js', here), `// Written by record.mjs.\nwindow.DATA = ${JSON.stringify({ runs, source, colors, cycles, spans, spin: b64(spin) })};\n`);
console.log(`60 frames: ${Math.min(...cycles)} to ${Math.max(...cycles)} cycles, ${colors.length} colors`);
