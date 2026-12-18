// The three engines must agree with each other cycle by cycle, and with the prototype of
// experiments/isa-check on every result. `node experiments/perf-test/check.mjs`
import { readFileSync } from 'node:fs';
import { createEngine, PRESETS } from './engine.js';
import { createWasmEngine } from './engine-wasm.js';
import { workloads, KERNELS, hash } from './workloads.js';
import { launch } from '../isa-check/isa.mjs';
const here = new URL('.', import.meta.url), sources = Object.fromEntries(KERNELS.map((n) => [n, readFileSync(new URL(`../isa-check/kernels/${n}.asm`, here), 'utf8')]));
const wasm = ['engine.wasm', 'engine-simd.wasm'].map((n) => readFileSync(new URL(n, here)));
let failed = 0; const ok = (c, m) => { console.log((c ? 'ok    ' : 'FAIL  ') + m); if (!c) failed++; };
for (const [name, cfg] of Object.entries(PRESETS)) {
  const w = workloads(sources, cfg.blocksize), mem = new Int32Array(65536), count = { instr: 0 };
  const proto = { mem, begin(p, args, threads, blocksize) { const k = Object.values(w.K).find((x) => x.program === p); count.instr += launch(mem, k, Object.fromEntries(k.args.map((n, i) => [n, args[i]])), threads, { blocksize, lanes: cfg.lanes }).threadInstrs; }, run: () => 1 };
  const make = async () => [createEngine(cfg), ...(await Promise.all(wasm.map((b) => createWasmEngine(b, cfg))))];
  for (const [what, setup, step, n] of [['cube', w.cubeSetup, (e, i) => w.cubeFrame(e, i * 0.7), 9], ['MLP training', w.mlpSetup, (e) => w.trainStep(e), 20], ['MLP inference', w.mlpSetup, (e) => w.infer(e), 1]]) {
    const E = await make(); mem.fill(0); count.instr = 0; for (const e of [proto, ...E]) setup(e); let results = 0, timing = 0;
    for (let i = 0; i < n; i++) {
      for (const e of [proto, ...E]) step(e, i);
      results += E.every((e) => hash(e.mem) === hash(mem) && e.totals[1] === count.instr) ? 1 : 0;
      const c = E[0].cycle; timing += E.every((e) => e.cycle === c && hash(e.totals) === hash(E[0].totals) && hash(e.why.subarray(0, c * cfg.cores)) === hash(E[0].why.subarray(0, c * cfg.cores)) && hash(e.depth.subarray(0, c * cfg.channels)) === hash(E[0].depth.subarray(0, c * cfg.channels))) ? 1 : 0;
    }
    ok(results === n && timing === n, `${name}, ${what}: results ${results}/${n}, every cycle's core states and queue depths ${timing}/${n}; ${Math.round(E[0].cycle / n).toLocaleString('en')} cycles each`);
  }
}
{ // snapshot and replay (D16): going back and running again gives the same machine
  const cfg = PRESETS.Standard, w = workloads(sources, 32), e = createEngine(cfg); w.cubeSetup(e); w.cubeFrame(e, 0.3);
  const s = e.snapshot(); w.cubeFrame(e, 0.6); const a = [e.cycle, hash(e.mem), hash(e.regs)].join(); e.restore(s); e.record(new Int32Array(4e6)); w.cubeFrame(e, 0.6);
  ok(a === [e.cycle, hash(e.mem), hash(e.regs)].join(), `replay from a snapshot, with the event log on: identical; ${(e.recorded / 4).toLocaleString('en')} events`); }
process.exit(failed ? 1 : 0);
