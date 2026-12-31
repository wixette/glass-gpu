// The core view (docs/ui-design.md, U10): one core, its warps, and the selected warp's
// instruction written like a sum in columns, one column per lane, with each lane's own
// numbers. Below, all registers of the selected thread; beside, the code, with where each
// of the core's warps is.
//
// The numbers come from two copies of the machine: as it is when a cycle begins, and when
// it ends. Results are written when an instruction issues and can be used some cycles
// later; a load's result comes from memory, and the recording says which number it is.
import { floatOf } from "../gpu/bits.js";
import { SPECIAL, decode, reads, writes } from "../gpu/isa.js";
import { NOW, STATE } from "../gpu/machine.js";
import { num, t } from "../l10n/l10n.js";
import { CODE, LOOK, SELECTED, box, font, text } from "./paint.js";
import { THEME } from "./theme.js";
import { markLane, paintWarp } from "./chip.js";

/** @typedef {import("../gpu/config.js").Config} Config */
/** @typedef {ReturnType<typeof import("../gpu/machine.js").machineState>} MachineState */
/** @typedef {import("./frozen.js").Frozen} Frozen */
/** @typedef {import("./views.js").Hit} Hit */

/**
 * One number in a lane: its bits, read as a fraction or a whole number, and what it waits
 * for if it isn't there yet (STATE.memory or STATE.result, else 0).
 * @typedef {{bits: number, float: boolean, wait: number} | {word: string, wait?: number}} Cell
 */

/** A line of the sum: its label, and each lane's cell; null where the lane sits out. @typedef {{label: string, cells: (Cell | null)[]}} Line */

/** Instructions whose result is a fraction. */
const FLOAT_OUT = new Set(["FADD", "FSUB", "FMUL", "FMAD", "FMIN", "FMAX", "I2F", "RCP", "RSQRT", "SIN", "COS"]);
/** Instructions that read fractions. */
const FLOAT_IN = new Set(["FADD", "FSUB", "FMUL", "FMAD", "FMIN", "FMAX", "FSLT", "FSLE", "F2I", "RCP", "RSQRT", "SIN", "COS"]);
/** Instructions whose result might be either: the number itself decides. */
const GUESS = new Set(["LD", "LDC", "LUI", "ORI", "SEL", "ST"]);
const SIGN = /** @type {Record<string, string>} */ ({
  ADD: "+", ADDI: "+", FADD: "+", SUB: "−", FSUB: "−", MUL: "×", FMUL: "×", DIV: "÷", REM: "mod", AND: "and", OR: "or",
  SHL: "<<", SHR: ">>", SLT: "<", FSLT: "<", SEQ: "=", FSLE: "≤", FMIN: "min", FMAX: "max",
});

/**
 * A register holds 32 bits and doesn't know what they mean (U10). A number that looks like
 * a fraction of sensible size is read as one, if the instruction doesn't say.
 * @param {number} bits
 */
export function looksFloat(bits) {
  if (Math.abs(bits) < 1 << 16) return false;
  const x = Math.abs(floatOf(bits));
  return x > 1e-6 && x < 1e9;
}

/** A number as the core view writes it. @param {number} bits @param {boolean} float @param {boolean} [short] */
export function show(bits, float, short = false) {
  if (!float) return Math.abs(bits) < 1e6 ? num(bits) : `0x${(bits >>> 0).toString(16)}`;
  const x = floatOf(bits), a = Math.abs(x);
  if (Number.isNaN(x)) return "NaN";
  if (!Number.isFinite(x)) return x > 0 ? "∞" : "−∞";
  const s = a && (a < 1e-3 || a >= 1e5) ? x.toExponential(1) : String(+x.toPrecision(a >= 1000 ? 5 : short && a < 1 ? 2 : 3));
  return s.replace("-", "−").replace("e-", "e−").replace("e+", "e");
}

/**
 * Everything the core view shows of one warp place in one cycle.
 * @param {object} o
 * @param {Frozen} o.view
 * @param {Config} o.config
 * @param {Int32Array} o.words      the running launch's program
 * @param {MachineState} o.before   the machine when the cycle begins
 * @param {MachineState} o.after    and when it ends
 * @param {number} o.place
 * @param {number} o.cycle
 */
export function warpAt({ view, config, words, before, after, place, cycle }) {
  const { lanes, warps } = config, { trace } = view, launch = trace.launchAt(cycle), info = view.launches[launch];
  const state = trace.statesAt(cycle)[place], who = state === STATE.empty ? null : trace.warpIn(place, cycle);
  const [i0, i1] = trace.issuesIn(cycle, cycle + 1), { issues, requests, accesses } = trace.recording;
  let row = -1;
  for (let i = i0; i < i1; i++) if (issues.warp[i] === place) row = i;
  const issued = row >= 0, lane0 = place * lanes, now = before.now[NOW.cycle];
  const pc = issued ? issues.pc[row] : who && before.live[place] ? before.next[place] : -1;
  // lanes that take part: those whose thread is at this instruction
  let mask = issued ? issues.mask[row] : 0;
  if (!issued && pc >= 0) for (let l = 0; l < lanes; l++) if (before.pc[lane0 + l] === pc) mask |= 1 << l;
  const d = pc >= 0 && pc < words.length ? decode(words[pc]) : null;
  const sources = d ? reads(d) : [], target = d ? writes(d) : -1;

  /** What a register is waiting for, when the cycle begins. @param {number} r */
  const waitOf = (r) => (r && before.loading[place * 32 + r] > 0 ? STATE.memory : r && before.readyAt[place * 32 + r] > now ? STATE.result : 0);
  /**
   * A load on its way into a register: the number each lane will get, from the recording.
   * @param {number} r @param {number} upTo  the last cycle its request may have been made
   * @returns {Map<number, number> | null} by thread
   */
  const coming = (r, upTo) => {
    const got = new Map();
    for (let q = lower(requests.queued, upTo + 1) - 1; q >= 0 && requests.queued[q] >= info.start; q--) {
      if (requests.warp[q] !== place || requests.store[q]) continue;
      const w = decode(words[requests.pc[q]]);
      if (!w || writes(w) !== r) continue;
      const pcq = requests.pc[q];
      // all requests of that instruction, by this warp, at that cycle
      for (let k = q; k >= 0 && requests.queued[k] === requests.queued[q]; k--) {
        if (requests.warp[k] !== place || requests.pc[k] !== pcq) continue;
        const stop = k + 1 < requests.access.length ? requests.access[k + 1] : accesses.thread.length;
        for (let a = requests.access[k]; a < stop; a++) got.set(accesses.thread[a], accesses.value[a]);
      }
      return got;
    }
    return null;
  };
  const threadOf = (/** @type {number} */ l) => (who ? who.thread + l : -1);
  const on = (/** @type {number} */ l) => !!who && l < who.threads && ((mask >>> l) & 1) === 1;

  /**
   * A register in each lane, as the cycle begins: its number, or the one on its way.
   * @param {number} r @param {boolean | null} float  null: guess from the number
   * @returns {(Cell | null)[]}
   */
  const lanesOf = (r, float) => {
    // An instruction issues once its inputs are there: a load may land early in the same
    // cycle. So its inputs are read after the cycle, except the one it writes itself.
    const late = issued && r !== target, wait = late ? 0 : waitOf(r), loads = wait === STATE.memory || (issued && waitOf(r) === STATE.memory) ? coming(r, cycle - 1) : null;
    return Array.from({ length: lanes }, (_, l) => {
      if (!on(l)) return null;
      const bits = r === 0 ? 0 : loads ? loads.get(threadOf(l)) ?? 0 : (late ? after : before).registers[(lane0 + l) * 32 + r];
      return { bits, float: float ?? looksFloat(bits), wait: issued ? 0 : wait };
    });
  };

  // a warp that arrives in this cycle begins with empty registers: until then, the place still holds the last one's
  const arrives = !!who && !before.live[place] && !!after.live[place];
  /** The lanes that took part in the warp's last instruction before this cycle that writes a register. @param {number} r */
  const wrote = (r) => {
    for (let i = i0 - 1; i >= 0 && issues.cycle[i] >= info.start; i--) {
      if (issues.warp[i] !== place) continue;
      const w = decode(words[issues.pc[i]]);
      if (w && writes(w) === r) return issues.mask[i];
    }
    return 0;
  };
  /**
   * A register of one thread, also of one that sits the instruction out: sitting out changes
   * nothing in a thread, so it is what the thread holds as the cycle begins, or what is on its way (U58).
   * The same goes for registers that the instruction of this cycle doesn't use (U59).
   * @param {number} l @param {number} r @param {boolean | null} float
   * @returns {Cell | null}
   */
  const heldBy = (l, r, float) => {
    if (on(l) && (!issued || r === target || sources.includes(r))) return lanesOf(r, float)[l];
    if (!who || l >= who.threads) return null;
    const wait = arrives ? 0 : waitOf(r), loaded = wait === STATE.memory ? coming(r, cycle - 1)?.get(threadOf(l)) : undefined;
    const bits = r === 0 ? 0 : loaded ?? (arrives ? after : before).registers[(lane0 + l) * 32 + r];
    // what the others of its warp wait for is not on its way to a thread that took no part
    const waits = loaded !== undefined || (wait === STATE.result && ((wrote(r) >>> l) & 1) === 1);
    return { bits, float: float ?? looksFloat(bits), wait: waits ? wait : 0 };
  };

  /** @type {Line[]} */ const lines = [];
  if (d) {
    const name = d.instruction.name, ins = FLOAT_IN.has(name), out = FLOAT_OUT.has(name);
    /** @param {string} label @param {number} r @param {boolean | null} f */
    const line = (label, r, f) => lines.push({ label, cells: lanesOf(r, f) });
    const word = (/** @type {(l: number) => string} */ f) => Array.from({ length: lanes }, (_, l) => (on(l) ? { word: f(l) } : null));
    /** The result, when the instruction issues in this cycle. */
    const result = () => {
      if (target <= 0) return;
      const label = `= r${target}`;
      if (!issued) { lines.push({ label, cells: word(() => "") }); return; }
      if (name === "LD") {
        const loads = coming(target, cycle);
        lines.push({ label, cells: Array.from({ length: lanes }, (_, l) => { if (!on(l)) return null; const bits = loads?.get(threadOf(l)) ?? 0; return { bits, float: looksFloat(bits), wait: STATE.memory }; }) });
        return;
      }
      const wait = after.readyAt[place * 32 + target] > now + 1 ? STATE.result : 0;
      lines.push({ label, cells: Array.from({ length: lanes }, (_, l) => { if (!on(l)) return null; const bits = after.registers[(lane0 + l) * 32 + target]; return { bits, float: out ? true : GUESS.has(name) ? looksFloat(bits) : false, wait }; }) });
    };
    const address = (/** @type {string} */ lead) => {
      const base = lanesOf(d.ra, false);
      lines.push({ label: `${lead}r${d.ra}${d.imm ? (d.imm < 0 ? "−" : "+") + Math.abs(d.imm) : ""}`, cells: base.map((c) => (c && "bits" in c ? (c.wait ? { word: "", wait: c.wait } : { bits: c.bits + d.imm, float: false, wait: 0 }) : c)) });
    };
    if (name === "EXIT" || name === "BRA") { /* nothing to compute */ }
    else if (name === "ST") { line(`r${d.rd}`, d.rd, null); address(t("core.to") + " "); }
    else if (name === "LD") { address(t("core.at") + " "); result(); }
    else if (name === "BZ" || name === "BNZ") {
      line(`r${d.ra}`, d.ra, false);
      const v = lanesOf(d.ra, false);
      lines.push({ label: t("core.jumps"), cells: v.map((c) => (c && "bits" in c ? { word: c.wait ? "" : t((c.bits === 0) === (name === "BZ") ? "core.yes" : "core.no") } : null)) });
    } else if (name === "GET") { lines.push({ label: `%${SPECIAL[d.ra]}`, cells: word(() => "") }); result(); }
    else if (name === "LDC") { lines.push({ label: `c[${d.imm}]`, cells: word(() => "") }); result(); }
    else if (name === "LUI") { lines.push({ label: `${d.imm} << 16`, cells: word(() => "") }); result(); }
    else if (name === "ADDI" || name === "ORI") {
      line(`r${d.ra}`, d.ra, false);
      lines.push({ label: `${name === "ADDI" ? "+" : "or"} ${d.imm}`, cells: word(() => String(d.imm)) });
      result();
    } else {
      const lead = name === "FMAD" ? ["", "× ", "+ "] : name === "SEL" ? [t("core.if") + " ", t("core.then") + " ", t("core.else") + " "]
        : name === "RCP" ? ["1 ÷ "] : name === "RSQRT" ? ["1 ÷ √"] : name === "SIN" || name === "COS" ? [`${name.toLowerCase()} `] : ["", `${SIGN[name] ?? ""} `];
      sources.forEach((r, k) => line(`${lead[k] ?? ""}r${r}`, r, name === "SEL" ? (k === 0 ? false : null) : name === "I2F" ? false : ins ? true : false));
      result();
    }
  }

  // why it waits, in one line
  /** @type {[string, Record<string, string | number>]} */ let why = ["why.empty", {}];
  const failed = cycle === view.end - 1 ? view.failure?.thread ?? -1 : -1;
  if (who && failed >= who.thread && failed < who.thread + who.threads) why = ["why.failed", {}];
  else if (state === STATE.issued) why = ["why.issued", {}];
  else if (state === STATE.branch) why = ["why.branch", {}];
  else if (state === STATE.ready) {
    const core = Math.floor(place / warps), states = trace.statesAt(cycle);
    let turn = -1;
    for (let w = 0; w < warps; w++) if (states[core * warps + w] === STATE.issued) turn = w;
    why = turn >= 0 ? ["why.ready", { n: turn + 1 }] : ["why.readyNone", {}];
  } else if (state === STATE.full) why = ["why.full", {}];
  else if (state === STATE.memory || state === STATE.result) {
    const needs = [...sources, ...(target > 0 ? [target] : [])], r = needs.find((x) => waitOf(x) === state) ?? needs.find((x) => waitOf(x));
    why = pc < 0 ? ["why.done", {}] : r !== undefined ? [state === STATE.memory ? "why.memory" : "why.result", { r: `r${r}` }] : ["why.memoryAny", {}];
  }

  return { place, state, who, issued, pc, mask, instruction: d, lines, sources, target, why, launch, threadOf, lanesOf, heldBy, on };
}

/** @typedef {ReturnType<typeof warpAt>} WarpNow */

/**
 * The registers a program uses, and whether each holds fractions, whole numbers, or either
 * (null): from the instructions that write it.
 * @param {Int32Array} words @returns {{r: number, float: boolean | null}[]}
 */
export function registersOf(words) {
  /** @type {Map<number, Set<string>>} */ const writers = new Map(), used = new Set();
  for (const w of words) {
    const d = decode(w);
    if (!d) continue;
    for (const r of reads(d)) used.add(r);
    const r = writes(d);
    if (r > 0) { used.add(r); writers.set(r, (writers.get(r) ?? new Set()).add(d.instruction.name)); }
  }
  used.delete(0);
  return [...used].sort((a, b) => a - b).map((r) => {
    const names = [...(writers.get(r) ?? [])];
    const float = names.length && names.every((n) => FLOAT_OUT.has(n)) ? true : names.length && names.every((n) => !FLOAT_OUT.has(n) && !GUESS.has(n)) ? false : null;
    return { r, float };
  });
}

/** @param {ArrayLike<number>} a @param {number} v */
function lower(a, v) {
  let lo = 0, hi = a.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < v) lo = m + 1; else hi = m; }
  return lo;
}

// ---- drawing

/**
 * What the core view needs besides the warps.
 * @typedef {object} CoreLook
 * @property {Config} config
 * @property {number} core
 * @property {WarpNow[]} warps     one for each of the core's warp places
 * @property {number} selected     the selected warp place, inside the core
 * @property {number} lane         the selected lane, -1 if the selected thread isn't here
 * @property {string} kernel       the running launch's
 * @property {{text: string, pc: number}[]} code  one line per instruction
 * @property {{r: number, float: boolean | null}[]} registers
 * @property {"numbers" | "code" | "registers"} pane  what a narrow stage shows
 * @property {boolean} small      little room: small rows, and the registers take their turn too
 * @property {boolean} beside      the code has a panel of its own, at the stage's right
 * @property {import("./fade.js").Fade} [fade]  while it plays
 * @property {(place: number, lane: number) => void} pickLane
 */

/**
 * Where the code panel, which is HTML (U16), goes on the canvas. Null when it isn't shown.
 * @typedef {{x: number, y: number, w: number, h: number} | null} Room
 */

/** A number in its column; one that isn't there yet sits on the color of what it waits for. @param {CanvasRenderingContext2D} g @param {Cell | null} c @param {number} x @param {number} y @param {number} w @param {{size?: number, color?: string, weight?: number, short?: boolean}} [o] */
function cell(g, c, x, y, w, { size = 12, color = THEME.text, weight = 400, short = false } = {}) {
  if (!c) { text(g, "·", x, y, { size, color: THEME.text3, align: "center" }); return; }
  const wait = c.wait ?? 0, s = "word" in c ? c.word : show(c.bits, c.float, short);
  if (wait) { g.globalAlpha = wait === STATE.memory ? 0.75 : 0.6; box(g, x - w / 2, y - 8, w, 15, 4, LOOK[wait]); g.globalAlpha = 1; }
  g.font = font(size, weight);
  const wide = g.measureText(s).width;
  if (wide > w) size = Math.max(9, (size * w * 0.97) / wide);
  text(g, s, x, y, { size, color: wait ? "#fff" : color, align: "center", max: w + 2, weight });
}

/**
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {CoreLook} look
 * @returns {{hits: Hit[], code: Room}}
 */
export function paintCore(g, w, h, look) {
  const { config, warps: all, selected } = look, { lanes, warps } = config, phone = look.small;
  /** @type {Hit[]} */ const hits = [];
  /** @type {Room} */ let code = null;
  // the core's name, the selected warp's instructions (U18) and the choice of a narrow stage
  // are HTML, in the bar above
  if (phone && look.pane === "code") return { hits, code: { x: 0, y: 0, w, h } };
  if (phone && look.pane === "registers") { paintRegisters(g, 0, 0, w, h, look, 1); return { hits, code }; }

  // everything grows a little with the room, up to a half more
  const z = phone ? 1 : Math.max(1, Math.min(1.5, h / 390, w / 520)), W = w, at = all[selected], pt = (/** @type {number} */ n) => Math.round(n * (1 + (z - 1) * 0.5) * 2) / 2;
  // the core's warps: a lane is a column, the same columns as the sum below
  const alone = lanes * warps === 1, left = phone ? (alone ? 74 : 50) : Math.round((alone ? 84 : 64) * z), count = Math.min(lanes, 8), from = look.lane >= 0 ? Math.floor(look.lane / 8) * 8 : 0, pitch = (W - left) / count;
  const allPitch = (W - left) / lanes, cellSize = Math.max(3, Math.min(phone ? 13 : 21 * z, allPitch - (lanes > 8 ? 1 : 4))), rowH = phone ? 18 : Math.round(27 * z), top = phone ? 2 : 4;
  for (let k = 0; k < warps; k++) {
    const y = top + k * rowH, mine = k === selected, now = all[k], cy = y + (rowH - cellSize) / 2;
    if (mine) box(g, -6, y, W + 12, rowH, 6, THEME.raised);
    // with room for one thread only, there is no warp to speak of
    const size = phone ? 12 : pt(13), long = t("core.warp", { n: k + 1 });
    g.font = font(size, 600);
    // the number must be seen: a long word gives way to a short one
    const name = alone && now.who ? t("trail.thread", { n: now.who.thread }) : g.measureText(long).width > left - 6 ? t("core.warpShort", { n: k + 1 }) : long;
    text(g, name, 0, y + rowH / 2, { weight: mine ? 600 : 400, size, color: mine ? "#fff" : THEME.text2, max: left - 6 });
    paintWarp(g, { state: now.state, mask: now.who ? (now.issued ? now.mask : 2 ** now.who.threads - 1) : 0 }, lanes, left + (allPitch - cellSize) / 2, cy, cellSize, allPitch - cellSize, look.fade, look.core * warps + k);
    if (mine && count < lanes) box(g, left + from * allPitch, cy + cellSize + 2, count * allPitch, 2, 1, SELECTED);
    const laneAt = (/** @type {number} */ px) => Math.min(lanes - 1, Math.floor((px - left) / allPitch));
    hits.push({
      x: 0, y, w: W, h: rowH, act: (px) => look.pickLane(look.core * warps + k, px < left ? Math.max(0, look.lane) : laneAt(px)),
      spot: (px) => (px < left ? { x: -6, y, w: W + 12, h: rowH } : { x: left + laneAt(px) * allPitch + (allPitch - cellSize) / 2, y: cy, w: cellSize, h: cellSize }),
    });
  }

  if (look.lane >= 0) markLane(g, look.lane, left + (allPitch - cellSize) / 2, top + selected * rowH + (rowH - cellSize) / 2, cellSize, allPitch - cellSize);

  // the selected warp: why it waits, its instruction, and the sum in columns
  const sum = top + warps * rowH + (phone ? 12 : 22 * z);
  let y = sum;
  const [whyKey, whyArgs] = at.why;
  text(g, t(whyKey, whyArgs), 0, y, { color: at.state === STATE.issued ? LOOK[STATE.issued] : THEME.text2, size: phone ? 12 : pt(13), max: W });
  const row = phone ? 16 : Math.round(19 * z);
  if (at.pc >= 0 && look.code[at.pc]) {
    y += phone ? 17 : 23 * z;
    const lead = text(g, look.code[at.pc].text.split(/\s*;/)[0], 0, y, { weight: 600, size: phone ? 12 : pt(14), color: "#fff", max: W - (count < lanes ? 110 : 0), face: CODE });
    // the source's own remark, if it has one
    const note = look.code[at.pc].text.split(/\s*;\s*/, 2)[1];
    if (note && !phone) text(g, note, lead + 14, y, { size: pt(12), color: THEME.text3, max: W - lead - 14 - (count < lanes ? 110 : 0) });
    if (count < lanes) text(g, t("core.lanes", { from: from + 1, to: from + count }), W, y, { size: 12, color: THEME.text2, align: "right" });
    y += phone ? 17 : 24 * z;
    // the selected lane's column goes on through the sum
    if (look.lane >= 0 && at.lines.length) box(g, left + (look.lane - from) * pitch + 1, y - row / 2, pitch - 2, at.lines.length * row, 4, THEME.raised);
    for (const line of at.lines) {
      text(g, line.label, 0, y, { size: phone ? 12 : pt(12), color: THEME.text2, max: left - 6 });
      for (let l = 0; l < count; l++) {
        const k = from + l, me = k === look.lane;
        cell(g, line.cells[k], left + (l + 0.5) * pitch, y, pitch - 3, { size: pitch < 44 ? 11 : pt(12), color: me ? "#fff" : THEME.text2, weight: me ? 600 : 400, short: phone });
      }
      y += row;
    }
  }

  if (!phone) {
    // as if the instruction had four lines, so that the registers stay where they are
    const ry = Math.round(Math.max(y, sum + 47 * z + 4 * row) + 2);
    if (!look.beside && look.pane === "code") code = { x: 0, y: ry, w: W, h: h - ry };
    else paintRegisters(g, 0, ry, W, h - ry, look, z);
  }
  return { hits, code };
}

/** All registers of the selected thread, in a box as high as they need. @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} w @param {number} h  the room there is @param {CoreLook} look @param {number} z  the scale */
function paintRegisters(g, x, y, w, h, look, z) {
  if (h < 40) return;
  const at = look.warps[look.selected], lane = look.lane, used = look.registers, head = 32, pad = 12;
  const th = lane >= 0 && at.who ? at.threadOf(lane) : -1;
  let row = Math.round(20 * z), cols = Math.max(3, Math.min(6, Math.floor((w - 2 * pad) / (92 * z)))), high = Math.ceil(used.length / cols);
  // too little room: closer rows first, then more columns
  if (head + high * row + 6 > h) row = 17;
  if (head + high * row + 6 > h) { high = Math.max(1, Math.floor((h - head - 6) / row)); cols = Math.ceil(used.length / high); }
  const cw = (w - 2 * pad) / cols, fits = cw >= 62, need = Math.min(h, head + high * row + 8);
  box(g, x, y, w, need, 10, THEME.panel, THEME.line);
  text(g, th >= 0 ? t("core.registersOf", { n: th }) : t("core.registers"), x + pad, y + 17, { weight: 600, size: 13, max: w - 2 * pad });
  if (th < 0) {
    if (look.warps.some((x) => x.who)) text(g, t("core.pickThread"), x + pad, y + 38, { size: 12, color: THEME.text2, max: w - 2 * pad });
    return;
  }
  if (!fits) { text(g, t("core.noRoom"), x + pad, y + 38, { size: 12, color: THEME.text2, max: w - 2 * pad }); return; }
  used.forEach(({ r, float }, i) => {
    const cx = x + pad + Math.floor(i / high) * cw, cy = y + head + 7 + (i % high) * row, now = at.sources.includes(r) || at.target === r;
    const c = at.heldBy(lane, r, float) ?? { bits: 0, float: false, wait: 0 };
    text(g, `r${r}`, cx, cy, { size: 12, color: now ? "#fff" : THEME.text3, weight: now ? 600 : 400 });
    cell(g, c, cx + 26 + (cw - 34) / 2, cy, cw - 34, { color: now ? "#fff" : THEME.text2, weight: now ? 600 : 400, size: cw < 76 ? 11 : z > 1.2 ? 13 : 12 });
  });
}
