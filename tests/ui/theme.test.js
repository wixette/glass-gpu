// The canvases and the stylesheet draw with the same colors: js/ui/theme.js and the
// variables of css/style.css say the same.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { THEME } from "../../js/ui/theme.js";

const css = readFileSync(new URL("../../css/style.css", import.meta.url), "utf8");

test("the colors for canvases are those of the stylesheet", () => {
  for (const [name, color] of Object.entries(THEME)) {
    const variable = `--${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
    assert.equal(css.match(new RegExp(`${variable}: (#[0-9a-f]{6});`))?.[1], color, variable);
  }
});

/** @param {string} hex */
const light = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
/** @param {string} a @param {string} b */
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test("text can be read on every ground it stands on (WCAG AA, 4.5 to 1)", () => {
  const { well, page, panel, raised, control, hover } = THEME;
  for (const ground of [well, page, panel, raised, control, hover]) for (const ink of [THEME.text, THEME.text2, THEME.amberText]) assert.ok(contrast(ink, ground) >= 4.5, `${ink} on ${ground}`);
  for (const ground of [well, panel, control]) assert.ok(contrast(THEME.comment, ground) >= 4.5, `${THEME.comment} on ${ground}`);
  for (const ground of [well, panel, raised, control]) for (const ink of [THEME.number, THEME.name, THEME.mistake]) assert.ok(contrast(ink, ground) >= 4.5, `${ink} on ${ground}`);
  for (const ground of [well, page, panel, raised]) assert.ok(contrast(THEME.text3, ground) >= 4.5, `${THEME.text3} on ${ground}`);
});
