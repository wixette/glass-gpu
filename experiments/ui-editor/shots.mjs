// Mockups of the kernel editor (U76), laid over the real page: nothing in them works, but the
// picture is what the GPU really draws with the changed program.
//
//     node experiments/ui-editor/shots.mjs      writes in-place.png, over-the-stage.png and phone.png
import { readFileSync, writeFileSync } from "node:fs";
import { assemble } from "../../js/gpu/asm.js";
import { PRESETS } from "../../js/gpu/config.js";
import { finish, openSession } from "../../js/run/session.js";
import { cube } from "../../js/workloads/cube.js";
import en from "../../js/l10n/en.js";
import { openBrowser, sleep } from "../../tools/headless.mjs";

const read = (/** @type {string} */ k) => readFileSync(new URL(`../../kernels/${k}.asm`, import.meta.url), "utf8");
const CHANGE = ["        LI    r9, 2               ; my change: every second", "        REM   r9, r1, r9          ; column stays dark", "        SEL   r7, r9, r7, r0"];
const lines = read("raster").trimEnd().split("\n"), at = lines.indexOf(";@ 8");
const own = [...lines.slice(0, at + 1), ...CHANGE, ...lines.slice(at + 1)].join("\n");
const programsWith = (/** @type {string} */ raster) => Object.fromEntries(["vertex", "triangle", "raster"].map((k) => { const p = assemble(k === "raster" ? raster : read(k), k); if (p.errors.length) throw new Error(JSON.stringify(p.errors)); return [k, p]; }));
const draw = (/** @type {number} */ n, /** @type {string} */ raster) => { const s = openSession({ config: PRESETS.standard, workload: /** @type {any} */ (cube), params: cube.from(n, cube.defaults), programs: programsWith(raster) }); return finish(s.freeze(0)); };
const mine = draw(33, own), first = draw(33, lines.join("\n")), pixels = Array.from(mine.output), count = (/** @type {number} */ n) => n.toLocaleString("en"), { width, height } = cube.defaults;
// the source as the learner sees it: the parts' comments in words, after ;;
const words = /** @type {Record<string, string>} */ (/** @type {any} */ (en));
const wrap = (/** @type {string} */ s, /** @type {number} */ n) => s.split(" ").reduce((a, w) => { if ((a[a.length - 1] + " " + w).length > n) a.push(w); else a[a.length - 1] += " " + w; return a; }, [""]).map((x) => x.trim());
const text = (/** @type {number} */ n, from = 40) => own.split("\n").slice(from).flatMap((l) => { const m = /^;@ (\d)/.exec(l); return m ? wrap(words[`plain.raster.${m[1]}`], n - 3).map((x) => ";; " + x) : [l.replace(/^ {8}/, "  ")]; });

const CSS = `.ed { display: flex; flex-direction: column; min-height: 0; } .ed pre { flex: 1; margin: 0; min-height: 0; overflow: hidden; padding: 8px 0; background: var(--page); font: 13px/20px var(--code); color: var(--text2); border-block: 1px solid var(--line); }
.ed .l { display: flex; padding-right: 8px; } .ed .l b { flex: none; width: 34px; padding-right: 10px; text-align: right; font-weight: 400; color: var(--text3); } .ed .l span { white-space: pre; } .ed .c { color: var(--comment); } .ed .e { color: var(--text3); }
.ed .bad { background: rgba(255,120,110,.13); } .ed .bad b { color: #ff9d94; } .ed .bad u { text-decoration: underline wavy #ff7a6e; text-underline-offset: 4px; } .ed .caret { display: inline-block; width: 2px; height: 16px; background: var(--text); vertical-align: -3px; }
.ed .foot { display: flex; align-items: center; gap: 8px; padding: 10px 12px; flex-wrap: wrap; } .ed .foot p { margin: 0; flex: 1 1 100%; font-size: var(--t2); color: var(--text2); } .ed .foot .grow { flex: 1; }
.ed .go { background: var(--amber); color: var(--on-amber); border-color: transparent; font-weight: 600; } .ed .err { color: #ffb3ac; }`;
const show = `(rows, first, bad) => rows.map((s, i) => { const e = (x) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;"), k = s.indexOf(";"), a = k < 0 ? s : s.slice(0, k), c = k < 0 ? "" : s.slice(k), is = i === bad;
  return '<div class="l' + (is ? " bad" : "") + '"><b>' + (first + i) + '</b><span>' + (is ? "  <u>" + e(a.trim().split(" ")[0]) + "</u>" + e(a.trimStart().slice(a.trim().split(" ")[0].length)) + '<i class="caret"></i>' : e(a)) + '<span class="' + (s.startsWith(";;") ? "c" : "e") + '">' + e(c) + "</span></span></div>"; }).join("")`;
const picture = `(c, px, w, h) => { c.width = w; c.height = h; const g = c.getContext("2d"), d = g.createImageData(w, h); px.forEach((p, i) => { d.data.set([(p >> 16) & 255, (p >> 8) & 255, p & 255, 255], 4 * i); }); g.putImageData(d, 0, 0); }`;
const LINK = "?lang=en#view=core&picture=33&cycle=16353&thread=598";

const b = await openBrowser({ width: 1366, height: 700 });
/** @param {string} name @param {number} w @param {number} h @param {string} script */
async function shot(name, w, h, script) {
  await b.resize(w, h, 2);
  await b.send("Page.navigate", { url: "about:blank" }); await b.load(LINK); await sleep(2500);
  await b.evaluate(`(() => { const st = document.createElement("style"); st.textContent = ${JSON.stringify(CSS)}; document.head.append(st); const rows = ${show}, paint = ${picture}, px = ${JSON.stringify(pixels)}, W = ${width}, H = ${height}; const t = document.getElementById("thumb"), play = document.getElementById("play"); play.style.cssText = "background:var(--control);color:var(--text)"; ${script} })()`);
  await sleep(300);
  writeFileSync(new URL(`${name}.png`, import.meta.url), await b.screenshot());
}
const wrong = (/** @type {string[]} */ rows) => { const out = [...rows], i = out.findIndex((r) => r.includes("ADDI  r5")); out[i] = "  ADDDI r5, r5, 16"; return { out, i }; };
{
  const r = text(37, 48), { out, i } = wrong(r);
  await shot("in-place", 1366, 700, `const c = document.getElementById("code"); c.innerHTML = '<div class="ed" style="height:100%"><div class="foot"><h3 style="flex:1">Program: raster</h3></div><pre>' + rows(${JSON.stringify(out)}, 48, ${i}) + '</pre><div class="foot"><p class="err">Line ${48 + i}: there is no instruction “ADDDI”.</p><button>Close</button><i class="grow"></i><button>Original</button><button class="go" disabled>Run</button></div></div>';`);
}
{
  const r = text(74, 44);
  await shot("over-the-stage", 1366, 700, `const s = document.getElementById("stage"); s.style.position = "relative"; const d = document.createElement("div"); d.className = "ed"; d.style.cssText = "position:absolute;inset:0;background:var(--panel);z-index:5;border-radius:inherit";
    d.innerHTML = '<div class="foot" style="height:var(--bar-h);padding-block:0"><h2 style="font-size:var(--t4)">Program: raster</h2><span class="grow" style="color:var(--text2)">changed</span><button>Back to the original</button><button>Close</button><button class="go">Run</button></div><div style="flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 296px"><pre style="border-bottom:0">' + rows(${JSON.stringify(r)}, 44, -1) + '</pre><div style="padding:14px;border:1px solid var(--line);border-width:1px 0 0 1px"><h3 style="font-size:var(--t3)">The picture it draws</h3><canvas style="height:auto;image-rendering:pixelated;border-radius:6px;margin:8px 0 6px;aspect-ratio:${width}/${height}"></canvas><p style="margin:0 0 14px;font-size:var(--t2);color:var(--text2)">Picture 33, ${count(mine.cycles)} cycles. The original needs ${count(first.cycles)}.</p><h3 style="font-size:var(--t3)">SEL rd, ra, rb, rc</h3><p style="margin:4px 0;font-size:var(--t2);color:var(--text2)">If ra isn’t 0, rd becomes rb, else rc. No thread has to jump.</p><p class="small"><a href="#">All instructions</a></p></div></div>';
    s.append(d); paint(d.querySelector("canvas"), px, W, H); paint(t, px, W, H);`);
}
{
  const r = text(44, 50), { out, i } = wrong(r);
  await shot("phone", 390, 760, `const s = document.getElementById("stage"); const d = document.createElement("div"); d.className = "ed"; d.style.cssText = "position:absolute;inset:0;background:var(--panel);z-index:5"; s.style.position = "relative";
    d.innerHTML = '<div class="foot" style="padding:6px 10px"><h2 style="font-size:var(--t3)">raster</h2><i class="grow"></i><button>Original</button><button>Close</button><button class="go" disabled>Run</button></div><pre>' + rows(${JSON.stringify(out)}, 50, ${i}) + '</pre><div class="foot" style="padding:8px 10px"><p class="err">Line ${50 + i}: there is no instruction “ADDDI”.</p></div>'; s.append(d);`);
}
await b.close();
console.log(`changed: ${mine.cycles} cycles, original: ${first.cycles}`);
