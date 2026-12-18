// engine.js in C, for WebAssembly: the same state, the same loops, the same order.
// Comments are in engine.js. With -DSIMD, registers are laid out lane by lane, so that
// the compiler can do four lanes at once (-msimd128); engine.js has one layout only.
typedef int i32; typedef unsigned u32; typedef unsigned char u8;
#define X(n) __attribute__((export_name(#n)))
enum { MEM = 65536, RING = 1 << 20, QCAP = 64, MAXC = 8, MAXL = 32, MAXW = 4, MAXM = 32, W_ = MAXC * MAXW, T_ = W_ * MAXL, PCAP = 128 };
enum { ADD, SUB, MUL, DIV, REM, AND, OR, SHL, SHR, SLT, SEQ, FADD, FSUB, FMUL, FMAD, FMIN, FMAX, FSLT, FSLE, I2F, F2I, RCP, RSQRT, SIN, COS, SEL, GET, ADDI, LUI, ORI, LDC, LD, ST, BRA, BZ, BNZ, EXIT };
typedef union { i32 i; float f; } reg;
static i32 cores, lanes, warps, blocks, channels, latency, alu, sfu, occupy;
static i32 mem[MEM], bank[64], P[4096 * 8], totals[16 + MAXC * 8], writer[MEM * 2];
static reg regs[T_ * 32]; static i32 pc[T_], idx[T_];
static i32 busy[W_], live[W_], next[W_], together[W_], wake[W_], warpNo[W_], outstanding[W_], slot[W_], ready[W_ * 32], loads[W_ * 32];
static i32 last[MAXC], resident[MAXC], blockLive[W_], nextCore;
static i32 qa[MAXC * MAXM * QCAP], qv[MAXC * MAXM * QCAP], qt[MAXC * MAXM * QCAP], qh[MAXC * MAXM], qn[MAXC * MAXM], turn[MAXM], freeAt[MAXM];
static i32 pt[MAXM * PCAP], pv[MAXM * PCAP], pw[MAXM * PCAP], ph[MAXM], pn[MAXM];
static u8 why[RING * MAXC], depth[RING * MAXM];
static i32 N, size, threads, total, given, cycle, pending, active, launchNo, base, fault;
#ifdef SIMD
#define REG(t, r) regs[((t) / lanes * 32 + (r)) * lanes + (t) % lanes]
#else
#define REG(t, r) regs[(t) * 32 + (r)]
#endif
X(memory_at) i32 *memory_at(void) { return mem; }
X(bank_at) i32 *bank_at(void) { return bank; }
X(program_at) i32 *program_at(void) { return P; }
X(totals_at) i32 *totals_at(void) { return totals; }
X(why_at) u8 *why_at(void) { return why; }
X(depth_at) u8 *depth_at(void) { return depth; }
X(cycles) i32 cycles(void) { return cycle; }
X(fault_at) i32 fault_at(void) { return fault; }
X(configure) void configure(i32 a, i32 b, i32 c, i32 d, i32 e, i32 g, i32 h, i32 i, i32 j) { cores = a; lanes = b; warps = c; blocks = d; channels = e; latency = g; alu = h; sfu = i; occupy = j; }
static inline float fb(u32 b) { reg r; r.i = (i32)b; return r.f; }
static inline void put(reg *d, float v) { if (v == v) d->f = v; else d->i = 0x7fc00000; }
static float trig(float x, i32 t) {
  if (!(x <= 8192 && x >= -8192)) return __builtin_nanf("");
  const float k = __builtin_floorf(x * fb(0x3f22f983) + 0.5f), r = x - k * fb(0x3fc90000) - k * fb(0x39fda000) - k * fb(0x33a22169), z = r * r; const i32 n = ((i32)k + t) & 3;
  const float v = n & 1 ? (1 - 0.5f * z) + ((fb(0x37ccfb99) * z + fb(0xbab60630)) * z + fb(0x3d2aaaa5)) * (z * z) : r + (r * z) * ((fb(0xb94c9e50) * z + fb(0x3c088390)) * z + fb(0xbe2aaaa2));
  return n & 2 ? -v : v;
}
X(begin) void begin(i32 n, i32 th, i32 bs) { N = n; size = bs; threads = th; total = (th + bs - 1) / bs; given = 0; active = 0; launchNo++; base = cycle; for (i32 w = 0; w < W_; w++) wake[w] = 0; }
static void giveBlocks(void) {
  for (i32 tries = 0; tries < cores && given < total; tries++) {
    const i32 c = nextCore; nextCore = c + 1 == cores ? 0 : c + 1;
    if (resident[c] >= blocks) continue;
    i32 fr = 0; for (i32 w = c * warps; w < (c + 1) * warps; w++) fr += !busy[w];
    const i32 first = given * size, count = size < threads - first ? size : threads - first, need = (count + lanes - 1) / lanes; if (fr < need) continue;
    i32 s = 0; while (blockLive[c * warps + s]) s++;
    blockLive[c * warps + s] = need; resident[c]++;
    for (i32 w = c * warps, k = 0; k < need; w++) if (!busy[w]) {
      const i32 n = lanes < count - k * lanes ? lanes : count - k * lanes, t0 = w * lanes;
      busy[w] = 1; live[w] = n; next[w] = 0; together[w] = 1; wake[w] = cycle; warpNo[w] = k; slot[w] = s; outstanding[w] = 0;
      for (i32 r = 0; r < 32; r++) ready[w * 32 + r] = loads[w * 32 + r] = 0;
      for (i32 r = 0; r < lanes * 32; r++) regs[t0 * 32 + r].i = 0;
      for (i32 l = 0; l < lanes; l++) { pc[t0 + l] = l < n ? 0 : -1; idx[t0 + l] = first + k * lanes + l; }
      active++; k++;
    }
    given++; return;
  }
}
static void retire(i32 w) { const i32 c = w / warps, b = c * warps + slot[w]; busy[w] = 0; active--; if (--blockLive[b] == 0) resident[c]--; }
static void issue(i32 c, i32 w, i32 p, const i32 *I) {
  const i32 op = I[0], rd = I[1], ra = I[2], rb = I[3], rc = I[4], imm = I[5], slow = I[6];
  const i32 t0 = w * lanes, t1 = t0 + lanes, all = together[w] == 1 && live[w] == lanes, L = lanes; i32 n = 0;
#ifdef SIMD
  reg *const base_ = regs + t0 * 32, *const D = base_ + rd * L, *const A = base_ + ra * L, *const B = base_ + rb * L, *const C = base_ + rc * L;
#define d D[l]
#define a A[l]
#define b B[l]
#define cc C[l]
#else
  reg *const base_ = regs + t0 * 32;
#define d base_[l * 32 + rd]
#define a base_[l * 32 + ra]
#define b base_[l * 32 + rb]
#define cc base_[l * 32 + rc]
#endif
#ifdef SIMD
#define EACH(...) { if (all) { _Pragma("clang loop vectorize(assume_safety)") for (i32 l = 0; l < L; l++) { __VA_ARGS__; } n = L; } else for (i32 l = 0; l < L; l++) if (pc[t0 + l] == p) { __VA_ARGS__; n++; } break; }
#else
#define EACH(...) { for (i32 l = 0; l < L; l++) if (all || pc[t0 + l] == p) { __VA_ARGS__; n++; } break; }
#endif
#ifdef SIMD
#define PUT(e) EACH(const float v = (e); reg q; q.f = v; d.i = v == v ? q.i : 0x7fc00000)
#else
#define PUT(e) EACH(put(&d, (e)))
#endif
  switch (op) {
    case ADD: EACH(d.i = (i32)((u32)a.i + (u32)b.i))
    case SUB: EACH(d.i = (i32)((u32)a.i - (u32)b.i))
    case MUL: EACH(d.i = (i32)((u32)a.i * (u32)b.i))
    case DIV: EACH(d.i = b.i == 0 ? -1 : b.i == -1 ? (i32)(0u - (u32)a.i) : a.i / b.i)
    case REM: EACH(d.i = b.i == 0 ? a.i : b.i == -1 ? 0 : a.i % b.i)
    case AND: EACH(d.i = a.i & b.i)
    case OR: EACH(d.i = a.i | b.i)
    case SHL: EACH(d.i = (i32)((u32)a.i << (b.i & 31)))
    case SHR: EACH(d.i = (i32)((u32)a.i >> (b.i & 31)))
    case SLT: EACH(d.i = a.i < b.i)
    case SEQ: EACH(d.i = a.i == b.i)
    case FADD: PUT(a.f + b.f)
    case FSUB: PUT(a.f - b.f)
    case FMUL: PUT(a.f * b.f)
    case FMAD: PUT(a.f * b.f + cc.f)
    case FMIN: PUT(a.f != a.f ? b.f : b.f != b.f ? a.f : __builtin_wasm_min_f32(a.f, b.f))
    case FMAX: PUT(a.f != a.f ? b.f : b.f != b.f ? a.f : __builtin_wasm_max_f32(a.f, b.f))
    case FSLT: EACH(d.i = a.f < b.f)
    case FSLE: EACH(d.i = a.f <= b.f)
    case I2F: EACH(d.f = (float)a.i)
    case F2I: EACH(d.i = __builtin_wasm_trunc_saturate_s_i32_f32(a.f))
    case RCP: PUT((float)(1.0 / (double)a.f))
    case RSQRT: PUT((float)(1.0 / __builtin_sqrt((double)a.f)))
    case SIN: case COS: EACH(put(&d, trig(a.f, op - SIN)))
    case SEL: EACH(d.i = a.i ? b.i : cc.i)
    case GET: EACH(const i32 i = idx[t0 + l]; d.i = ra == 0 ? i : ra == 1 ? i % size : ra == 2 ? i / size : ra == 3 ? size : ra == 4 ? l : ra == 5 ? warpNo[w] : ra == 6 ? c : cycle - base)
    case ADDI: EACH(d.i = (i32)((u32)a.i + (u32)imm))
    case LUI: EACH(d.i = imm << 16)
    case ORI: EACH(d.i = a.i | imm)
    case LDC: EACH(d.i = bank[imm])
    case LD: case ST: {
      const i32 store = op == ST ? 32 : 0;
      for (i32 l = 0; l < L; l++) if (all || pc[t0 + l] == p) {
        const i32 ad = a.i + imm; if ((u32)ad >= MEM) { fault = 1; return; }
        const i32 q = c * channels + ad % channels, i = q * QCAP + ((qh[q] + qn[q]) & (QCAP - 1));
        qa[i] = ad; qt[i] = ((t0 + l) << 6) | store | rd; if (store) { qv[i] = d.i; writer[ad * 2] = (launchNo << 16) | p; writer[ad * 2 + 1] = idx[t0 + l]; }
        qn[q]++; n++;
      }
      pending += n; outstanding[w] += n; if (store) totals[3] += n; else { loads[w * 32 + rd] = n; totals[2] += n; }
      break;
    }
    case BRA: EACH((void)0)
  }
  if (rd == 0) for (i32 t = t0; t < t1; t++) REG(t, 0).i = 0;
  if (op >= BZ) {
    i32 lo = 0x7fffffff, same = 1, left = 0;
    for (i32 l = 0; l < L; l++) {
      i32 q = pc[t0 + l]; if (q < 0) continue;
      if (q == p) { n++; q = op == EXIT ? -1 : (op == BZ) == (a.i == 0) ? imm : p + 1; pc[t0 + l] = q; if (q < 0) continue; }
      left++; if (lo != 0x7fffffff && q != lo) same = 0; if (q < lo) lo = q;
    }
    live[w] = left; next[w] = lo; together[w] = same; wake[w] = cycle + 2;
    if (left == 0) { if (outstanding[w] == 0) retire(w); } else if (lo >= N) fault = 2;
  } else {
    const i32 q = op == BRA ? imm : p + 1; if (op == BRA) wake[w] = cycle + 2; else { wake[w] = cycle + 1; if (rd && op != LD && op != ST) ready[w * 32 + rd] = cycle + (slow ? sfu : alu); }
    if (together[w]) { for (i32 t = t0; t < t1; t++) if (pc[t] >= 0) pc[t] = q; next[w] = q; }
    else { i32 lo = 0x7fffffff, same = 1; for (i32 t = t0; t < t1; t++) { i32 v = pc[t]; if (v < 0) continue; if (v == p) pc[t] = v = q; if (lo != 0x7fffffff && v != lo) same = 0; if (v < lo) lo = v; } next[w] = lo; together[w] = same; }
    if (next[w] >= N) fault = 2;
  }
  totals[0]++; totals[1] += n;
#undef a
#undef b
#undef d
#undef cc
}
X(run) i32 run(i32 limit) {
  const i32 stop = cycle + limit;
  while (cycle < stop) {
    if (given < total) giveBlocks();
    if (pending) for (i32 c = 0; c < channels; c++) if (pn[c] && pw[c * PCAP + ph[c]] == cycle) {
      const i32 i = c * PCAP + ph[c], tag = pt[i]; ph[c] = ph[c] + 1 == PCAP ? 0 : ph[c] + 1; pn[c]--; pending--;
      const i32 t = tag >> 6, r = tag & 31, w = t / lanes;
      if (!(tag & 32)) { if (r) REG(t, r).i = pv[i]; const i32 k = w * 32 + r; if (--loads[k] == 0) ready[k] = cycle; }
      if (--outstanding[w] == 0 && live[w] == 0) retire(w);
    }
    const i32 at = cycle & (RING - 1);
    for (i32 c = 0; c < channels; c++) {
      i32 dp = 0;
      if (pending) {
        const i32 open = freeAt[c] <= cycle; i32 pick = -1;
        for (i32 k = 0, o = turn[c]; k < cores; k++) { const i32 q = o * channels + c; dp += qn[q]; if (pick < 0 && qn[q]) pick = o; o = o + 1 == cores ? 0 : o + 1; }
        if (open && pick >= 0) {
          const i32 q = pick * channels + c, i = q * QCAP + qh[q], ad = qa[i], tag = qt[i]; qh[q] = (qh[q] + 1) & (QCAP - 1); qn[q]--; turn[c] = pick + 1 == cores ? 0 : pick + 1; freeAt[c] = cycle + occupy;
          i32 e = ph[c] + pn[c]; if (e >= PCAP) e -= PCAP; e += c * PCAP; pn[c]++; pt[e] = tag; pw[e] = cycle + latency;
          if (tag & 32) mem[ad] = qv[i]; else pv[e] = mem[ad];
        }
      }
      depth[at * channels + c] = dp > 255 ? 255 : dp;
    }
    for (i32 c = 0; c < cores; c++) {
      i32 reason = 1, w0 = last[c];
      for (i32 k = 0; k < warps; k++) {
        w0 = w0 + 1 == warps ? 0 : w0 + 1; const i32 w = c * warps + w0;
        if (!busy[w] || live[w] == 0) { if (busy[w] && reason == 1) reason = 2; continue; }
        if (wake[w] > cycle) { if (reason < 3) reason = 5; continue; }
        const i32 p = next[w], *I = P + p * 8, op = I[0], *ld = loads + w * 32, *rdy = ready + w * 32, x = I[1], y = I[3], z = I[4], v = I[7];
        if (ld[v] || ld[y] || ld[z] || ld[x]) { if (reason < 2 || reason == 5) reason = 2; continue; }
        if (rdy[v] > cycle || rdy[y] > cycle || rdy[z] > cycle || rdy[x] > cycle) { reason = 3; continue; }
        if (op == LD || op == ST) { i32 full = 0; for (i32 m = 0; m < channels; m++) if (qn[c * channels + m] + lanes > QCAP) full = 1; if (full) { if (reason != 3) reason = 4; continue; } }
        issue(c, w, p, I); if (fault) return -1; last[c] = w0; reason = 0; break;
      }
      why[at * cores + c] = reason; totals[16 + c * 8 + reason]++;
    }
    cycle++;
    if (given == total && active == 0) return 1;
  }
  return 0;
}
