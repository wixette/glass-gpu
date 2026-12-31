// Mockups for U78, "Your own picture": the three examples with pictures that the engine really made,
// the Program view with one of them, and the dialog with a third card. Laid over the real page;
// nothing in them works.
//
//     node experiments/own-picture/shots.mjs [folder]     writes examples.png, program.png, dialog.png and dialog-phone.png
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { openBrowser, sleep } from "../../tools/headless.mjs";
import { NAMES, run, source } from "./run.mjs";

const out = process.argv[2] ?? fileURLToPath(new URL(".", import.meta.url));
const TITLES = { slide: "Colors that slide", ripples: "Ripples", ball: "A ball" };
const all = Object.fromEntries(NAMES.map((n) => { const r = run(n, "standard", 17); return [n, { text: source(n).trimEnd().split("\n"), count: r.program.words.length, cycles: r.frames[0].cycles, pictures: [0, 8, 16].map((i) => [...r.frames[i].output]) }]; }));
const b = await openBrowser({ width: 1366, height: 680 });
const HELP = `const { colored, esc } = await import(document.querySelector("script[type=module][src]") ? new URL("js/ui/ink.js", location.href).href : "/js/ui/ink.js");
  const ink = (s) => { if (/^;;/.test(s)) return '<b class="rem">' + esc(s) + "</b>"; const k = s.indexOf(";"); return k < 0 ? colored(s) : colored(s.slice(0, k)) + '<i class="note">' + esc(s.slice(k)) + "</i>"; };
  const paint = (c, p) => { c.width = 48; c.height = 30; const g = c.getContext("2d"), d = g.createImageData(48, 30); p.forEach((v, i) => d.data.set([v >> 16 & 255, v >> 8 & 255, v & 255, 255], i * 4)); g.putImageData(d, 0, 0); c.style.imageRendering = "pixelated"; };`;
/** @param {string} name @param {string} at @param {string} css @param {string} script */
async function shot(name, at, css, script, w = 1366, h = 680) {
  await b.resize(w, h, 2);
  await b.send("Page.navigate", { url: "about:blank" }); await b.load(at); await sleep(1500);
  await b.evaluate(`(async () => { ${HELP} const st = document.createElement("style"); st.textContent = ${JSON.stringify(css)}; document.head.append(st); ${script} })()`);
  await sleep(400);
  writeFileSync(join(out, `${name}.png`), await b.screenshot());
}
await shot("examples", "?lang=en", `body { display: block; padding: 22px; } body > :not(.mock) { display: none !important; } .mock { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; font: 11.5px/17px var(--code); color: var(--text); } .mock h2 { font: 600 16px/24px system-ui; margin: 0; } .mock p { font: 13px/20px system-ui; color: var(--text2); margin: 0 0 8px; } .mock .three { display: flex; gap: 6px; margin-bottom: 10px; } .mock canvas { width: calc((100% - 12px) / 3); border-radius: 4px; } .mock .box { background: var(--well); border: 1px solid var(--line); border-radius: 8px; padding: 8px 10px; white-space: pre; overflow: hidden; } .mock .rem { color: var(--comment); font-weight: 400; } .mock .note { color: var(--text3); font-style: normal; }`, `
  const all = ${JSON.stringify(all)}, titles = ${JSON.stringify(TITLES)}, m = document.createElement("div"); m.className = "mock";
  for (const [n, x] of Object.entries(all)) { const d = document.createElement("div"); d.innerHTML = "<h2>" + titles[n] + "</h2><p>" + x.count + " instructions, " + x.cycles.toLocaleString("en") + ' cycles on the Standard GPU</p><div class="three"></div><div class="box ink">' + x.text.map((s) => "<div>" + (ink(s) || " ") + "</div>").join("") + "</div>"; for (const p of x.pictures) { const c = document.createElement("canvas"); paint(c, p); d.querySelector(".three").append(c); } m.append(d); }
  document.body.append(m);`, 1480, 1250);
await shot("program", "?lang=en#view=program&program=raster", `.ink b.rem { color: var(--comment); font-weight: 400; } .ink .note { color: var(--text3); font-style: normal; } .mockpic { width: 100%; height: 100%; object-fit: contain; }`, `
  const x = ${JSON.stringify(all.slide)}, at = 11;
  document.querySelector("#program textarea").value = x.text.join("\\n");
  document.querySelector("#program .ink").innerHTML = x.text.map((s, i) => '<div class="' + (i === at ? "cur" : "") + '"><span class="n">' + (i + 1) + '</span><span class="s">' + ink(s) + "</span></div>").join("");
  const say = (e, s) => { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let first = true; for (let n = w.nextNode(); n; n = w.nextNode()) if (n.data.trim()) { n.data = first ? s : ""; first = false; } };
  const w = document.getElementById("which"); w.innerHTML = "<span>Colors that slide</span>" + (w.querySelector("svg")?.outerHTML ?? "");
  { const q = document.getElementById("timeline").getBoundingClientRect(), d = document.createElement("div"); d.style.cssText = "position:fixed;left:" + q.left + "px;top:" + q.top + "px;width:" + q.width + "px;height:" + q.height + "px;background:var(--panel);font:12px/16px system-ui;color:var(--text2)"; d.innerHTML = 'Pixels<div style="position:absolute;inset:20px 0 2px;background:var(--raised);border-radius:3px;display:grid;place-items:center">Freeze the picture to see what each core does in every cycle</div>'; document.body.append(d); }
  { const c = document.getElementById("clock"), own = c.cloneNode(); own.removeAttribute("id"); own.style.cssText = getComputedStyle(c).cssText; c.replaceWith(own); own.append(c); c.hidden = true; c.style.display = "none"; own.prepend("");  own.firstChild.data = x.cycles.toLocaleString("en") + " cycles for this picture"; } say(document.getElementById("setup"), "Your own picture on the Standard GPU");
  for (const c of document.querySelectorAll("#aid canvas, .rail canvas")) { const n = document.createElement("canvas"); paint(n, x.pictures[1]); const q = c.getBoundingClientRect(), k = Math.min(q.width / 48, q.height / 30); n.style.cssText += ";position:fixed;z-index:3;width:" + 48 * k + "px;height:" + 30 * k + "px;left:" + (q.left + (q.width - 48 * k) / 2) + "px;top:" + (q.top + (q.height - 30 * k) / 2) + "px"; document.body.append(n); }
  document.querySelector("#aid .says").innerHTML = '<p class="where">Line 12 · instruction 6</p><h3 class="syntax">MUL rd, ra, rb</h3><p class="sum">rd = ra × rb</p><p>Multiplies two whole numbers.</p>';`);
const CARD = `document.getElementById("setup").click(); await new Promise((r) => setTimeout(r, 400));
  const two = document.querySelector("#gpuDialog .two"), card = two.lastElementChild.cloneNode(true); card.querySelector("input").value = "own"; card.querySelector("span").textContent = "Your own picture"; card.querySelector(".small").textContent = "One program, one thread per pixel: yours to write"; two.append(card); card.querySelector("input").checked = true;`;
await shot("dialog", "?lang=en", "#gpuDialog .two { grid-template-columns: repeat(3, 1fr); }", CARD);
await shot("dialog-phone", "?lang=en", "", CARD, 390, 844);
if (b.errors.length) console.log(b.errors);
await b.close();
