// Mockups for U77: the instructions in the core view and the text in the Program view, each with a
// look and numbers of its own, and with colors inside a line. Laid over the real page; nothing in
// them works.
//
//     node experiments/ui-editor/apart.mjs [folder]     writes core.png, program.png, colors.png and c-later.png
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { openBrowser, sleep } from "../../tools/headless.mjs";

const out = process.argv[2] ?? fileURLToPath(new URL(".", import.meta.url));
/** Four ways to color a line: the instruction, registers, numbers, names. */
const QUIET = ".op { color: var(--text); font-weight: 600; } .reg { color: var(--text2); } .num { color: #dcc49a; } .name { color: #c6bcec; }";
const WAYS = {
  "A. Quiet: two colors of their own": QUIET,
  "B. As in many editors: a color for each kind": ".op { color: #6cb6ff; } .reg { color: #9cdcfe; } .num { color: #f0a35e; } .name { color: #4fd6be; }",
  "C. No colors, only weight and brightness": ".op { color: #fff; font-weight: 600; } .reg { color: var(--text2); } .num { color: #fff; } .name { color: var(--text2); font-style: italic; }",
};
const INK = `const E = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const ink = (s) => { if (/^\\s*;;/.test(s)) return '<b class="rem">' + E(s) + "</b>"; const k = s.indexOf(";"), a = k < 0 ? s : s.slice(0, k), c = k < 0 ? "" : s.slice(k); let first = true;
    return a.replace(/[A-Za-z_]\\w*:|\\.[a-z]+|%\\w+|c\\[\\w+\\]|[-+]?(?:0x[0-9a-fA-F]+|\\d+(?:\\.\\d+)?)\\b|[A-Za-z_]\\w*/g, (w) => { const kind = /:$|^[.%]|^c\\[/.test(w) ? "name" : /^r\\d+$/.test(w) ? "reg" : /^[-+\\d]/.test(w) ? "num" : first && /^[A-Z0-9]+$/.test(w) ? "op" : "name"; if (kind === "op") first = false; return '<span class="' + kind + '">' + w + "</span>"; }) + (c ? '<i class="note">' + E(c) + "</i>" : ""); };`;
const b = await openBrowser({ width: 1366, height: 680 });
/** @param {string} name @param {string} at @param {string} css @param {string} script */
async function shot(name, at, css, script, w = 1366, h = 680) {
  await b.resize(w, h, 2);
  await b.send("Page.navigate", { url: "about:blank" }); await b.load(at); await sleep(2000);
  await b.evaluate(`(() => { ${INK} const st = document.createElement("style"); st.textContent = ${JSON.stringify(css)}; document.head.append(st); ${script} })()`);
  await sleep(300);
  writeFileSync(join(out, `${name}.png`), await b.screenshot());
}

// the core view: a list on the panel's own ground, with the instructions' numbers and the warps' marks
await shot("core", "?lang=en#view=core&picture=33&cycle=8385&thread=744", `${QUIET}
  .code ol { background: var(--panel); border-bottom-color: var(--line); } .code li:hover, .code li.note[aria-expanded=false] { background: var(--raised); }
  .code .edit { width: auto; padding: 0 10px 0 8px; gap: 5px; font-size: var(--t2); } .code .edit span { display: inline; } .code .all { width: 28px; padding: 0; }
  .code li.lab { cursor: default; } .code li.lab .s { padding-left: 2ch; background: linear-gradient(var(--line), var(--line)) 2px 0 / 1px 100% no-repeat; }`, `
  const c = document.getElementById("code"), labels = { 14: "next_triangle:", 45: "skip:" };
  c.querySelector("h3").textContent = "raster";
  c.querySelector(".all").innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 4l5 5 5-5M7 20l5-5 5 5"/></svg>';
  c.querySelector(".when span").textContent = "Select an instruction to see when warp 2 runs it.";
  for (const li of c.querySelectorAll("li[data-row]")) { const code = li.querySelector("code"); code.innerHTML = ink(code.textContent); const l = labels[li.dataset.row]; if (l) { const x = li.cloneNode(true); x.className = "lab"; x.removeAttribute("id"); x.removeAttribute("data-row"); x.querySelector(".n").textContent = ""; x.querySelector(".w").replaceChildren(); x.querySelector(".s").innerHTML = '<code><span class="name">' + l + "</span></code>"; li.before(x); } }
  c.querySelector("ol").scrollTop += 20;`);

// the Program view: a text, with every line numbered, a margin of its own, and the line of the cursor
const EDITOR = `.ink .n { background: var(--panel); border-right: 1px solid var(--edge); padding-right: 10px; width: calc(var(--gutter) - 8px); margin-right: 8px; } .field { padding: 0; }
  .paper::before { content: ""; position: sticky; left: 0; } .ink .cur { background: #142124; } .ink .cur .n { color: var(--text); background: var(--control); } .ink .now:not(.cur), .ink .now:not(.cur) .n { background: none; } .ink b.rem { color: var(--comment); font-weight: 400; } .ink .note { color: var(--text3); font-style: normal; }`;
await shot("program", "?lang=en#view=program&program=raster", QUIET + EDITOR, `
  const rows = [...document.querySelectorAll("#program .ink > div")], at = rows.findIndex((r) => r.textContent.includes("next_triangle:")) + 1;
  const nums = rows.map((r) => r.querySelector(".n").textContent);
  rows.forEach((r, i) => { r.querySelector(".n").textContent = i + 1; r.querySelector(".s").innerHTML = ink(r.querySelector(".s").textContent); r.classList.toggle("cur", i === at); });
  document.querySelector("#program .field").scrollTop = 110;
  document.querySelector("#aid .says").innerHTML = '<h3 style="font-weight:400;color:var(--text3);font-size:var(--t2)">Line ' + (at + 1) + ' · instruction ' + nums[at] + '</h3><h3 class="syntax">LD rd, [ra+n]</h3><p class="sum">rd = [ra + n]</p><p>Reads a number from memory. It takes many cycles, but the warp waits only when it needs the number.</p>';`);

const SAMPLE = [";; Take the next triangle. If it isn’t drawn, skip it.", "next_triangle:", "        LD    r9, [r5+0]", "        BZ    r9, skip            ; facing away", ";; Go on to the next triangle, until all have been tried.", "skip:", "        ADDI  r5, r5, 16", "        LI    r2, 0.5", "        LDC   r7, c[background]", "        GET   r1, %index", "        LI    r8, 0x00ff00", "        BNZ   r6, next_triangle"];
const SHEET = `body { display: block; padding: 24px; } body > :not(.mock) { display: none !important; } .mock { font: 13px/21px var(--code); color: var(--text); } .mock h2 { font: 600 16px/24px var(--sans, system-ui); margin: 0 0 10px; } .mock .box { background: var(--well); border: 1px solid var(--line); border-radius: 8px; overflow: hidden; }
  .mock .r { display: flex; white-space: pre; } .mock .n { flex: none; width: 44px; padding-right: 10px; margin-right: 10px; text-align: right; color: var(--text3); background: var(--panel); border-right: 1px solid var(--edge); } .mock b.rem { color: var(--comment); font-weight: 400; } .mock .note { color: var(--text3); font-style: normal; } .mock .list { background: var(--panel); } .mock .list .n { background: none; border: 0; margin: 0; } .mock .list .in { padding-left: 2ch; border-left: 1px solid var(--line); }`;
await shot("colors", "?lang=en", SHEET + Object.values(WAYS).map((css, i) => css.replace(/\.(op|reg|num|name)/g, `.w${i} .$1`)).join(""), `
  const m = document.createElement("div"); m.className = "mock"; m.style.cssText = "display:grid;grid-template-columns:repeat(3,1fr);gap:18px";
  m.innerHTML = ${JSON.stringify(Object.keys(WAYS))}.map((t, i) => '<div class="w' + i + '"><h2>' + t + '</h2><div class="box">' + ${JSON.stringify(SAMPLE)}.map((s, k) => '<div class="r"><span class="n">' + (27 + k) + "</span><span>" + ink(s) + "</span></div>").join("") + "</div></div>").join(""); document.body.append(m);`, 1560, 350);

// v1.3: a kernel in CUDA C. The editor has its text, the core view the instructions made from it
const C = ["__global__ void picture(int *image, int width, int time) {", "  int i = blockIdx.x * blockDim.x + threadIdx.x;", "  int x = i % width;", "  int y = i / width;", "  int red = (x * 5 + time) & 255;", "  image[i] = red << 16 | y * 8;", "}"];
/** @type {[number, string[]][]} */
const MADE = [[2, ["GET   r1, %index"]], [3, ["LDC   r2, c[width]", "REM   r3, r1, r2"]], [4, ["DIV   r4, r1, r2"]], [5, ["LI    r5, 5", "MUL   r5, r3, r5", "LDC   r6, c[time]", "ADD   r5, r5, r6", "LI    r6, 255", "AND   r5, r5, r6"]]];
await shot("c-later", "?lang=en", SHEET + QUIET, `
  const m = document.createElement("div"); m.className = "mock"; m.style.cssText = "display:grid;grid-template-columns:1.35fr 1fr;gap:18px;align-items:start";
  const cInk = (s) => E(s).replace(/\\b(__global__|void|int)\\b|\\b\\d+\\b/g, (w) => '<span class="' + (/\\d/.test(w[0]) ? "num" : "op") + '">' + w + "</span>"); let pc = 0;
  m.innerHTML = '<div><h2>Program: the text, in lines</h2><div class="box">' + ${JSON.stringify(C)}.map((s, k) => '<div class="r"' + (k === 4 ? ' style="background:var(--panel)"' : "") + '><span class="n">' + (k + 1) + "</span><span>" + cInk(s) + "</span></div>").join("") + '</div><p style="font:14px/20px var(--sans, system-ui);color:var(--text2)">Line 5 · instructions 4 to 9</p></div><div><h2>Core: the instructions made from it</h2><div class="box list">' + ${JSON.stringify(MADE)}.map(([l, all]) => '<div class="r"><span class="n"></span><b class="rem">' + l + ": " + E(${JSON.stringify(C)}[l - 1].trim()) + "</b></div>" + all.map((s) => '<div class="r"><span class="n">' + pc++ + '</span><span class="in">' + ink(s) + "</span></div>").join("")).join("") + "</div></div>"; document.body.append(m);`, 1240, 410);
if (b.errors.length) console.log(b.errors);
await b.close();
