// The chip view (docs/ui-design.md, U9): it reads from top to bottom. Threads wait for a
// core at the top, the cores run them, and their requests go down the wires to the memory
// channels, where they wait for their turn and then travel through a tube as long as the
// memory's delay, one step per cycle.
import { STATE } from "../gpu/machine.js";
import { num, t } from "../l10n/l10n.js";
import { CODE, FONT, IDLE, LOOK, REQUEST, SELECTED, box, laneLook, paintLane, paintRequest, paintState, text } from "./paint.js";
import { THEME } from "./theme.js";

/** @typedef {import("./frozen.js").Chip} Chip */
/** @typedef {import("./frozen.js").Thread} Thread */
/** @typedef {import("./views.js").Hit} Hit */

/**
 * What the chip view needs besides the chip.
 * @typedef {object} ChipLook
 * @property {import("../gpu/config.js").Config} config
 * @property {string} stage          the running launch's name
 * @property {(pc: number) => string} instruction  of the running launch, as text
 * @property {Thread | null} selected
 * @property {number} core           the selected core
 * @property {boolean} [fill]         uses all the height, so that two chips side by side line up
 * @property {boolean} done          the cycle is past the frame's end
 * @property {import("./fade.js").Fade} [fade]  while it plays
 * @property {number} [side]          of two chips, which
 * @property {(core: number) => void} pickCore
 * @property {(place: number, lane: number) => void} pickLane
 */

/** The most room a chip is drawn in: beyond it, it stands in the middle. */
const WIDEST = 1240;

/**
 * One warp: a row of lanes, the same at every level (U6). A lane whose thread takes part
 * in the instruction has the warp's color; one that sits out is gray.
 * @param {CanvasRenderingContext2D} g @param {{state: number, mask: number}} p @param {number} lanes
 * @param {number} x @param {number} y @param {number} cell @param {number} gap
 * @param {import("./fade.js").Fade} [fade]  while it plays, lanes fade (U46) @param {number} [place]  the warp's, by which its lanes are known from one drawing to the next
 */
export function paintWarp(g, p, lanes, x, y, cell, gap, fade, place = 0) {
  const pad = Math.min(3, gap), on = p.state !== STATE.empty;
  if (cell >= 5) box(g, x - pad, y - pad, lanes * (cell + gap) - gap + 2 * pad, cell + 2 * pad, cell / 4 + pad, on ? THEME.control : THEME.raised);
  for (let l = 0; l < lanes; l++) {
    const cx = x + l * (cell + gap), has = on && (p.mask >>> l) & 1;
    if (fade?.on) paintLane(g, fade.to(place * 64 + l, laneLook(has ? p.state : STATE.empty, on && !has && cell >= 5, cell < 5 || on ? THEME.control : THEME.raised, cell)), cx, y, cell);
    else if (cell < 5) box(g, cx, y, cell, cell, 1, has ? LOOK[p.state] : THEME.control);
    else if (on && !has) box(g, cx, y, cell, cell, cell / 4, IDLE);
    else paintState(g, has ? p.state : STATE.empty, cx, y, cell, cell);
  }
}

/**
 * One warp where there is no room for single lanes: a bar, colored for the share of them that take part.
 * @param {CanvasRenderingContext2D} g @param {{state: number, mask: number}} p @param {number} lanes
 * @param {number} x @param {number} y @param {number} w @param {number} h
 */
function paintBar(g, p, lanes, x, y, w, h) {
  let n = 0;
  for (let l = 0; l < lanes; l++) n += (p.mask >>> l) & 1;
  box(g, x, y, w, h, Math.min(1, h / 2), THEME.control);
  if (p.state !== STATE.empty && n) box(g, x, y, (w * n) / lanes, h, Math.min(1, h / 2), LOOK[p.state]);
}

/**
 * The white mark around the selected lane of a warp. It reaches over the gap, so it is drawn
 * once all warps are there: or else the next lane and the next warp would cover a part of it.
 * @param {CanvasRenderingContext2D} g @param {number} lane @param {number} x  the warp's, as for paintWarp @param {number} y @param {number} cell @param {number} gap
 */
export function markLane(g, lane, x, y, cell, gap) {
  const cx = x + lane * (cell + gap);
  if (cell >= 6) box(g, cx - 2, y - 2, cell + 4, cell + 4, cell / 3, null, SELECTED, 2);
  else if (cell >= 1.5) { g.strokeStyle = SELECTED; g.lineWidth = 1.5; g.strokeRect(cx - 1.75, y - 1.75, cell + 3.5, cell + 3.5); }
}

/**
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {Chip} chip @param {ChipLook} look
 * @returns {Hit[]}
 */
export function paintChip(g, w, h, chip, look) {
  if (w <= WIDEST) return paintAll(g, w, h, chip, look);
  const x = Math.round((w - WIDEST) / 2);
  g.save();
  g.translate(x, 0);
  const hits = paintAll(g, WIDEST, h, chip, look);
  g.restore();
  return hits.map(({ spot, ...hit }) => ({ ...hit, x: hit.x + x, ...(spot && { spot: (/** @type {number} */ a, /** @type {number} */ b) => { const r = spot(a, b); return { ...r, x: r.x + x }; } }) }));
}

/** @type {typeof paintChip} */
function paintAll(g, w, h, chip, look) {
  const { config, selected } = look, { cores, warps, lanes, channels, latency } = config;
  /** @type {Hit[]} */ const hits = [];
  const cols = Math.min(cores, 4), rows = Math.ceil(cores / cols), many = channels > 8, fast = chip.span > 6;
  // little room: a narrow stage, or one too low for a core's name over its warps
  const small = w < 480 || (h - 64 - (many ? 128 : 114) - (rows - 1) * 12) / rows < 36 + warps * 3;
  const sp = small ? 6 : 12, hTop = small ? 24 : 40, hFull = many ? (small ? Math.max(34, Math.min(64, h * 0.34)) : 104) : small ? 40 : 84, wires = many ? (small ? 18 : 24) : small ? 14 : 30;
  const gap = lanes > 8 ? (small ? 0 : 1) : small || w < 560 ? 2 : 3, side = small || lanes > 8 ? 6 : 12, cw = (w - (cols - 1) * sp) / cols;
  const vg = Math.min(gap + 2, 5);
  // on a phone the memory gives some of its height to cores whose warps would be too thin to see
  const roomFor = (/** @type {number} */ mem) => (h - hTop - sp - mem - wires - (rows - 1) * sp) / rows;
  const hMem = small && many ? Math.max(34, hFull - rows * Math.max(0, 8 + warps * 3 - roomFor(hFull))) : hFull, ch0 = roomFor(hMem);
  // two halves of a phone have no room for the cores' names
  const tight = ch0 < (look.fill && rows > 1 ? 44 : 34), head = tight ? 5 : small ? 18 : 28;
  // the running instruction stands below the warps, if they leave it a line of its own
  const foot = !small && rows === 1 && ch0 >= head + 36 + warps * 6 + (warps - 1) * vg ? 28 : 0;
  const cell = Math.min((cw - 2 * side - (lanes - 1) * gap) / lanes, (ch0 - head - foot - 8 - (warps - 1) * vg) / warps, 32);
  // too small for single lanes: bars as wide as the core, which share the height that it has
  const bars = cell < 1.5, edge = Math.min(4, ch0 / 5), above = bars && tight ? edge : head;
  const pitch = bars ? Math.min(7, (ch0 - above - foot - edge) / warps) : cell + vg, thick = bars ? pitch * 0.65 : cell;
  const bw = bars ? cw - 2 * side : lanes * (cell + gap) - gap, bh = warps * pitch - (pitch - thick), ch = Math.min(ch0, above + bh + foot + (small ? 8 : 12));
  // room left over goes to the wires first, so that the requests' way is longer; then the chip
  // stands in the middle
  const over = Math.max(0, h - (hTop + sp + rows * (ch + sp) - sp + wires + hMem)), more = Math.min(over, look.fill ? Infinity : many ? 40 : 130), y0 = Math.floor((over - more) / 2);
  const yc = y0 + hTop + sp, ym = yc + rows * (ch + sp) - sp + wires + more;
  const mem = Math.min(hMem, h - ym);
  /** The selected thread, if it is in a warp place now. */
  const mine = (() => {
    if (!selected || look.done || selected.launch !== chip.launch) return null;
    const place = selected.core * warps + selected.warp, who = chip.places[place]?.who;
    return who && selected.thread >= who.thread && selected.thread < who.thread + who.threads ? { place, lane: selected.thread - who.thread } : null;
  })();

  // the threads that wait for a core, a block at a time; the words before them have the room they need, whatever the number
  const says = small ? "chip.waitingShort" : "chip.waiting";
  g.font = `600 ${small ? 12 : 14}px ${FONT}`;
  const wide = g.measureText(t(says, { stage: look.stage, n: 8888 })).width + 14;
  const lw = Math.min(w / 2, Math.max(small ? 124 : 200, wide)), room = w - lw, bx = Math.min(room / Math.max(1, chip.queue.length), small ? 12 : 22), bs = Math.max(1.5, bx - Math.min(4, bx * 0.3)), by = y0 + (hTop - bs) / 2;
  const xb = (/** @type {number} */ k) => lw + k * bx;
  const waiting = look.done ? t("chip.allDone") : t(says, { stage: look.stage, n: chip.waiting });
  text(g, waiting, 0, y0 + hTop / 2, { weight: 600, size: small ? 12 : 14, max: lw - 10 });
  chip.queue.forEach((b, k) => box(g, xb(k), by, bs, bs, bs / 5, b.taken && !look.done ? null : look.done ? null : "#95a5a8", b.taken || look.done ? (bs < 4 ? null : THEME.line) : null));

  // where each core is, and the port its wires leave from
  const at = (/** @type {number} */ k) => [(k % cols) * (cw + sp), yc + Math.floor(k / cols) * (ch + sp)];
  const each = (w - (channels - 1) * (many ? 2 : sp)) / channels, mx = (/** @type {number} */ m) => m * (each + (many ? 2 : sp));
  /** @param {number} a @param {number} b @param {number} u @param {number} v @param {string} color @param {number} width */
  const line = (a, b, u, v, color, width) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(a, b); g.lineTo(u, v); g.stroke(); };
  /** A wire leaves a core and enters a channel straight down. @type {typeof line} */
  const wire = (a, b, u, v, color, width) => { const m = (b + v) / 2; g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(a, b); g.bezierCurveTo(a, m, u, m, u, v); g.stroke(); };
  // a block that a core takes in this cycle comes down to it
  if (!look.done) chip.queue.forEach((b, k) => { if (b.now) line(xb(k) + bs / 2, by + bs, at(b.core)[0] + cw / 2, at(b.core)[1], THEME.text2, 2); });

  // wires: every core reaches every channel, and one lights up in the cycle a request or its answer uses it
  if (many) text(g, t("chip.channels", { n: channels }), 0, ym - wires / 2, { weight: 600, size: small ? 11 : 13 });
  else {
    const port = (/** @type {number} */ k) => /** @type {[number, number]} */ ([at(k)[0] + cw / 2, at(k)[1] + ch]);
    for (let k = 0; k < cores; k++) for (let m = 0; m < channels; m++) wire(...port(k), mx(m) + each / 2, ym, THEME.control, 1);
    if (!look.done) {
      if (fast) {
        for (let k = 0; k < cores; k++) for (let m = 0; m < channels; m++) {
          const v = (chip.wire[k * channels + m] * 8) / chip.span;
          if (v > 0) { g.globalAlpha = Math.min(1, v); wire(...port(k), mx(m) + each / 2, ym, REQUEST, 2); g.globalAlpha = 1; }
        }
      } else for (const x of chip.wires) wire(...port(x.core), mx(x.channel) + each / 2, ym, mine && x.place === mine.place ? SELECTED : REQUEST, 2);
    }
  }

  // the cores
  for (let k = 0; k < cores; k++) {
    const [x, y] = at(k), on = k === look.core;
    box(g, x, y, cw, ch, small ? 7 : 10, THEME.panel, on ? SELECTED : THEME.edge, on ? 2 : 1);
    if (!tight) text(g, cw < 64 ? `${k + 1}` : t("chip.core", { n: k + 1 }), x + side, y + head / 2 + 1, { weight: 600, size: small ? 12 : 13, max: cw - side - 3 });
    hits.push({ x, y, w: cw, h: ch, act: () => look.pickCore(k) });
    const wx = x + (cw - bw) / 2, wy = y + above + Math.max(0, (ch - above - foot - bh - (bars ? edge : 6)) / 2);
    let running = "";
    for (let i = 0; i < warps; i++) {
      const place = k * warps + i, p = look.done ? { ...chip.places[place], state: STATE.empty } : chip.places[place], ty = wy + i * pitch;
      if (bars) paintBar(g, p, lanes, wx, ty, bw, thick);
      else paintWarp(g, p, lanes, wx, ty, cell, gap, look.fade, (look.side ?? 0) * 512 + place);
      if (p.issued) running = look.instruction(p.pc);
      if (cell >= 12 && p.who) hits.push({ x: wx, y: ty - 2, w: bw, h: cell + 4, act: (px) => look.pickLane(place, Math.min(lanes - 1, Math.floor(px / (cell + gap)))), spot: (px) => ({ x: wx + Math.min(lanes - 1, Math.floor(px / (cell + gap))) * (cell + gap), y: ty, w: cell, h: cell }) });
    }
    if (mine && Math.floor(mine.place / warps) === k) markLane(g, mine.lane, wx, wy + (mine.place % warps) * pitch, cell, gap);
    if (foot && !fast) text(g, running || t("chip.idle"), x + side, y + ch - 14, { size: 12, color: running ? LOOK[STATE.issued] : THEME.text3, face: running ? CODE : undefined, max: cw - 2 * side });
  }

  // memory: each channel has its queue, and a tube as long as the delay, one step per cycle
  for (let m = 0; m < channels; m++) {
    const x = mx(m), now = chip.memory[m], queue = look.done ? [] : fast ? new Array(Math.round(now.waited)).fill(-1) : now.queue, pipe = look.done || fast ? [] : now.pipe;
    const busy = Math.min(1, now.taken / chip.span);
    /** @param {number} place @param {number} cx @param {number} cy @param {number} r */
    const dot = (place, cx, cy, r) => {
      paintRequest(g, cx, cy, r);
      if (mine && place === mine.place && r >= 2) { g.beginPath(); g.arc(cx, cy, r + 1.5, 0, 7); g.strokeStyle = SELECTED; g.lineWidth = 1.5; g.stroke(); }
    };
    /** @param {number} a @param {number} b @param {number} c @param {number} d @param {number} r */
    const glow = (a, b, c, d, r) => { if (!fast || look.done) return; g.globalAlpha = 0.1 + 0.9 * busy; box(g, a, b, c, d, r, REQUEST); g.globalAlpha = 1; };
    if (many) {
      // upright: the queue on top, the tube below it
      const qh = mem * 0.3, step = (mem - qh - 6) / latency, d = Math.max(1, Math.min(each - 4, 6)), across = Math.max(1, Math.floor((each - 3) / (d + 1)));
      const fit = across * Math.max(0, Math.floor((qh - 4) / (d + 1))), tw = Math.max(2, Math.min(each - 4, 10)), tx = x + (each - tw) / 2, ty = ym + qh + 2;
      box(g, x, ym, each, mem, 3, THEME.panel, THEME.line);
      for (let i = 0; i < Math.min(queue.length, fit); i++) dot(queue[i], x + each / 2 + ((i % across) - (Math.min(across, queue.length) - 1) / 2) * (d + 1), ym + qh - 2 - d / 2 - Math.floor(i / across) * (d + 1), d / 2);
      box(g, tx, ty, tw, mem - qh - 5, tw / 2, THEME.well, THEME.line);
      glow(tx, ty, tw, mem - qh - 5, tw / 2);
      for (const q of pipe) dot(q.place, x + each / 2, ty + (q.age + 0.5) * step, Math.min(tw / 2 - 0.5, Math.max(1.3, step * 0.6)));
      continue;
    }
    box(g, x, ym, each, mem, small ? 7 : 10, THEME.panel, THEME.edge);
    const pad = small ? 5 : 12, inner = each - 2 * pad, d = small ? 3.4 : 8, yq = ym + (small ? 10 : 34), yp = ym + mem - (small ? 9 : 16), fit = Math.floor(inner / (d + 2));
    if (!small) text(g, t(each < 150 ? "chip.channelShort" : "chip.channel", { n: m + 1 }), x + pad, ym + 14, { weight: 600, max: inner });
    for (let i = 0; i < Math.min(queue.length, fit); i++) dot(queue[i], x + pad + d / 2 + i * (d + 2), yq, d / 2);
    if (queue.length > fit && !small) text(g, `+${num(queue.length - fit)}`, x + each - pad, yq - 12, { size: 12, color: THEME.text2, align: "right" });
    if (!queue.length && !small) text(g, t("chip.nobody"), x + pad, yq, { size: 12, color: THEME.text3, max: inner });
    box(g, x + pad - 2, yp - d / 2 - 2, inner + 4, d + 4, d, THEME.well, THEME.edge);
    if (!small) for (let i = 1; i < latency && inner / latency > 2; i++) line(x + pad + (i * inner) / latency, yp + d / 2, x + pad + (i * inner) / latency, yp + d / 2 + 2, THEME.edge, 1);
    glow(x + pad - 2, yp - d / 2 - 2, inner + 4, d + 4, d);
    for (const q of pipe) dot(q.place, x + pad + ((q.age + 0.5) * inner) / latency, yp, Math.min(d / 2, inner / latency / 2 + 0.6));
  }
  return hits;
}
