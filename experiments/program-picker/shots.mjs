// Mockups for U81: choosing a program and choosing a GPU, as two things. Every small picture is
// what the engine really draws, also those of the made-up programs of one's own. The dialogs are
// laid over the real page, and do nothing.
//
//     node experiments/program-picker/shots.mjs [folder]
//
// writes pictures.png (A: a picture for each program), pictures-many.png, pictures-phone.png,
// lists.png (B: two cards and two lists), gpu.png and gpu-phone.png
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { assemble } from "../../js/gpu/asm.js";
import { PRESETS } from "../../js/gpu/config.js";
import { RUNS } from "../../js/run/gpu.js";
import { finish, openSession } from "../../js/run/session.js";
import { openBrowser, sleep } from "../../tools/headless.mjs";

const out = process.argv[2] ?? fileURLToPath(new URL(".", import.meta.url));
const source = (/** @type {string} */ f) => readFileSync(new URL(f, import.meta.url), "utf8"), kernel = (/** @type {string} */ name) => source(`../../kernels/${name}.asm`);
/** One picture that a program draws. @param {"cube" | "mlp" | "own"} runs @param {number} frame @param {Record<string, string>} [own]  kernels in place of ours @param {[string, string][]} [changes]  in the last of them */
function picture(runs, frame, own = {}, changes = []) {
  const { workload, params } = RUNS[runs], all = Object.fromEntries(workload.kernels.map((k) => [k, own[k] ?? kernel(k)])), last = workload.kernels[workload.kernels.length - 1];
  for (const [a, b] of changes) { if (!all[last].includes(a)) throw new Error(`no ${a}`); all[last] = all[last].replace(a, b); }
  const programs = Object.fromEntries(Object.entries(all).map(([k, s]) => { const p = assemble(s, k); if (p.errors.length) throw new Error(JSON.stringify(p.errors[0])); return [k, p]; }));
  const s = openSession({ config: PRESETS.big, workload: /** @type {any} */ (workload), params, programs });
  for (let i = 0; i < frame; i++) finish(s.run());
  const r = finish(s.run());
  if (r.failure) throw new Error(r.failure.code);
  return [...r.output];
}
const ripples = { picture: kernel("ripples") }, ball = { picture: kernel("ball") }, cylinder = { picture: source("cylinder.asm") };
const BUILT = [
  { name: "Turning cube", small: "3 kernels", picture: picture("cube", 33) },
  { name: "Neural network", small: "4 kernels", picture: picture("mlp", 40) },
  { name: "Ripples", small: "1 kernel", picture: picture("own", 6, ripples) },
  { name: "A ball", small: "1 kernel", picture: picture("own", 50, ball) },
  { name: "Cylinder", small: "1 kernel", picture: picture("own", 12, cylinder) },
];
const YOURS = [
  { name: "Sunset", small: "from A ball", picture: picture("own", 34, ball, [["36.0", "90.0"], ["-5.0", "-2.0"], ["0x1820", "0x3858"]]) },
  { name: "Ripples 2", small: "from Ripples", picture: picture("own", 3, ripples, [["0.75", "1.5"], ["100.0", "60.0"]]) },
];
const MORE = [
  { name: "Long cylinder", small: "from Cylinder", picture: picture("own", 10, cylinder, [["121.0", "196.0"], ["11.0", "14.0"], ["-11.0", "-14.0"], ["185.0", "260.0"]]) },
  { name: "Ripples 3", small: "from Ripples", picture: picture("own", 9, ripples, [["0.75", "0.4"]]) },
  { name: "Small moon", small: "from A ball", picture: picture("own", 12, ball, [["36.0", "9.0"], ["-5.0", "-20.0"]]) },
  { name: "Night cube", small: "from Turning cube", picture: picture("cube", 10, {}, [["ST    r7, [r2+0]", "LI    r3, 0x3f3f3f\n        AND   r7, r7, r3\n        ST    r7, [r2+0]"]]) },
];

const b = await openBrowser({ width: 1366, height: 680 });
const CSS = `
  .pick { width: min(680px, calc(100vw - 24px)); } .pick h3, .gpus h3 { font: 600 var(--t2)/20px inherit; color: var(--text2); margin: 14px 0 8px; } .pick h3:first-of-type { margin-top: 0; }
  .pick .in, .gpus .in { padding: 4px 24px 24px; }
  .tiles { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; }
  .tile { display: block; text-align: left; padding: 0 0 7px; height: auto; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); overflow: hidden; font-weight: 400; }
  .pick .tile { height: auto; min-height: 0; max-height: none; } .pick .tile canvas { position: static; display: block; width: 100%; height: auto; aspect-ratio: 48 / 30; image-rendering: pixelated; }
  .tile b, .tile span { display: block; padding: 0 9px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .tile b { padding-top: 7px; font-weight: 600; font-size: 13px; line-height: 18px; } .tile span { color: var(--text2); font-size: 12px; line-height: 16px; }
  .tile.on { border-color: var(--amber); box-shadow: 0 0 0 1px var(--amber); }
  @media (max-width: 519px) { .pick .in, .gpus .in { padding: 4px 16px 16px; } .tiles { grid-template-columns: 1fr; gap: 6px; } .pick .tile { display: grid; width: 100%; grid-template-columns: 77px 1fr; grid-template-rows: 1fr 1fr; padding: 0; } .tile canvas { grid-row: 1 / 3; } .tile b { padding-top: 0; align-self: end; } .tile span { align-self: start; } }
  .gpus .row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; } .gpus .choice { margin: 0; align-items: center; align-content: start; } .gpus { width: min(620px, calc(100vw - 24px)); }
  @media (max-width: 519px) { .gpus .row { grid-template-columns: 1fr; gap: 6px; } }
  .pickhead { display: flex; align-items: center; justify-content: space-between; padding: 16px 24px 10px; } .pickhead h2 { margin: 0; font-size: 18px; }`;
/** @param {string} name @param {number} w @param {number} h @param {string} script */
async function shot(name, w, h, script) {
  await b.resize(w, h, 2);
  await b.send("Page.navigate", { url: "about:blank" }); await b.load("?lang=en"); await sleep(1500);
  await b.evaluate(`(async () => {
    const st = document.createElement("style"); st.textContent = ${JSON.stringify(CSS)}; document.head.append(st);
    const arrow = '<svg viewBox="0 -960 960 960" style="width:18px;height:18px;flex:none"><path fill="currentColor" d="M480-345 240-585l56-56 184 184 184-184 56 56z"/></svg>';
    // the top bar: two buttons in place of one
    const one = document.getElementById("setup"), two = one.cloneNode(true); two.removeAttribute("id"); two.style.cssText = "border:1px solid var(--line);background:var(--panel);flex:none"; one.after(two);
    one.innerHTML = '<span class="txt">Turning cube</span>' + arrow; two.innerHTML = '<span class="txt">' + (innerWidth < 520 ? "Standard" : "Standard GPU") + "</span>" + arrow;
    const paint = (c, p) => { c.width = 48; c.height = 30; const g = c.getContext("2d"), d = g.createImageData(48, 30); p.forEach((v, i) => d.data.set([v >> 16 & 255, v >> 8 & 255, v & 255, 255], i * 4)); g.putImageData(d, 0, 0); };
    const close = document.querySelector("#aboutDialog, #about button.close")?.outerHTML ?? "";
    const open = (kind, title, html) => { const d = document.createElement("dialog"); d.className = kind; d.innerHTML = '<div class="pickhead"><h2>' + title + '</h2><span style="font-size:22px;color:var(--text2)">×</span></div><div class="in">' + html + "</div>"; document.body.append(d); d.showModal(); document.activeElement.blur(); return d; };
    const tiles = (all, on) => '<div class="tiles">' + all.map((x, i) => '<button type="button" class="tile' + (i === on ? " on" : "") + '"><canvas></canvas><b>' + x.name + "</b><span>" + x.small + "</span></button>").join("") + "</div>";
    ${script}
  })()`);
  await sleep(300);
  writeFileSync(join(out, `${name}.png`), await b.screenshot());
}
const TILES = (/** @type {object[]} */ yours) => `const built = ${JSON.stringify(BUILT)}, yours = ${JSON.stringify(yours)};
  const d = open("pick", "Choose a program", "<h3>Built in</h3>" + tiles(built, 0) + "<h3>Yours, kept in this browser</h3>" + tiles(yours)), c = d.querySelectorAll(".tile canvas");
  [...built, ...yours].forEach((x, i) => paint(c[i], x.picture));`;
await shot("pictures", 1366, 680, TILES(YOURS));
await shot("pictures-many", 1366, 680, TILES([...YOURS, ...MORE]));
await shot("pictures-phone", 390, 844, TILES(YOURS));
await shot("lists", 1366, 680, `
  const card = (title, small, on) => '<label class="choice" style="margin:0"><input type="radio" name="mock" ' + (on ? "checked" : "") + "><span>" + title + '</span><span class="small">' + small + "</span></label>";
  const list = (name, now) => '<div class="setting" style="margin-top:12px;display:flex;justify-content:space-between;align-items:center"><span>' + name + '</span><button class="select" type="button" style="min-width:230px;justify-content:space-between">' + now + arrow + "</button></div>";
  open("pick", "Choose a program", '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' + card("Turning cube", "3 kernels: corners, triangles, pixels") + card("Neural network", "4 kernels: it learns as it runs") + "</div>" + list("Other examples", "Choose one") + list("Yours", "Sunset") + '<div class="buttons" style="margin-top:18px;display:flex;justify-content:flex-end;gap:8px"><button type="button">Cancel</button><button type="button" class="go">Run</button></div>');`);
const GPU = `const old = document.getElementById("gpuDialog"); one.click(); await new Promise((r) => setTimeout(r, 300));
  const sets = [...old.querySelectorAll("fieldset")], rows = innerWidth < 520, facts = [["Tiny", "2 cores of 4 lanes<br>1 warp per core<br>4 memory channels"], ["Standard", "4 cores of 8 lanes<br>4 warps per core<br>4 memory channels"], ["Big", "8 cores of 32 lanes<br>4 warps per core<br>32 memory channels"]];
  sets[0].remove(); old.querySelector("h2").textContent = "Choose a GPU"; old.classList.add("gpus"); sets[1].querySelector("legend").remove();
  const row = document.createElement("div"); row.className = "row"; row.innerHTML = facts.map(([n, s]) => '<label class="choice"><input type="radio" name="mock" ' + (n === "Standard" ? "checked" : "") + "><span>" + n + '</span><span class="small">' + s + "</span></label>").join(""); sets[1].replaceChildren(row); document.activeElement.blur();`;
await shot("gpu", 1366, 680, GPU);
await shot("gpu-phone", 390, 844, GPU);
if (b.errors.length) console.log(b.errors);
await b.close();
