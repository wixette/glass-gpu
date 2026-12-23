// Writes the logo's files and the page's icons, all from the logo's one drawing,
// js/scene/logo.js, with headless Chrome:
//
//     pnpm icons           (CHROME=/path/to/chrome if it is not in the usual place)
//
// - images/favicon.svg, logo.svg, logo-text.svg, logo-text-one-color.svg (tools/logo.mjs);
// - images/icon-192.png and icon-512.png (manifest.webmanifest): on a ground with round corners;
// - images/icon-maskable-512.png: smaller, on a full ground, for systems that cut icons
//   into a shape of their own;
// - images/apple-touch-icon.png (180): the same for an iPhone's home screen.
//
// Run it after changing the drawing, and commit what it writes. After the Leibniz simulator's.

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, openBrowser, sleep } from "./headless.mjs";
import { FILES, GROUND } from "./logo.mjs";

const IMAGES = join(ROOT, "images");
for (const [name, text] of Object.entries(FILES)) { writeFileSync(join(IMAGES, name), text); console.log(`images/${name}`); }
const drawing = Buffer.from(FILES["logo.svg"]).toString("base64");
const browser = await openBrowser({ width: 512, height: 512 });
try {
  await browser.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
  for (const [name, size, inset, round] of /** @type {[string, number, number, number][]} */ ([
    ["icon-192", 192, 0.14, 0.2], ["icon-512", 512, 0.14, 0.2], ["icon-maskable-512", 512, 0.19, 0], ["apple-touch-icon", 180, 0.16, 0],
  ])) {
    const pad = Math.round(size * inset);
    await browser.resize(size, size);
    await browser.evaluate(`document.open(), document.write(${JSON.stringify(`<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0"><div style="box-sizing:border-box;width:${size}px;height:${size}px;padding:${pad}px;border-radius:${size * round}px;background:${GROUND}"><img style="display:block" width="${size - 2 * pad}" height="${size - 2 * pad}" src="data:image/svg+xml;base64,${drawing}"></div>`)}), document.close()`);
    await sleep(200);
    writeFileSync(join(IMAGES, `${name}.png`), await browser.screenshot());
    console.log(`images/${name}.png`);
  }
} finally { await browser.close(); }
