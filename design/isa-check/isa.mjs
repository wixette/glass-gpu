// Throwaway prototype for checking the ISA draft (docs/isa.md): an assembler, a
// disassembler and an interpreter working on real 32-bit instruction words.
// No timing, no trace, no speed. js/gpu/ replaces it once the draft is accepted.
const f = Math.fround, buf = new DataView(new ArrayBuffer(4));
export const bitsOf = (x) => { if (x !== x) return 0x7fc00000; buf.setFloat32(0, x); return buf.getInt32(0); };
export const floatOf = (b) => { buf.setInt32(0, b); return buf.getFloat32(0); };

// ---- special functions (docs/isa.md, "Special functions") ----
const K = { inv: 0x3f22f983, p1: 0x3fc90000, p2: 0x39fda000, p3: 0x33a22169,
  s: [0xbe2aaaa2, 0x3c088390, 0xb94c9e50], c: [0x3d2aaaa5, 0xbab60630, 0x37ccfb99] };
for (const k in K) K[k] = Array.isArray(K[k]) ? K[k].map(floatOf) : floatOf(K[k]);
function trig(x, turn) {
  if (!(Math.abs(x) <= 8192)) return NaN;
  const k = Math.floor(f(f(x * K.inv) + 0.5));
  const r = f(f(f(x - f(k * K.p1)) - f(k * K.p2)) - f(k * K.p3)), z = f(r * r);
  const n = (k + turn) & 3;
  let v;
  if (n & 1) {
    const p = f(f(f(f(f(K.c[2] * z) + K.c[1]) * z) + K.c[0]) * f(z * z));
    v = f(f(1 - f(0.5 * z)) + p);
  } else {
    const p = f(f(f(f(K.s[2] * z) + K.s[1]) * z) + K.s[0]);
    v = f(r + f(f(r * z) * p));
  }
  return n & 2 ? -v : v;
}
export const sin32 = (x) => trig(x, 0), cos32 = (x) => trig(x, 1);

// ---- the table ----
const I = (fn) => fn, F = (fn) => (a, b, c) => bitsOf(f(fn(floatOf(a), floatOf(b), floatOf(c))));
const C = (fn) => (a, b) => (fn(floatOf(a), floatOf(b)) ? 1 : 0);
const min = (a, b) => (a !== a ? b : b !== b ? a : Math.min(a, b)), max = (a, b) => (a !== a ? b : b !== b ? a : Math.max(a, b));
const R = (group, fn, shape, run) => ({ op: group, fn, shape, run });
export const SPECIAL = ['index', 'thread', 'block', 'blocksize', 'lane', 'warp', 'core', 'clock'];
export const ISA = {
  ADD: R(1, 0, 'dab', (a, b) => (a + b) | 0), SUB: R(1, 1, 'dab', (a, b) => (a - b) | 0), MUL: R(1, 2, 'dab', Math.imul),
  DIV: R(1, 3, 'dab', (a, b) => (b === 0 ? -1 : (a / b) | 0)), REM: R(1, 4, 'dab', (a, b) => (b === 0 ? a : (a % b) | 0)),
  AND: R(1, 5, 'dab', (a, b) => a & b), OR: R(1, 6, 'dab', (a, b) => a | b), XOR: R(1, 7, 'dab', (a, b) => a ^ b),
  SHL: R(1, 8, 'dab', (a, b) => a << b), SHR: R(1, 9, 'dab', (a, b) => (a >>> b) | 0), SRA: R(1, 10, 'dab', (a, b) => a >> b),
  SLT: R(1, 11, 'dab', (a, b) => +(a < b)), SEQ: R(1, 12, 'dab', (a, b) => +(a === b)),
  FADD: R(2, 0, 'dab', F((a, b) => a + b)), FSUB: R(2, 1, 'dab', F((a, b) => a - b)), FMUL: R(2, 2, 'dab', F((a, b) => a * b)),
  FMAD: R(2, 3, 'dabc', F((a, b, c) => f(a * b) + c)), FMIN: R(2, 4, 'dab', F(min)), FMAX: R(2, 5, 'dab', F(max)),
  FSLT: R(2, 6, 'dab', C((a, b) => a < b)), FSLE: R(2, 7, 'dab', C((a, b) => a <= b)), FSEQ: R(2, 8, 'dab', C((a, b) => a === b)),
  I2F: R(3, 0, 'da', (a) => bitsOf(f(a))),
  F2I: R(3, 1, 'da', (a) => { const x = floatOf(a); return x !== x ? 0 : Math.max(-2147483648, Math.min(2147483647, Math.trunc(x))) | 0; }),
  RCP: R(4, 0, 'da', F((a) => 1 / a)), SQRT: R(4, 1, 'da', F((a) => Math.sqrt(a))), RSQRT: R(4, 2, 'da', F((a) => 1 / Math.sqrt(a))),
  SIN: R(4, 3, 'da', F(sin32)), COS: R(4, 4, 'da', F(cos32)),
  SEL: R(5, 0, 'dabc', (a, b, c) => (a !== 0 ? b : c)), GET: R(5, 1, 'ds'),
  EXIT: R(6, 0, ''),
  ADDI: { op: 32, shape: 'dai', run: (a, i) => (a + i) | 0 }, LUI: { op: 33, shape: 'dz', run: (a, i) => i << 16 }, ORI: { op: 34, shape: 'daz', run: (a, i) => a | i },
  LD: { op: 40, shape: 'dm' }, ST: { op: 41, shape: 'dm' }, LDC: { op: 42, shape: 'dk' },
  BRA: { op: 48, shape: 't' }, BZ: { op: 49, shape: 'at' }, BNZ: { op: 50, shape: 'at' },
};
const byCode = new Map(Object.entries(ISA).map(([name, d]) => [d.fn === undefined ? d.op << 6 : (d.op << 6) | d.fn, name]));
const fail = (m) => { throw new Error(m); };

// ---- assembler ----
export function assemble(src, name = '') {
  const labels = {}, args = [], equ = {}, lines = []; let pc = 0;
  const num = (t) => (t in equ ? equ[t] : /^-?(0x[0-9a-f]+|\d+)$/i.test(t) ? (t[0] === '-' ? -Number(t.slice(1)) : Number(t)) : fail(`${name}: bad number "${t}"`));
  const reg = (t) => { const m = /^r(\d+)$/.exec(t || ''); return m && +m[1] < 32 ? +m[1] : fail(`${name}: bad register "${t}"`); };
  for (let line of src.split('\n')) {
    line = line.replace(/;.*/, '').trim();
    const l = /^([a-z_]\w*):\s*/i.exec(line); if (l) { labels[l[1]] = pc; line = line.slice(l[0].length); }
    if (!line) continue;
    const [, op, rest] = /^(\S+)\s*(.*)$/.exec(line), p = rest ? rest.split(',').map((s) => s.trim()) : [];
    if (op === '.args') { args.push(...p); continue; }
    if (op === '.equ') { equ[p[0]] = num(p[1]); continue; }
    let out = [[op, p]];
    if (op === 'NOP') out = [['ADDI', ['r0', 'r0', '0']]];
    if (op === 'MOV') out = [['ADDI', [p[0], p[1], '0']]];
    if (op === 'LI') {
      const v = /^-?\d+(\.\d+(e-?\d+)?|e-?\d+)$/i.test(p[1]) ? bitsOf(f(Number(p[1]))) : num(p[1]) | 0;
      const hi = String(v >>> 16), lo = String(v & 0xffff);
      out = v >= -32768 && v < 32768 ? [['ADDI', [p[0], 'r0', String(v)]]] : v & 0xffff ? [['LUI', [p[0], hi]], ['ORI', [p[0], p[0], lo]]] : [['LUI', [p[0], hi]]];
    }
    for (const [o, q] of out) { lines.push({ op: o, p: q, src: line }); pc++; }
  }
  const words = lines.map(({ op, p, src: text }) => {
    const d = ISA[op] ?? fail(`${name}: unknown "${text}"`); let i = 0, rd = 0, ra = 0, rb = 0, rc = 0, imm = 0;
    const inside = (t, re) => { const m = re.exec(t) ?? fail(`${name}: bad operand in "${text}"`); return [reg(m[1]), m[3] ? (m[2] === '-' ? -1 : 1) * num(m[3]) : 0]; };
    for (const s of d.shape) { const t = p[i++];
      if (s === 'd') rd = reg(t); if (s === 'a') ra = reg(t); if (s === 'b') rb = reg(t); if (s === 'c') rc = reg(t);
      if (s === 's') ra = SPECIAL.indexOf(t.slice(1)) >= 0 ? SPECIAL.indexOf(t.slice(1)) : fail(`${name}: ${t}`);
      if (s === 'i') { imm = num(t); if (imm < -32768 || imm > 32767) fail(`${name}: "${text}" out of range`); }
      if (s === 'z') { imm = num(t); if (imm < 0 || imm > 65535) fail(`${name}: "${text}" out of range`); }
      if (s === 't') imm = labels[t] ?? fail(`${name}: no label "${t}"`);
      if (s === 'm') [ra, imm] = inside(t, /^\[(r\d+)\s*(?:([+-])\s*(\w+))?\]$/);
      if (s === 'k') { const k = /^c\[(\w+)\]$/.exec(t)?.[1] ?? fail(`${name}: ${t}`); imm = args.includes(k) ? args.indexOf(k) : num(k); }
    }
    if (i !== p.length) fail(`${name}: operands in "${text}"`);
    return (d.fn === undefined ? (d.op << 26) | (rd << 21) | (ra << 16) | (imm & 0xffff) : (d.op << 26) | (rd << 21) | (ra << 16) | (rb << 11) | (rc << 6) | d.fn) | 0;
  });
  return { name, words: Int32Array.from(words), args, source: lines.map((l) => l.src) };
}
export function decode(w) {
  const op = w >>> 26, r = op < 32, name = byCode.get(r ? (op << 6) | (w & 63) : op << 6) ?? fail(`illegal instruction 0x${(w >>> 0).toString(16)}`);
  const s = ISA[name].shape, bad = (c, shift, n) => ![...c].some((x) => s.includes(x)) && ((w >>> shift) & n);
  if (bad('d', 21, 31) || bad('asm', 16, 31) || (r && (bad('b', 11, 31) || bad('c', 6, 31))) || (s.includes('s') && ((w >>> 16) & 31) >= SPECIAL.length)) fail(`illegal instruction 0x${(w >>> 0).toString(16)}: unused bits set`);
  return { name, d: ISA[name], rd: (w >>> 21) & 31, ra: (w >>> 16) & 31, rb: (w >>> 11) & 31, rc: (w >>> 6) & 31, imm: (w << 16) >> 16, uimm: w & 0xffff };
}
export function disassemble(w) {
  const x = decode(w), at = (b) => `[r${b}${x.imm < 0 ? '-' : '+'}${Math.abs(x.imm)}]`;
  const s = { d: () => `r${x.rd}`, a: () => `r${x.ra}`, b: () => `r${x.rb}`, c: () => `r${x.rc}`, s: () => `%${SPECIAL[x.ra]}`, i: () => x.imm, z: () => x.uimm, t: () => `L${x.uimm}`, m: () => at(x.ra), k: () => `c[${x.imm}]` };
  return `${x.name} ${[...x.d.shape].map((c) => s[c]()).join(', ')}`.trim();
}

// ---- one launch, warp by warp, lowest PC first ----
export function launch(mem, kernel, args, threads, { blocksize = 32, lanes = 8 } = {}) {
  const prog = [...kernel.words].map(decode), bank = new Int32Array(64);
  kernel.args.forEach((n, i) => { const v = args[n] ?? fail(`${kernel.name}: missing argument ${n}`); bank[i] = v.float !== undefined ? bitsOf(f(v.float)) : v; });
  const stats = { issues: 0, threadInstrs: 0, loads: 0, stores: 0, divergent: 0, used: {}, regs: 0 };
  for (let first = 0; first < threads; first += lanes) {
    const T = Array.from({ length: Math.min(lanes, threads - first) }, (_, l) => ({ id: first + l, pc: 0, r: new Int32Array(32) }));
    let live = T;
    while (live.length) {
      const pc = Math.min(...live.map((t) => t.pc)), active = live.filter((t) => t.pc === pc);
      const { name, d, rd, ra, rb, rc, imm, uimm } = prog[pc] ?? fail(`${kernel.name}: PC ${pc} out of program`);
      if (++stats.issues > 5e7) fail('cycle limit');
      stats.threadInstrs += active.length; if (active.length < live.length) stats.divergent++;
      stats.used[name] = (stats.used[name] ?? 0) + active.length; stats.regs = Math.max(stats.regs, rd);
      for (const t of active) {
        const r = t.r; let v, next = pc + 1; const addr = (r[ra] + imm) | 0;
        if (name === 'LD' || name === 'ST') if (addr < 0 || addr >= mem.length) fail(`${kernel.name}: address ${addr} out of range at ${pc}`);
        if (name === 'LD') { v = mem[addr]; stats.loads++; } else if (name === 'ST') { mem[addr] = r[rd]; stats.stores++; }
        else if (name === 'LDC') v = bank[addr] ?? fail('bank address');
        else if (name === 'GET') v = [t.id, t.id % blocksize, Math.floor(t.id / blocksize), blocksize][ra] ?? 0;
        else if (name === 'BRA') next = uimm; else if (name === 'BZ') next = r[ra] === 0 ? uimm : next; else if (name === 'BNZ') next = r[ra] !== 0 ? uimm : next;
        else if (name === 'EXIT') next = -1;
        else v = d.fn === undefined ? d.run(r[ra], d.shape.includes('z') ? uimm : imm) : d.run(r[ra], r[rb], r[rc]);
        if (v !== undefined && rd) r[rd] = v;
        t.pc = next;
      }
      live = live.filter((t) => t.pc >= 0);
    }
  }
  return stats;
}
