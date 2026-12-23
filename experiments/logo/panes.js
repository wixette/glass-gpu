// Simpler versions of icon B (U49), 64 × 64. On a grid of 4, so that they are sharp at 16 pixels.
import { C, pane } from "./marks.js";
const r = (x, y, w, h, rx, fill, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${more}/>`;
const four = (x, y, s, gap, rx, fill) => [0, 1].flatMap((j) => [0, 1].map((i) => r(x + i * (s + gap), y + j * (s + gap), s, s, rx, fill))).join("");

/** B1: two squares and what they share: where the glass lies over the chip, four cores. */
const shared = ({ one }) => `<path d="M12 20H20V44H44V52A8 8 0 0 1 36 60H12A8 8 0 0 1 4 52V28A8 8 0 0 1 12 20Z" fill="${one ?? C.blue}"/>
  ${r(22, 6, 36, 36, 7, one ? "none" : C.sky, `fill-opacity=".18" stroke="${one ?? C.light}" stroke-width="4"`)}${four(28, 20, 7, 3, 1.5, one ?? C.teal).replaceAll("NaN", "0")}`;

/** B2: a chip with pins; the glass covers its middle, and is larger than the chip on one side. */
const pins = ({ one, small }) => { const f = one ?? C.blue, p = [16, 28, 40].map((k) => r(k, 56, 4, 8, 1, f) + r(0, k + 4, 8, 4, 1, f)).join("");
  return `${small ? "" : p}<path d="M12 16H20V44H48V52A6 6 0 0 1 42 58H12A6 6 0 0 1 6 52V22A6 6 0 0 1 12 16Z" fill="${f}"/>${r(22, 6, 36, 36, 6, one ? "none" : C.sky, `fill-opacity=".18" stroke="${one ?? C.light}" stroke-width="4"`)}${four(30, 14, 8, 4, 1.5, one ?? C.teal)}`; };

/** B3: the whole chip, four cores; the glass lies over one of them, and there the core is lit. */
const lens = ({ one }) => `${r(4, 4, 44, 44, 8, one ?? C.blue)}${one ? "" : four(12, 12, 12, 4, 2, "#0f3f86")}
  ${r(22, 22, 40, 40, 9, C.ink)}${r(26, 26, 32, 32, 6, one ? "none" : "#1d3a4b", `stroke="${one ?? C.light}" stroke-width="4"`)}${r(34, 34, 16, 16, 3, one ?? C.teal)}`;

/** B4: as B1 without an outline: the glass is a pale sheet, and four large cores shine through it. */
const sheet = ({ one }) => `<path d="M12 20H16V48H44V52A8 8 0 0 1 36 60H12A8 8 0 0 1 4 52V28A8 8 0 0 1 12 20Z" fill="${one ?? C.blue}"/>
  ${one ? `<path fill-rule="evenodd" fill="${one}" d="M28 4H52A8 8 0 0 1 60 12V36A8 8 0 0 1 52 44H28A8 8 0 0 1 20 36V12A8 8 0 0 1 28 4ZM28 12V20H36V12ZM44 12V20H52V12ZM28 28V36H36V28ZM44 28V36H52V28Z"/>` : r(20, 4, 40, 40, 8, "#35556b") + four(28, 12, 10, 4, 2, C.teal)}`;

/** B5: chip and glass, with four cores that fill the glass: the frame is thick, and nothing else is there. */
const bold = ({ one, small }) => `<path d="M12 20H16V48H44V52A8 8 0 0 1 36 60H12A8 8 0 0 1 4 52V28A8 8 0 0 1 12 20Z" fill="${one ?? C.blue}"/>
  ${r(22, 6, 36, 36, 6, one ? "none" : "#1d3442", `stroke="${one ?? C.light}" stroke-width="4"`)}${small ? four(28, 12, 8, 8, 0, one ?? C.teal) : four(29, 13, 9, 4, 1.8, one ?? C.teal)}`;

export const PANES = [
  { name: "B as it was", draw: pane }, { name: "B1. Shared corner", draw: shared }, { name: "B2. Chip with pins", draw: pins },
  { name: "B3. Glass over one core", draw: lens }, { name: "B4. Pale sheet, no outline", draw: sheet }, { name: "B5. Four cores in the glass", draw: bold },
];
