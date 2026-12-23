// The logo's files, as text, from its one drawing (js/scene/logo.js). `pnpm icons` writes them,
// and tests/ui/logo.test.js fails while a file and the drawing disagree.
import { BOX, lettering, parts, pathOf, plain } from "../js/scene/logo.js";

const COLORS = { chip: "#1c6ed0", pane: "#1d3442", edge: "#e9f1f1", core: "#78f3cf" }, LIGHT = "#e9f1f1", DARK = "#0f4c43";
/** The ground of the icons that need one of their own. */
export const GROUND = "#142124";

/** @param {{small?: boolean, one?: string}} o */
const icon = ({ small, one }) => (one ? plain({ small }) : parts({ small })).map((p) => `  <path class="${p.of}" fill="${one ?? COLORS[p.of]}" fill-rule="evenodd" d="${pathOf(p)}"/>\n`).join("");
/** @param {number} wide @param {string} inside @param {string} [title] */
const svg = (wide, inside, title = "Glass GPU") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${BOX}">\n  <title>${title}</title>\n${inside}</svg>\n`;
/** Icon and text. @param {string} color  of the text @param {string} [one]  of the icon, if it has only one */
function withText(color, one) {
  const { glass, gpu, wide } = lettering(), x = BOX + 14;
  const name = [...glass, ...gpu].map((l) => `    <path transform="translate(${+l.x.toFixed(2)} 0)" stroke-width="${l.line}" d="${l.path}"/>\n`).join("");
  // the capitals are in the middle of the icon's height
  return svg(Math.ceil(x + wide), `${icon({ one })}  <g transform="translate(${x} 7)" fill="none" stroke="${color}" stroke-linejoin="round">\n${name}  </g>\n`);
}

/** Every file, by its name in images/. @type {Record<string, string>} */
export const FILES = {
  // on a browser's light tabs the glass has a dark edge
  "favicon.svg": svg(BOX, `  <style>@media (prefers-color-scheme: light) { .edge { fill: #35556b; } }</style>\n${icon({ small: true })}`),
  "logo.svg": svg(BOX, icon({})),
  "logo-text.svg": withText(LIGHT),
  "logo-text-one-color.svg": withText(DARK, DARK),
};
