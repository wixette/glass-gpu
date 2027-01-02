// Mockups for U79, a kernel in a link: what the reader sees who follows one, and the Share dialog
// after a change. The program really runs; the words and buttons about the link are laid over the
// real page, and do nothing. Prints how long the links are.
//
//     node experiments/share-kernel/shots.mjs [folder]     writes reader.png, reader-phone.png and share.png
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync } from "node:zlib";
import en from "../../js/l10n/en.js";
import { textOf } from "../../js/ui/source.js";
import { openBrowser, sleep } from "../../tools/headless.mjs";

const out = process.argv[2] ?? fileURLToPath(new URL(".", import.meta.url));
const text = (/** @type {string} */ name) => textOf(readFileSync(new URL(`../../kernels/${name}.asm`, import.meta.url), "utf8"), (n) => /** @type {Record<string, string>} */ (en)[`plain.${name}.${n}`]);
/** As it would stand in the link: each kernel with the language it is in. @param {Record<string, string>} all */
const zip = (all) => deflateRawSync(JSON.stringify(Object.fromEntries(Object.entries(all).map(([k, s]) => [k, { asm: s }]))), { level: 9 }).toString("base64url");
for (const names of [["slide"], ["ripples"], ["ball"], ["raster"], ["triangle"], ["vertex", "triangle", "raster"], ["mlp_gradient", "mlp_update", "mlp_infer", "mlp_color"]])
  console.log(names.join(" + "), zip(Object.fromEntries(names.map((n) => [n, text(n)]))).length);

// a larger ball on a lighter ground
const mine = text("ball").replace("36.0", "90.0").replace("-5.0", "-2.0").replace("0x1820", "0x3858");
if (mine === text("ball")) throw new Error("the example has changed");
const b = await openBrowser({ width: 1366, height: 680 }), at = "?lang=en&run=own&example=ball&gpu=standard";
await b.load(at);
await b.evaluate(`localStorage.setItem("glass-gpu.example", "ball ball"); localStorage.setItem("glass-gpu.programs", ${JSON.stringify(JSON.stringify({ picture: { text: mine, ran: mine } }))})`);
/** @param {string} name @param {number} w @param {number} h @param {string} script */
async function shot(name, w, h, script) {
  await b.resize(w, h, 2);
  await b.send("Page.navigate", { url: "about:blank" }); await b.load(`${at}#view=program`); await sleep(1500);
  await b.evaluate(`(async () => { ${script} })()`);
  await sleep(400);
  writeFileSync(join(out, `${name}.png`), await b.screenshot());
}
const READER = (/** @type {string} */ title) => `
  const w = document.createTreeWalker(document.querySelector(".machine"), NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { const s = n.data.trim(); if (s === "changed") n.parentElement.style.visibility = "hidden"; else if (s === "With your changes") n.data = "From the link"; }
  document.querySelector("#setup .txt").textContent = ${JSON.stringify(title)};
  const says = document.querySelector("#aid .says"), d = document.createElement("div");
  d.style.cssText = "display:flex;gap:4px 12px;align-items:center;justify-content:space-between;margin:0 0 8px";
  d.innerHTML = '<span><b>From a link.</b><br>Your own is kept.</span><button type="button" style="flex:none;width:auto;margin:0;white-space:nowrap;padding:4px 12px;border-radius:6px;background:var(--raised);color:var(--text)">Back to mine</button>';
  says.prepend(d);`;
await shot("reader", 1366, 680, READER("Your own picture (from a link) on the Standard GPU"));
await shot("reader-phone", 390, 844, READER("Your own picture (from a link)"));
await shot("share", 1366, 680, `
  document.getElementById("freeze").click(); await new Promise((r) => setTimeout(r, 900));
  document.getElementById("shareButton").click();
  const d = document.getElementById("shareDialog"), small = d.querySelectorAll(".small");
  small[0].textContent = "Cycle " + glassGpu.state.cycle.toLocaleString("en") + " of this picture, with your program, the thread you selected and the page as you set it up.";
  small[1].textContent = "Your own picture, with your program, on the Standard GPU, from the beginning.";
  const f = document.getElementById("shareLink"); f.value = f.value.replace(location.origin, "https://wixette.github.io/glass-gpu").replace("#", "#zip=${zip({ picture: mine })}&");
  const p = document.createElement("p"); p.className = "small"; p.textContent = "The program is in the link itself, so the link is long: " + f.value.length.toLocaleString("en") + " characters."; f.after(p);`);
if (b.errors.length) console.log(b.errors);
await b.close();
