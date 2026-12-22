// Measures whether anything on the page flashes more than it may (U46): WCAG 2.2, 2.3.1. In
// headless Chrome, the cube plays on each GPU, at each level and speed.
//
//     node tools/try-flashes.mjs [gpu] [width] [height] [run]     e.g. big 1920 940 network
//
// Without arguments it tries the Standard and the Big GPU in a large window, where the lanes
// are largest, one after the other, which takes about two minutes. It exits with 1 if anything
// is over the limit.
//
// A flash is a pair of opposite changes of relative luminance by a tenth or more, the darker of
// the two below 0.8. No more than three a second are allowed, unless what flashes at the same
// time is smaller than a quarter of any 341 × 256 pixels. The measure looks at squares of 4
// pixels, and takes what changes within three frames as the same time.

import { openBrowser, sleep } from "./headless.mjs";

const LIMIT = (341 * 256) / 4, MS = 2200;
const [gpu, width = "1920", height = "940", runs = "cube"] = process.argv.slice(2);
let failed = false;

/** In the page: watches canvases for a while. */
const WATCH = `window.flashes = (id, ms) => new Promise((done) => {
  const C = 4, LIMIT = ${LIMIT}, linear = Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const c = document.getElementById(id), W = Math.floor(c.clientWidth / C), H = Math.floor(c.clientHeight / C), n = W * H, small = document.createElement("canvas");
  if (!n) { done(null); return; }
  small.width = W; small.height = H;
  const g = small.getContext("2d", { willReadFrequently: true }), turn = new Float32Array(n), way = new Int8Array(n), changes = [], began = performance.now();
  let frame = 0;
  const end = () => {
    // in each field of 341 x 256: how much gets brighter, or darker, at the same time
    const w = Math.min(W, Math.round(341 / C)), h = Math.min(H, 256 / C), frames = frame + 1, fields = [];
    for (let y = 0; y + h <= H; y += 8) for (let x = 0; x + w <= W; x += 8) fields.push({ x, y, up: new Float32Array(frames), down: new Float32Array(frames) });
    for (const [f, i, d] of changes) { const x = i % W, y = Math.floor(i / W); for (const q of fields) if (x >= q.x && x < q.x + w && y >= q.y && y < q.y + h) (d > 0 ? q.up : q.down)[f]++; }
    const perSecond = frames / (ms / 1000); let most = 0, area = 0;
    for (const { up, down } of fields) {
      let last = 0; const at = [];
      for (let f = 2; f < frames; f++) {
        const u = (up[f] + up[f - 1] + up[f - 2]) * C * C, v = (down[f] + down[f - 1] + down[f - 2]) * C * C;
        area = Math.max(area, u, v);
        if (u >= LIMIT && last !== 1) { last = 1; at.push(f); } else if (v >= LIMIT && last !== -1) { last = -1; at.push(f); }
      }
      let from = 0;
      at.forEach((f, k) => { while (f - at[from] > perSecond) from++; most = Math.max(most, (k - from + 1) / 2); });
    }
    done({ area, most });
  };
  const look = () => {
    g.fillStyle = "#081012"; g.fillRect(0, 0, W, H); g.drawImage(c, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data;
    for (let i = 0; i < n; i++) {
      const l = 0.2126 * linear[d[4 * i]] + 0.7152 * linear[d[4 * i + 1]] + 0.0722 * linear[d[4 * i + 2]], by = l - turn[i];
      if (!frame) turn[i] = l;
      else if (way[i] && by * way[i] > 0) turn[i] = l;
      else if (Math.abs(by) >= 0.1 && Math.min(l, turn[i]) < 0.8) { way[i] = Math.sign(by); turn[i] = l; changes.push([frame, i, way[i]]); }
    }
    frame++;
    if (performance.now() - began < ms) requestAnimationFrame(look); else end();
  };
  look();
});`;

for (const name of gpu ? [gpu] : ["standard", "big"]) {
  const browser = await openBrowser({ width: Number(width), height: Number(height) }), run = (/** @type {string} */ x) => browser.evaluate(x);
  try {
    await browser.resize(Number(width), Number(height));
    await browser.load(`?lang=en&gpu=${name}${runs === "network" ? "&run=network" : ""}`);
    await sleep(500);
    await run(WATCH);
    /** @param {string} what @param {string} [id] */
    const row = async (what, id = "view") => {
      const r = await run(`flashes("${id}", ${MS})`);
      if (!r) return;
      const over = r.most > 3;
      failed ||= over;
      console.log(`${over ? "FAIL " : ""}${name}, ${what}: at most ${Math.round(r.area).toLocaleString("en")} of ${LIMIT.toLocaleString("en")} pixels at once; ${r.most} flashes a second as large as that`);
    };
    const to = async (/** @type {string} */ level) => { await run(`document.querySelector(".rail [data-v=${level}]").click()`); await sleep(1200); };
    await row("laptop, running");
    await to("picture");
    await row("picture, running");
    for (const level of ["chip", "core", "laptop", "picture"]) {
      await to(level);
      for (const speed of level === "chip" || level === "core" ? [30, 300, 3000] : [3000]) {
        // from the beginning of the last stage, the longest
        await run(`(() => { const s = document.getElementById("speed"), S = glassGpu.state; s.value = "${speed}"; s.dispatchEvent(new Event("change")); if (S.playing) document.getElementById("play").click(); document.getElementById("timeline").dispatchEvent(new KeyboardEvent("keydown", { key: "3" })); document.getElementById("play").click(); })()`);
        await sleep(100);
        if (!(await run("glassGpu.state.playing"))) { failed = true; console.log(`FAIL ${name}, ${level}: it doesn't play`); }
        await row(`${level}, ${speed} cycles/s`);
      }
    }
    await to("core");
    await run(`(() => { document.getElementById("more")?.click(); const s = document.getElementById("speed"); s.value = "30"; s.dispatchEvent(new Event("change")); if (!glassGpu.state.playing) document.getElementById("play").click(); })()`);
    await sleep(200);
    await row("close-up, 30 cycles/s", "closeup");
    if (browser.errors.length) { failed = true; console.log(`FAIL ${name}: ${browser.errors.join("; ")}`); }
  } finally { await browser.close(); }
}
process.exit(failed ? 1 : 0);
