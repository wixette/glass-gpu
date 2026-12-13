// The timings. Runs anywhere: in a Web Worker, in Node, in Safari's jsc shell.
import { createEngine, PRESETS } from './engine.js';
import { createWasmEngine } from './engine-wasm.js';
import { workloads } from './workloads.js';
const median = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1], at95 = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length * 0.95)];
/** sources: the kernels' texts; wasm: {name: bytes}; now: a clock in ms. Returns plain data. */
export async function bench({ sources, wasm, now, presets = Object.keys(PRESETS), steps = 200, frames = 60 }) {
  const rows = [];
  for (const name of presets) {
    const cfg = PRESETS[name], w = workloads(sources, cfg.blocksize);
    for (const kind of ['js', ...Object.keys(wasm)]) {
      const make = () => (kind === 'js' ? createEngine(cfg) : createWasmEngine(wasm[kind], cfg)), time = (fn) => { const t = now(); fn(); return now() - t; };
      let e = await make(); w.cubeSetup(e); const first = time(() => w.cubeFrame(e, 0)), t = [];
      for (let i = 1; i <= frames + 10; i++) { const d = time(() => w.cubeFrame(e, i * 0.06)); if (i > 10) t.push(d); }
      e = await make(); w.mlpSetup(e); const train = time(() => { for (let i = 0; i < steps; i++) w.trainStep(e); }), cycles = e.cycle, instr = e.totals[1], infer = []; for (let i = 0; i < 9; i++) infer.push(time(() => w.infer(e)));
      const row = { preset: name, engine: kind, firstFrame: first, frame: median(t), frame95: at95(t), train: train * (200 / steps), infer: median(infer), mcycles: cycles / train / 1e3, minstr: instr / train / 1e3 };
      if (kind === 'js') { // what the debugger needs (D16)
        e = createEngine(cfg); w.cubeSetup(e); for (let i = 0; i < 20; i++) w.cubeFrame(e, i); const snap = [], back = [], log = new Int32Array(8e6), logged = []; let s;
        for (let i = 0; i < 25; i++) { snap.push(time(() => { s = e.snapshot(); })); back.push(time(() => e.restore(s))); }
        for (let i = 0; i < 25; i++) { e.record(log); logged.push(time(() => w.cubeFrame(e, i * 0.06))); }
        row.snapshot = median(snap); row.restore = median(back); row.loggedFrame = median(logged); row.eventMB = (e.recorded * 4) / 1e6;
        row.snapshotMB = (s.mem.byteLength + s.state.reduce((n, a) => n + a.byteLength, 0)) / 1e6;
      }
      rows.push(row);
    }
  }
  return rows;
}
