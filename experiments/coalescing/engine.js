// The performance test's engine (../perf-test/engine.js) with memory requests merged within a warp, for C21.
// cfg.merge: 'none' (one request per lane), 'word' (same word), or a line size in words; cfg.qcap: queue size.
// The D15 performance test's engine: cycle by cycle, with the timing model of C15 and the
// always-on counters of D16. Throwaway, but written the way the real one would be: one
// closure over typed arrays, nothing allocated in the loop. engine.c is the same, line by
// line; check.mjs compares the two.
//
// Every cycle: (1) blocks are handed to cores; (2) finished loads write their registers;
// (3) every memory channel accepts a request; (4) every core issues one instruction of
// one ready warp, or records why it can't.

export const MEM = 65536, BANK = 64, PROG = 4096, RING = 1 << 20;
/** What a core did in a cycle. */
export const WHY = ['issued', 'no work', 'waiting for memory', 'waiting for a result', 'memory queue full', 'branch'];
// dense opcodes: the order the decoder gives out
export const OPS = ['ADD', 'SUB', 'MUL', 'DIV', 'REM', 'AND', 'OR', 'SHL', 'SHR', 'SLT', 'SEQ', 'FADD', 'FSUB', 'FMUL', 'FMAD', 'FMIN', 'FMAX', 'FSLT', 'FSLE', 'I2F', 'F2I', 'RCP', 'RSQRT', 'SIN', 'COS', 'SEL', 'GET', 'ADDI', 'LUI', 'ORI', 'LDC', 'LD', 'ST', 'BRA', 'BZ', 'BNZ', 'EXIT'];
const CODE = { 64: 0, 65: 1, 66: 2, 67: 3, 68: 4, 69: 5, 70: 6, 72: 7, 73: 8, 75: 9, 76: 10, 128: 11, 129: 12, 130: 13, 131: 14, 132: 15, 133: 16, 134: 17, 135: 18, 192: 19, 193: 20, 256: 21, 258: 22, 259: 23, 260: 24, 320: 25, 321: 26, 384: 36, 2048: 27, 2112: 28, 2176: 29, 2688: 30, 2560: 31, 2624: 32, 3072: 33, 3136: 34, 3200: 35 };
const [ADD, SUB, MUL, DIV, REM, AND, OR, SHL, SHR, SLT, SEQ, FADD, FSUB, FMUL, FMAD, FMIN, FMAX, FSLT, FSLE, I2F, F2I, RCP, RSQRT, SIN, COS, SEL, GET, ADDI, LUI, ORI, LDC, LD, ST, BRA, BZ, BNZ, EXIT] = OPS.map((_, i) => i);
/** Splits instruction words into arrays: op, rd, ra, rb, rc, imm, and the registers each waits for. */
export function decodeProgram(words) {
  const n = words.length, P = new Int32Array(n * 8);
  for (let i = 0; i < n; i++) {
    const w = words[i], R = w >= 0, op = CODE[R ? ((w >>> 26) << 6) | (w & 63) : (w >>> 26) << 6];
    if (op === undefined) throw new Error(`illegal instruction at ${i}`);
    const rd = (w >>> 21) & 31, ra = (w >>> 16) & 31, rb = (w >>> 11) & 31, rc = (w >>> 6) & 31, zero = op === LUI || op === ORI || op >= BRA;
    P.set([op, rd, ra, R ? rb : 0, R ? rc : 0, R ? 0 : zero ? w & 0xffff : (w << 16) >> 16, op === SIN || op === COS || op === RCP || op === RSQRT || op === DIV || op === REM ? 1 : 0, op === GET ? 0 : ra], i * 8);
  }
  return P;
}

export function createEngine(cfg) {
  const { cores, lanes, warps, blocks, channels, latency, alu, sfu, occupy } = cfg, QCAP = cfg.qcap ?? 64, MERGE = cfg.merge ?? 'none', SHIFT = MERGE === 'none' ? 0 : MERGE === 'word' ? 0 : Math.log2(MERGE), L = lanes; // occupy: cycles a channel is busy per request
  const W = cores * warps, T = W * lanes, f = Math.fround, NAN = 0x7fc00000;
  const mem = new Int32Array(MEM), bank = new Int32Array(BANK);
  const regs = new Int32Array(T * 32), F = new Float32Array(regs.buffer), pc = new Int32Array(T), index = new Int32Array(T);
  const scratchI = new Int32Array(1), scratchF = new Float32Array(scratchI.buffer);
  // per warp
  const busy = new Uint8Array(W), live = new Int32Array(W), next = new Int32Array(W), together = new Uint8Array(W), wake = new Int32Array(W), warpNo = new Int32Array(W), outstanding = new Int32Array(W), slot = new Int32Array(W);
  const ready = new Int32Array(W * 32), loads = new Int32Array(W * 32); // cycle a register is ready; loads still under way for it
  const last = new Int32Array(cores), resident = new Int32Array(cores), blockLive = new Int32Array(cores * warps), nextCore = new Int32Array(1);
  // requests: one queue per core and channel, then one pipeline per channel
  const Q = cores * channels, qA = new Int32Array(Q * QCAP * L), qV = new Int32Array(Q * QCAP * L), qt = new Int32Array(Q * QCAP), qw = new Int32Array(Q * QCAP), qm = new Int32Array(Q * QCAP), qh = new Int32Array(Q), qn = new Int32Array(Q), turn = new Int32Array(channels), freeAt = new Int32Array(channels);
  const gKey = new Int32Array(L), gCh = new Int32Array(L), gMask = new Int32Array(L), aOf = new Int32Array(L), perCh = new Int32Array(channels);
  const PCAP = latency + 2, pt = new Int32Array(channels * PCAP), pV = new Int32Array(channels * PCAP * L), pW = new Int32Array(channels * PCAP), pM = new Int32Array(channels * PCAP), pw = new Int32Array(channels * PCAP), ph = new Int32Array(channels), pn = new Int32Array(channels);
  // always-on counters (D16)
  const why = new Uint8Array(RING * cores), depth = new Uint8Array(RING * channels), writer = new Int32Array(MEM * 2), totals = new Int32Array(16 + cores * 8);
  const state = [regs, pc, index, busy, live, next, together, wake, warpNo, outstanding, slot, ready, loads, last, resident, blockLive, nextCore, qA, qV, qt, qw, qm, pV, pW, pM, qh, qn, turn, freeAt, pt, pw, ph, pn];
  let P = new Int32Array(0), N = 0, size = 0, per = 0, perBlock = 0, total = 0, given = 0, cycle = 0, pending = 0, active = 0, launchNo = 0, base = 0, log = null, logN = 0;

  const trig = (x, t) => {
    if (!(x <= 8192 && x >= -8192)) return NaN;
    const k = Math.floor(f(f(x * 0.6366197466850281) + 0.5)), r = f(f(f(x - f(k * 1.5703125)) - f(k * 0.0004837512969970703)) - f(k * 7.549789415861596e-8)), z = f(r * r), n = (k + t) & 3;
    const v = n & 1 ? f(f(1 - f(0.5 * z)) + f(f(f(f(f(C3 * z) + C2) * z) + C1) * f(z * z))) : f(r + f(f(r * z) * f(f(f(f(S3 * z) + S2) * z) + S1)));
    return n & 2 ? -v : v;
  };
  const bits = (b) => { scratchI[0] = b; return scratchF[0]; };
  const S1 = bits(0xbe2aaaa2), S2 = bits(0x3c088390), S3 = bits(0xb94c9e50), C1 = bits(0x3d2aaaa5), C2 = bits(0xbab60630), C3 = bits(0x37ccfb99);

  function begin(program, args, threads, blocksize) {
    P = program; N = P.length / 8; bank.fill(0); bank.set(args); size = blocksize; total = Math.ceil(threads / blocksize); perBlock = threads; per = Math.ceil(blocksize / lanes);
    if (per > warps) throw new Error('block larger than a core');
    given = 0; active = 0; launchNo++; base = cycle; wake.fill(0);
  }
  function giveBlocks() {
    for (let tries = 0; tries < cores && given < total; tries++) {
      const c = nextCore[0]; nextCore[0] = c + 1 === cores ? 0 : c + 1;
      if (resident[c] >= blocks) continue;
      let free = 0; for (let w = c * warps; w < (c + 1) * warps; w++) free += busy[w] ? 0 : 1;
      const first = given * size, count = Math.min(size, perBlock - first), need = Math.ceil(count / lanes); if (free < need) continue;
      let s = 0; while (blockLive[c * warps + s]) s++;
      blockLive[c * warps + s] = need; resident[c]++;
      for (let w = c * warps, k = 0; k < need; w++) if (!busy[w]) {
        const n = Math.min(lanes, count - k * lanes), t0 = w * lanes;
        busy[w] = 1; live[w] = n; next[w] = 0; together[w] = 1; wake[w] = cycle; warpNo[w] = k; slot[w] = s; outstanding[w] = 0;
        ready.fill(0, w * 32, w * 32 + 32); loads.fill(0, w * 32, w * 32 + 32); regs.fill(0, t0 * 32, (t0 + lanes) * 32);
        for (let l = 0; l < lanes; l++) { pc[t0 + l] = l < n ? 0 : -1; index[t0 + l] = first + k * lanes + l; }
        active++; k++;
      }
      given++; return;
    }
  }
  function retire(w) { const c = (w / warps) | 0, b = c * warps + slot[w]; busy[w] = 0; active--; if (--blockLive[b] === 0) resident[c]--; }

  /** Runs until the launch ends or `limit` cycles have passed. Returns 1 when it has ended. */
  function run(limit) {
    const stop = cycle + limit;
    while (cycle < stop) {
      if (given < total) giveBlocks();
      // finished loads and stores
      if (pending) for (let c = 0; c < channels; c++) {
        if (pn[c] && pw[c * PCAP + ph[c]] === cycle) {
          const i = c * PCAP + ph[c], tag = pt[i], w = pW[i], m = pM[i]; ph[c] = ph[c] + 1 === PCAP ? 0 : ph[c] + 1; pn[c]--; pending--;
          const r = tag & 31;
          if (!(tag & 32)) { if (r) for (let l = 0; l < L; l++) if ((m >>> l) & 1) regs[(w * L + l) * 32 + r] = pV[i * L + l]; const k = w * 32 + r; if (--loads[k] === 0) ready[k] = cycle; }
          if (--outstanding[w] === 0 && live[w] === 0) retire(w);
        }
      }
      // every channel takes one request, cores in turn
      const at = cycle & (RING - 1);
      for (let c = 0; c < channels; c++) {
        let d = 0;
        if (pending) {
          const open = freeAt[c] <= cycle; let pick = -1;
          for (let k = 0, o = turn[c]; k < cores; k++) { const q = o * channels + c; d += qn[q]; if (pick < 0 && qn[q]) pick = o; o = o + 1 === cores ? 0 : o + 1; }
          if (open && pick >= 0) {
            const q = pick * channels + c, i = q * QCAP + qh[q], tag = qt[i], m = qm[i]; qh[q] = (qh[q] + 1) & (QCAP - 1); qn[q]--; turn[c] = pick + 1 === cores ? 0 : pick + 1; freeAt[c] = cycle + occupy;
            let e = ph[c] + pn[c]; if (e >= PCAP) e -= PCAP; e += c * PCAP; pn[c]++; pt[e] = tag; pw[e] = cycle + latency; pW[e] = qw[i]; pM[e] = m;
            for (let l = 0; l < L; l++) if ((m >>> l) & 1) { const a = qA[i * L + l]; if (tag & 32) mem[a] = qV[i * L + l]; else pV[e * L + l] = mem[a]; }
          }
        }
        depth[at * channels + c] = d > 255 ? 255 : d;
      }
      // every core issues
      for (let c = 0; c < cores; c++) {
        let reason = 1, w0 = last[c];
        for (let k = 0; k < warps; k++) {
          w0 = w0 + 1 === warps ? 0 : w0 + 1; const w = c * warps + w0;
          if (!busy[w] || live[w] === 0) { if (busy[w] && reason === 1) reason = 2; continue; }
          if (wake[w] > cycle) { if (reason < 3) reason = 5; continue; }
          const p = next[w], i = p * 8, op = P[i], rd = P[i + 1], rs = w * 32, b = P[i + 3], cc = P[i + 4], a = P[i + 7];
          const now = cycle;
          if (loads[rs + a] || loads[rs + b] || loads[rs + cc] || loads[rs + rd]) { if (reason < 2 || reason === 5) reason = 2; continue; }
          if (ready[rs + a] > now || ready[rs + b] > now || ready[rs + cc] > now || ready[rs + rd] > now) { reason = 3; continue; }
          if (op === LD || op === ST) { const g = group(w, p, P[i + 2], P[i + 5]); perCh.fill(0); for (let k = 0; k < g; k++) perCh[gCh[k]]++; let full = 0; for (let m = 0; m < channels; m++) if (qn[c * channels + m] + perCh[m] > QCAP) full = 1; if (full) { if (reason !== 3) reason = 4; continue; } }
          issue(c, w, p, op, rd, P[i + 2], b, cc, P[i + 5], P[i + 6]); last[c] = w0; reason = 0; break;
        }
        why[at * cores + c] = reason; totals[16 + c * 8 + reason]++;
      }
      cycle++;
      if (given === total && active === 0) return 1;
    }
    return 0;
  }
  // the lanes' requests, merged by MERGE: none, the same word, or the same line of MERGE words
  function group(w, p, ra, imm) {
    const t0 = w * L, all = together[w] === 1 && live[w] === L; let g = 0;
    for (let l = 0; l < L; l++) { const t = t0 + l; if (!(all || pc[t] === p)) continue; const a = (regs[t * 32 + ra] + imm) | 0; if (a < 0 || a >= MEM) fault('address out of range', t, p); aOf[l] = a;
      const key = a >> SHIFT; let k = 0; if (MERGE !== 'none') while (k < g && gKey[k] !== key) k++; else k = g;
      if (k === g) { gKey[g] = key; gCh[g] = key % channels; gMask[g] = 0; g++; } gMask[k] |= 1 << l; }
    return g;
  }
  function fault(what, t, p) { throw new Error(`${what}: thread ${index[t]}, PC ${p}`); }

  function issue(c, w, p, op, rd, ra, rb, rc, imm, slow) {
    const t0 = w * lanes, t1 = t0 + lanes, all = together[w] === 1 && live[w] === lanes; let n = 0;
    // a warp whose threads are all at p needs no mask
    switch (op) {
      case ADD: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32; regs[r + rd] = regs[r + ra] + regs[r + rb]; n++; } break;
      case SUB: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32; regs[r + rd] = regs[r + ra] - regs[r + rb]; n++; } break;
      case MUL: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32; regs[r + rd] = Math.imul(regs[r + ra], regs[r + rb]); n++; } break;
      case DIV: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32, y = regs[r + rb]; regs[r + rd] = y === 0 ? -1 : (regs[r + ra] / y) | 0; n++; } break;
      case REM: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32, y = regs[r + rb]; regs[r + rd] = y === 0 ? regs[r + ra] : (regs[r + ra] % y) | 0; n++; } break;
      case AND: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32; regs[r + rd] = regs[r + ra] & regs[r + rb]; n++; } break;
      case OR: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32; regs[r + rd] = regs[r + ra] | regs[r + rb]; n++; } break;
      case SHL: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32; regs[r + rd] = regs[r + ra] << regs[r + rb]; n++; } break;
      case SHR: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32; regs[r + rd] = regs[r + ra] >>> regs[r + rb]; n++; } break;
      case SLT: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32; regs[r + rd] = regs[r + ra] < regs[r + rb] ? 1 : 0; n++; } break;
      case SEQ: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32; regs[r + rd] = regs[r + ra] === regs[r + rb] ? 1 : 0; n++; } break;
      case FADD: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32, v = f(F[r + ra] + F[r + rb]); if (v === v) F[r + rd] = v; else regs[r + rd] = NAN; n++; } break;
      case FSUB: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32, v = f(F[r + ra] - F[r + rb]); if (v === v) F[r + rd] = v; else regs[r + rd] = NAN; n++; } break;
      case FMUL: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32, v = f(F[r + ra] * F[r + rb]); if (v === v) F[r + rd] = v; else regs[r + rd] = NAN; n++; } break;
      case FMAD: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32, v = f(f(F[r + ra] * F[r + rb]) + F[r + rc]); if (v === v) F[r + rd] = v; else regs[r + rd] = NAN; n++; } break;
      case FMIN: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32, x = F[r + ra], y = F[r + rb], v = x !== x ? y : y !== y ? x : Math.min(x, y); if (v === v) F[r + rd] = v; else regs[r + rd] = NAN; n++; } break;
      case FMAX: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32, x = F[r + ra], y = F[r + rb], v = x !== x ? y : y !== y ? x : Math.max(x, y); if (v === v) F[r + rd] = v; else regs[r + rd] = NAN; n++; } break;
      case FSLT: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32; regs[r + rd] = F[r + ra] < F[r + rb] ? 1 : 0; n++; } break;
      case FSLE: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32; regs[r + rd] = F[r + ra] <= F[r + rb] ? 1 : 0; n++; } break;
      case I2F: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32; F[r + rd] = regs[r + ra]; n++; } break;
      case F2I: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32, x = F[r + ra]; regs[r + rd] = x >= 2147483648 ? 2147483647 : x <= -2147483648 ? -2147483648 : x; n++; } break;
      case RCP: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32, v = f(1 / F[r + ra]); if (v === v) F[r + rd] = v; else regs[r + rd] = NAN; n++; } break;
      case RSQRT: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32, v = f(1 / Math.sqrt(F[r + ra])); if (v === v) F[r + rd] = v; else regs[r + rd] = NAN; n++; } break;
      case SIN: case COS: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32, v = trig(F[r + ra], op - SIN); if (v === v) F[r + rd] = v; else regs[r + rd] = NAN; n++; } break;
      case SEL: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32; regs[r + rd] = regs[r + ra] !== 0 ? regs[r + rb] : regs[r + rc]; n++; } break;
      case GET: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const i = index[t]; regs[t * 32 + rd] = ra === 0 ? i : ra === 1 ? i % size : ra === 2 ? (i / size) | 0 : ra === 3 ? size : ra === 4 ? t - t0 : ra === 5 ? warpNo[w] : ra === 6 ? c : cycle - base; n++; } break;
      case ADDI: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32; regs[r + rd] = regs[r + ra] + imm; n++; } break;
      case LUI: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { regs[t * 32 + rd] = imm << 16; n++; } break;
      case ORI: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { const r = t * 32; regs[r + rd] = regs[r + ra] | imm; n++; } break;
      case LDC: for (let t = t0; t < t1; t++) if (all || pc[t] === p) { regs[t * 32 + rd] = bank[imm]; n++; } break;
      case LD: case ST: {
        const store = op === ST ? 32 : 0, g = group(w, p, ra, imm);
        for (let k = 0; k < g; k++) {
          const q = c * channels + gCh[k], i = (qh[q] + qn[q]) & (QCAP - 1), e = q * QCAP + i, m = gMask[k]; qt[e] = store | rd; qw[e] = w; qm[e] = m; qn[q]++;
          for (let l = 0; l < L; l++) if ((m >>> l) & 1) { const t = t0 + l; qA[e * L + l] = aOf[l]; n++; if (store) { qV[e * L + l] = regs[t * 32 + rd]; writer[aOf[l] * 2] = (launchNo << 16) | p; writer[aOf[l] * 2 + 1] = index[t]; } }
        }
        pending += g; outstanding[w] += g; totals[4] += g; if (store) totals[3] += n; else { loads[w * 32 + rd] = g; totals[2] += n; }
        break;
      }
      case BRA: for (let t = t0; t < t1; t++) if (all || pc[t] === p) n++; break;
      case BZ: case BNZ: case EXIT: break;
    }
    const r0 = t0 * 32; if (rd === 0) for (let l = 0; l < lanes; l++) regs[r0 + l * 32] = 0;
    if (log) { let m = 0; for (let t = t0; t < t1; t++) m = (m << 1) | (pc[t] === p ? 1 : 0); log[logN++] = cycle; log[logN++] = (w << 16) | p; log[logN++] = m; log[logN++] = op; }
    // move the PCs, and find the lowest
    if (op >= BZ) {
      let lo = 0x7fffffff, same = 1, left = 0;
      for (let t = t0; t < t1; t++) {
        let q = pc[t]; if (q < 0) continue;
        if (q === p) { n++; q = op === EXIT ? -1 : (op === BZ) === (regs[t * 32 + ra] === 0) ? imm : p + 1; pc[t] = q; if (q < 0) continue; }
        left++; if (lo !== 0x7fffffff && q !== lo) same = 0; if (q < lo) lo = q;
      }
      live[w] = left; next[w] = lo; together[w] = same; wake[w] = cycle + 2;
      if (left === 0) { if (outstanding[w] === 0) retire(w); } else if (lo >= N) fault('PC out of program', t0, lo);
    } else {
      const q = op === BRA ? imm : p + 1; if (op === BRA) wake[w] = cycle + 2; else { wake[w] = cycle + 1; if (rd && op !== LD && op !== ST) ready[w * 32 + rd] = cycle + (slow ? sfu : alu); }
      if (together[w]) { for (let t = t0; t < t1; t++) if (pc[t] >= 0) pc[t] = q; next[w] = q; }
      else { let lo = 0x7fffffff, same = 1; for (let t = t0; t < t1; t++) { let v = pc[t]; if (v < 0) continue; if (v === p) pc[t] = v = q; if (lo !== 0x7fffffff && v !== lo) same = 0; if (v < lo) lo = v; } next[w] = lo; together[w] = same; }
      if (next[w] >= N) fault('PC out of program', t0, next[w]);
    }
    totals[0]++; totals[1] += n;
  }
  return {
    mem, regs, why, depth, writer, totals, begin, run, cfg,
    get cycle() { return cycle; },
    reset() { for (const a of [...state, mem, why, depth, writer, totals]) a.fill(0); cycle = given = total = pending = active = launchNo = base = 0; },
    /** Everything needed to continue from here, memory included. */
    snapshot() { return { cycle, given, total, pending, active, launchNo, base, size, per, perBlock, P, N, bank: bank.slice(), mem: mem.slice(), state: state.map((a) => a.slice()) }; },
    restore(s) { ({ cycle, given, total, pending, active, launchNo, base, size, per, perBlock, P, N } = s); bank.set(s.bank); mem.set(s.mem); s.state.forEach((a, i) => state[i].set(a)); },
    record(buffer) { log = buffer; logN = 0; }, get recorded() { return logN; },
  };
}
export const PRESETS = {
  Tiny: { cores: 2, lanes: 4, warps: 1, blocks: 1, channels: 4, latency: 24, alu: 4, sfu: 16, occupy: 1, blocksize: 4 },
  Standard: { cores: 4, lanes: 8, warps: 4, blocks: 1, channels: 4, latency: 24, alu: 4, sfu: 16, occupy: 1, blocksize: 32 },
  Big: { cores: 8, lanes: 32, warps: 4, blocks: 1, channels: 4, latency: 24, alu: 4, sfu: 16, occupy: 1, blocksize: 128 },
};
