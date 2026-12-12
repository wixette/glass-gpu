// Runs the draft ISA on the MVP's kernels and compares every result, bit for bit, with
// plain JavaScript that does the same float32 arithmetic. `node design/isa-check/check.mjs`
import { readFileSync, readdirSync } from 'node:fs';
import { ISA, assemble, disassemble, launch, bitsOf, floatOf, sin32, cos32 } from './isa.mjs';
const f = Math.fround, here = new URL('.', import.meta.url), K = {};
for (const n of readdirSync(new URL('kernels/', here))) K[n.slice(0, -4)] = assemble(readFileSync(new URL('kernels/' + n, here), 'utf8'), n);
let failed = 0; const ok = (c, m) => { console.log((c ? 'ok    ' : 'FAIL  ') + m); if (!c) failed++; };
const same = (mem, at, want) => want.every((v, i) => mem[at + i] === v);
const total = {}, report = [];
const go = (name, mem, args, n, opt) => { const s = launch(mem, K[name], args, n, opt); for (const k in s.used) total[k] = (total[k] ?? 0) + s.used[k]; return s; };
const row = (name, n, s) => report.push({ kernel: name, threads: n, 'program size': K[name].words.length, 'per thread': Math.round(s.threadInstrs / n), 'thread instr.': s.threadInstrs, 'warp issues': s.issues, 'lanes busy %': Math.round(100 * s.threadInstrs / s.issues / 8), 'loads+stores': s.loads + s.stores, 'top register': s.regs });

// ---- encoding: disassemble, assemble again, get the same words ----
for (const k of Object.values(K)) {
  const text = [...k.words].map((w, i) => `L${i}: ${disassemble(w)}`).join('\n');
  ok(assemble(text).words.every((w, i) => w === k.words[i]), `${k.name}: ${k.words.length} words survive disassembly and reassembly`);
}
// ---- every instruction, against values written by hand (floats as bits) ----
const NaNb = 0x7fc00000, INF = 0x7f800000, ONE = 0x3f800000, NEG0 = 0x80000000, MIN = 0x80000000, VECTORS = `
ADD 0x7fffffff 1 = 0x80000000 | SUB 0 1 = 0xffffffff | MUL 0x10001 0x10001 = 0x20001 | MUL 0xffffffff 5 = 0xfffffffb
DIV 0xfffffff9 2 = 0xfffffffd | REM 0xfffffff9 2 = 0xffffffff | DIV 7 0 = 0xffffffff | REM 7 0 = 7 | DIV MIN 0xffffffff = MIN | REM MIN 0xffffffff = 0
AND 12 10 = 8 | OR 12 10 = 14 | XOR 12 10 = 6 | SHL 1 33 = 2 | SHR MIN 31 = 1 | SRA MIN 31 = 0xffffffff
SLT 0xffffffff 0 = 1 | SLT 3 3 = 0 | SEQ 3 3 = 1 | SEQ 3 4 = 0
FADD ONE 0x33800000 = ONE | FADD ONE 0x34000000 = 0x3f800001 | FADD INF 0xff800000 = NaNb | FSUB ONE ONE = 0 | FMUL 0x40400000 0x3f000000 = 0x3fc00000 | FMUL 1 ONE = 1
FMAD 0x3f800001 0x3f800001 0xbf800002 = 0 | FMAD 0x40000000 0x40400000 ONE = 0x40e00000
FMIN NaNb ONE = ONE | FMIN NEG0 0 = NEG0 | FMAX NEG0 0 = 0 | FMAX 0xffffffff 0x7f800001 = NaNb
FSLT NEG0 0 = 0 | FSLT NaNb ONE = 0 | FSLE ONE ONE = 1 | FSLE NaNb NaNb = 0 | FSEQ NEG0 0 = 1 | FSEQ NaNb NaNb = 0
I2F 0x1000001 = 0x4b800000 | I2F 0xffffffff = 0xbf800000 | F2I 0xbff33333 = 0xffffffff | F2I NaNb = 0 | F2I 0x4f800000 = 0x7fffffff | F2I 0xcf800000 = MIN
RCP 0x40400000 = 0x3eaaaaab | RCP NEG0 = 0xff800000 | SQRT 0x40000000 = 0x3fb504f3 | SQRT 0xbf800000 = NaNb | RSQRT 0x40800000 = 0x3f000000 | RSQRT 0 = INF
SIN 0 = 0 | SIN ONE = 0x3f576aa5 | COS 0 = ONE | COS ONE = 0x3f0a5140 | SIN 0x460ca000 = NaNb | COS INF = NaNb
SEL 2 5 6 = 5 | SEL 0 5 6 = 6 | ADDI 1 -2 = 0xffffffff | ORI 0xffff0000 0x8000 = 0xffff8000 | LUI 0 0x8000 = MIN`;
{ const names = { NaNb, INF, ONE, NEG0, MIN }, num = (t) => (names[t] ?? Number(t)) | 0, seen = new Set(), wrong = [], all = VECTORS.split(/[|\n]/).map((t) => t.trim()).filter(Boolean);
  for (const t of all) { const [name, ...x] = t.split(/\s+/), want = num(x.pop()); x.pop(); seen.add(name); const got = ISA[name].run(...x.map(num)) | 0; if (got !== want) wrong.push(`${t}, got 0x${(got >>> 0).toString(16)}`); }
  const missing = Object.keys(ISA).filter((n) => ISA[n].run && !seen.has(n));
  ok(!wrong.length && !missing.length, `${all.length} hand-written results, every computing instruction covered ${wrong.join('; ')} ${missing.join(' ')}`); }
// ---- the specification's tables list exactly these instructions, with these codes ----
{ const doc = readFileSync(new URL('../../docs/isa.md', here), 'utf8'), rows = {};
  for (const m of doc.matchAll(/^\| `([A-Z0-9]+)[^`]*` \| (\d+)(?:\.(\d+))? \|/gm)) rows[m[1]] = m[2] + (m[3] === undefined ? '' : '.' + m[3]);
  const code = Object.fromEntries(Object.entries(ISA).map(([n, d]) => [n, d.fn === undefined ? `${d.op}` : `${d.op}.${d.fn}`])), bad = [...new Set([...Object.keys(rows), ...Object.keys(code)])].filter((n) => rows[n] !== code[n]);
  ok(!bad.length, `docs/isa.md: ${Object.keys(rows).length} instructions, codes as in the prototype ${bad.join(' ')}`); }
// ---- special functions ----
let ms = 0, mc = 0; for (let i = -200000; i <= 200000; i++) { const x = f(i * 5e-5); ms = Math.max(ms, Math.abs(sin32(x) - Math.sin(x))); mc = Math.max(mc, Math.abs(cos32(x) - Math.cos(x))); }
let mb = 0; for (let i = -100000; i <= 100000; i++) { const x = f(i * 0.08192); mb = Math.max(mb, Math.abs(sin32(x) - Math.sin(x)), Math.abs(cos32(x) - Math.cos(x))); }
ok(ms < 1.5e-7 && mc < 1.5e-7, `SIN, COS: largest error ${ms.toExponential(2)}, ${mc.toExponential(2)} for |x| <= 10`); ok(mb < 2e-6, `SIN, COS: largest error ${mb.toExponential(2)} for |x| <= 8192`);

// ---- the cube ----
const CORNERS = [...Array(8)].flatMap((_, i) => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
const FACES = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]];
const INDICES = FACES.flatMap(([a, b, c, d]) => [a, b, c, a, c, d]);
const COLORS = [[230, 80, 60], [240, 180, 50], [80, 180, 90], [60, 140, 220], [150, 90, 200], [240, 240, 240]].flat();
const at = { corners: 0, indices: 64, colors: 128, screen: 256, tris: 512, image: 1024 }, L = [-0.4, 0.6, -0.693].map(f);
function refCube(W, ay, ax, cull) { // written from the geometry, not from the kernels
  const [sy, cy, sx, cx] = [sin32(f(ay)), cos32(f(ay)), sin32(f(ax)), cos32(f(ax))], scale = f(W * 1.2), mid = f(W / 2);
  const V = [...Array(8)].map((_, i) => { const [x, y, z] = CORNERS.slice(i * 3, i * 3 + 3);
    const x1 = f(f(z * sy) + f(x * cy)), z1 = f(f(z * cy) - f(x * sy)), y1 = f(f(y * cx) - f(z1 * sx)), z2 = f(f(f(z1 * cx) + f(y * sx)) + 4), w = f(1 / z2), k = f(w * scale);
    return { x: f(f(x1 * k) + mid), y: f(mid - f(y1 * k)), w, p: [x1, y1, z2] }; });
  const dot = (a, b) => f(f(a[2] * b[2]) + f(f(a[1] * b[1]) + f(a[0] * b[0])));
  const T = [...Array(12)].map((_, t) => { const [a, b, c] = INDICES.slice(t * 3, t * 3 + 3).map((i) => V[i]);
    const u = b.p.map((v, i) => f(v - a.p[i])), v = c.p.map((q, i) => f(q - a.p[i]));
    const n = [0, 1, 2].map((i) => { const j = (i + 1) % 3, k = (i + 2) % 3; return f(f(u[j] * v[k]) - f(u[k] * v[j])); });
    if (cull && dot(n, a.p) >= 0) return null;
    const lit = f(f(Math.max(f(dot(n, L) * f(1 / Math.sqrt(dot(n, n)))), 0) * f(0.8)) + f(0.2));
    const color = COLORS.slice((t >> 1) * 3, (t >> 1) * 3 + 3).reduce((s, q) => (s << 8) | Math.trunc(f(q * lit)), 0);
    const inv = f(1 / f(f(f(b.x - a.x) * f(c.y - a.y)) - f(f(b.y - a.y) * f(c.x - a.x))));
    const plane = (p, q) => { const A = f(f(p.y - q.y) * inv), B = f(f(q.x - p.x) * inv); return [A, B, f(0 - f(f(B * p.y) + f(A * p.x)))]; };
    const E = [plane(b, c), plane(c, a), plane(a, b)];
    return { color, E, D: [0, 1, 2].map((i) => f(f(E[2][i] * c.w) + f(f(E[1][i] * b.w) + f(E[0][i] * a.w)))) }; });
  return Array.from({ length: W * W }, (_, i) => { const x = (i % W) + 0.5, y = Math.floor(i / W) + 0.5; let best = 0, color = 0x101820;
    const ev = (p) => f(f(p[1] * y) + f(f(p[0] * x) + p[2]));
    for (const t of T) if (t && t.E.every((e) => ev(e) >= 0)) { const d = ev(t.D); if (best < d) { best = d; color = t.color; } }
    return color; });
}
function cube(W, ay, ax, cull, opt) {
  const mem = new Int32Array(65536); CORNERS.forEach((v, i) => (mem[at.corners + i] = bitsOf(v))); INDICES.forEach((v, i) => (mem[at.indices + i] = v)); COLORS.forEach((v, i) => (mem[at.colors + i] = bitsOf(v)));
  const s = [go('vertex', mem, { corners: at.corners, out: at.screen, angle_y: { float: ay }, angle_x: { float: ax }, distance: { float: 4 }, scale: { float: W * 1.2 }, center: { float: W / 2 } }, 8, opt),
    go('triangle', mem, { indices: at.indices, corners: at.screen, out: at.tris, colors: at.colors, cull: +cull, light_x: { float: L[0] }, light_y: { float: L[1] }, light_z: { float: L[2] } }, 12, opt),
    go('raster', mem, { triangles: at.tris, count: 12, width: W, image: at.image, background: 0x101820 }, W * W, opt)];
  return { s, image: mem.slice(at.image, at.image + W * W) };
}
let frames = 0, good = 0; for (let a = 0; a < 6.28; a += 0.35) for (const cull of [true, false]) { frames++; const r = cube(32, a, 0.5, cull); if (refCube(32, a, 0.5, cull).every((v, i) => v === r.image[i])) good++; }
ok(good === frames, `cube: ${good} of ${frames} frames identical to the reference`);
const c32 = cube(32, 0.6, 0.5, true), same32 = cube(32, 0.6, 0.5, false);
const diff = c32.image.filter((v, i) => v !== same32.image[i]).length; ok(diff === 0, `cube: culling changes ${diff} pixels, and saves ${Math.round(100 - 100 * c32.s[2].threadInstrs / same32.s[2].threadInstrs)}% of the raster work`);
ok([{ lanes: 4, blocksize: 4 }, { lanes: 8, blocksize: 32 }, { lanes: 32, blocksize: 256 }].every((o) => cube(32, 0.6, 0.5, true, o).image.every((v, i) => v === c32.image[i])), 'cube: the same picture with 4, 8 and 32 lanes');
['vertex', 'triangle', 'raster'].forEach((n, i) => row(n, [8, 12, 1024][i], c32.s[i]));
const ch = (v) => (v === 0x101820 ? '  ' : { 0: '::', 1: '%%', 2: '##', 3: '..', 4: 'oo', 5: '@@' }[[...new Set(c32.image)].indexOf(v)] ?? '??');
for (let y = 3; y < 29; y++) console.log('      ' + [...c32.image.slice(y * 32, y * 32 + 32)].map(ch).join(''));

// ---- the MLP ----
let seed = 7; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) / 2 ** 24; };
const moons = [...Array(64)].map((_, i) => { const t = Math.PI * rnd(), k = i & 1, n = () => (rnd() - 0.5) * 0.15; return [k ? 0.5 - Math.cos(t) * 0.6 - 0.2 : Math.cos(t) * 0.6 - 0.3 + 0.0, k ? 0.2 - Math.sin(t) * 0.6 : Math.sin(t) * 0.6 - 0.2].map((v) => f(v + n())).concat(k ? [-1, 1] : [1, -1]); });
const SIZES = [2, 8, 8, 2], START = [0, 24, 96], w0 = []; for (let l = 0; l < 3; l++) for (let j = 0; j < SIZES[l + 1]; j++) { w0.push(0); for (let i = 0; i < SIZES[l]; i++) w0.push(f((rnd() * 2 - 1) * Math.sqrt(3 / SIZES[l]))); }
const forward = (w, x, r) => { const a = [x]; for (let l = 0; l < 3; l++) a.push([...Array(SIZES[l + 1])].map((_, j) => { let p = START[l] + j * (SIZES[l] + 1), s = w[p]; for (const v of a[l]) s = r(r(w[++p] * v) + s); return l < 2 ? Math.max(s, 0) : s; })); return a; };
function gradient(w, r) { const g = new Array(114).fill(0);
  const all = moons.map((s) => { const a = forward(w, s.slice(0, 2), r), e = [, , , a[3].map((v, j) => r(v - s[2 + j]))]; for (let l = 2; l > 0; l--) e[l] = a[l].map((v, i) => { let t = 0; e[l + 1].forEach((d, j) => (t = r(r(w[START[l] + j * 9 + 1 + i] * d) + t))); return v > 0 ? t : 0; }); return { a, e }; });
  for (let l = 0, p = 0; l < 3; l++) for (let j = 0; j < SIZES[l + 1]; j++) for (let i = -1; i < SIZES[l]; i++, p++) for (const { a, e } of all) g[p] = r(r((i < 0 ? 1 : a[l][i]) * e[l + 1][j]) + g[p]);
  return g; }
const loss = (w, r = (v) => v) => moons.reduce((t, s) => t + forward(w, s.slice(0, 2), r)[3].reduce((q, v, j) => q + (v - s[2 + j]) ** 2 / 2, 0), 0);
{ const g = gradient(w0, (v) => v); let worst = 0; for (let i = 0; i < 114; i++) { const h = 1e-6, up = w0.slice(), dn = w0.slice(); up[i] += h; dn[i] -= h; worst = Math.max(worst, Math.abs((loss(up) - loss(dn)) / (2 * h) - g[i])); } ok(worst < 1e-4, `MLP: the reference's gradient matches finite differences (largest difference ${worst.toExponential(1)})`); }
const M = { weights: 0, samples: 256, table: 1024, records: 2048, work: 8192, image: 32768 }, mem = new Int32Array(65536);
w0.forEach((v, i) => (mem[M.weights + i] = bitsOf(v))); moons.flat().forEach((v, i) => (mem[M.samples + i] = bitsOf(v)));
const VAL = [1, 3, 11, 19], ERR = [, 21, 29, 37]; { let p = 0; for (let l = 0; l < 3; l++) for (let j = 0; j < SIZES[l + 1]; j++) for (let i = -1; i < SIZES[l]; i++, p++) { mem[M.table + 2 * p] = i < 0 ? 0 : VAL[l] + i; mem[M.table + 2 * p + 1] = ERR[l + 1] + j; } }
let w = w0.slice(), equal = 0, sg, su, instr = 0; const STEPS = 200, rate = f(0.1 / 64), before = loss(w0) / 64;
for (let k = 0; k < STEPS; k++) {
  sg = go('mlp_gradient', mem, { weights: M.weights, samples: M.samples, records: M.records }, 64); su = go('mlp_update', mem, { weights: M.weights, table: M.table, records: M.records, batch: 64, rate: { float: rate } }, 114); instr += sg.threadInstrs + su.threadInstrs;
  const g = gradient(w, f); w = w.map((v, i) => f(v - f(g[i] * rate))); if (same(mem, M.weights, w.map(bitsOf))) equal++;
}
row('mlp_gradient', 64, sg); row('mlp_update', 114, su);
ok(equal === STEPS, `MLP training: weights identical to the reference after each of ${equal} of ${STEPS} steps`);
const right = moons.filter((s) => { const o = forward(w, s.slice(0, 2), f)[3]; return (o[1] > o[0]) === (s[3] > 0); }).length;
ok(right >= 60, `MLP training: loss ${before.toFixed(3)} -> ${(loss(w) / 64).toFixed(3)}, ${right} of 64 samples right, ${(instr / 1e6).toFixed(1)} million thread-instructions`);
const si = go('mlp_infer', mem, { weights: M.weights, work: M.work, width: 32, image: M.image, start: { float: -1.2 }, step: { float: 2.4 / 31 } }, 1024); row('mlp_infer', 1024, si);
const map = Array.from({ length: 1024 }, (_, i) => { const p = (v) => f(f(v * f(2.4 / 31)) + f(-1.2)), o = forward(w, [p(i % 32), p(i >> 5)], f)[3]; return bitsOf(f(o[1] - o[0])); });
ok(same(mem, M.image, map), 'MLP inference: all 1,024 points identical to the reference');
for (let y = 31; y >= 0; y -= 2) console.log('      ' + [...mem.slice(M.image + y * 32, M.image + y * 32 + 32)].map((v) => (floatOf(v) > 0 ? '##' : '..')).join(''));

console.table(report); const used = Object.keys(ISA).filter((k) => total[k]); console.log(`used: ${used.length} of ${Object.keys(ISA).length}; not used: ${Object.keys(ISA).filter((k) => !total[k]).join(' ')}`);
const lits = {}; for (const k of Object.values(K)) k.source.forEach((s) => { const m = /^LI\s+\S+\s+(\S+)/.exec(s); if (m) lits[m[1]] = (lits[m[1]] ?? 0) + 1; }); console.log('LI constants in the sources', JSON.stringify(lits));
process.exit(failed ? 1 : 0);
