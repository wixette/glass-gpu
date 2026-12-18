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
import { LOOK, ORANGE, SELECTED, box, font, paintState, text } from "./paint.js";
import { paintWarp } from "./chip.js";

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
  if (state === STATE.issued) why = ["why.issued", {}];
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

  // the next cycle this warp issues, in this launch
  let next = -1;
  for (let i = i1; i < issues.cycle.length && issues.cycle[i] < info.end; i++) if (issues.warp[i] === place) { next = issues.cycle[i]; break; }

  return { place, state, who, issued, pc, mask, instruction: d, lines, sources, target, why, next, launch, threadOf, lanesOf, on };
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
 * @property {(place: number, lane: number) => void} pickLane
 * @property {(cycle: number) => void} seek
 * @property {(at: (pc: number) => boolean) => void} toWhere  the next time the selected warp issues an instruction there
 * @property {{of: Int8Array, count: number} | null} plain  the kernel's sentences, if it has them (U15)
 * @property {boolean} plainOn    the code panel shows them
 * @property {() => void} togglePlain
 */

/** Where the code panel is scrolled to: it moves only when the line would leave it. */
let codeFrom = 0;

/** A number in its column; one that isn't there yet sits on the color of what it waits for. @param {CanvasRenderingContext2D} g @param {Cell | null} c @param {number} x @param {number} y @param {number} w @param {{size?: number, color?: string, weight?: number, short?: boolean}} [o] */
function cell(g, c, x, y, w, { size = 12, color = "#e6e6e6", weight = 400, short = false } = {}) {
  if (!c) { text(g, "·", x, y, { size, color: "#777", align: "center" }); return; }
  const wait = c.wait ?? 0, s = "word" in c ? c.word : show(c.bits, c.float, short);
  if (wait) { g.globalAlpha = wait === STATE.memory ? 0.75 : 0.6; box(g, x - w / 2, y - 8, w, 15, 4, LOOK[wait]); g.globalAlpha = 1; }
  g.font = font(size, weight);
  const wide = g.measureText(s).width;
  if (wide > w) size = Math.max(9, (size * w * 0.97) / wide);
  text(g, s, x, y, { size, color: wait ? "#fff" : color, align: "center", max: w + 2, weight });
}

/**
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {CoreLook} look
 * @returns {Hit[]}
 */
export function paintCore(g, w, h, look) {
  const { config, warps: all, selected } = look, { lanes, warps } = config, phone = w < 480, narrow = w < 760;
  /** @type {Hit[]} */ const hits = [];
  const at = all[selected], x = phone ? 4 : 8, codeW = narrow ? 0 : Math.min(300, w * 0.36), W = w - 2 * x - (codeW ? codeW + 12 : 0);
  // the first line is the core's name, and on a narrow stage the buttons for what it shows (#panes)
  const top = 34;
  text(g, t("chip.core", { n: look.core + 1 }), x, 14, { size: 16, weight: 600, color: "#fff", max: narrow ? W - 250 : W });
  if (phone && look.pane === "code") { paintCode(g, x, top, w - 2 * x, h - top - 4, look, hits); return hits; }
  if (phone && look.pane === "registers") { paintRegisters(g, x, top, w - 2 * x, h - top - 4, look); return hits; }

  // the core's warps: a lane is a column, the same columns as the sum below
  const left = phone ? 52 : 64, count = Math.min(lanes, 8), from = look.lane >= 0 ? Math.floor(look.lane / 8) * 8 : 0, pitch = (W - left) / count;
  const allPitch = (W - left) / lanes, cellSize = Math.max(3, Math.min(phone ? 13 : 22, allPitch - (lanes > 8 ? 1 : 4))), rowH = phone ? 17 : 27;
  for (let k = 0; k < warps; k++) {
    const y = top + k * rowH, mine = k === selected, now = all[k];
    if (mine) box(g, x - 4, y - 3, W + 8, rowH - (phone ? 0 : 1), 6, "#333");
    text(g, t("core.warp", { n: k + 1 }), x, y + cellSize / 2, { weight: 600, size: phone ? 12 : 13, color: mine ? "#fff" : "#c4c4c4", max: left - 6 });
    paintWarp(g, { state: now.state, mask: now.who ? (now.issued ? now.mask : 2 ** now.who.threads - 1) : 0 }, lanes, x + left + (allPitch - cellSize) / 2, y, cellSize, allPitch - cellSize, mine ? look.lane : -1);
    if (mine && count < lanes) box(g, x + left + from * allPitch, y + cellSize + 2, count * allPitch, 2, 1, SELECTED);
    hits.push({ x, y: y - 3, w: W, h: rowH, act: (px) => look.pickLane(look.core * warps + k, px < left ? Math.max(0, look.lane) : Math.min(lanes - 1, Math.floor((px - left) / allPitch))) });
  }

  // the selected warp: why it waits, its instruction, and the sum in columns
  let y = top + warps * rowH + (phone ? 4 : 10);
  const [whyKey, whyArgs] = at.why;
  const nextW = at.next >= 0 ? (phone ? 26 : 140) : 0;
  text(g, t(whyKey, whyArgs), x, y + 8, { color: at.state === STATE.issued ? LOOK[STATE.issued] : "#c4c4c4", size: phone ? 12 : 13, max: W - nextW });
  if (at.next >= 0) {
    if (!phone) text(g, t("core.next"), x + W - 18, y + 8, { color: ORANGE, align: "right", max: nextW - 22 });
    g.fillStyle = ORANGE; g.beginPath(); g.moveTo(x + W - 12, y + 3); g.lineTo(x + W - 3, y + 8.5); g.lineTo(x + W - 12, y + 14); g.fill();
    hits.push({ x: x + W - nextW, y: y - 6, w: nextW, h: 28, act: () => look.seek(at.next) });
  }
  if (at.pc >= 0 && look.code[at.pc]) {
    y += phone ? 20 : 26;
    text(g, look.code[at.pc].text, x, y, { weight: 600, size: phone ? 13 : 14, color: "#fff", max: W - (count < lanes ? 110 : 0) });
    if (count < lanes) text(g, t("core.lanes", { from: from + 1, to: from + count }), x + W, y, { size: 12, color: "#a8a8a8", align: "right" });
    const row = phone ? 16 : 18;
    y += phone ? 16 : 20;
    for (const line of at.lines) {
      text(g, line.label, x, y, { size: 12, color: "#c4c4c4", max: left - 6 });
      for (let l = 0; l < count; l++) {
        const k = from + l, me = k === look.lane;
        cell(g, line.cells[k], x + left + (l + 0.5) * pitch, y, pitch - 3, { size: pitch < 44 ? 10.5 : 12, color: me ? "#fff" : "#d0d0d0", weight: me ? 600 : 400, short: phone });
      }
      y += row;
    }
  } else y += phone ? 20 : 26;

  if (!phone) {
    const ry = Math.max(y + 6, top + warps * rowH + 10 + 26 + 20 + 4 * 18);
    if (narrow && look.pane === "code") paintCode(g, x, ry, W, h - ry - 4, look, hits);
    else paintRegisters(g, x, ry, W, h - ry - 4, look);
  }
  if (codeW) paintCode(g, w - codeW - x, 4, codeW, h - 8, look, hits);
  return hits;
}

/** All registers of the selected thread. @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} w @param {number} h @param {CoreLook} look */
function paintRegisters(g, x, y, w, h, look) {
  if (h < 40) return;
  const at = look.warps[look.selected], lane = look.lane;
  box(g, x, y, w, h, 10, "#242424", "#4a4a4a");
  const th = lane >= 0 && at.who ? at.threadOf(lane) : -1;
  text(g, th >= 0 ? t("core.registersOf", { n: th }) : t("core.registers"), x + 12, y + 14, { weight: 600, color: "#d8d8d8", max: w - 24 });
  if (th < 0) return;
  const used = look.registers, rows = Math.floor((h - 26) / 17);
  if (rows * Math.floor((w - 20) / 62) < used.length) { text(g, t("core.noRoom"), x + 12, y + 32, { size: 12, color: "#a8a8a8", max: w - 24 }); return; }
  const cols = Math.max(w > 420 ? 5 : w > 300 ? 4 : 3, Math.ceil(used.length / rows)), cw = (w - 20) / cols, high = Math.ceil(used.length / cols);
  used.forEach(({ r, float }, i) => {
    const cx = x + 12 + Math.floor(i / high) * cw, cy = y + 34 + (i % high) * 17, now = at.sources.includes(r) || at.target === r;
    const c = at.lanesOf(r, float)[lane] ?? { bits: 0, float: false, wait: 0 };
    text(g, `r${r}`, cx, cy, { size: 12, color: now ? "#fff" : "#8c8c8c", weight: now ? 600 : 400 });
    cell(g, c, cx + 26 + (cw - 34) / 2, cy, cw - 34, { color: now ? "#fff" : "#b8b8b8", weight: now ? 600 : 400, size: cw < 76 ? 11 : 12 });
  });
}

/** The code, with a mark for each of the core's warps where it is. @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} w @param {number} h @param {CoreLook} look @param {Hit[]} hits */
function paintCode(g, x, y, w, h, look, hits) {
  // the switch: instructions, or the same program in plain words
  if (look.plain) {
    const label = t(look.plainOn ? "core.instructions" : "core.plain");
    g.font = font(12, 600);
    const lw = g.measureText(label).width + 12;
    hits.push({ x: x + w - lw - 10, y, w: lw + 10, h: 28, act: look.togglePlain });
    if (look.plainOn) { paintPlain(g, x, y, w, h, look, look.plain, hits, lw + 14); return; }
    paintInstructions(g, x, y, w, h, look, hits, lw + 14);
    return;
  }
  paintInstructions(g, x, y, w, h, look, hits, 0);
}

/**
 * The program in plain words: its sentences, with the marks of the core's warps by the one
 * each is in. Selecting a sentence goes to the next time the selected warp gets there.
 * @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} w @param {number} h @param {CoreLook} look
 * @param {{of: Int8Array, count: number}} plain @param {Hit[]} hits @param {number} right  room kept for the switch
 */
function paintPlain(g, x, y, w, h, look, plain, hits, right) {
  const { warps, selected } = look, at = warps[selected], lw = warps.length * 12, row = 16, inner = w - 40 - lw;
  box(g, x, y, w, h, 10, "#242424", "#4a4a4a");
  paintSwitchLabel(g, x, y, w, look, right);
  text(g, t("core.program", { name: look.kernel }), x + 20 + lw, y + 15, { weight: 600, color: "#d8d8d8", max: w - 32 - lw - right });
  const mine = at.pc >= 0 ? plain.of[at.pc] : 0;
  const all = Array.from({ length: plain.count + 1 }, (_, n) => (n ? wrap(g, `${n}. ${t(`plain.${look.kernel}.${n}`)}`, inner) : []));
  // where the list starts: the selected warp's sentence must be in view
  let first = 1;
  const room = h - 40, height = (/** @type {number} */ a, /** @type {number} */ b) => { let sum = 0; for (let n = a; n <= b; n++) sum += all[n].length * row + 6; return sum; };
  while (first < mine && height(first, mine) > room) first++;
  let ry = y + 36;
  for (let n = first; n <= plain.count && ry < y + h - 8; n++) {
    const lines = all[n], top = ry - row / 2, tall = lines.length * row;
    if (n === mine) box(g, x + 5, top - 2, w - 10, tall + 4, 4, "#3f3f3f");
    warps.forEach((o, i) => { if (o.state && o.pc >= 0 && plain.of[o.pc] === n) paintState(g, o.state, x + 8 + i * 12, ry - 5, 10, 10); });
    lines.forEach((s, i) => { if (ry + i * row < y + h - 6) text(g, s, x + 20 + lw, ry + i * row, { color: n === mine ? "#fff" : "#c4c4c4", max: inner }); });
    hits.push({ x, y: top, w, h: tall, act: () => look.toWhere((pc) => plain.of[pc] === n) });
    ry += tall + 6;
  }
}

/** Words broken into lines that fit. @param {CanvasRenderingContext2D} g @param {string} s @param {number} max */
function wrap(g, s, max) {
  g.font = font(13, 400);
  /** @type {string[]} */ const out = [];
  let line = "";
  for (const word of s.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > max) { out.push(line); line = word; } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/** The numbers of the core's warps above the marks. @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} w @param {CoreLook} look @param {number} right */
function paintSwitchLabel(g, x, y, w, look, right) {
  if (!look.plain) return;
  const label = t(look.plainOn ? "core.instructions" : "core.plain");
  text(g, label, x + w - 10, y + 15, { size: 12, weight: 600, color: ORANGE, align: "right", max: Math.max(0, right - 14) });
  look.warps.forEach((_, i) => text(g, String(i + 1), x + 13 + i * 12, y + 15, { size: 11, align: "center", color: i === look.selected ? "#fff" : "#8c8c8c" }));
}

/** The instructions. @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} w @param {number} h @param {CoreLook} look @param {Hit[]} hits @param {number} right */
function paintInstructions(g, x, y, w, h, look, hits, right) {
  const { code, warps, selected } = look, at = warps[selected], row = 17, k = Math.max(1, Math.floor((h - 34) / row)), lw = warps.length * 12;
  if (at.pc >= 0 && (at.pc < codeFrom + 1 || at.pc > codeFrom + k - 2)) codeFrom = at.pc - (k >> 1);
  codeFrom = Math.max(0, Math.min(code.length - k, codeFrom));
  box(g, x, y, w, h, 10, "#242424", "#4a4a4a");
  text(g, t("core.program", { name: look.kernel }), x + 20 + lw, y + 15, { weight: 600, color: "#d8d8d8", max: w - 32 - lw - right });
  if (look.plain) paintSwitchLabel(g, x, y, w, look, right);
  else warps.forEach((_, i) => text(g, String(i + 1), x + 13 + i * 12, y + 15, { size: 11, align: "center", color: i === selected ? "#fff" : "#8c8c8c" }));
  if (at.pc >= codeFrom && at.pc < codeFrom + k) box(g, x + 5, y + 38 + (at.pc - codeFrom) * row - row / 2, w - 10, row, 4, "#3f3f3f");
  warps.forEach((o, i) => { if (o.state && o.pc >= codeFrom && o.pc < codeFrom + k) paintState(g, o.state, x + 8 + i * 12, y + 38 + (o.pc - codeFrom) * row - 5, 10, 10); });
  for (let i = 0; i < k && codeFrom + i < code.length; i++) {
    const p = codeFrom + i, ry = y + 38 + i * row;
    text(g, String(p), x + 32 + lw, ry, { size: 12, align: "right", color: "#8c8c8c" });
    const [ins, note] = code[p].text.split(/\s*;\s*/, 2);
    const used = text(g, ins, x + 42 + lw, ry, { color: p === at.pc ? "#fff" : "#c4c4c4", max: w - 50 - lw });
    if (note && w - 50 - lw - used > 40) text(g, `; ${note}`, x + 54 + lw + used, ry, { size: 12, color: "#7a7a7a", max: w - 62 - lw - used });
    hits.push({ x, y: ry - row / 2, w, h: row, act: () => look.toWhere((pc) => pc === p) });
  }
}
