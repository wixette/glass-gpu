// Shares the page in headless Chrome and opens each link afresh: the page must be as it was,
// field by field, on small and large GPUs, in a small and a large window. It also says how long
// each link is, and how long it takes to open. Then it checks what the browser keeps of one's own
// choices (U51), and that neither a link nor a lesson changes them; and that Back and Forward go
// through the views, and only them (U52); and that a lesson leaves nothing behind (U67). That a GPU can be reset (U68), and that a step unfolds the program, and playing doesn't (U64). And that a link opens each step of each lesson for somebody who has done none (U73).
//
//     node tools/try-links.mjs [which parts, such as kept,views: links, kept, views, lessons, reset, steps]
import { LESSONS } from "../js/teach/lessons.js";
import { openBrowser, sleep } from "./headless.mjs";

/** What a link has to bring back. */
const STATE = `(() => {
  const S = glassGpu.state, r = document.documentElement.style, live = S.live;
  return { what: ["pick", "setup"].map((id) => [...document.querySelectorAll("#" + id + " .txt")].map((e) => e.textContent).join("").trim()).join(" · "), level: S.level, live, tab: S.tab, tall: S.tall, more: S.more, folded: S.folds.all, pane: S.pane, speed: S.speed, mark: S.mark, dockw: r.getPropertyValue("--dock-w"), dockh: r.getPropertyValue("--dock-h"),
    cycle: live ? 0 : S.cycle, end: live ? 0 : S.view.end, clock: live ? "" : document.getElementById("clock").textContent, lesson: document.querySelector("#sheet .lesson .which")?.textContent ?? "" };
})()`;
const click = (/** @type {string} */ q) => `document.querySelector(${JSON.stringify(q)}).click()`;
const level = (/** @type {string} */ l) => click(`.rail [data-v=${l}]`), tab = (/** @type {string} */ t) => click(`#tabs [data-v=${t}]`), freeze = click("#freeze");
const key = (/** @type {string} */ id, /** @type {string} */ k) => `document.getElementById("${id}").dispatchEvent(new KeyboardEvent("keydown", { key: "${k}", bubbles: true }))`;
const speed = `document.querySelector('#speeds [data-value="300"]').click()`;
const seek = (/** @type {number} */ part) => `(() => { const c = document.getElementById("timeline"), r = c.getBoundingClientRect(); for (const type of ["pointerdown", "pointerup"]) c.dispatchEvent(new PointerEvent(type, { clientX: r.left + r.width * ${part}, clientY: r.top + r.height / 2, bubbles: true, pointerId: 1 })); })()`;
const BIG = "gpu=big&cores=8&lanes=32&warps=8&channels=1&delay=96", SLOW = "cores=1&lanes=1&warps=1&channels=1&delay=96";
/** @type {[string, [number, number], string, string[]][]} */
const CASES = [
  ["the laptop, running, dock wide, References", [1366, 700], "", [key("edge", "Enter"), tab("refs")]],
  ["the picture, running, slow speed", [1366, 700], "?gpu=tiny", [level("picture"), speed]],
  ["a core, a marked line, the close-up", [1366, 700], "?lanes=4", [freeze, level("core"), seek(0.6), click("#more"), click("#code [data-row='3']")]],
  ["a core, its program folded", [1366, 700], "?lanes=4", [freeze, level("core"), seek(0.6), click("#code .all")]],
  ["the largest GPU, the cube", [1366, 700], `?${BIG}`, [freeze, level("chip"), seek(0.5), key("edge", "ArrowLeft")]],
  ["the largest GPU, the network", [1366, 700], `?run=network&${BIG}`, [freeze, level("core"), seek(0.7)]],
  ["a program with one kernel, in the core", [1366, 700], "?run=ball&gpu=standard", [freeze, level("core"), seek(0.4)]],
  ["a program with one kernel, its text", [1366, 700], "?run=ripples&gpu=tiny", [level("program")]],
  ["the slowest GPU, the network", [1366, 700], `?run=network&${SLOW}`, [freeze, level("core"), seek(0.9), click("#more")]],
  ["a phone, the dock lifted, a core's program", [390, 664], "", [freeze, level("core"), click("#panes [data-v=code]"), key("edge", "Enter")]],
  ["a small window, the dock lower", [768, 950], "?run=network", [freeze, level("picture"), key("edge", "ArrowDown"), key("edge", "ArrowDown")]],
  ["a lesson, dock wide", [1366, 700], "?gpu=big", [tab("lessons"), click("#sheet [data-do=lesson][data-n='3']"), key("edge", "Enter")]],
];
let failed = 0;
/** @param {typeof CASES[number]} c */
async function round([name, [w, h], query, acts]) {
  const b = await openBrowser({ width: w, height: h }), idle = "!!globalThis.glassGpu && !glassGpu.state.freezing && (glassGpu.state.live ? glassGpu.timings.pictures.length > 1 : !!glassGpu.state.view)";
  const ready = async () => { for (let i = 0; i < 400; i++) { if (await b.evaluate(idle).catch(() => false)) return true; await sleep(50); } return false; };
  const fail = (/** @type {string} */ s) => { failed++; console.log(`FAIL ${name}: ${s}`); };
  try {
    await b.load(query);
    for (const act of acts) { await b.evaluate(act).catch((e) => fail(`${act.slice(0, 80)}: ${String(e).slice(0, 100)}`)); await sleep(120); await ready(); }
    await sleep(500);
    if (await b.evaluate("!!(glassGpu.state.view?.failure ?? glassGpu.state.shown?.failure)")) fail("the GPU stopped with an error");
    const was = await b.evaluate(STATE);
    await b.evaluate(click("#shareButton"));
    const shared = `document.getElementById("shareLink").value`, link = await b.evaluate(shared);
    // for someone else, whose browser has kept nothing
    await b.evaluate("localStorage.clear()");
    // another address first, so that the page is loaded and not only its # changed
    await b.send("Page.navigate", { url: "about:blank" });
    const t = Date.now();
    await b.send("Page.navigate", { url: link });
    await sleep(50);
    if (!(await ready())) fail("the link doesn't open");
    const took = Date.now() - t;
    await sleep(700);
    const now = await b.evaluate(STATE);
    // the page that the link opens gives the same link, with the same thread
    await b.evaluate(click("#shareButton"));
    was.link = link; now.link = await b.evaluate(shared);
    const wrong = Object.keys(was).filter((k) => JSON.stringify(was[k]) !== JSON.stringify(now[k]));
    for (const k of wrong) fail(`${k} was ${JSON.stringify(was[k])} and is ${JSON.stringify(now[k])}`);
    if (b.errors.length) fail(b.errors.join("; "));
    const site = new URL(link);
    console.log(`${wrong.length ? "     " : "ok   "}${name}: ${link.length - site.origin.length} characters, open in ${(took / 1000).toFixed(1)} s, ${was.live ? "running" : `cycle ${was.cycle.toLocaleString("en")} of ${was.end.toLocaleString("en")}`}\n       ${site.search}${site.hash}`);
  } finally { await b.close(); }
}
/** What stays for the next visit to the bare address. */
async function own() {
  const b = await openBrowser({ width: 1366, height: 700 });
  const open = async (/** @type {string} */ to) => { await b.send("Page.navigate", { url: "about:blank" }); await b.load(to); await sleep(300); };
  const say = (/** @type {string} */ what, /** @type {any} */ is, /** @type {any} */ want) => { const ok = JSON.stringify(is) === JSON.stringify(want); if (!ok) failed++; console.log(`${ok ? "ok   " : "FAIL "}${what}${ok ? "" : `: ${JSON.stringify(is)}, not ${JSON.stringify(want)}`}`); };
  const how = `(() => { const S = glassGpu.state, r = document.documentElement.style; return [r.getPropertyValue("--dock-w"), r.getPropertyValue("--dock-h"), S.speed, S.more, S.folds.all]; })()`, kept = `localStorage.getItem("glass-gpu.page")`;
  const fold = click("#code .all"), mine = ["620px", "", 300, true, true];
  try {
    await open("");
    say("at first nothing is kept", await b.evaluate(kept), null);
    for (const act of [key("edge", "Enter"), speed, freeze]) { await b.evaluate(act); await sleep(700); }
    // the dock is wide now, so the program takes turns with the numbers
    await b.evaluate(level("core"));
    await b.evaluate(click("#panes [data-v=code]"));
    for (let i = 0; i < 100 && !(await b.evaluate("!!document.querySelector('#code .all:not([hidden])')")); i++) await sleep(50);
    for (const act of [click("#more"), fold]) { await b.evaluate(act); await sleep(200); }
    await open("");
    say("one's own choices are there at the bare address", await b.evaluate(how), mine);
    say("and where one was is not", await b.evaluate("[glassGpu.state.level, glassGpu.state.live, glassGpu.state.tab]"), ["laptop", true, "start"]);
    const was = await b.evaluate(kept);
    await open("?run=cube&gpu=standard#view=picture&speed=30&dockwidth=400");
    say("a link goes before them", (await b.evaluate(how)).slice(0, 3), ["400px", "", 30]);
    await b.send("Page.navigate", { url: "about:blank" });
    await b.send("Page.navigate", { url: `${b.site}?run=cube&gpu=standard#view=core&picture=1&cycle=9000&thread=744&line=3` });
    for (let i = 0; i < 100 && !(await b.evaluate("!!globalThis.glassGpu?.state.mark").catch(() => false)); i++) await sleep(50);
    say("a link's line is one of the instructions", await b.evaluate("[glassGpu.state.folds.all, glassGpu.state.mark?.row]"), [false, 2]);
    // in v0.1.0 the line was one of the comments, when the program was shown "in plain words"
    await b.send("Page.navigate", { url: "about:blank" });
    await b.send("Page.navigate", { url: `${b.site}?run=cube&gpu=standard#view=core&picture=1&cycle=9000&thread=744&pane=code&code=plain&line=3` });
    for (let i = 0; i < 100 && !(await b.evaluate("!!globalThis.glassGpu?.state.mark").catch(() => false)); i++) await sleep(50);
    await sleep(300);
    say("an old link's sentence is the first line of its part, and only that part is open", await b.evaluate("[glassGpu.state.folds.all, glassGpu.state.mark?.row, document.querySelectorAll('#code .note[aria-expanded=true]').length]"), [true, 13, 1]);
    await open("#lesson=wait");
    await sleep(700);
    await b.evaluate(click("#more"));
    say("neither a link nor a lesson changes them", await b.evaluate(kept), was);
    await b.resize(768, 950);
    await open("");
    for (let i = 0; i < 3; i++) await b.evaluate(key("edge", "ArrowUp"));
    const tall = await b.evaluate(kept);
    say("the dock's height is kept beside its width", /dockwidth=620&dockheight=\d+$/.test(tall), true);
    for (let i = 0; i < 3; i++) await b.evaluate(key("edge", "ArrowDown"));
    say("back at its own height nothing is kept of it", await b.evaluate(kept), was);
    // what is folded, and what a step does to it (U64)
    await b.resize(1366, 700);
    await b.evaluate("localStorage.clear()");
    await open("?run=cube&gpu=standard#view=core&picture=33&thread=598&cycle=6593&code=plain");
    for (let i = 0; i < 100 && !(await b.evaluate("!!document.querySelector('#code li.now')")); i++) await sleep(50);
    const seen = async () => { await sleep(400); return b.evaluate("[document.querySelectorAll('#code .note[aria-expanded=true]').length, document.querySelector('#code li.now')?.dataset.row ?? 'folded']"); };
    say("a program opens folded, as the link says", await seen(), [0, "folded"]);
    await b.evaluate(click("#next"));
    say("the next instruction unfolds its part", await seen(), [1, "19"]);
    await b.evaluate(fold);
    say("folded by hand it stays so", await seen(), [0, "folded"]);
    await b.evaluate(key("view", "."));
    say("until a cycle's step, by its key too", (await seen())[0], 1);
    await b.evaluate(fold);
    await b.evaluate(click("#play")); await sleep(500); await b.evaluate(click("#play"));
    say("playing unfolds nothing", (await seen())[0], 0);
    if (b.errors.length) say("no errors", b.errors, []);
  } finally { await b.close(); }
}
/** Back and Forward. */
async function views() {
  const b = await openBrowser({ width: 1366, height: 700 }), S = "glassGpu.state", where = `[${S}.level, ${S}.live, location.search + location.hash]`;
  const say = (/** @type {string} */ what, /** @type {any} */ is, /** @type {any} */ want) => { const ok = JSON.stringify(is) === JSON.stringify(want); if (!ok) failed++; console.log(`${ok ? "ok   " : "FAIL "}${what}${ok ? "" : `: ${JSON.stringify(is)}, not ${JSON.stringify(want)}`}`); };
  const calm = async () => { await sleep(250); for (let i = 0; i < 200 && !(await b.evaluate(`!!globalThis.glassGpu && !${S}.freezing && (${S}.live || !!${S}.view)`).catch(() => false)); i++) await sleep(50); await sleep(150); };
  const act = async (/** @type {string[]} */ ...all) => { for (const a of all) { await b.evaluate(a); await calm(); } }, at = () => b.evaluate(where), count = () => b.evaluate("history.length");
  const back = "history.back()", forward = "history.forward()", again = async () => { await b.send("Page.reload"); await sleep(300); await calm(); };
  try {
    await b.load("");
    const first = await count();
    await act(level("laptop"), tab("refs"), tab("start"), speed);
    say("only a new view adds to the history", await count(), first);
    await act(level("picture"), freeze, level("core"), seek(0.5));
    say("two views, two entries", (await count()) - first, 2);
    const cycle = await b.evaluate(`${S}.cycle`);
    await act(back);
    say("Back to the picture, still frozen", await at(), ["picture", false, "#view=picture"]);
    say("in the same cycle", await b.evaluate(`${S}.cycle`), cycle);
    await act(back);
    say("Back to the laptop, at the bare address", await at(), ["laptop", false, ""]);
    await act(forward, forward);
    say("Forward to the core, in the same cycle", [...(await at()), await b.evaluate(`${S}.cycle`)], ["core", false, "#view=core", cycle]);
    await again();
    say("a refresh stays in the view", await at(), ["core", false, "?run=cube&gpu=standard#view=core"]);
    await act(back);
    say("and Back still works", (await at())[0], "picture");
    await act(level("chip"), freeze);
    say("Full speed goes to the laptop", (await at()).slice(0, 2), ["laptop", true]);
    await act(back);
    say("Back into the chip freezes the picture", (await at()).slice(0, 2), ["chip", false]);
    await act(click("#shareButton"), back);
    say("Back closes a dialog that is over the view", [(await at())[0], await b.evaluate(`document.querySelectorAll("dialog[open]").length`)], ["picture", 0]);
    await b.evaluate(`${level("chip")}; ${level("core")}; history.go(-2)`); await calm();
    say("two entries at once", (await at())[0], "picture");
    // a link that is put into the address of the open page
    await act(`location.hash = "#view=core&picture=1&cycle=9000&thread=744"`);
    say("a link in the address is followed, and stays while it is true", [...(await at()), await b.evaluate(`${S}.cycle`)], ["core", false, "?run=cube&gpu=standard#view=core&picture=1&cycle=9000&thread=744", 9000]);
    await act(level("laptop"), back);
    say("Back to where the link led", (await at())[0], "core");
    await act(back);
    say("and to the view before it", (await at())[0], "picture");
    // a lesson
    await act(tab("lessons"), click("#sheet [data-do=lesson][data-n='3']"));
    const n = "history.state.n", inLesson = await b.evaluate(n), step = await b.evaluate(`[${S}.level, ${S}.cycle]`);
    await act(level("picture"));
    say("in a lesson one's own switch is an entry too", [(await b.evaluate(n)) - inLesson, (await at())[0]], [1, "picture"]);
    await act(back);
    say("Back to the step's view and moment, still in the lesson", [...(await b.evaluate(`[${S}.level, ${S}.cycle]`)), await b.evaluate(`!!document.querySelector("#sheet .lesson .which")`)], [...step, true]);
    // something to run that there isn't: the page says so, and keeps the address until the reader goes on
    const asked = `[document.getElementById("linkDialog").open, location.search + location.hash]`, other = "?run=planets&gpu=big#view=core&picture=2&cycle=900";
    const open = async (/** @type {string} */ to) => { await b.send("Page.navigate", { url: "about:blank" }); await b.load(to); await calm(); };
    await open(other);
    say("a link to an unknown workload says so, and the cube runs", [...(await b.evaluate(asked)), ...(await at()).slice(0, 2)], [true, other, "laptop", true]);
    await act(click("#linkDialog .go"));
    say("closing it changes nothing", await b.evaluate(asked), [false, other]);
    await act(level("picture"));
    say("then the address names what runs", await b.evaluate(asked), [false, "?run=cube&gpu=big#view=picture"]);
    await open("?run=planets#lesson=wait");
    say("a lesson brings its own", [(await b.evaluate(asked))[0], await b.evaluate(`!!document.querySelector("#sheet .lesson .which")`)], [false, true]);
    const dark = [];
    for (const id of ["look", "worker", "many", "wait", "stages", "neuron", "learning", "build", "change"]) { await open(`#lesson=${id}`); if (!(await b.evaluate(`!!${S}.shown && !!document.querySelector("#sheet .turn")`))) dark.push(id); }
    say("a link to each lesson opens it, with its picture", dark, []);
    await open("?run=network&gpu=tiny");
    say("a known one opens without a word", await b.evaluate(asked), [false, "?run=network&gpu=tiny"]);
    // the first lesson hasn't come to the core yet, so its button is off, and Back passes it by
    await b.send("Page.navigate", { url: "about:blank" });
    await b.load("");
    await act(level("picture"), level("core"), level("laptop"), tab("lessons"), click("#sheet [data-do=lesson][data-n='0']"));
    const off = await b.evaluate(`document.querySelector(".rail [data-v=core]").disabled`);
    await act(level("picture"), level("laptop"), back, back, back);
    say("Back passes by a view that the lesson hasn't come to", [off, (await at())[0], await b.evaluate(n)], [true, "picture", 1]);
    if (b.errors.length) say("no errors", b.errors, []);
  } finally { await b.close(); }
}
/** What a lesson runs and sets is its own: outside, all is as the reader had it (U67). @param {string} own  what the reader runs @param {boolean} [more]  the other ways out of a lesson too */
async function lessons(own, more) {
  const b = await openBrowser({ width: 1366, height: 700 }), S = "glassGpu.state";
  const say = (/** @type {string} */ what, /** @type {any} */ is, /** @type {any} */ want) => { const ok = JSON.stringify(is) === JSON.stringify(want); if (!ok) failed++; console.log(`${ok ? "ok   " : "FAIL "}${what}${ok ? "" : `: ${JSON.stringify(is)}, not ${JSON.stringify(want)}`}`); };
  const calm = async () => { await sleep(250); for (let i = 0; i < 200 && !(await b.evaluate(`!!globalThis.glassGpu && !${S}.freezing && (${S}.live || !!${S}.view)`).catch(() => false)); i++) await sleep(50); await sleep(150); };
  const act = async (/** @type {string[]} */ ...all) => { for (const a of all) { await b.evaluate(a); await calm(); } };
  try {
    await b.load("");
    const open = async (/** @type {string} */ to) => { await b.send("Page.navigate", { url: "about:blank" }); await b.load(to); await calm(); };
    const mine = `(() => { const S = glassGpu.state; return [["pick", "setup"].map((id) => [...document.querySelectorAll("#" + id + " .txt")].map((e) => e.textContent).join("").trim()).join(" · "), location.search, S.speed, S.folds.all, S.pane, S.more]; })()`, runs = async () => (await b.evaluate(mine)).slice(0, 2);
    const enter = (/** @type {number} */ n) => [tab("lessons"), click(`#sheet [data-do=lesson][data-n='${n}']`)], out = click("#sheet [data-do=list]");
    await open(own);
    await act(speed);
    const was = await b.evaluate(mine);
    for (let n = 0; n < LESSONS.length; n++) {
      await act(...enter(n));
      const kept = await b.evaluate("location.search");
      if (kept !== own) say(`${own}: lesson ${n} leaves the address alone`, kept, own);
      await act(out);
      const now = await b.evaluate(mine);
      if (JSON.stringify(now) !== JSON.stringify(was)) say(`${own}: after lesson ${n} all is as it was`, now, was);
    }
    say(`${own}: after each lesson all is as it was`, await b.evaluate(mine), was);
    if (b.errors.length) say("no errors", b.errors, []);
    if (!more) return;
    await act(...enter(1));
    say("in the lesson its own GPU is named", await runs(), ["Turning cube · Simple processor", "?run=network&gpu=big&warps=2"]);
    await act(tab("start"));
    say("and can't be changed from Get started", await b.evaluate(`document.querySelector("#sheet [data-do=choose]").disabled`), true);
    await b.send("Page.reload"); await sleep(300); await calm();
    say("a refresh in a lesson brings the reader's own GPU", await runs(), ["Neural network · Big GPU, changed", "?run=network&gpu=big&warps=2"]);
    await act(...enter(1), `location.hash = "#view=core&picture=1&cycle=900&thread=7&speed=30"`);
    say("a link followed in a lesson opens on the reader's own GPU too", [...(await runs()), ...(await b.evaluate(`[${S}.level, ${S}.cycle, ${S}.speed]`))], ["Neural network · Big GPU, changed", "?run=network&gpu=big&warps=2", "core", 900, 30]);
    await open("?run=cube&gpu=standard&cores=1&lanes=1&warps=1");
    say("the same GPU chosen by hand is named as in the dialog", (await runs())[0], "Turning cube · Standard GPU, changed");
    if (b.errors.length) say("no errors", b.errors, []);
  } finally { await b.close(); }
}
/** The settings of a GPU, reset in the dialog (U68). */
async function reset() {
  const b = await openBrowser({ width: 1366, height: 700 }), button = `(({ textContent, disabled }) => [textContent, disabled])(document.getElementById("resetGpu"))`;
  const say = (/** @type {string} */ what, /** @type {any} */ is, /** @type {any} */ want) => { const ok = JSON.stringify(is) === JSON.stringify(want); if (!ok) failed++; console.log(`${ok ? "ok   " : "FAIL "}${what}${ok ? "" : `: ${JSON.stringify(is)}, not ${JSON.stringify(want)}`}`); };
  const act = async (/** @type {string[]} */ ...all) => { for (const a of all) { await b.evaluate(a); await sleep(200); } }, dialog = click("#setup"), press = click("#resetGpu"), query = "location.search";
  const own = "?run=cube&gpu=standard&warps=1&channels=2";
  try {
    await b.load(own);
    await act(dialog);
    say("a changed GPU can be reset", await b.evaluate(button), ["Reset to Standard", false]);
    await act(press);
    say("then there is nothing left to reset, and Run has the focus", [...(await b.evaluate(button)), await b.evaluate("document.activeElement.value")], ["Reset to Standard", true, "done"]);
    await act(click("#gpuDialog [value=cancel]"));
    say("Cancel leaves the GPU as it was", await b.evaluate(query), own);
    await act(dialog, click("#set-lanes"), click("#set-lanes-list [data-value='16']"), press, click("#gpuDialog .go")); await sleep(800);
    say("Run applies it", [await b.evaluate(query), await b.evaluate(`document.querySelector("#setup .txt").textContent`)], ["?run=cube&gpu=standard", "Standard GPU"]);
    await act(dialog);
    say("a GPU as it is has nothing to reset", await b.evaluate(button), ["Reset to Standard", true]);
    await act(click("#gpuDialog [value=big]"), click("#set-cores"), click("#set-cores-list [data-value='1']"));
    say("a setting that is changed can be, on the GPU that is chosen now", await b.evaluate(button), ["Reset to Big", false]);
    if (b.errors.length) say("no errors", b.errors, []);
  } finally { await b.close(); }
}
/** Every step of the lessons, opened by its link for somebody who has done none of them (U73). @param {number} turn  which of the browsers this is: each takes every `of`th step @param {number} of */
async function steps(turn, of) {
  const b = await openBrowser({ width: 1366, height: 700 }), S = "glassGpu.state";
  const say = (/** @type {string} */ what, /** @type {any} */ is, /** @type {any} */ want) => { const ok = JSON.stringify(is) === JSON.stringify(want); if (!ok) failed++; console.log(`${ok ? "ok   " : "FAIL "}${what}${ok ? "" : `: ${JSON.stringify(is)}, not ${JSON.stringify(want)}`}`); };
  const until = async (/** @type {string} */ so, ms = 20000) => { for (let i = 0; i < ms / 50; i++) { if (await b.evaluate(so).catch(() => false)) return true; await sleep(50); } return false; };
  const ready = `!!globalThis.glassGpu && !${S}.freezing && !!document.querySelector("#sheet .bar") && (${S}.live || !!${S}.view)`;
  const press = (/** @type {string} */ act) => b.evaluate(`(() => { const b = document.querySelector('#sheet [data-do="${act}"]'); if (!b || b.disabled) return false; b.click(); return true; })()`);
  const open = async (/** @type {string} */ to) => { await b.send("Page.navigate", { url: "about:blank" }); await b.load(to); await until(ready); await sleep(300); };
  // the circle that is on, those that are done, and those that can be pressed
  const circles = `(() => { const c = [...document.querySelectorAll("#sheet .stops button")], n = (f) => c.map((e, i) => f(e) ? i + 1 : 0).filter(Boolean); return [n((e) => e.classList.contains("now")), n((e) => !!e.querySelector("i")), n((e) => !e.disabled)]; })()`;
  try {
    await b.load("");
    for (const { step, n, name } of LESSONS.flatMap((l) => l.steps.map((step, i) => ({ step, n: i + 1, name: `${l.id}/${i + 1}` }))).filter((_, i) => i % of === turn)) {
      const done = step.kind === "end" ? [n] : [];
      await b.evaluate("localStorage.removeItem('glass-gpu.lessons')");
      await open(`#lesson=${name}`);
      say(`${name} opens, and nothing before it is done`, [...(await b.evaluate(circles)), await b.evaluate("location.hash")], [[n], done, n === 1 ? [1] : [1, n], `#lesson=${name}`]);
      if (step.kind === "end") continue;
      // it can be done from here, and leads on
      if (step.answers) for (let q = 0; q < step.answers.length; q++) { await press("guess"); await sleep(100); if (q + 1 < step.answers.length) { await press("next"); await sleep(100); } }
      else { await press("guess"); await until(ready); await press("show"); }
      if (!(await until(`!!document.querySelector("#sheet .turn.done") && !document.querySelector("#sheet [data-do=next]").disabled`))) { say(`${name} can be done`, await b.evaluate(`document.querySelector("#sheet .turn")?.innerText`), "done"); continue; }
      await press("next");
      await until(`${ready} && document.querySelector("#sheet .stops .now")?.textContent.startsWith("${n + 1}")`);
      const [now, was] = await b.evaluate(circles);
      say(`${name} leads on to the next, and the address lets go of it`, [now, was.includes(n), await b.evaluate("location.hash")], [[n + 1], true, ""]);
    }
    if (!turn) {
      await b.evaluate("localStorage.removeItem('glass-gpu.lessons')");
      await open("#lesson=wait/99");
      say("a step that there isn't: the lesson opens", (await b.evaluate(circles))[0], [1]);
      await open("#lesson=wait/4");
      const shared = async (/** @type {number} */ i) => { await b.evaluate(`document.querySelectorAll("#shareDialog [name=share]")[${i}].click()`); return b.evaluate(`document.getElementById("shareLink").value.replace(/^[^#]*/, "")`); };
      await b.evaluate(click("#shareButton"));
      say("Share offers the lesson and the step", [await shared(0), await shared(1)], ["#lesson=wait", "#lesson=wait/4"]);
      await b.evaluate(`document.getElementById("shareDialog").close(); location.hash = "#lesson=stages/2"`);
      await until(`document.querySelector("#sheet .stops .now")?.textContent === "2"`); await until(ready); await sleep(300);
      say("a link to a step can be followed from another lesson", [(await b.evaluate(circles))[0], await b.evaluate("location.hash")], [[2], "#lesson=stages/2"]);
    }
    if (b.errors.length) say("no errors", b.errors, []);
  } finally { await b.close(); }
}
const PARTS = {
  // three at a time
  links: async () => { for (let i = 0; i < CASES.length; i += 3) await Promise.all(CASES.slice(i, i + 3).map(round)); },
  kept: own,
  views,
  lessons: () => Promise.all([lessons("?run=cube&gpu=standard"), lessons("?run=cube&gpu=tiny"), lessons("?run=network&gpu=big&warps=2", true)]),
  reset,
  steps: () => Promise.all([0, 1, 2, 3, 4, 5].map((turn) => steps(turn, 6))),
};
const only = process.argv[2]?.split(",") ?? Object.keys(PARTS);
for (const [name, part] of Object.entries(PARTS)) if (only.includes(name)) await part();
console.log(failed ? `${failed} failed` : `${only.join(", ")}: all right`);
process.exit(failed ? 1 : 0);
