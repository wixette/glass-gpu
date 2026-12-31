// Tries what can go wrong, or is unusual, in headless Chrome: the page must say what is so, and
// never stand still without a word.
//
//     node tools/try-faults.mjs [parts, such as early,address] [folder for screenshots]
//
// The parts run at the same time, each in a browser of its own, which takes about a quarter of a
// minute. It exits with 1 if anything is wrong. GitHub runs it for every push.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { openBrowser, sleep } from "./headless.mjs";

/** @typedef {import("./headless.mjs").Browser} Browser */

const [only, out] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true });
let wrong = 0;
/** @param {string} what @param {unknown} is @param {unknown} should */
function check(what, is, should) {
  const ok = JSON.stringify(is) === JSON.stringify(should);
  if (!ok) wrong++;
  console.log(`${ok ? "ok   " : "WRONG"} ${what}${ok ? "" : `: ${JSON.stringify(is)}, not ${JSON.stringify(should)}`}`);
}

const STATE = "globalThis.glassGpu?.state";
/** Waits until something is so in the page. @param {Browser} b @param {string} what @param {number} [seconds] */
async function until(b, what, seconds = 30) {
  for (let i = 0; i < seconds * 20; i++) {
    if (await b.evaluate(`!!(${what})`).catch(() => false)) return true;
    await sleep(50);
  }
  return false;
}
/** Opens an address, without waiting for anything. @param {Browser} b @param {string} query */
async function open(b, query) { b.errors.length = 0; await b.send("Page.navigate", { url: b.site + query }); }
/** @param {Browser} b @param {string} q */
const press = (b, q) => b.evaluate(`document.querySelector(${JSON.stringify(q)}).click()`);
/** @param {Browser} b @param {string} key @param {string} [on] */
const key = (b, key, on = "timeline") => b.evaluate(`document.getElementById("${on}").dispatchEvent(new KeyboardEvent("keydown", { key: "${key}", bubbles: true }))`);
/** @param {Browser} b @param {string} id @returns {Promise<string>} */
const says = (b, id) => b.evaluate(`document.getElementById("${id}").textContent`);
/** @param {Browser} b @param {string} name */
const shot = async (b, name) => { if (out) writeFileSync(join(out, `${name}.png`), await b.screenshot()); };

/** Faults in the pixels' program: what it begins with, and what the page then says. @type {Record<string, [string, string]>} */
const FAULTS = {
  memory: ["LI r20, 70000\nLD r21, [r20+1] ; too far", "The GPU stopped at instruction 2 of the program raster (line 7: LD r21, [r20+1]): thread 0 asked for address 70,001, which is outside the memory."],
  end: ["BRA after_all", "The GPU stopped: thread 0 ran past the last instruction of the program raster."],
  loop: ["again: BRA again", "The GPU stopped: after 20,000,000 cycles, the program raster still hadn’t ended."],
};
/** Each part: its browser, and what the server there says that isn't so. @type {Record<string, {answer?: Parameters<typeof openBrowser>[0]["answer"], run: (b: Browser) => Promise<void>}>} */
const PARTS = {
  // an address that names what there isn't
  address: {
    async run(b) {
      for (const query of ["?gpu=toString", "?gpu=__proto__&cores=1e9", "?gpu=big&cores=-1&lanes=x&delay=%00", "?lang=constructor", "#view=core&picture=-3&cycle=1e99&thread=0x10", "#lesson=toString", "#view=chip&cycle=99999999&thread=99999999&stage=9"]) {
        await open(b, `${query.startsWith("?") ? query : `?lang=en${query}`}`);
        check(`${query}: the page runs`, [await until(b, `${STATE}?.shown && !${STATE}.freezing`), b.errors], [true, []]);
      }
    },
  },

  // a frame that is too long to be recorded whole (U70)
  early: {
    async run(b) {
      await open(b, "?lang=en&run=cube&gpu=standard&cores=1&lanes=1&warps=1&channels=32&delay=96");
      await until(b, `${STATE}?.shown`);
      await press(b, "#freeze");
      await until(b, `${STATE}.view`);
      const { first, end } = await b.evaluate(`({ first: ${STATE}.view.first, end: ${STATE}.view.end })`), num = (/** @type {number} */ n) => n.toLocaleString("en");
      check("a very long picture isn't recorded whole", first > end / 2, true);
      check("at its end, every pixel is done", await says(b, "miniText"), "1,440 of 1,440 pixels done");
      await key(b, "Home");
      check("its time begins with the recording, and the page says so", [await b.evaluate(`${STATE}.cycle`), await says(b, "clock"), await says(b, "status")], [first, `Cycle ${num(first)} / ${num(end - 1)}`, `This picture takes too many cycles to record them all. What can be seen begins in cycle ${num(first)}.`]);
      check("the timeline's range too", await b.evaluate(`[...["valuemin", "valuenow", "valuemax"].map((k) => +document.getElementById("timeline").getAttribute("aria-" + k))]`), [first, first, end - 1]);
      await shot(b, "early-laptop");
      await b.evaluate(`(() => { const c = document.getElementById("timeline"), r = c.getBoundingClientRect(); c.dispatchEvent(new PointerEvent("pointerdown", { clientX: r.left + r.width / 2, clientY: r.bottom - 4, pointerId: 1, bubbles: true })); })()`).catch(() => {});
      check("a press in the middle of the timeline goes to the middle of the recording", Math.abs(await b.evaluate(`${STATE}.cycle`) / ((first + end) / 2) - 1) < 0.01, true);
      await press(b, ".rail [data-v=core]");
      await key(b, "Home");
      await until(b, `${STATE}.machine?.cycle === ${first}`);
      check("the core shows a warp at work there", await b.evaluate(`${STATE}.view.trace.statesAt(${first})[0] > 0`), true);
      await shot(b, "early-core");
      await press(b, ".rail [data-v=picture]");
      await b.evaluate(`document.getElementById("view").focus()`);
      check("a pixel from before says who made it, but can't be watched", await b.evaluate(`(() => { const S = ${STATE}; S.pixel = 0; S.pick = null; document.getElementById("step").click(); return [document.querySelector("#trail .watch").disabled, S.view.isEarly(S.view.image.thread(0)), document.querySelectorAll("#trail .row").length > 0]; })()`), [true, true, true]);
      await shot(b, "early-picture");
      await key(b, "End");
      await press(b, "#play");
      await until(b, `${STATE}.playing`);
      check("Play begins there too", await b.evaluate(`${STATE}.cycle >= ${first} && ${STATE}.cycle < ${end - 1}`), true);
      check("nothing was thrown", b.errors, []);
    },
  },

  // kernels that go wrong (U71): one part for each, since an endless loop takes a while
  ...Object.fromEntries(Object.entries(FAULTS).map(([name, [code, message]]) => [name, {
    answer: (/** @type {string} */ path, /** @type {Buffer} */ body) => (path.endsWith("/raster.asm") ? `${body.toString().replace(/^(?=\s+[A-Z])/m, `${code}\n`)}\nafter_all:\n` : body),
    async run(/** @type {Browser} */ b) {
      const ended = `${STATE}?.view?.failure && !${STATE}.freezing`;
      for (const level of name === "loop" ? ["laptop"] : ["laptop", "picture", "core"]) {
        await open(b, `?lang=en#view=${level === "core" ? "laptop" : level}`);
        check(`${name}, ${level}: the page stops`, await until(b, ended, 60), true);
        if (level === "core") { await press(b, ".rail [data-v=core]"); await until(b, `${STATE}.machine`); await sleep(1500); }
        check(`${name}, ${level}: and says what happened`, [await says(b, "status"), b.errors], [message, []]);
        if (level === "picture") check(`${name}: the panel says why there is nothing`, await b.evaluate(`document.querySelector("#trail li p").textContent`), "The GPU stopped before a thread had written this pixel.");
        await shot(b, `${name}-${level}`);
      }
      await b.evaluate(`(() => { for (const v of ["chip", "picture", "laptop"]) document.querySelector(".rail [data-v=" + v + "]").click(); for (const id of ["play", "back", "step", "prev", "next", "more"]) document.getElementById(id).click(); })()`);
      await key(b, "Home");
      await sleep(200);
      check(`${name}: everything can be pressed`, b.errors, []);
      if (name === "loop") return;
      await press(b, "#freeze");
      check(`${name}: at full speed it stops there again`, [await until(b, ended), await says(b, "status")], [true, message]);
    },
  }])),

  // files that don't come: the page says that it can't start
  ...Object.fromEntries(/** @type {const} */ ([
    ["worker", "/js/run/worker.js", "The simulator could not start. Reload the page to try again. (the Worker could not be loaded)"],
    ["engine", "/js/run/session.js", "The simulator could not start. Reload the page to try again. (the Worker could not be loaded)"],
    ["kernel", "/kernels/triangle.asm", "The simulator could not start. Reload the page to try again. (Failed to fetch)"],
    ["module", "/js/ui/code.js", "The simulator could not start: a file is missing. Reload the page to try again."],
  ]).map(([name, file, message]) => [`no-${name}`, {
    answer: (/** @type {string} */ path, /** @type {Buffer} */ body) => (path === file ? null : body),
    async run(/** @type {Browser} */ b) {
      await open(b, "?lang=en");
      await until(b, `document.getElementById("status").textContent !== "Starting the GPU…"`);
      check(`without ${file}, the page says so`, await says(b, "status"), message);
      await shot(b, `no-${name}`);
    },
  }])),

  // the engine itself throws, as it would for want of memory: the controls stay free, and it goes on
  throws: {
    answer: (path, body) => (path === "/js/run/worker.js" ? body.toString().replace('if (m.type === "freeze") return', 'if (m.type === "freeze" && m.frame !== 0 && !globalThis.thrown) { globalThis.thrown = true; throw new Error("Array buffer allocation failed"); }\n    if (m.type === "freeze") return') : body),
    async run(b) {
      await open(b, "?lang=en");
      await until(b, `${STATE}?.shown?.frame > 1`);
      await press(b, "#freeze");
      await until(b, `${STATE}.trouble`);
      check("freezing fails: the page says so, and the button is free", [await says(b, "status"), await b.evaluate(`[document.getElementById("freeze").disabled, ${STATE}.freezing]`)], ["Something went wrong in the simulator (Array buffer allocation failed). Press “Full speed” to go on, or reload the page.", [false, false]]);
      await shot(b, "throws");
      await press(b, "#freeze");
      check("then it goes on", await until(b, `${STATE}.live && !${STATE}.trouble && glassGpu.timings.pictures.length > 4`), true);
      await press(b, "#freeze");
      check("and freezes", await until(b, `${STATE}.view && !${STATE}.freezing`), true);
    },
  },

  // two things that no eye would see for sure: one loop of Play, and a core's numbers of the picture that is shown
  play: {
    async run(b) {
      await open(b, "?lang=en");
      await until(b, `${STATE}?.shown?.frame > 1`);
      await press(b, "#freeze");
      await until(b, `${STATE}.view`);
      const frames = await b.evaluate(`(async () => {
        const real = requestAnimationFrame; let ticks = 0;
        globalThis.requestAnimationFrame = (f) => real((t) => { if (f.name === "tick") ticks++; f(t); });
        const play = document.getElementById("play");
        for (let i = 0; i < 7; i++) play.click(); // it plays in the end
        let screens = 0;
        await new Promise((r) => { const go = () => (++screens < 20 ? real(go) : r()); real(go); });
        play.click();
        return ticks / screens;
      })()`);
      check("Play, pressed seven times at once, goes on once for each screen frame", frames < 1.2, true);
      await press(b, ".rail [data-v=core]");
      await until(b, `${STATE}.machine`);
      check("the core's numbers go when another picture is frozen", await b.evaluate(`(async () => {
        const S = ${STATE}, old = S.machine, was = S.view, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        location.hash = "#lesson=stages";
        for (let i = 0; i < 200 && (S.freezing || S.shown.frame !== 0 || S.view === was); i++) await sleep(20);
        return S.shown.frame === 0 && S.machine !== old;
      })()`), true);
    },
  },

  // the slowest GPU that the dialog can make still gets to the end
  slowest: {
    async run(b) {
      await open(b, "?lang=en&run=network&gpu=standard&cores=1&lanes=1&warps=1&delay=96");
      await until(b, `${STATE}?.shown`);
      check("the slowest GPU draws the network's picture", await b.evaluate(`[${STATE}.shown.failure, ${STATE}.shown.launches.length]`), [null, 4]);
    },
  },
};

const asked = only ? only.split(",") : Object.keys(PARTS);
// a few at a time: each has a browser of its own
await Promise.all(Array.from({ length: 5 }, async () => { for (let name; (name = asked.shift()); ) await one(name); }));
process.exit(wrong ? 1 : 0);

/** @param {string} name */
async function one(name) {
  const { answer, run } = PARTS[name], b = await openBrowser({ width: 1366, height: 700, answer });
  try { await run(b); } catch (e) { wrong++; console.log(`WRONG ${name}: ${e instanceof Error ? e.message : e}`); } finally { await b.close(); }
}
