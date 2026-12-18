// The mockups' drawing. Everything shown comes from data.js, a recorded frame. Layout only: shapes and colors are placeholders.
'use strict';
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), ints = (s) => new Int32Array(bytes(s).buffer), $ = (id) => document.getElementById(id);
const D = window.DATA, STATE = bytes(D.states), QUEUE = bytes(D.queues), ISSUE = ints(D.issues), PLACED = ints(D.placed), DONE = ints(D.pixelCycle), SLOT = bytes(D.pixelSlot), IMAGE = ints(D.image), END = D.cycles;
const COLOR = ['#262626', '#00a888', '#8a8a8a', '#2370cd', '#5c5c5c', '#e76624', '#5c5c5c'], NAME = ['no threads', 'running an instruction', 'ready, but another warp has the turn', 'waiting for memory', 'waiting for a result', 'waiting for room in a queue', 'just after a branch'];
const TITLE = { vertex: 'Corners', triangle: 'Triangles', raster: 'Pixels' }, n = (x) => x.toLocaleString('en');
const at = {}; // the last issue of each warp at or before a cycle, and the threads it holds
const lists = Array.from({ length: 16 }, () => ({ issue: [], placed: [] })); for (let i = 0; i < ISSUE.length; i += 3) lists[ISSUE[i + 1] >> 16].issue.push(i); for (let i = 0; i < PLACED.length; i += 3) lists[PLACED[i + 1]].placed.push(i);
const last = (list, a, c) => { let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[list[m]] <= c) lo = m + 1; else hi = m; } return lo ? list[lo - 1] : -1; };
const issueAt = (s, c) => last(lists[s].issue, ISSUE, c), firstAt = (s, c) => { const i = last(lists[s].placed, PLACED, c); return i < 0 ? -1 : PLACED[i + 2]; }, launchAt = (c) => D.launches.find((l) => c < l.end) ?? D.launches.at(-1);

const STEPS = [
  { view: 'picture', title: 'A picture made of threads', text: 'This cube is 1,024 pixels. The GPU runs the same small program once for every pixel. Each of those runs is called a thread.', task: 'Press Play and watch the threads fill in the picture.' },
  { view: 'chip', title: 'Who made this pixel?', text: 'This small GPU has 4 cores. Each thread runs on one of them, so every pixel was made by one core.', task: 'Click any pixel, and its core lights up. Click a core, and its pixels light up.' },
  { view: 'core', title: 'Eight threads in step', text: 'A core runs its threads in groups of eight, called warps. All eight do the same instruction in the same cycle, each with its own numbers.', task: 'Press + 1 cycle a few times, and watch which warp runs.' },
  { view: 'time', title: 'While one waits, another works', text: 'Blue is a warp waiting for memory. Each core has four warps, so it can run another one in the meantime.', task: 'Find a moment when all four warps of this core wait.' },
];
const S = { cycle: DONE[528] - 22, pixel: 528, view: 'chip', step: 1, playing: false }, layout = new URLSearchParams(location.search).get('layout') || 'b';
const phone = () => innerWidth <= 700, core = () => SLOT[S.pixel] >> 2;

function surface(id) { const c = $(id), w = c.clientWidth, h = c.clientHeight, k = devicePixelRatio || 1; if (!w || !h) return null; if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); } const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); g.textBaseline = 'middle'; return { g, w, h }; }
const text = (g, s, x, y, size = 13, color = '#e6e6e6', align = 'left', weight = 400) => { g.font = `${weight} ${size}px "Roboto Flex", system-ui, sans-serif`; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); };
const box = (g, x, y, w, h, r, fill, stroke, lw = 1) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
const hit = {};

function drawPicture() {
  const s = surface('picture'); if (!s) return; const { g, w, h } = s, small = Math.min(w, h) < 210, pad = small ? 8 : 22, cap = small ? 0 : 24, size = Math.min(w - 2 * pad, h - 2 * pad - cap), p = size / 32, x0 = (w - size) / 2, y0 = (h - size - cap) / 2, mark = S.view !== 'picture' || layout === 'a'; hit.picture = { x0, y0, p };
  for (let i = 0; i < 1024; i++) { const x = x0 + (i % 32) * p, y = y0 + (i >> 5) * p, done = DONE[i] <= S.cycle; g.globalAlpha = done && mark && SLOT[i] >> 2 !== core() ? 0.45 : 1; g.fillStyle = done ? '#' + IMAGE[i].toString(16).padStart(6, '0') : '#2c2c2c'; g.fillRect(x, y, p - (p > 5 ? 0.6 : 0), p - (p > 5 ? 0.6 : 0)); }
  g.globalAlpha = 1; const x = x0 + (S.pixel % 32) * p, y = y0 + (S.pixel >> 5) * p; g.lineWidth = 2; g.strokeStyle = '#000'; g.strokeRect(x - 3, y - 3, p + 6, p + 6); g.strokeStyle = '#fff'; g.strokeRect(x - 1.5, y - 1.5, p + 3, p + 3);
  if (!small) text(g, `${n(DONE.filter((c) => c <= S.cycle).length)} of 1,024 pixels done`, w / 2, y0 + size + 18, 13, '#a8a8a8', 'center');
}
// one warp: a row of eight lanes, the same at every zoom level
function warp(g, s, x, y, cell, gap) {
  const st = STATE[S.cycle * 16 + s], i = issueAt(s, S.cycle), mask = st === 1 ? ISSUE[i + 2] : 255, f = firstAt(s, S.cycle), mine = launchAt(S.cycle).name === 'raster' && SLOT[S.pixel] === s && f === (S.pixel & ~7);
  for (let l = 0; l < 8; l++) { const on = st && (mask >> (7 - l)) & 1, cx = x + l * (cell + gap); box(g, cx, y, cell, cell, Math.min(5, cell / 4), on ? COLOR[st] : '#2a2a2a', st ? null : '#383838'); if (mine && l === (S.pixel & 7)) box(g, cx - 2, y - 2, cell + 4, cell + 4, Math.min(6, cell / 3), null, '#fff', 2); }
}
function drawChip() {
  const s = surface('chip'); if (!s) return; const { g, w, h } = s, right = w - ($('chip').clientWidth - w), ph = w < 480, memH = ph ? 28 : 76, top = layout !== 'c' && !ph ? 64 : ph ? 8 : 16, W = right - 32, gapX = ph ? 6 : 18, cw = (W - gapX) / 2, chh = (h - top - memH - 3 * gapX) / 2, dense = chh < 100, head = dense ? 24 : 32, vg = dense ? 3 : 6, cell = Math.max(3, Math.min((cw - 28 - 7 * 3) / 8, (chh - head - (dense ? 7 : 12) - 3 * vg) / 4)); hit.chip = [];
  for (let c = 0; c < 4; c++) { const x = 16 + (c & 1) * (cw + gapX), y = top + (c >> 1) * (chh + gapX); hit.chip.push([x, y, cw, chh, c]); box(g, x, y, cw, chh, 12, '#242424', c === core() ? '#fff' : '#4a4a4a', c === core() ? 2 : 1); text(g, `Core ${c + 1}`, x + 14, y + (dense ? 13 : 17), 13, '#d8d8d8', 'left', 600);
    const bw = 8 * cell + 21, bx = x + (cw - bw) / 2; for (let k = 0; k < 4; k++) warp(g, c * 4 + k, bx, y + head + k * (cell + vg), cell, 3); }
  const y = h - memH - (ph ? 6 : 10), mx = ph ? 92 : 30; box(g, 16, y, W, memH, 12, '#242424', '#4a4a4a'); text(g, 'Memory', 30, y + (ph ? 14 : 17), 13, '#d8d8d8', 'left', 600);
  for (let m = 0; m < 4; m++) { const each = (W + 2 - mx) / 4, qx = mx + m * each, qw = each - 10, q = QUEUE[S.cycle * 4 + m]; if (!ph) text(g, `Channel ${m + 1}`, qx, y + 38, 12, '#a8a8a8'); const r = ph ? 5 : 7, ny = y + memH - 14, max = Math.floor(qw / (r + 3)); for (let i = 0; i < max; i++) box(g, qx + i * (r + 3), ny - r / 2, r, r, 2, i < q ? COLOR[3] : '#333'); }
}
function drawCore() {
  const s = surface('core'); if (!s) return; const { g, w, h } = s, ph = w < 480, top = ph ? 8 : layout === 'b' ? 76 : 48, c = core(), src = D.source[launchAt(S.cycle).name]; if (!ph) text(g, `Core ${c + 1}`, 18, top - 20, 17, '#fff', 'left', 600); const rowH = (h - top - (ph ? 4 : 14)) / 4, down = ph ? 18 : 28, cell = Math.max(4, Math.min((w - 36 - 7 * 6) / 8, rowH - (ph ? 24 : 46), 44));
  for (let k = 0; k < 4; k++) { const sl = c * 4 + k, y = top + k * rowH, st = STATE[S.cycle * 16 + sl], i = issueAt(sl, S.cycle), f = firstAt(sl, S.cycle); const ty = y + (ph ? 8 : 14); text(g, ph ? `Core ${c + 1}, warp ${k + 1}` : `Warp ${k + 1}`, 18, ty, 13, '#d8d8d8', 'left', 600);
    const pc = i < 0 ? -1 : ISSUE[i + 1] & 0xffff; text(g, st === 0 ? 'no threads' : st === 1 ? (ph ? src[pc] ?? 'running' : `${NAME[st]}: ${src[pc] ?? ''}`) : NAME[st], ph ? 120 : 78, ty, 13, st === 1 ? '#7fe0cd' : '#a8a8a8'); warp(g, sl, 18, y + down, cell, 6); if (!ph && st) text(g, `threads ${n(f)} to ${n(f + 7)}`, 18 + 8 * (cell + 6) + 12, y + down + cell / 2, 13, '#a8a8a8'); }
}
const order = [3, 1, 4, 2, 6, 5, 0];
function drawWhole() { // the whole frame: for each core, how its warps spent each stretch of cycles
  const s = surface('whole'); if (!s) return; const { g, w, h } = s, rowH = (h - 17) / 4; hit.whole = { w };
  for (let x = 0; x < w; x++) { const c0 = Math.floor((x / w) * END), c1 = Math.max(c0 + 1, Math.floor(((x + 1) / w) * END)); for (let c = 0; c < 4; c++) { const k = [0, 0, 0, 0, 0, 0, 0]; for (let t = c0; t < c1; t++) for (let i = 0; i < 4; i++) k[STATE[t * 16 + c * 4 + i]]++; let y = 17 + c * rowH; const all = (c1 - c0) * 4; for (const o of order) { const hh = (k[o] / all) * (rowH - 1.5); g.fillStyle = COLOR[o]; g.fillRect(x, y, 1, hh); y += hh; } } }
  for (const l of D.launches) { const x = (l.start / END) * w; if (l.name !== 'vertex') { g.fillStyle = '#fff'; g.fillRect(x, 17, 1, h - 17); } if (l.name !== 'triangle') text(g, l.name === 'vertex' ? 'Corners, triangles' : TITLE[l.name], l.name === 'vertex' ? 0 : Math.max(x + 6, 124), 5, 12, '#a8a8a8'); }
  const x = (S.cycle / END) * w; g.fillStyle = '#ffb340'; g.fillRect(x - 1, 14, 2, h - 14); g.beginPath(); g.moveTo(x - 5, 10); g.lineTo(x + 5, 10); g.lineTo(x, 17); g.fill();
}
function drawNear() { // the cycles around now, for the four warps of the selected core
  const s = surface('near'); if (!s) return; const { g, w, h } = s, left = 58, u = phone() ? 5 : 7, span = Math.floor((w - left) / u), c0 = Math.max(0, Math.min(END - span, S.cycle - (span >> 1))), rowH = (h - 2) / 4; hit.near = { left, u, c0 };
  for (let k = 0; k < 4; k++) { text(g, `Warp ${k + 1}`, 0, k * rowH + rowH / 2, 12, '#a8a8a8'); for (let t = 0; t < span; t++) { g.fillStyle = COLOR[STATE[(c0 + t) * 16 + core() * 4 + k]]; g.fillRect(left + t * u, k * rowH + 1, u - 1, rowH - 4); } }
  const x = left + (S.cycle - c0) * u; g.strokeStyle = '#ffb340'; g.lineWidth = 2; g.strokeRect(x - 1.5, 0.5, u + 2, h - 2);
}
function draw() {
  document.body.className = `${layout} v-${S.view}`; for (const b of $('levels').children) b.classList.toggle('on', b.dataset.v === S.view || (b.dataset.v === 'core' && S.view === 'time' && (layout === 'a' || !phone())) || (layout === 'a' && b.dataset.v === 'chip' && S.view === 'picture')); if (S.view === 'time' && (layout === 'a' || (layout === 'b' && !phone()))) document.body.className = `${layout} v-core`;
  $('play').textContent = S.playing ? 'Pause' : 'Play'; $('cycle').textContent = phone() ? n(S.cycle) : `Cycle ${n(S.cycle)} of ${n(END)}`; $('where').textContent = layout === 'c' ? '' : `Pixels and threads, step ${S.step + 1} of 4`;
  const x = S.pixel % 32, y = S.pixel >> 5; $('status').textContent = phone() ? `Pixel (${x}, ${y}): core ${core() + 1}, warp ${(SLOT[S.pixel] & 3) + 1}, lane ${(S.pixel & 7) + 1}` : `Pixel (${x}, ${y}): thread ${S.pixel}, core ${core() + 1}, warp ${(SLOT[S.pixel] & 3) + 1}, lane ${(S.pixel & 7) + 1}, ${DONE[S.pixel] <= S.cycle ? 'finished' : 'finishes'} in cycle ${n(DONE[S.pixel])}`;
  drawPicture(); drawChip(); drawCore(); drawWhole(); drawNear();
}
const stepHtml = (t) => `<h2>${t.title}</h2><p>${t.text}</p><p class="turn"><b>Your turn:</b> ${t.task}</p>`;
function setStep(i) { S.step = i; S.view = STEPS[i].view; $('card').innerHTML = `<span class="small">Lesson 1, step ${i + 1} of 4</span>${stepHtml(STEPS[i])}<div class="nav"><button id="prev" ${i ? '' : 'disabled'}>Back</button><button id="next" class="go" ${i < 3 ? '' : 'disabled'}>Next</button></div>`; $('prev').onclick = () => setStep(i - 1); $('next').onclick = () => setStep(i + 1); draw(); }
const go = (c) => { S.cycle = Math.max(0, Math.min(END - 1, Math.round(c))); draw(); }, stop = () => { S.playing = false; };
const drag = (id, f) => { const c = $(id), run = (e) => { const r = c.getBoundingClientRect(), k = c.clientWidth / r.width; f((e.clientX - r.left) * k, (e.clientY - r.top) * k); }; c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); stop(); run(e); }; c.onpointermove = (e) => { if (e.buttons) run(e); }; };
drag('picture', (x, y) => { const { x0, y0, p } = hit.picture, px = Math.floor((x - x0) / p), py = Math.floor((y - y0) / p); if (px < 0 || py < 0 || px > 31 || py > 31) return; S.pixel = py * 32 + px; go(DONE[S.pixel] - 30); });
drag('chip', (x, y) => { const c = hit.chip.find(([a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h); if (c && c[4] !== core()) { let best = -1; for (let i = 0; i < 1024; i++) if (SLOT[i] >> 2 === c[4] && (best < 0 || Math.abs(DONE[i] - S.cycle) < Math.abs(DONE[best] - S.cycle))) best = i; S.pixel = best; draw(); } });
drag('whole', (x) => go((x / hit.whole.w) * END)); drag('near', (x) => { const { left, u, c0 } = hit.near; if (x >= left) go(c0 + Math.floor((x - left) / u)); });
$('levels').onclick = (e) => { if (e.target.dataset.v) { S.view = e.target.dataset.v; draw(); } }; $('step').onclick = () => { stop(); go(S.cycle + 1); }; $('back').onclick = () => { stop(); go(S.cycle - 1); };
let before = null, carry = 0; const tick = (t) => { if (!S.playing) return; if (before === null) before = t; carry += ((t - before) / 1000) * +$('speed').value; before = t; const d = Math.floor(carry); carry -= d; if (d) go(S.cycle + d); if (S.cycle >= END - 1) { stop(); draw(); } requestAnimationFrame(tick); };
$('play').onclick = () => { S.playing = !S.playing; if (S.playing) { if (S.cycle >= END - 1) S.cycle = 0; before = null; carry = 0; requestAnimationFrame(tick); } draw(); };
$('legend').innerHTML = [[1, 'running'], [3, 'waiting for memory'], [4, 'waiting for a result or a branch'], [2, 'ready, not its turn'], [0, 'no threads']].map(([k, t]) => `<span><i style="background:${COLOR[k]};${k ? '' : 'outline:1px solid #555'}"></i>${t}</span>`).join('');
if (layout === 'c') { const st = $('story'); st.innerHTML = STEPS.map((t) => `<section>${stepHtml(t)}</section>`).join(''); const sec = [...st.children], pick = () => { const r = st.getBoundingClientRect(), i = Math.max(0, sec.findLastIndex((x) => x.getBoundingClientRect().top < r.top + r.height * 0.45)); sec.forEach((x, k) => x.classList.toggle('on', k === i)); if (i !== S.step || !st.dataset.ready) { st.dataset.ready = '1'; S.step = i; S.view = STEPS[i].view; draw(); } }; st.onscroll = pick; document.body.className = 'c'; setTimeout(() => { pick(); if (location.hash) st.scrollTop = sec[+location.hash.slice(1)].offsetTop - st.offsetTop; }, 0); }
if (layout !== 'c') setStep(location.hash ? +location.hash.slice(1) : 1);
addEventListener('resize', draw);
