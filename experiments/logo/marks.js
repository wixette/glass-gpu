// The candidates for the logo (U49), as SVG. Each mark is 64 × 64.
export const C = { teal: "#78f3cf", deep: "#3f9c86", blue: "#1c6ed0", sky: "#6db3ff", light: "#e9f1f1", ink: "#0d1719" };

/** A corner of the cube seen from above a corner: 0 is up, then clockwise in sixths. */
const R = 27, at = (k, r = R) => [32 + r * Math.sin((k * Math.PI) / 3), 32 - r * Math.cos((k * Math.PI) / 3)].map((v) => +v.toFixed(2));
const path = (...ps) => ps.map((p, i) => `${i ? "L" : "M"}${p.join(" ")}`).join("");
const M = [32, 32];

/** A: a glass cube. The edges that are lit make a G; through the glass one sees the core. `one`: a single color. */
export function cubeG({ one, small } = {}) {
  const w = small ? 9 : 7, ink = (c) => one ?? c, r = R - w / 2 + 1, p = (k) => at(k, r);
  const mid = [p(1)[0], 32];
  return `${one ? "" : `<path d="${path(p(0), p(1), M, p(5))}Z" fill="${C.sky}" opacity=".30"/><path d="${path(p(5), M, p(3), p(4))}Z" fill="${C.teal}" opacity=".16"/><path d="${path(M, p(1), p(2), p(3))}Z" fill="${C.blue}" opacity=".55"/>`}
    <path d="${path(p(1), p(0), p(5), p(4), p(3), p(2), mid, M)}" fill="none" stroke="${ink(C.teal)}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
}

/** B: a chip, and a pane of glass over a part of it. Where the glass is, one sees the cores. */
export function pane({ one, small } = {}) {
  const n = small ? 2 : 3, cells = [], x0 = 21.5, side = 21, gap = small ? 4 : 3, s = (side - gap * (n - 1)) / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) cells.push(`<rect x="${x0 + x * (s + gap)}" y="${x0 + y * (s + gap)}" width="${s}" height="${s}" rx="${small ? 1.5 : 1.2}" fill="${one ?? C.teal}"/>`);
  return `<path d="M12 17H20V44H47V52A7 7 0 0 1 40 59H12A7 7 0 0 1 5 52V24A7 7 0 0 1 12 17Z" fill="${one ?? C.blue}"/>
    <rect x="17" y="5" width="42" height="42" rx="7" fill="${one ? "none" : C.sky}" fill-opacity=".16" stroke="${one ?? C.light}" stroke-width="${small ? 5 : 3.6}"/>${cells.join("")}`;
}

/** C: a G made of lanes that run side by side; one of them is the one you follow. */
export function lanes({ one } = {}) {
  const h = 8.8, gap = 3.6, y = (k) => 3 + k * (h + gap), bar = (k, a, b, c) => `<rect x="${a}" y="${y(k).toFixed(1)}" width="${b - a}" height="${h}" rx="2.2" fill="${one ?? c}"/>`;
  return bar(0, 13, 58, C.teal) + bar(1, 6, 24, C.teal) + bar(2, 6, 20, C.teal) + bar(2, 33, 58, C.sky) + bar(3, 6, 24, C.teal) + bar(3, 42, 58, C.teal) + bar(4, 13, 58, C.teal);
}

/** D: the mark as it is, tidied: no amber frame, all four cores alike but for the one that shines. */
export function cores({ one } = {}) {
  const c = (x, y, f, o = 1) => `<rect x="${x}" y="${y}" width="24" height="24" rx="5" fill="${one ?? f}" opacity="${o}"/>`;
  return c(6, 6, C.teal) + c(34, 6, C.teal) + c(6, 34, C.teal) + c(34, 34, C.blue, one ? 0.45 : 1);
}

/**
 * The lettering, drawn: "Glass" thin and clear, "GPU" solid. Capitals are 30 high on a line at y = 40.
 * @returns {{svg: string, wide: number}}
 */
export function word({ glass = C.light, gpu = C.light, thin = 3, thick = 7 } = {}) {
  let x = 0; const out = [];
  const put = (d, w, wide, gap, color) => { out.push(`<path transform="translate(${(x + w / 2).toFixed(1)} 0)" d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="butt"/>`); x += wide + w + gap; };
  const G = (w) => { const r = 15 - w / 2, k = Math.SQRT1_2 * r; return [`M${(r + k).toFixed(2)} ${(25 - k).toFixed(2)}A${r} ${r} 0 1 0 ${2 * r} 25H${r + 1}`, 2 * r]; };
  const t = thin, h = t / 2, a = 10.5 - h;
  { const [d, wide] = G(t); put(d, t, wide, 4.5, glass); }
  put("M0 8V40", t, 0, 4.5, glass);
  put(`M${2 * a} 19V40M${2 * a} ${29.5}A${a} ${a} 0 1 0 0 29.5A${a} ${a} 0 1 0 ${2 * a} 29.5`, t, 2 * a, 4.5, glass);
  const S = `M11.6 24.2C10.8 21.8 8.8 ${19 + h} 6 ${19 + h}C2.8 ${19 + h} .6 22 .6 24.4C.6 27.2 3 28.4 6.2 29.3C9.8 30.3 12.2 31.5 12.2 34.3C12.2 37 9.6 ${40 - h} 6.2 ${40 - h}C3 ${40 - h} .8 37.2 0 34.6`;
  put(S, t, 12.2, 3.6, glass); put(S, t, 12.2, 11, glass);
  const W = thick, H = W / 2;
  { const [d, wide] = G(W); put(d, W, wide, 3.6, gpu); }
  { const r = (18.5 - W) / 2 + 0.6; put(`M0 40V${10 + H}H${10}A${r} ${r} 0 0 1 ${10} ${10 + H + 2 * r}H0`, W, 10 + r, 3.2, gpu); }
  { const r = 9.2; put(`M0 10V${40 - H - r}A${r} ${r} 0 0 0 ${2 * r} ${40 - H - r}V10`, W, 2 * r, 0, gpu); }
  return { svg: out.join(""), wide: x };
}
/** The same words in the page's own font. */
export const typed = ({ glass = C.light, gpu = C.light } = {}) => `<text y="40" font-family="Roboto Flex Variable, Roboto Flex, sans-serif" font-size="42" style="font-stretch:118%"><tspan font-weight="300" fill="${glass}">Glass</tspan><tspan dx="9" font-weight="800" fill="${gpu}">GPU</tspan></text>`;

export const MARKS = [
  { id: "A", name: "Glass cube", draw: cubeG },
  { id: "B", name: "Pane over a chip", draw: pane },
  { id: "C", name: "G of lanes", draw: lanes },
  { id: "D", name: "Four cores, tidied", draw: cores },
];
export const icon = (draw, size, o) => `<svg width="${size}" height="${size}" viewBox="0 0 64 64">${draw({ small: size <= 24, ...o })}</svg>`;
export function lockup(draw, h, o = {}) { const w = word(o.word); return `<svg height="${h}" viewBox="0 0 ${64 + 14 + w.wide} 64" width="${(h * (78 + w.wide)) / 64}">${draw({ small: h <= 26, ...o })}<g transform="translate(78 7)">${w.svg}</g></svg>`; }
