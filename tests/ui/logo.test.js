// The logo (U49): its files are made from its one drawing, and it is sharp where it is small.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import en from "../../js/l10n/en.js";
import { LOCALES, MESSAGES, loadLocale } from "../../js/l10n/l10n.js";
import { BOX, lettering, parts, plain, pointsOf } from "../../js/scene/logo.js";
import { FILES } from "../../tools/logo.mjs";

test("the files are the drawing (pnpm icons writes them)", () => {
  for (const [name, text] of Object.entries(FILES)) assert.equal(readFileSync(new URL(`../../images/${name}`, import.meta.url), "utf8"), text, name);
});

test("at 16 pixels every straight edge is on a whole pixel, but for the pane under its own edge", () => {
  for (const { of, rings } of parts({ small: true })) if (of !== "pane") for (const [x, y] of rings.flat()) assert.ok(x % 4 === 0 && y % 4 === 0, `${of} ${x} ${y}`);
});

test("every part is inside the icon, and in one color nothing hides the cores", () => {
  for (const { rings } of parts()) for (const ring of rings) for (const [x, y] of pointsOf(ring)) assert.ok(x >= 4 && y >= 4 && x <= BOX - 4 && y <= BOX - 4);
  assert.deepEqual(plain().map((p) => p.of), ["chip", "edge", "core", "core", "core", "core"]);
  const { from, wide } = lettering();
  assert.ok(from > 0 && wide > from);
});

test("the product's name is never translated", async () => {
  await Promise.all(LOCALES.map(loadLocale));
  for (const [locale, texts] of Object.entries(MESSAGES)) for (const [k, v] of Object.entries(en)) if (k in texts) assert.equal(texts[k].split("Glass GPU").length, v.split("Glass GPU").length, `${locale}: ${k}`);
});
