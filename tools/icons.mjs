// Draws the page's icons from images/favicon.svg with headless Chrome:
//
//     pnpm icons           (CHROME=/path/to/chrome if it is not in the usual place)
//
// - images/icon-192.png and icon-512.png (manifest.webmanifest): the drawing as it is;
// - images/icon-maskable-512.png: smaller, on a full background, for systems that cut icons
//   into a shape of their own;
// - images/apple-touch-icon.png (180): the same for an iPhone's home screen.
//
// Run it after changing the drawing, and commit what it writes. After the Leibniz simulator's.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, openBrowser, sleep } from "./headless.mjs";

const IMAGES = join(ROOT, "images"), svg = readFileSync(join(IMAGES, "favicon.svg"), "utf8");
/** The drawing's own background, so that no edge shows. */
const BACKGROUND = "#142124";
const browser = await openBrowser({ width: 512, height: 512 });
try {
  await browser.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
  for (const [name, size, inset, background] of /** @type {[string, number, number, string][]} */ ([
    ["icon-192", 192, 0, "transparent"], ["icon-512", 512, 0, "transparent"], ["icon-maskable-512", 512, 0.12, BACKGROUND], ["apple-touch-icon", 180, 0.06, BACKGROUND],
  ])) {
    const pad = Math.round(size * inset);
    // on a full background, the drawing's frame would be a second edge
    const drawing = background === "transparent" ? svg : svg.replace(/ stroke="[^"]*" stroke-width="[^"]*"/, "");
    await browser.resize(size, size);
    await browser.evaluate(`document.open(), document.write(${JSON.stringify(`<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0;background:${background}"><img style="display:block;margin:${pad}px" width="${size - 2 * pad}" height="${size - 2 * pad}" src="data:image/svg+xml;base64,${Buffer.from(drawing).toString("base64")}">`)}), document.close()`);
    await sleep(200);
    writeFileSync(join(IMAGES, `${name}.png`), await browser.screenshot());
    console.log(`images/${name}.png`);
  }
} finally { await browser.close(); }
