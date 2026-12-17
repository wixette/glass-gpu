// The page mockups. Every number comes from data.js, recorded from real runs. Layout only: shapes, colors and words are placeholders.
'use strict';
const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), LONG = q.has('long'), phone = () => innerWidth <= 700, n = (x) => x.toLocaleString('en');
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), ints = (s) => new Int32Array(bytes(s).buffer), D = window.DATA, SPIN = bytes(D.spin), css = (v) => '#' + v.toString(16).padStart(6, '0'), PALETTE = D.colors.map(css);
// the made-up test language: every word about 40% longer, with accents
const ACCENT = { a: 'å', e: 'é', i: 'î', o: 'ö', u: 'ü', c: 'ç', n: 'ñ' }, t = (s) => (LONG ? s.replace(/[A-Za-z]{2,}/g, (w) => w.replace(/[aeioucn]/g, (c) => ACCENT[c]) + 'åöîéü'.slice(0, Math.ceil(w.length * 0.4))) : s);
const COLOR = ['#262626', '#00a888', '#8a8a8a', '#2370cd', '#5c5c5c', '#e76624', '#5c5c5c'], NAME = ['no threads', 'running', 'ready, not its turn', 'waiting for memory', 'waiting for a result', 'waiting for a queue', 'just after a branch'];

for (const r of Object.values(D.runs)) { // unpack
  const W = (r.W = r.cores * r.warps), packed = bytes(r.states); r.state = Uint8Array.from({ length: r.end * W }, (_, i) => (packed[i >> 1] >> (4 * (i & 1))) & 15);
  r.queue = bytes(r.queues); r.pc = bytes(r.pcs); r.mask = r.lanes > 8 ? ints(r.masks) : bytes(r.masks); r.done = ints(r.pixelCycle); r.slot = bytes(r.pixelSlot); const placed = ints(r.placed);
  r.issues = Array.from({ length: W }, () => []); r.given = Array.from({ length: W }, () => []); let k = 0; for (let i = 0; i < r.state.length; i++) if (r.state[i] === 1) r.issues[i % W].push([Math.floor(i / W), k++]); for (let i = 0; i < placed.length; i += 3) r.given[placed[i + 1]].push([placed[i], placed[i + 2]]);
}
const last = (list, c) => { let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m][0] <= c) lo = m + 1; else hi = m; } return lo ? list[lo - 1][1] : -1; };

const LESSONS = [['Look inside', '5 minutes', 'done'], ['One thread per pixel', '10 minutes', 'step 2 of 4'], ['Corners, triangles, pixels', '10 minutes', ''], ['Waiting for memory', '15 minutes', ''], ['A neural network on a GPU', '15 minutes', ''], ['Learning, one step', '15 minutes', '']];
const STEPS = [
  { level: 'picture', title: 'A picture made of threads', text: 'This cube is 1,024 pixels. The GPU runs the same small program once for every pixel. Each of those runs is called a thread.', task: 'Press Play and watch the threads fill in the picture.' },
  { level: 'chip', title: 'Who made this pixel?', text: 'This small GPU has 4 cores. Each thread runs on one of them, so every pixel was made by one core.', task: 'Select a core, and its pixels light up.' },
  { level: 'core', title: 'Eight threads in step', text: 'A core runs its threads in groups of eight, called warps. All eight do the same instruction in the same cycle, each with its own numbers.', task: 'Press +1 a few times, and watch which warp runs.' },
  { level: 'core', title: 'While one waits, another works', text: 'Blue is a warp waiting for memory. Each core has four warps, so it can run another one in the meantime.', task: 'Find a moment when all four warps wait.' },
];
const S = { run: 'std', live: true, spin: 0, cycle: 0, pixel: 528, level: 'laptop', tab: 'start', step: -1, compare: false, open: false, pane: 'lanes', playing: false };
const R = () => D.runs[S.run], core = (r = R()) => Math.floor(r.slot[S.pixel] / r.warps), END = () => (S.compare ? Math.max(D.runs.std.end, D.runs.one.end) : R().end);

// ---- drawing
function surface(id) { const c = $(id), w = c.clientWidth, h = c.clientHeight, k = devicePixelRatio || 1; if (w < 8 || h < 8) return null; if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); } const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); g.textBaseline = 'middle'; return { g, w, h }; }
const font = (size, weight = 400) => `${weight} ${size}px "Roboto Flex", system-ui, sans-serif`;
// text never leaves the room it is given: it shrinks to "…"
function text(g, s, x, y, { size = 13, color = '#e6e6e6', align = 'left', weight = 400, max = 1e4, raw = false } = {}) { g.font = font(size, weight); g.fillStyle = color; g.textAlign = align; let out = raw ? s : t(s); if (g.measureText(out).width > max) { while (out.length > 1 && g.measureText(out + '…').width > max) out = out.slice(0, -1); out += '…'; window.CUT = (window.CUT ?? 0) + 1; } g.fillText(out, x, y); return g.measureText(out).width; }
const box = (g, x, y, w, h, r, fill, stroke, lw = 1) => { if (w <= 0 || h <= 0) return; g.beginPath(); g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
let hits = []; const hot = (x, y, w, h, act) => hits.push([x, y, w, h, act]);

function paintPicture(g, x0, y0, size, r, { live = false, mark = false, sel = true } = {}) {
  const p = size / 32, gap = p > 5 && !live ? 0.6 : 0, c0 = core(r);
  for (let i = 0; i < 1024; i++) { const done = live || r.done[i] <= S.cycle; g.globalAlpha = done && mark && Math.floor(r.slot[i] / r.warps) !== c0 ? 0.45 : 1; g.fillStyle = done ? PALETTE[SPIN[(live ? S.spin * 1024 : 0) + i]] : '#2c2c2c'; g.fillRect(x0 + (i % 32) * p, y0 + (i >> 5) * p, p - gap + (gap ? 0 : 0.4), p - gap + (gap ? 0 : 0.4)); }
  g.globalAlpha = 1; if (live || !sel) return; const x = x0 + (S.pixel % 32) * p, y = y0 + (S.pixel >> 5) * p; g.lineWidth = 2; g.strokeStyle = '#000'; g.strokeRect(x - 3, y - 3, p + 6, p + 6); g.strokeStyle = '#fff'; g.strokeRect(x - 1.5, y - 1.5, p + 3, p + 3);
}
// STAND-IN for the 3D laptop: a flat screen, a flat body, a square chip
function paintLaptop(g, w, h) {
  const ph = w < 480, k = Math.min((h - 24) / 400, (w - 24) / 560), X = (x) => w / 2 + x * k, Y = (y) => (h - 400 * k) / 2 + y * k;
  box(g, X(-190), Y(0), 380 * k, 262 * k, 14 * k, '#2e2e2e', '#555'); box(g, X(-178), Y(12), 356 * k, 238 * k, 4, '#0c0c0c'); const s = 226 * k; paintPicture(g, X(0) - s / 2, Y(18), s, R(), { live: S.live, sel: false });
  g.beginPath(); g.moveTo(X(-190), Y(270)); g.lineTo(X(190), Y(270)); g.lineTo(X(270), Y(400)); g.lineTo(X(-270), Y(400)); g.closePath(); g.fillStyle = '#333'; g.fill(); g.strokeStyle = '#555'; g.lineWidth = 1; g.stroke();
  const c = 92 * k; g.strokeStyle = '#8a8a8a'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(0), Y(289)); g.lineTo(X(0), Y(250)); g.stroke(); g.setLineDash([]); box(g, X(0) - c / 2, Y(289), c, c, 6, '#1b1b1b', '#ffb340', 2); text(g, 'Glass', X(0), Y(289) + c * 0.38, { size: Math.max(10, 17 * k), align: 'center', weight: 600, raw: true }); text(g, 'GPU', X(0), Y(289) + c * 0.64, { size: Math.max(10, 17 * k), align: 'center', weight: 600, raw: true });
  g.strokeStyle = '#ffb340'; g.lineWidth = 2; g.strokeRect(X(0) - s / 2 - 2, Y(18) - 2, s + 4, s + 4); hot(X(-190), Y(0), 380 * k, 262 * k, () => go({ level: 'picture' })); hot(X(0) - c / 2, Y(289), c, c, () => go({ level: 'chip' }));
  if (!ph) { text(g, 'Shows the picture', X(206), Y(100), { color: '#c4c4c4', max: w - X(206) - 8 }); text(g, 'Makes the picture', X(66), Y(335), { color: '#c4c4c4', max: 150 * k }); }
}
// one warp: a row of lanes, the same at every level
function paintWarp(g, r, s, x, y, cell, gap) {
  const c = Math.min(S.cycle, r.end - 1), over = S.cycle >= r.end, st = over ? 0 : r.state[c * r.W + s], i = last(r.issues[s], c), f = last(r.given[s], c), mine = !over && r.slot[S.pixel] === s && c >= r.launches[2].start && f === S.pixel - (S.pixel % r.lanes);
  for (let l = 0; l < r.lanes; l++) { const on = st && (st !== 1 || (r.mask[i] >>> (r.lanes - 1 - l)) & 1), cx = x + l * (cell + gap); box(g, cx, y, cell, cell, cell / 4, on ? COLOR[st] : '#2a2a2a', st || cell < 5 ? null : '#383838'); if (mine && l === S.pixel % r.lanes) box(g, cx - 2, y - 2, cell + 4, cell + 4, cell / 3, null, '#fff', 2); }
}
function paintChip(g, x0, y0, w, h, r) {
  const small = w < 480, cols = r.cores > 4 && !small ? 4 : 2, rows = r.cores / cols, sp = small ? 6 : 12, many = r.channels > 4, memH = small ? 28 : many ? 50 : 58, cw = (w - (cols - 1) * sp) / cols, ch = (h - memH - rows * sp) / rows, gap = r.lanes > 8 ? 1 : small ? 2 : 3, side = small || r.lanes > 8 ? 7 : 14, inline = ch < 62, head = inline ? 0 : ch < 100 ? 23 : 30, left = inline ? 20 : 0;
  const vg = Math.min(gap + 2, 5), cell = Math.max(2, Math.min((cw - 2 * side - left - (r.lanes - 1) * gap) / r.lanes, (ch - head - (inline ? 8 : 10) - (r.warps - 1) * vg) / r.warps, 26)), c = Math.min(S.cycle, r.end - 1);
  for (let k = 0; k < r.cores; k++) { const x = x0 + (k % cols) * (cw + sp), y = y0 + Math.floor(k / cols) * (ch + sp), on = k === core(r); box(g, x, y, cw, ch, 10, '#242424', on ? '#fff' : '#4a4a4a', on ? 2 : 1); text(g, inline ? `${k + 1}` : `Core ${k + 1}`, x + (inline ? 8 : 12), y + (inline ? ch / 2 : head / 2 + 2), { color: '#d8d8d8', weight: 600, max: cw - 20 });
    const bw = r.lanes * cell + (r.lanes - 1) * gap, bh = r.warps * cell + (r.warps - 1) * vg, by = y + head + Math.max(0, (ch - head - 8 - bh) / 2) + (inline ? 4 : 0); for (let i = 0; i < r.warps; i++) paintWarp(g, r, k * r.warps + i, x + left + (cw - left - bw) / 2, by + i * (cell + vg), cell, gap); hot(x, y, cw, ch, () => pickCore(r, k)); }
  const y = y0 + h - memH, mx = small ? 78 : 12, each = (w - mx - 10) / r.channels, room = memH - (small ? 10 : 34); box(g, x0, y, w, memH, 10, '#242424', '#4a4a4a'); text(g, 'Memory', x0 + 12, y + (small ? 15 : 15), { color: '#d8d8d8', weight: 600, max: small ? 62 : w / 2 });
  for (let m = 0; m < r.channels; m++) { const q0 = S.cycle >= r.end ? 0 : r.queue[c * r.channels + m], d = many ? 4 : 6, st = d + 2, across = Math.max(1, Math.floor((each - 6) / st)), down = many ? Math.max(1, Math.floor(room / st)) : 1; for (let i = 0; i < across * down; i++) box(g, x0 + mx + m * each + (i % across) * st, y + memH - 8 - d - Math.floor(i / across) * st, d, d, 1.5, i < q0 ? COLOR[3] : '#363636'); if (!many && !small) text(g, `Channel ${m + 1}`, x0 + mx + m * each, y + 33, { size: 12, color: '#a8a8a8', max: each - 8 }); }
  return cell;
}
function paintCode(g, x, y, w, h, r, s) {
  const c = Math.min(S.cycle, r.end - 1), L = r.launches.find((l) => c < l.end), src = D.source[L.name], pc = r.pc[last(r.issues[s], c)] ?? 0, row = 17, k = Math.floor((h - 34) / row), from = Math.max(0, Math.min(src.length - k, pc - (k >> 1)));
  box(g, x, y, w, h, 10, '#242424', '#4a4a4a'); text(g, `Program: ${L.name}`, x + 12, y + 15, { weight: 600, color: '#d8d8d8', max: w - 24 }); for (let i = 0; i < k && from + i < src.length; i++) { const ry = y + 38 + i * row; if (from + i === pc) box(g, x + 6, ry - row / 2, w - 12, row, 4, '#4a3a1c'); text(g, String(from + i), x + 34, ry, { size: 12, align: 'right', color: '#8c8c8c', raw: true }); text(g, src[from + i], x + 44, ry, { color: from + i === pc ? '#fff' : '#c4c4c4', max: w - 54, raw: true }); }
}
function paintRegisters(g, x, y, w, h, r, s) {
  box(g, x, y, w, h, 10, '#242424', '#4a4a4a'); text(g, `Registers of warp ${(s % r.warps) + 1}`, x + 12, y + 15, { weight: 600, color: '#d8d8d8', max: w - 24 }); const rows = Math.floor((h - 34) / 17), lanes = Math.min(r.lanes, 8), cw = (w - 46) / lanes; // room only: no values were recorded
  for (let i = 0; i < rows; i++) { text(g, `r${i + 1}`, x + 12, y + 38 + i * 17, { size: 12, color: '#8c8c8c', raw: true }); for (let l = 0; l < lanes; l++) box(g, x + 40 + l * cw, y + 31 + i * 17, cw - 4, 13, 3, '#343434'); } return { rows, cw };
}
function paintCore(g, w, h, r) {
  const ph = w < 480, c0 = core(r), sel = r.slot[S.pixel], c = Math.min(S.cycle, r.end - 1); if (ph && S.pane === 'code') return paintCode(g, 10, 4, w - 20, h - 10, r, sel); if (ph && S.pane === 'registers') return paintRegisters(g, 10, 4, w - 20, h - 10, r, sel);
  const codeW = ph ? 0 : 290, W = w - (ph ? 20 : 24 + codeW + 12), x = ph ? 10 : 12, top = ph ? 2 : 34, gap = r.lanes > 8 ? 2 : 5, label = 20, cell = Math.max(4, Math.min((W - (r.lanes - 1) * gap) / r.lanes, ph ? (h - top - 4) / r.warps - label - 4 : 24)), rowH = ph ? (h - top - 4) / r.warps : cell + label + 5, inline = !ph && r.lanes <= 8; if (!ph) text(g, `Core ${c0 + 1}`, x, 18, { size: 16, weight: 600, color: '#fff' });
  if (inline) { const a = LONG ? 78 : 58, size = 22; for (let k = 0; k < r.warps; k++) { const s = c0 * r.warps + k, y = top + k * 27, st = r.state[c * r.W + s], lx = x + a + r.lanes * (size + 4) + 10; text(g, `Warp ${k + 1}`, x, y + 11, { weight: 600, color: '#d8d8d8', max: a - 4 }); paintWarp(g, r, s, x + a, y, size, 4); text(g, NAME[st], lx, y + 11, { color: '#a8a8a8', max: x + W - lx }); } }
  else for (let k = 0; k < r.warps; k++) { const s = c0 * r.warps + k, y = top + k * rowH, st = r.state[c * r.W + s], f = last(r.given[s], c), a = text(g, `${ph ? `Core ${c0 + 1}, warp` : 'Warp'} ${k + 1}`, x, y + 9, { weight: 600, color: '#d8d8d8' }); text(g, NAME[st] + (st && !ph ? `, threads ${n(f)} to ${n(f + r.lanes - 1)}` : ''), x + a + 12, y + 9, { color: '#a8a8a8', max: W - a - 12 }); paintWarp(g, r, s, x, y + label, cell, gap); }
  if (!ph) { paintCode(g, w - codeW - 12, 12, codeW, h - 24, r, sel); const y = top + r.warps * (inline ? 27 : rowH) + 8; return window.REGS = paintRegisters(g, x, y, W, h - y - 12, r, sel); }
}
function paintCompare(g, w, h) {
  const ph = w < 480, sp = ph ? 8 : 16, hw = (w - sp * 3) / 2; [['std', '4 warps per core'], ['one', '1 warp per core']].forEach(([k, name], i) => { const r = D.runs[k], x = sp + i * (hw + sp), done = r.done.filter((c) => c <= S.cycle).length, th = S.level === 'chip' && !ph ? 64 : 0;
    if (S.level === 'chip') { if (th) paintPicture(g, x, 10, th, r, { sel: false }); text(g, name, x + (th ? th + 12 : 0), th ? 26 : 12, { weight: 600, size: ph ? 13 : 15, max: hw - th - 12 }); if (th) text(g, `${n(done)} of 1,024 pixels`, x + th + 12, 50, { color: '#a8a8a8', max: hw - th - 12 }); paintChip(g, x, th ? 84 : 26, hw, h - (th ? 94 : 32), r); return; }
    const size = Math.min(hw, h - 64); text(g, name, x + hw / 2, 16, { weight: 600, size: ph ? 13 : 15, align: 'center', max: hw }); paintPicture(g, x + (hw - size) / 2, 32, size, r, { sel: false }); text(g, `${n(done)} of 1,024 pixels`, x + hw / 2, 32 + size + 16, { color: '#a8a8a8', align: 'center', max: hw }); });
}
function drawView() {
  hits = []; const s = surface('view'); if (!s) return; const { g, w, h } = s; if (S.compare) return paintCompare(g, w, h); if (S.level === 'laptop') return paintLaptop(g, w, h); const cover = phone() && document.body.classList.contains('reading'); if (S.level === 'core' && !cover) return paintCore(g, w, h, R());
  if (S.level === 'chip' && !cover) { const m = phone() ? 10 : 12; window.CELL = paintChip(g, m, m, w - 2 * m, h - 2 * m, R()); return; }
  const size = Math.min(w - 20, h - (phone() ? 34 : 48)), x = (w - size) / 2, y = phone() ? 6 : 12; paintPicture(g, x, y, size, R(), { live: S.live }); text(g, S.live ? 'Running at full speed' : `${n(R().done.filter((c) => c <= S.cycle).length)} of 1,024 pixels done`, w / 2, y + size + (phone() ? 14 : 18), { color: '#a8a8a8', align: 'center', max: w - 20 });
  hot(x, y, size, size, (px, py) => { S.pixel = Math.floor((py / size) * 32) * 32 + Math.floor((px / size) * 32); if (S.live) go({ live: false }); else seek(R().done[S.pixel] - 20); });
}
const cache = new Map(), ORDER = [3, 1, 4, 2, 6, 5, 0];
function overview(r, w, h, scale) { const key = [r.end, r.cores, w, h, scale].join(); if (cache.has(key)) return cache.get(key); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), rowH = h / r.cores, per = scale / w; for (let x = 0; x < w; x++) { const c0 = Math.floor(x * per), c1 = Math.max(c0 + 1, Math.floor((x + 1) * per)); if (c1 > r.end) break; for (let k = 0; k < r.cores; k++) { const sum = [0, 0, 0, 0, 0, 0, 0]; for (let q1 = c0; q1 < c1; q1++) for (let i = 0; i < r.warps; i++) sum[r.state[q1 * r.W + k * r.warps + i]]++; let y = k * rowH; const all = (c1 - c0) * r.warps; for (const o of ORDER) { const hh = (sum[o] / all) * (rowH - 1); g.fillStyle = COLOR[o]; g.fillRect(x, y, 1, hh); y += hh; } } } cache.set(key, c); return c; }
function drawTime() {
  const s = surface('whole'); if (s) { const { g, w, h } = s, scale = END(), head = (x, a, b) => { g.fillStyle = '#ffb340'; g.fillRect(x - 1, a, 2, b - a); g.beginPath(); g.moveTo(x - 5, a - 5); g.lineTo(x + 5, a - 5); g.lineTo(x, a + 2); g.fill(); };
    if (S.compare) { const hh = h / 2; ['std', 'one'].forEach((k, i) => { const r = D.runs[k], y = i * hh; text(g, `${i ? '1 warp' : '4 warps'} per core: ${n(r.end)} cycles`, 0, y + 8, { size: 12, color: '#c4c4c4', max: w }); g.drawImage(overview(r, Math.floor(w), Math.floor(hh - 20), scale), 0, y + 17); }); [0, hh].forEach((y, i) => { const x = (S.cycle / scale) * w; g.fillStyle = '#ffb340'; if (S.cycle < D.runs[i ? 'one' : 'std'].end) g.fillRect(x - 1, y + 15, 2, hh - 17); }); }
    else { const r = R(); g.drawImage(overview(r, Math.floor(w), Math.floor(h - 16), scale), 0, 16); const xs = r.launches.map((l) => (l.start / scale) * w); text(g, 'Corners, triangles', 0, 5, { size: 12, color: '#a8a8a8', max: 190 }); text(g, 'Pixels', Math.max(xs[2] + 6, 204), 5, { size: 12, color: '#a8a8a8' }); g.fillStyle = '#fff'; for (const x of xs.slice(1)) g.fillRect(x, 16, 1, h - 16); head((S.cycle / scale) * w, 14, h); } }
  const z = S.compare ? null : surface('near'); if (z) { const { g, w, h } = z, r = R(), left = LONG ? 82 : 58, u = phone() ? 5 : 7, span = Math.floor((w - left) / u), c0 = Math.max(0, Math.min(r.end - span, S.cycle - (span >> 1))), rowH = h / r.warps; nearAt = { left, u, c0 }; for (let k = 0; k < r.warps; k++) { text(g, `Warp ${k + 1}`, 0, (k + 0.5) * rowH, { size: 12, color: '#a8a8a8', max: left - 6 }); for (let i = 0; i < span; i++) { g.fillStyle = COLOR[r.state[(c0 + i) * r.W + core() * r.warps + k]]; g.fillRect(left + i * u, k * rowH + 1, u - 1, rowH - 3); } } g.strokeStyle = '#ffb340'; g.lineWidth = 2; g.strokeRect(left + (S.cycle - c0) * u - 1.5, 1, u + 2, h - 2); }
}
let nearAt = null;

// ---- the dock
const SHEETS = {
  start: () => `<h2>${t('What happens inside a GPU?')}</h2><p>${t('The chip in this laptop is drawing the cube, all 1,024 pixels of it, again and again. You can stop it at any moment and look inside.')}</p><p><button class="go big" data-do="lesson">${t('Start the first lesson')}</button></p><p class="small">${t('It takes 5 minutes. Or look around by yourself: select the screen or the chip.')}</p>`,
  lessons: () => `<ul class="list">${LESSONS.map(([a, b, c], i) => `<li><button data-do="lesson"><b>${i}. ${t(a)}</b><span class="small">${t(b)}</span>${c ? `<em>${t(c)}</em>` : ''}</button></li>`).join('')}</ul>`,
  references: () => `<h2>${t('Words')}</h2><dl>${[['Thread', 'One run of the program, with its own numbers.'], ['Warp', 'Threads that do the same instruction together: 8 here, 32 on an NVIDIA GPU.'], ['Lane', 'The part of a core that does one thread’s work.'], ['Core', 'Runs several warps, one instruction at a time.'], ['Channel', 'One of the ways into memory.']].map(([a, b]) => `<dt>${t(a)}</dt><dd>${t(b)}</dd>`).join('')}</dl><h3>${t('More')}</h3><ul class="list">${['All 37 instructions', 'Colors and shapes', 'How real GPUs differ'].map((a) => `<li><button>${t(a)}</button></li>`).join('')}</ul>`,
  look: () => `<h2>${t('Looking around')}</h2><p>${t('This is one frozen picture. Select a pixel, a core or a moment on the timeline.')}</p><p><button data-do="lesson">${t('Go on with lesson 1, step 2')}</button></p>`,
};
const bar = (label, first, end) => `<div class="bar"><span class="small">${t(label)}</span><button data-do="leave">${t('Leave')}</button><button data-do="prev" ${first ? 'disabled' : ''}>${t('Back')}</button><button class="go" data-do="next" ${end ? 'disabled' : ''}>${t('Next')}</button></div>`;
function drawDock() {
  if (S.compare) $('sheet').innerHTML = `${bar('Lesson 3, step 4 of 6', true, true)}<h2>${t('What if there were only one warp?')}</h2><p>${t('Both GPUs do the same 24,613 instructions. With one warp per core, nobody can take over while it waits for memory.')}</p><p class="turn"><b>${t('Your turn:')}</b> ${t('Press Play. How far is the right one when the left one is done?')}</p>`;
  else if (S.step >= 0) { const s = STEPS[S.step]; $('sheet').innerHTML = `${bar(`Lesson 1, step ${S.step + 1} of 4`, S.step === 0, S.step === 3)}<h2>${t(s.title)}</h2><p>${t(s.text)}</p><p class="turn"><b>${t('Your turn:')}</b> ${t(s.task)}</p>`; }
  else $('sheet').innerHTML = SHEETS[S.tab === 'start' && !S.live ? 'look' : S.tab](); $('sheet').scrollTop = 0;
}

// ---- state
function draw() {
  const inside = S.level === 'chip' || S.level === 'core', learning = S.step >= 0 || S.compare, r = R(); document.body.className = [S.compare ? 'compare' : S.live ? '' : 'frozen', S.live && S.tab === 'start' && !learning ? 'home' : '', learning ? 'inlesson' : '', !learning && S.tab !== 'start' ? 'reading' : '', S.open ? 'open' : '', S.level === 'core' ? 'atcore' : ''].join(' ');
  for (const b of $('levels').children) { b.classList.toggle('on', b.dataset.v === S.level); b.disabled = S.compare && !['picture', 'chip'].includes(b.dataset.v); } for (const b of $('panes').children) b.classList.toggle('on', b.dataset.v === S.pane); for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.v === (learning ? 'lessons' : S.tab));
  $('thumb').hidden = S.compare || !inside; for (const [id, show] of [['freeze', S.live], ['play', !S.live], ['back', !S.live], ['step', !S.live], ['speed', !S.live], ['live', !S.live && !S.compare], ['details', !S.live], ['whole', !S.live], ['near', !S.live && !S.compare], ['legend', !S.live]]) $(id).hidden = !show;
  $('play').textContent = t(S.playing ? 'Pause' : 'Play'); $('details').textContent = t(S.open ? 'Less' : 'More'); $('clock').textContent = S.live ? `${n(D.cycles[S.spin])} ${t('cycles for this picture')}` : phone() ? n(S.cycle) : `${t('Cycle')} ${n(S.cycle)} / ${n(END())}`;
  $('setup').textContent = `${t('Cube')}, ${t(S.run === 'big' ? 'Big GPU' : 'Standard GPU')} ▾`; const x = S.pixel % 32, y = S.pixel >> 5, where = `core ${core() + 1}, warp ${(r.slot[S.pixel] % r.warps) + 1}, lane ${(S.pixel % r.lanes) + 1}`;
  $('status').textContent = t(S.compare ? 'Two GPUs, the same picture, the same cycle' : S.live ? 'The GPU is running' : phone() ? `Pixel (${x}, ${y}): ${where}` : `Pixel (${x}, ${y}): thread ${S.pixel}, ${where}, ${r.done[S.pixel] <= S.cycle ? 'finished' : 'finishes'} in cycle ${n(r.done[S.pixel])}`);
  const th = $('thumb').hidden ? null : surface('thumb'); if (th) { const s = Math.min(th.w, th.h) - 10; paintPicture(th.g, (th.w - s) / 2, (th.h - s) / 2, s, r, { mark: true }); } drawView(); if (!S.live) drawTime();
}
// one rule ties zooming to time: the chip and the core are only shown in a frozen picture
function go(to) { const was = S.live; Object.assign(S, to); if (S.level === 'chip' || S.level === 'core') S.live = false; if (S.live) { S.playing = false; S.open = false; if (S.level !== 'picture') S.level = 'laptop'; } if (was && !S.live && to.cycle === undefined) S.cycle = Math.max(0, R().done[S.pixel] - 22); drawDock(); draw(); if (S.live) spin(); }
const seek = (c) => { S.cycle = Math.max(0, Math.min(END() - 1, Math.round(c))); draw(); }, step = (i) => go({ step: i, live: false, level: STEPS[i].level, tab: 'lessons', run: 'std', compare: false });
function pickCore(r, k) { if (k === core(r) && !S.compare) return go({ level: 'core' }); let best = -1; for (let i = 0; i < 1024; i++) if (Math.floor(r.slot[i] / r.warps) === k && (best < 0 || Math.abs(r.done[i] - S.cycle) < Math.abs(r.done[best] - S.cycle))) best = i; if (best >= 0) S.pixel = best; draw(); }
const ACT = { lesson: () => step(1), leave: () => go({ step: -1, compare: false, tab: 'lessons', level: S.level }), prev: () => step(S.step - 1), next: () => step(S.step + 1) };
$('sheet').onclick = (e) => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) ACT[b.dataset.do](); };
$('tabs').onclick = (e) => { const v = e.target.dataset.v; if (v) go({ tab: v, step: -1, compare: false }); }; $('levels').onclick = (e) => { const b = e.target; if (b.dataset.v && !b.disabled) go({ level: b.dataset.v, open: false }); }; $('panes').onclick = (e) => { if (e.target.dataset.v) { S.pane = e.target.dataset.v; draw(); } };
$('thumb').onclick = () => go({ level: 'picture', open: false }); $('freeze').onclick = () => go({ live: false }); $('live').onclick = () => go({ live: true, step: -1 }); $('details').onclick = () => go({ open: !S.open }); $('step').onclick = () => { S.playing = false; seek(S.cycle + 1); }; $('back').onclick = () => { S.playing = false; seek(S.cycle - 1); };
$('view').onclick = (e) => { const b = $('view').getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, h = hits.findLast(([a, c, w, v]) => x >= a && x < a + w && y >= c && y < c + v); if (h) h[4](x - h[0], y - h[1]); };
const drag = (id, f) => { const c = $(id), run = (e) => { S.playing = false; f(e.clientX - c.getBoundingClientRect().left); }; c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); run(e); }; c.onpointermove = (e) => { if (e.buttons) run(e); }; }; drag('whole', (x) => seek((x / $('whole').clientWidth) * END())); drag('near', (x) => { if (x >= nearAt.left) seek(nearAt.c0 + Math.floor((x - nearAt.left) / nearAt.u)); });
let before = null, carry = 0; const tick = (now) => { if (!S.playing) return; if (before === null) before = now; carry += ((now - before) / 1000) * +$('speed').value; before = now; const d = Math.floor(carry); carry -= d; if (d) seek(S.cycle + d); if (S.cycle >= END() - 1) { S.playing = false; draw(); } requestAnimationFrame(tick); };
$('play').onclick = () => { S.playing = !S.playing; if (S.playing) { if (S.cycle >= END() - 1) S.cycle = 0; before = null; carry = 0; requestAnimationFrame(tick); } draw(); };
let spinning = 0; function spin() { if (spinning || matchMedia('(prefers-reduced-motion: reduce)').matches) return; spinning = setInterval(() => { if (!S.live) { clearInterval(spinning); spinning = 0; return; } S.spin = (S.spin + 1) % 60; draw(); }, 50); }
function openSetup() { const d = $('dialog'), radio = (g, v, a, b, on, off) => `<label><input type="radio" name="${g}" value="${v}" ${on ? 'checked' : ''} ${off ? 'disabled' : ''}><span>${t(a)}</span><span class="small">${t(b)}</span></label>`;
  d.innerHTML = `<form method="dialog"><h2>${t('Set up')}</h2><fieldset><legend>${t('What runs')}</legend>${radio('w', 'cube', 'Spinning cube', '8 corners, 12 triangles, 1,024 pixels', 1)}${radio('w', 'mlp', 'Neural network: sort points', 'The picture shows how it divides the plane', 0, 1)}${radio('w', 'train', 'Neural network: learn', 'The same network, improving step by step', 0, 1)}</fieldset><fieldset><legend>${t('Which GPU')}</legend>${radio('g', 'tiny', 'Tiny', '2 cores of 4 lanes', 0, 1)}${radio('g', 'std', 'Standard', '4 cores of 8 lanes', S.run === 'std')}${radio('g', 'big', 'Big', '8 cores of 32 lanes', S.run === 'big')}</fieldset><button class="go">${t('Done')}</button></form>`;
  d.onclose = () => { const v = d.querySelector('[name=g]:checked').value; if (v !== S.run) go({ run: v, cycle: S.live ? undefined : Math.min(S.cycle, D.runs[v].end - 1), step: -1 }); }; d.showModal(); }
$('setup').onclick = openSetup;

// ---- start
$('legend').innerHTML = [[1, 'running'], [3, 'waiting for memory'], [4, 'waiting for a result or a branch'], [2, 'ready, not its turn'], [0, 'no threads']].map(([k, s]) => `<span><i style="background:${COLOR[k]};${k ? '' : 'outline:1px solid #555'}"></i>${t(s)}</span>`).join('');
if (LONG) for (const b of document.querySelectorAll('button:not(#setup), option')) for (const c of b.childNodes) if (c.nodeType === 3) c.data = t(c.data); else if (c.nodeType === 1) c.textContent = t(c.textContent);
({ home: () => go({}), lessons: () => go({ tab: 'lessons' }), references: () => go({ tab: 'references', level: 'core' }), lesson: () => step(+(q.get('step') ?? 1)), look: () => go({ level: q.get('level') ?? 'core' }), compare: () => go({ compare: true, live: false, level: q.get('level') ?? 'picture', cycle: 11902 }), big: () => go({ run: 'big', level: q.get('level') ?? 'chip' }), setup: () => { go({}); openSetup(); } })[q.get('screen') ?? 'home']();
addEventListener('resize', draw);
