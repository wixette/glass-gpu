// The diagrams of docs/gpu-architecture.md and docs/isa.md, as SVG text. The numbers in them
// come from the simulator's own tables: the presets and their limits (js/gpu/config.js) and the
// instructions with their codes (js/gpu/isa.js). So a diagram can't say something else than the
// GPU does; tests/diagrams.test.js fails while a file is older than its numbers.
//
//     pnpm diagrams        # writes docs/images/*.svg
//
// Each has a ground of its own, since GitHub shows it on white or on black, and only fonts that
// every system has, so there is room to spare beside each text.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { LIMITS, LINE, PRESETS } from "../js/gpu/config.js";
import { BANK_WORDS, INSTRUCTIONS, MEMORY_WORDS, REGISTERS, SPECIAL } from "../js/gpu/isa.js";

const { tiny, standard: std, big } = PRESETS;
const SANS = "Roboto, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif", MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'DejaVu Sans Mono', monospace";
const INK = "#e9f1f1", SOFT = "#b9c8ca", DIM = "#8fa2a6", LINE_COLOR = "#5d777d", GROUND = "#0d1719", PANEL = "#142124", SETTING = "#ffb224";
/** One meaning, one color, in every diagram: [edge, fill]. @type {Record<string, [string, string]>} */
const KIND = {
  control: ["#b79cf2", "#2a2440"],
  compute: ["#78f3cf", "#17392f"],
  store: ["#f0a58a", "#3b2820"],
  memory: ["#6fb1ff", "#17304d"],
  part: ["#40585e", PANEL],
};
const KEY = /** @type {const} */ ([["control", "Decides"], ["compute", "Computes"], ["store", "Keeps numbers, inside the GPU"], ["memory", "Memory, and the way to it"]]);

const n = (/** @type {number} */ x) => x.toLocaleString("en-US");
const esc = (/** @type {string} */ s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** @param {number} x @param {number} y @param {string} s @param {{size?: number, color?: string, weight?: number, at?: "start"|"middle"|"end", mono?: boolean}} [o] */
const text = (x, y, s, { size = 15, color = INK, weight = 400, at = "start", mono = false } = {}) => `<text x="${x}" y="${y}" font-size="${size}" fill="${color}"${weight === 400 ? "" : ` font-weight="${weight}"`}${at === "start" ? "" : ` text-anchor="${at}"`}${mono ? ` font-family="${MONO}"` : ""}>${esc(s)}</text>`;
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {string} kind @param {{r?: number, dash?: boolean, faint?: boolean}} [o] */
const rect = (x, y, w, h, kind, { r = 8, dash = false, faint = false } = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${KIND[kind][1]}" stroke="${KIND[kind][0]}" stroke-width="1.5"${dash ? ` stroke-dasharray="5 4"` : ""}${faint ? ` opacity="0.35"` : ""}/>`;
/** A named box: its name, and lines under it. @param {number} x @param {number} y @param {number} w @param {number} h @param {string} kind @param {string} name @param {string[]} [lines] */
const box = (x, y, w, h, kind, name, lines = []) => {
  const top = y + h / 2 - (lines.length * 19) / 2 + 6;
  return rect(x, y, w, h, kind) + text(x + w / 2, top, name, { size: 16, weight: 600, at: "middle" }) + lines.map((l, i) => text(x + w / 2, top + 20 + i * 19, l, { size: 14, color: SOFT, at: "middle" })).join("");
};
/** A line through points, with a head at its end. @param {number[][]} points @param {{color?: string, head?: boolean, wide?: number, faint?: boolean}} [o] */
const line = (points, { color = LINE_COLOR, head = true, wide = 1.75, faint = false } = {}) => {
  const [x, y] = points[points.length - 1], [px, py] = points[points.length - 2], d = Math.hypot(x - px, y - py), ux = (x - px) / d, uy = (y - py) / d;
  const p = (/** @type {number} */ v) => +v.toFixed(1), end = head ? [x - ux * 7, y - uy * 7] : [x, y];
  const path = [...points.slice(0, -1), end].map(([a, b], i) => `${i ? "L" : "M"}${p(a)} ${p(b)}`).join("");
  return `<path d="${path}" fill="none" stroke="${color}" stroke-width="${wide}"${faint ? ` opacity="0.4"` : ""}/>${head ? `<path d="M${p(x)} ${p(y)}L${p(x - ux * 9 - uy * 4.5)} ${p(y - uy * 9 + ux * 4.5)}L${p(x - ux * 9 + uy * 4.5)} ${p(y - uy * 9 - ux * 4.5)}Z" fill="${color}"/>` : ""}`;
};
/** Something one can set, with its value on Standard. @param {number} x @param {number} y @param {string} name @param {keyof typeof LIMITS} knob */
const setting = (x, y, name, knob) => text(x, y, `${name}: ${std[knob]}`, { size: 14, weight: 600, color: SETTING, at: "end" });
/** @param {number} y @param {number} x @param {boolean} [settings] */
const key = (y, x, settings = true) => {
  let at = x, out = "";
  for (const [kind, says] of KEY) { out += rect(at, y - 12, 16, 16, kind, { r: 4 }) + text(at + 24, y + 1, says, { size: 14, color: SOFT }); at += 52 + says.length * 7.4; }
  return out + (settings ? text(at, y + 1, "Amber: a setting", { size: 14, weight: 600, color: SETTING }) : "");
};
/** @param {number} w @param {number} h @param {string} title @param {string} says @param {string} inside */
const svg = (w, h, title, says, inside) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="${SANS}" role="img">\n<title>${esc(title)}</title>\n<desc>${esc(says)}</desc>\n<rect width="${w}" height="${h}" rx="14" fill="${GROUND}"/>\n${inside.replace(/(<\/text>|\/>)(?=<)/g, "$1\n")}\n</svg>\n`;

/** The whole GPU, as the Standard preset. */
function gpu() {
  const W = 1000, coreW = 216, gap = 16, x0 = 44, xs = Array.from({ length: std.cores }, (_, i) => x0 + i * (coreW + gap)), right = x0 + std.cores * (coreW + gap) - gap;
  let o = text(x0, 44, "The GPU, with the Standard settings", { size: 22, weight: 600 });
  o += box(x0, 66, right - x0, 62, "part", "The CPU’s side", ["writes the data into global memory, then launches one kernel after another"]);
  const y1 = 166;
  o += line([[210, 128], [210, y1]]) + text(222, 152, "how many threads, in blocks of which size", { size: 13, color: DIM });
  o += line([[620, 128], [620, y1]]) + line([[848, 128], [848, y1]]) + text(632, 152, "the kernel", { size: 13, color: DIM }) + text(860, 152, "its arguments", { size: 13, color: DIM });
  o += box(x0, y1, 390, 66, "control", "Dispatcher", ["gives one block of threads a cycle to a core with room"]);
  o += box(x0 + 464, y1, 224, 66, "store", "Program memory", ["up to 4,096 instructions"]);
  o += box(x0 + 704, y1, right - x0 - 704, 66, "store", "Constant bank", [`${BANK_WORDS} words`]);
  const y2 = 300, coreH = 226;
  o += line([[x0 + 195, y1 + 66], [x0 + 195, y2 - 34], [xs[0] + coreW / 2, y2 - 34], [xs[0] + coreW / 2, y2]]) + line([[x0 + 195, y2 - 34], [xs[3] + coreW / 2, y2 - 34], [xs[3] + coreW / 2, y2]]);
  o += xs.slice(1, 3).map((x) => line([[x + coreW / 2, y2 - 34], [x + coreW / 2, y2]])).join("");
  o += setting(right, y1 + 89, "Lanes in each warp", "lanes") + setting(right - 172, y1 + 89, "Warps in each core", "warps") + setting(right - 344, y1 + 89, "Cores", "cores");
  xs.forEach((x, c) => {
    o += rect(x, y2, coreW, coreH, "part", { r: 12 }) + text(x + 14, y2 + 26, `Core ${c + 1}`, { size: 16, weight: 600 });
    o += rect(x + 14, y2 + 38, coreW - 28, 26, "control", { r: 6 }) + text(x + coreW / 2, y2 + 56, "Scheduler", { size: 14, at: "middle" });
    for (let w = 0; w < std.warps; w++) {
      const y = y2 + 76 + w * 21;
      o += text(x + 14, y + 13, `Warp ${w + 1}`, { size: 12, color: DIM });
      for (let l = 0; l < std.lanes; l++) o += rect(x + 64 + l * 17.2, y, 14, 15, w === c % 3 ? "compute" : "store", { r: 3 });
    }
    o += rect(x + 14, y2 + 168, coreW - 28, 44, "memory", { r: 6 }) + text(x + coreW / 2, y2 + 185, "Requests that wait", { size: 13, at: "middle" });
    for (let m = 0; m < std.channels; m++) for (let k = 0; k < 4; k++) o += `<rect x="${x + 28 + m * 42 + k * 8}" y="${y2 + 194}" width="6" height="9" rx="1.5" fill="${KIND.memory[0]}" opacity="${k < [3, 1, 2, 1][(m + c) % 4] ? 1 : 0.25}"/>`;
  });
  const y3 = 612;
  xs.forEach((x, c) => xs.forEach((to, m) => { o += line([[x + 40 + m * 42, y2 + coreH], [to + 40 + c * 42, y3]], { color: KIND.memory[0], head: false, wide: 1.25, faint: true }); }));
  xs.forEach((x, m) => { o += box(x, y3, coreW, 66, "memory", `Memory channel ${m + 1}`, [`takes ${1} request a cycle`]); o += line([[x + coreW / 2, y3 + 66], [x + coreW / 2, y3 + 92]], { color: KIND.memory[0] }) + line([[x + coreW / 2, y3 + 92], [x + coreW / 2, y3 + 66]], { color: KIND.memory[0] }); });
  const y4 = y3 + 92;
  o += setting(xs[3] + coreW / 2 - 24, y3 + 84, "Memory delay, in cycles", "latency") + setting(xs[2] + coreW / 2 - 24, y3 + 84, "Channels", "channels");
  o += rect(x0, y4, right - x0, 98, "memory", { r: 10 }) + text(x0 + 16, y4 + 26, "Global memory", { size: 16, weight: 600 }) + text(x0 + 146, y4 + 26, `${n(MEMORY_WORDS)} words of 32 bits. Lines of ${LINE} words go to the channels in turn:`, { size: 14, color: SOFT });
  for (let i = 0; i < 8; i++) { const w = (right - x0 - 32) / 8; o += rect(x0 + 16 + i * w, y4 + 42, w - 6, 40, "part", { r: 5 }) + text(x0 + 16 + i * w + (w - 6) / 2, y4 + 59, i < 7 ? `Line ${i}` : "…", { size: 13, at: "middle" }) + (i < 7 ? text(x0 + 16 + i * w + (w - 6) / 2, y4 + 75, `channel ${(i % std.channels) + 1}`, { size: 12, color: KIND.memory[0], at: "middle" }) : ""); }
  // what one can set, for every preset
  const y5 = y4 + 122, cols = [x0 + 16, x0 + 330, x0 + 450, x0 + 590, x0 + 710];
  o += rect(x0, y5, right - x0, 192, "part", { r: 10 }) + text(cols[0], y5 + 28, "Settings", { size: 16, weight: 600, color: SETTING });
  ["Tiny", "Standard", "Big", "Can be"].forEach((s, i) => { o += text(cols[i + 1], y5 + 28, s, { size: 14, weight: 600, color: i === 1 ? INK : SOFT }); });
  /** @type {[string, keyof typeof LIMITS][]} */ ([["Cores", "cores"], ["Lanes: threads in a warp", "lanes"], ["Warps in a core", "warps"], ["Memory channels", "channels"], ["Memory delay, in cycles", "latency"]]).forEach(([name, k], i) => {
    const y = y5 + 56 + i * 24;
    o += text(cols[0], y, name, { size: 14 });
    [tiny, std, big].forEach((p, j) => { o += text(cols[j + 1], y, String(p[k]), { size: 14, weight: j === 1 ? 600 : 400, color: j === 1 ? SETTING : SOFT }); });
    o += text(cols[4], y, `${LIMITS[k][0]} to ${LIMITS[k][1]}`, { size: 14, color: SOFT });
  });
  const holds = (/** @type {{cores: number, lanes: number, warps: number}} */ p) => n(p.cores * p.lanes * p.warps), y6 = y5 + 178;
  o += text(cols[0], y6, "Threads that it holds at once", { size: 14, color: SOFT }) + [tiny, std, big].map((p, j) => text(cols[j + 1], y6, holds(p), { size: 14, color: SOFT })).join("") + text(cols[4], y6, `up to ${holds({ cores: LIMITS.cores[1], lanes: LIMITS.lanes[1], warps: LIMITS.warps[1] })}`, { size: 14, color: SOFT });
  const H = y5 + 192 + 48;
  return svg(W, H, "The GPU", `The dispatcher gives blocks of threads to ${std.cores} cores. Each core has a scheduler, ${std.warps} warps of ${std.lanes} threads, and queues of requests. Every core reaches each of the ${std.channels} memory channels, which lead to the global memory.`, o + key(H - 20, x0, false));
}

/** One core. */
function core() {
  const W = 1000, x0 = 44, right = 956;
  let o = text(x0, 44, "One core, with the Standard settings", { size: 22, weight: 600 });
  // the warps
  const y1 = 74;
  o += rect(x0, y1, 300, 214, "part", { r: 12 }) + text(x0 + 16, y1 + 28, "Places for warps", { size: 16, weight: 600 }) + text(x0 + 284, y1 + 28, `Warps: ${std.warps}`, { size: 15, weight: 600, color: SETTING, at: "end" });
  const says = ["can run", "waits for memory", "can run", "waits for a result"];
  for (let w = 0; w < std.warps; w++) { const y = y1 + 42 + w * 41; o += rect(x0 + 14, y, 272, 34, "store", { r: 6 }) + text(x0 + 26, y + 22, `Warp ${w + 1}`, { size: 14, weight: 600 }) + text(x0 + 88, y + 22, `${std.lanes} PCs`, { size: 13, color: SOFT }) + text(x0 + 274, y + 22, says[w % 4], { size: 13, color: [KIND.compute[0], KIND.memory[0], KIND.compute[0], SOFT][w % 4], at: "end" }); }
  // the front
  const steps = /** @type {[string, string, string[]][]} */ ([["control", "Scheduler", ["asks the warps in turn, and takes", "the first one that can run"]], ["control", "Lowest PC", ["of its threads that can run: this is", "the warp’s next instruction"]], ["control", "Fetch and decode", ["once for the whole warp"]]]);
  const sx = 420, sw = 296; let y = y1;
  const mids = steps.map(([kind, name, lines]) => { const h = lines.length === 2 ? 66 : 50; const s = box(sx, y, sw, h, kind, name, lines), at = [y, h]; o += s; y += h + 16; return at; });
  o += line([[x0 + 300, mids[0][0] + 33], [sx, mids[0][0] + 33]]);
  for (let i = 0; i < 2; i++) o += line([[sx + sw / 2, mids[i][0] + mids[i][1]], [sx + sw / 2, mids[i + 1][0]]]);
  o += box(766, y1, right - 766, 66, "store", "Program memory", ["for all cores"]) + box(766, mids[2][0] - 16, right - 766, 66, "store", "Constant bank", ["for all cores"]);
  o += line([[861, y1 + 66], [861, y1 + 104], [740, y1 + 104], [740, mids[2][0] + 14], [sx + sw, mids[2][0] + 14]]);
  o += line([[766, mids[2][0] + 34], [sx + sw, mids[2][0] + 34]]);
  // the lanes
  const y2 = 350;
  const mask = [1, 1, 1, 0, 0, 1, 1, 1];
  o += line([[sx + sw / 2, mids[2][0] + 50], [sx + sw / 2, y2]]);
  o += text(sx + sw / 2 + 12, y2 - 14, "one instruction, for all lanes", { size: 13, color: DIM });
  o += rect(x0, y2, right - x0, 330, "part", { r: 12 }) + text(x0 + 16, y2 + 28, "Lanes", { size: 16, weight: 600 }) + text(right - 16, y2 + 28, `Lanes: ${std.lanes}`, { size: 15, weight: 600, color: SETTING, at: "end" });
  o += text(x0 + 76, y2 + 28, "One thread of the warp in each. The active mask says who takes part:", { size: 14, color: SOFT });
  const lw = (right - x0 - 32 - 7 * 8) / 8;
  for (let l = 0; l < 8; l++) {
    const x = x0 + 16 + l * (lw + 8), on = mask[l] === 1, g = [];
    g.push(rect(x + lw / 2 - 15, y2 + 44, 30, 26, "control", { r: 5 }), text(x + lw / 2, y2 + 62, String(mask[l]), { size: 15, weight: 600, at: "middle", mono: true }));
    g.push(rect(x, y2 + 84, lw, 80, "store", { r: 6 }), text(x + lw / 2, y2 + 106, "Registers", { size: 14, weight: 600, at: "middle" }), text(x + lw / 2, y2 + 126, `${REGISTERS} × 32 bits`, { size: 13, color: SOFT, at: "middle" }), text(x + lw / 2, y2 + 145, "per warp", { size: 13, color: SOFT, at: "middle" }));
    g.push(line([[x + lw / 2 - 12, y2 + 164], [x + lw / 2 - 12, y2 + 184]]), line([[x + lw / 2 + 12, y2 + 184], [x + lw / 2 + 12, y2 + 164]]));
    g.push(rect(x, y2 + 184, lw, 36, "compute", { r: 6 }), text(x + lw / 2, y2 + 207, "ALU", { size: 14, weight: 600, at: "middle" }));
    g.push(rect(x, y2 + 228, lw, 36, "compute", { r: 6 }), text(x + lw / 2, y2 + 251, "Special unit", { size: 14, weight: 600, at: "middle" }));
    g.push(rect(x, y2 + 272, lw, 36, "memory", { r: 6 }), text(x + lw / 2, y2 + 295, "Address", { size: 14, weight: 600, at: "middle" }));
    o += on ? g.join("") : `<g opacity="0.35">${g.join("")}</g>`;
  }
  // to memory
  const y3 = y2 + 330 + 34;
  o += line([[210, y2 + 330], [210, y3]], { color: KIND.memory[0] }) + text(222, y3 - 11, "loads and stores", { size: 13, color: DIM });
  o += box(x0, y3, 330, 70, "memory", "Coalescer", [`one request for each line of ${LINE} words`, "that the lanes touch"]);
  o += line([[x0 + 330, y3 + 35], [430, y3 + 35]], { color: KIND.memory[0] });
  o += rect(430, y3, right - 430, 70, "memory") + text(446, y3 + 27, "Queues", { size: 16, weight: 600 }) + text(446, y3 + 50, `one per channel, ${std.queue} requests each`, { size: 14, color: SOFT });
  for (let m = 0; m < std.channels; m++) for (let k = 0; k < 6; k++) o += `<rect x="${720 + k * 13}" y="${y3 + 13 + m * 12}" width="10" height="8" rx="1.5" fill="${KIND.memory[0]}" opacity="${k < [4, 1, 3, 2][m] ? 1 : 0.25}"/>`;
  o += line([[820, y3 + 35], [right - 28, y3 + 35]], { color: KIND.memory[0], head: true }) + text(872, y3 + 25, "to memory", { size: 13, color: SOFT, at: "middle" });
  o += line([[700, y3], [700, y2 + 330]], { color: KIND.memory[0] }) + text(712, y3 - 11, "answers go into the registers", { size: 13, color: DIM });
  const H = y3 + 70 + 52;
  return svg(W, H, "One core", "The scheduler takes a warp that can run. Its lowest PC names the instruction, which is fetched and decoded once and goes to all lanes with the active mask. Each lane has registers, an ALU, a special unit and an address adder. Loads and stores pass the coalescer and wait in one queue for each memory channel.", o + key(H - 20, x0));
}

/** One instruction in one lane. */
function lane() {
  const W = 1000, x0 = 44, right = 956, FIELD = { rd: "#f0a58a", ra: "#ffd479", rb: "#ff9ec4", rc: "#9fd0ff", imm: "#a9e39a", op: "#b79cf2" };
  let o = text(x0, 44, "One instruction, in one lane", { size: 22, weight: 600 });
  // the instruction word
  const y0 = 70, unit = (right - x0 - 150) / 32;
  /** @param {number} y @param {string} name @param {[string, number, string][]} fields */
  const word = (y, name, fields) => { let x = x0 + 150, s = text(x0, y + 22, name, { size: 15, weight: 600, mono: true }); for (const [f, bits, c] of fields) { s += `<rect x="${x}" y="${y}" width="${(bits * unit - 3).toFixed(1)}" height="32" rx="5" fill="${GROUND}" stroke="${c}" stroke-width="1.5"/>` + text(+(x + (bits * unit - 3) / 2).toFixed(1), y + 21, `${f}`, { size: 14, color: c, at: "middle", mono: true }); x = +(x + bits * unit).toFixed(1); } return s; };
  o += word(y0, "R format", [["group", 6, FIELD.op], ["rd", 5, FIELD.rd], ["ra", 5, FIELD.ra], ["rb", 5, FIELD.rb], ["rc", 5, FIELD.rc], ["fn", 6, FIELD.op]]);
  o += word(y0 + 42, "I format", [["op", 6, FIELD.op], ["rd", 5, FIELD.rd], ["ra", 5, FIELD.ra], ["imm16", 16, FIELD.imm]]);
  // does this lane take part?
  const y1 = 184;
  o += rect(x0, y1, 200, 330, "store", { r: 10 }) + text(x0 + 100, y1 + 32, "Registers", { size: 16, weight: 600, at: "middle" }) + text(x0 + 100, y1 + 54, "of the thread in this lane", { size: 13, color: SOFT, at: "middle" });
  o += text(x0 + 24, y1 + 84, "r0", { size: 14, mono: true }) + text(x0 + 74, y1 + 84, "always 0", { size: 13, color: SOFT }) + text(x0 + 24, y1 + 106, "r1", { size: 14, mono: true }) + text(x0 + 24, y1 + 128, "…", { size: 14 }) + text(x0 + 24, y1 + 150, `r${REGISTERS - 1}`, { size: 14, mono: true });
  const outs = /** @type {[string, number, string][]} */ ([["a", y1 + 80, FIELD.ra], ["b", y1 + 110, FIELD.rb], ["c", y1 + 140, FIELD.rc]]);
  const bus = 300, ux = 380, uw = 210;
  // units
  const alu = y1, spec = y1 + 100, addr = y1 + 186;
  o += box(ux, alu, uw, 88, "compute", "ALU", ["adds, multiplies, compares", "a number can take b’s place", `result after ${std.alu} cycles`]);
  o += box(ux, spec, uw, 74, "compute", "Special unit", ["divides, 1/x, 1/√x, sine", `result after ${std.special} cycles`]);
  o += box(ux, addr, uw, 88, "memory", "Address", ["a + imm16, for LD and ST", "LD: the answer goes into rd", "ST: it takes the number in rd"]);
  outs.forEach(([name, y, c], i) => { const x = bus - 18 + i * 18; o += line([[x0 + 200, y], [x, y], [x, alu + 22 + i * 15], [ux, alu + 22 + i * 15]], { color: c }) + text(x0 + 212, y - 6, name, { size: 14, color: c, mono: true }); });
  o += line([[bus - 18, y1 + 80], [bus - 18, spec + 30], [ux, spec + 30]], { color: FIELD.ra }) + line([[bus, y1 + 110], [bus, spec + 46], [ux, spec + 46]], { color: FIELD.rb });
  o += line([[bus - 18, spec + 30], [bus - 18, addr + 30], [ux, addr + 30]], { color: FIELD.ra });
  o += line([[330, addr + 58], [ux, addr + 58]], { color: FIELD.imm }) + text(324, addr + 63, "imm16", { size: 13, color: FIELD.imm, at: "end", mono: true });
  // the result
  const rx = 640;
  o += [alu + 44, spec + 37, addr + 44].map((y, i) => line([[ux + uw, y], [rx, y]], { head: false, color: i === 2 ? KIND.memory[0] : KIND.compute[0] })).join("");
  o += line([[rx, alu + 44], [rx, y1 + 308], [x0 + 200, y1 + 308]], { color: FIELD.rd }) + text(ux + uw / 2, y1 + 300, "the result goes into rd", { size: 14, color: FIELD.rd, at: "middle" });
  // the PC
  const px = 690, pw = right - px;
  o += rect(px, y1, pw, 330, "part", { r: 10 }) + text(px + 16, y1 + 32, "Which instruction comes next?", { size: 16, weight: 600 });
  o += box(px + 16, y1 + 50, pw - 32, 44, "store", "PC of this thread");
  o += line([[px + pw / 2, y1 + 94], [px + pw / 2, y1 + 116]]);
  o += box(px + 16, y1 + 116, pw - 32, 66, "control", "Is it the warp’s lowest PC?", ["no: this lane sits out, mask 0"]);
  o += line([[px + pw / 2, y1 + 182], [px + pw / 2, y1 + 206]]) + text(px + pw / 2 + 10, y1 + 199, "yes: mask 1", { size: 13, color: SOFT });
  o += rect(px + 16, y1 + 206, pw - 32, 106, "control") + text(px + 32, y1 + 231, "The new PC", { size: 16, weight: 600 }) + text(px + 32, y1 + 254, "a branch that is taken:", { size: 13, color: SOFT }) + text(right - 32, y1 + 254, "imm16", { size: 14, color: FIELD.imm, at: "end", mono: true }) + text(px + 32, y1 + 275, "EXIT:", { size: 13, color: SOFT }) + text(right - 32, y1 + 275, "none, it ends", { size: 13, at: "end" }) + text(px + 32, y1 + 296, "everything else:", { size: 13, color: SOFT }) + text(right - 32, y1 + 296, "PC + 1", { size: 14, at: "end", mono: true });
  const H = y1 + 330 + 52;
  return svg(W, H, "One instruction in one lane", "The registers a, b and c of the thread go to the ALU or the special unit; a and the 16-bit number make an address for loads and stores. The result goes into rd. A lane takes part only if its thread’s PC is the lowest of the warp; then the PC moves on.", o + key(H - 20, x0, false));
}

/** What takes how long. */
function time() {
  const { alu, special, latency, branch } = std, last = latency + 3, x0 = 44, ax = 250, step = 25, X = (/** @type {number} */ c) => ax + c * step, W = 1000;
  let o = text(x0, 44, "How long things take", { size: 22, weight: 600 }) + text(x0, 68, "The instruction is issued in cycle 0. When can the warp use its result, or go on?", { size: 14, color: SOFT });
  const y0 = 104, rows = /** @type {[string, string, [number, number, string, string][], number, string][]} */ ([
    ["ADD, FMAD, …", "most instructions", [[0, 1, "control", ""], [1, alu, "compute", ""]], alu, "result"],
    ["RCP, SIN, DIV, …", "the special unit", [[0, 1, "control", ""], [1, special, "compute", "computes"]], special, "result"],
    ["BRA, BZ, BNZ", "branches", [[0, 1, "control", ""], [1, branch, "part", ""]], branch, "next instruction"],
    ["LD", "if nobody waits before it", [[0, 1, "control", ""], [1, 1 + latency, "memory", "to memory and back"]], 1 + latency, "result"],
  ]);
  const bottom = y0 + 30 + rows.length * 54;
  for (let c = 0; c <= last; c++) o += `<path d="M${X(c)} ${y0 + 12}V${bottom - 8}" stroke="#26383c"/>` + (c % 4 === 0 ? text(X(c) + step / 2, y0, String(c), { size: 13, color: DIM, at: "middle" }) : "");
  o += text(x0, y0, "Cycle", { size: 13, color: DIM });
  rows.forEach(([name, says, bars, at, what], i) => {
    const y = y0 + 26 + i * 54;
    o += text(x0, y + 14, name, { size: 14, weight: 600, mono: true }) + text(x0, y + 32, says, { size: 13, color: SOFT });
    for (const [a, b, kind, label] of bars) { o += rect(X(a) + 1.5, y, (b - a) * step - 3, 30, kind, { r: 5 }); if (label) o += text(X(a) + ((b - a) * step) / 2, y + 20, label, { size: 13, at: "middle" }); }
    const late = at > 20;
    o += `<path d="M${X(at)} ${y - 4}V${y + 34}" stroke="${INK}" stroke-width="2.5"/>` + text(late ? X(at) + 8 : X(at) + 8, y + 20, `${what} from ${at}`.replace("result from", late ? "from" : "result from"), { size: 13, weight: 600 });
  });
  const H = bottom + 50;
  o += rect(x0, H - 32, 16, 16, "control", { r: 4 }) + text(x0 + 24, H - 19, "Issued", { size: 14, color: SOFT }) + text(x0 + 100, H - 19, "Meanwhile the core issues instructions of its other warps, or of this one if they don’t need the result.", { size: 14, color: SOFT });
  return svg(W, H, "How long things take", `Most results can be used ${alu} cycles after the instruction was issued, those of the special unit after ${special}. After a branch a warp goes on after ${branch} cycles. A load that finds an empty queue is there after ${1 + latency}.`, o);
}

/** What each instruction does, in as few signs as possible. @type {Record<string, string>} */
const MEANING = {
  ADD: "rd = a + b", SUB: "rd = a − b", MUL: "rd = a × b", DIV: "rd = a ÷ b", REM: "rd = remainder of a ÷ b", AND: "rd = a and b", OR: "rd = a or b", SHL: "rd = a << b", SHR: "rd = a >> b", SLT: "rd = 1 if a < b, else 0", SEQ: "rd = 1 if a = b, else 0",
  FADD: "rd = a + b", FSUB: "rd = a − b", FMUL: "rd = a × b", FMAD: "rd = a × b + c", FMIN: "rd = the smaller", FMAX: "rd = the larger", FSLT: "rd = 1 if a < b, else 0", FSLE: "rd = 1 if a ≤ b, else 0",
  I2F: "rd = a as a float", F2I: "rd = a as an integer",
  RCP: "rd = 1 ÷ a", RSQRT: "rd = 1 ÷ √a", SIN: "rd = sine of a", COS: "rd = cosine of a",
  SEL: "rd = a ≠ 0 ? b : c", GET: `rd = %${SPECIAL[0]}, %${SPECIAL[1]}, …`,
  EXIT: "the thread ends",
  ADDI: "rd = a + imm", LUI: "rd = imm << 16", ORI: "rd = a or imm", LD: "rd = memory[a + imm]", ST: "memory[a + imm] = rd", LDC: "rd = constant[imm]", BRA: "go to imm", BZ: "go to imm if a = 0", BNZ: "go to imm if a ≠ 0",
};
/** @type {[string, (i: typeof INSTRUCTIONS[number]) => boolean][]} */
const GROUPS = [
  ["Integers", (i) => i.op === 1], ["Floats", (i) => i.op === 2], ["Conversions", (i) => i.op === 3], ["Special functions", (i) => i.op === 4], ["Choosing, asking, ending", (i) => i.op === 5 || i.op === 6],
  ["With a number", (i) => i.op >= 32 && i.op < 40], ["Memory", (i) => i.op >= 40 && i.op < 48], ["Branches", (i) => i.op >= 48],
];

/** The whole instruction set. */
function isa() {
  const C = { op: "#b79cf2", d: "#f0a58a", a: "#ffd479", b: "#ff9ec4", c: "#9fd0ff", i: "#a9e39a", 0: "#5d777d" }, W = 1000, x0 = 44, row = 25;
  const bin = (/** @type {number} */ v, /** @type {number} */ w) => v.toString(2).padStart(w, "0");
  let y = 86, o = text(x0, 44, `The instruction set: ${INSTRUCTIONS.length} instructions of 32 bits`, { size: 22, weight: 600 });
  const cols = { name: x0 + 16, says: x0 + 110, bits: x0 + 456 };
  o += text(cols.name, y, "Name", { size: 14, color: DIM }) + text(cols.says, y, "What it does, in each lane", { size: 14, color: DIM }) + text(cols.bits, y, "Its 32 bits", { size: 14, color: DIM });
  y += 14;
  for (const [title, of] of GROUPS) {
    const list = INSTRUCTIONS.filter(of), h = 34 + list.length * row;
    o += rect(x0, y, W - 2 * x0, h, "part", { r: 10 }) + text(cols.name, y + 23, title, { size: 14, weight: 600, color: SOFT });
    list.forEach((i, k) => {
      const at = y + 47 + k * row, has = (/** @type {string} */ x) => i.operands.some((p) => p === x || (x === "ra" && (p === "address" || p === "name")) || (x === "rd" && p === "rs"));
      const f = (/** @type {string} */ ch, /** @type {string} */ reg) => (has(reg) ? { t: ch.repeat(5), c: C[/** @type {"d"} */ (ch)] } : { t: "00000", c: C[0] });
      const imm = i.operands.some((p) => ["signed", "unsigned", "address", "bank", "label"].includes(p));
      const parts = [{ t: bin(i.op, 6), c: C.op }, f("d", "rd"), f("a", "ra"), ...(i.fn < 0 ? [{ t: imm ? "i".repeat(16) : "0".repeat(16), c: imm ? C.i : C[0] }] : [f("b", "rb"), f("c", "rc"), { t: bin(i.fn, 6), c: C.op }])];
      o += text(cols.name, at, i.name, { size: 15, weight: 600, mono: true }) + text(cols.says, at, MEANING[i.name], { size: 15, color: SOFT });
      o += `<text x="${cols.bits}" y="${at}" font-size="15" font-family="${MONO}">${parts.map((p, j) => `<tspan fill="${p.c}"${j ? ` dx="9"` : ""}>${p.t}</tspan>`).join("")}</text>`;
    });
    y += h + 10;
  }
  y += 20;
  let x = x0;
  for (const [c, s] of /** @type {[string, string][]} */ ([[C.op, "which instruction"], [C.d, "d: register rd"], [C.a, "a: register ra"], [C.b, "b: register rb"], [C.c, "c: register rc"], [C.i, "i: the number imm16"], [C[0], "0: unused"]])) { o += `<rect x="${x}" y="${y - 11}" width="12" height="12" rx="3" fill="${c}"/>` + text(x + 18, y, s, { size: 13, color: SOFT }); x += 36 + s.length * 6.9; }
  return svg(W, y + 26, "The instruction set", `All ${INSTRUCTIONS.length} instructions, what each does and its 32 bits. The tables in docs/isa.md say the same in words.`, o);
}

/** Every file, by its name in docs/images/. @type {Record<string, string>} */
export const FILES = { "gpu.svg": gpu(), "core.svg": core(), "lane.svg": lane(), "time.svg": time(), "isa.svg": isa() };

if (process.argv[1] === fileURLToPath(import.meta.url)) for (const [name, s] of Object.entries(FILES)) { writeFileSync(new URL(`../docs/images/${name}`, import.meta.url), s); console.log(`docs/images/${name}`); }
