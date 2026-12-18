// The test's workloads: the cube and the MLP of experiments/isa-check, set up the same way.
// An engine needs mem, begin(program, args, threads, blocksize) and run(limit).
import { assemble, bitsOf } from '../isa-check/isa.mjs';
import { decodeProgram } from './engine.js';
export const KERNELS = ['vertex', 'triangle', 'raster', 'mlp_gradient', 'mlp_update', 'mlp_infer'];
const f = Math.fround, CORNERS = [...Array(8)].flatMap((_, i) => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
const INDICES = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]].flatMap(([a, b, c, d]) => [a, b, c, a, c, d]);
const COLORS = [230, 80, 60, 240, 180, 50, 80, 180, 90, 60, 140, 220, 150, 90, 200, 240, 240, 240];
export const CUBE = { corners: 0, indices: 64, colors: 128, screen: 256, tris: 512, image: 1024 };
export const MLP = { weights: 0, samples: 256, table: 1024, records: 2048, work: 8192, image: 32768 };

export function workloads(sources, blocksize) {
  const K = {}; for (const n of KERNELS) { const k = assemble(sources[n], n); K[n] = { ...k, program: decodeProgram(k.words) }; }
  const launch = (e, name, args, threads) => {
    const k = K[name]; e.begin(k.program, Int32Array.from(k.args, (a) => (args[a].float !== undefined ? bitsOf(f(args[a].float)) : args[a])), threads, blocksize);
    if (!e.run(50e6)) throw new Error(`${name}: cycle limit`);
  };
  const fl = (float) => ({ float }), W = 32;
  return {
    K, launch,
    cubeSetup(e) { CORNERS.forEach((v, i) => (e.mem[CUBE.corners + i] = bitsOf(v))); INDICES.forEach((v, i) => (e.mem[CUBE.indices + i] = v)); COLORS.forEach((v, i) => (e.mem[CUBE.colors + i] = bitsOf(v))); },
    cubeFrame(e, ay, ax = 0.5) {
      launch(e, 'vertex', { corners: CUBE.corners, out: CUBE.screen, angle_y: fl(ay), angle_x: fl(ax), distance: fl(4), scale: fl(W * 1.2), center: fl(W / 2) }, 8);
      launch(e, 'triangle', { indices: CUBE.indices, corners: CUBE.screen, out: CUBE.tris, colors: CUBE.colors, cull: 1, light_x: fl(f(-0.4)), light_y: fl(f(0.6)), light_z: fl(f(-0.693)) }, 12);
      launch(e, 'raster', { triangles: CUBE.tris, count: 12, width: W, image: CUBE.image, background: 0x101820 }, W * W);
    },
    mlpSetup(e) {
      let seed = 7; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) / 2 ** 24; }, S = [2, 8, 8, 2], mem = e.mem;
      let p = 0; for (let i = 0; i < 64; i++) { const t = Math.PI * rnd(), k = i & 1, n = () => (rnd() - 0.5) * 0.15; for (const v of [k ? 0.5 - Math.cos(t) * 0.6 - 0.2 : Math.cos(t) * 0.6 - 0.3, k ? 0.2 - Math.sin(t) * 0.6 : Math.sin(t) * 0.6 - 0.2]) mem[MLP.samples + p++] = bitsOf(f(v + n())); mem[MLP.samples + p++] = bitsOf(k ? -1 : 1); mem[MLP.samples + p++] = bitsOf(k ? 1 : -1); }
      p = 0; const VAL = [1, 3, 11, 19], ERR = [0, 21, 29, 37];
      for (let l = 0; l < 3; l++) for (let j = 0; j < S[l + 1]; j++) for (let i = -1; i < S[l]; i++, p++) { mem[MLP.weights + p] = i < 0 ? 0 : bitsOf(f((rnd() * 2 - 1) * Math.sqrt(3 / S[l]))); mem[MLP.table + 2 * p] = i < 0 ? 0 : VAL[l] + i; mem[MLP.table + 2 * p + 1] = ERR[l + 1] + j; }
    },
    trainStep(e) {
      launch(e, 'mlp_gradient', { weights: MLP.weights, samples: MLP.samples, records: MLP.records }, 64);
      launch(e, 'mlp_update', { weights: MLP.weights, table: MLP.table, records: MLP.records, batch: 64, rate: fl(f(0.1 / 64)) }, 114);
    },
    infer(e) { launch(e, 'mlp_infer', { weights: MLP.weights, work: MLP.work, width: 32, image: MLP.image, start: fl(-1.2), step: fl(2.4 / 31) }, 1024); },
  };
}
export const hash = (a) => { let h = 0x811c9dc5; for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a[i], 0x01000193); return h >>> 0; };
