// Mockups for U80, whose program it is and what it is called: the dialog with built-in programs and
// one's own, the Program view with one of them, and what a reader sees who follows a link to it.
// The cylinder is real: the cube's pixel program, rewritten, and it runs. The names and buttons are
// laid over the real page, and do nothing.
//
//     node experiments/program-names/shots.mjs [folder]     writes dialog.png, dialog-phone.png, yours.png and link.png
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { openBrowser, sleep } from "../../tools/headless.mjs";

const out = process.argv[2] ?? fileURLToPath(new URL(".", import.meta.url));
const CYLINDER = `; A cylinder, in place of the cube.
.args triangles, count, width, image, background
;; Which pixel is mine?
        GET   r1, %index
        LDC   r2, c[width]
        REM   r3, r1, r2          ; pixel x
        DIV   r4, r1, r2          ; pixel y
        LDC   r7, c[background]
;; Above the cylinder, or below it?
        ADDI  r5, r4, -4
        SLT   r6, r5, r0
        BNZ   r6, done
        ADDI  r5, r4, -26
        SLT   r6, r5, r0
        BZ    r6, done
;; How far am I from its axis? 1 is its edge.
        ADDI  r5, r3, -24
        I2F   r5, r5
        LI    r6, 0.1
        FMUL  r5, r5, r6
        FMUL  r5, r5, r5
        LI    r6, 1.0
        FSLT  r8, r5, r6
        BZ    r8, done
;; It is round: brightest in the middle.
        LI    r8, -1.0
        FMAD  r5, r5, r8, r6
        RSQRT r6, r5
        FMUL  r5, r5, r6
        LI    r6, 220.0
        LI    r8, 30.0
        FMAD  r5, r5, r6, r8
        F2I   r5, r5
        LI    r8, 16
        SHL   r7, r5, r8
        LI    r8, 1
        SHR   r6, r5, r8
        LI    r8, 8
        SHL   r6, r6, r8
        OR    r7, r7, r6
;; Write the pixel.
done:
        LDC   r2, c[image]
        ADD   r2, r2, r1
        ST    r7, [r2+0]
        EXIT
`;
const b = await openBrowser({ width: 1366, height: 680 });
await b.load("?lang=en");
await b.evaluate(`localStorage.setItem("glass-gpu.programs", ${JSON.stringify(JSON.stringify({ raster: { text: CYLINDER, ran: CYLINDER } }))})`);
/** @param {string} name @param {number} w @param {number} h @param {string} script */
async function shot(name, w, h, script) {
  await b.resize(w, h, 2);
  await b.send("Page.navigate", { url: "about:blank" }); await b.load("?lang=en#view=program&program=raster"); await sleep(1500);
  if (!await b.evaluate(`document.getElementById("setup").textContent.includes("(changed)")`)) throw new Error("the cylinder doesn't run");
  await b.evaluate(`(async () => { ${script} })()`);
  await sleep(400);
  writeFileSync(join(out, `${name}.png`), await b.screenshot());
}
const PANEL = (/** @type {string} */ whose, /** @type {string} */ row, /** @type {string} */ buttons) => `
  document.querySelector("#setup .txt").textContent = "Cylinder (${whose}) on the Standard GPU";
  const w = document.createTreeWalker(document.querySelector(".machine"), NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { const s = n.data.trim(); if (s === "changed") n.parentElement.style.visibility = "hidden"; else if (s === "With your changes") n.data = "Cylinder"; else if (s === "Original") n.data = n.parentElement.closest("table") ? "Turning cube" : n.data; }
  const d = document.createElement("div"), B = (s) => '<button type="button" style="flex:none;width:auto;margin:0;padding:3px 10px;border-radius:6px;background:var(--raised);color:var(--text)">' + s + "</button>";
  d.style.cssText = "margin:0 0 8px;display:grid;gap:6px";
  d.innerHTML = '<div><b style="font-size:15px">Cylinder</b><br><span style="color:var(--text2)">${row}</span></div><div style="display:flex;gap:6px">' + ${JSON.stringify(buttons)}.split("|").map(B).join("") + "</div>";
  document.querySelector("#aid .says").replaceChildren(d);`;
const DIALOG = `document.getElementById("setup").click(); await new Promise((r) => setTimeout(r, 400));
  const set = document.querySelector("#gpuDialog fieldset"), old = set.querySelector(".three");
  const card = (title, small, on) => '<label class="choice" style="margin:0"><input type="radio" name="mock" ' + (on ? "checked" : "") + "><span>" + title + '</span><span class="small">' + small + "</span></label>";
  const group = (s) => '<p class="small" style="margin:10px 0 6px;color:var(--text2)">' + s + "</p>", grid = (n, all) => '<div style="display:grid;gap:6px;grid-template-columns:repeat(' + n + ',minmax(0,1fr))">' + all.join("") + "</div>", many = innerWidth < 500 ? 1 : 2, three = innerWidth < 500 ? 1 : 3;
  const box = document.createElement("div");
  box.innerHTML = group("Built in") + grid(many, [card("Turning cube", "3 kernels: corners, triangles, pixels"), card("Neural network", "4 kernels: it learns as it runs")]) + '<div style="height:6px"></div>' + grid(three, [card("Colors that slide", "1 kernel: pixels"), card("Ripples", "1 kernel: pixels"), card("A ball", "1 kernel: pixels")])
    + group("Yours, kept in this browser") + grid(many, [card("Cylinder", "Made from Turning cube", true), card("Ripples 2", "Made from Ripples")]);
  old.replaceWith(box); document.querySelector("#setup .txt").textContent = "Cylinder (yours) on the Standard GPU";`;
await shot("yours", 1366, 680, PANEL("yours", "Yours, made from Turning cube", "Rename|Delete"));
await shot("link", 1366, 680, PANEL("from a link", "From a link, made from Turning cube", "Keep it as mine"));
await shot("dialog", 1366, 900, DIALOG);
await shot("dialog-phone", 390, 844, DIALOG);
if (b.errors.length) console.log(b.errors);
await b.close();
