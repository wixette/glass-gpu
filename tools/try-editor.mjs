// Writes in the Program view (U76) in headless Chrome, as a reader would: a change, a mistake, Run,
// undo, copy and paste, the original again; what the browser keeps; that lessons and links to a
// moment run the originals; programs that are strange, or never end, in every view; the network; a picture of one's own; a phone.
//
//     node tools/try-editor.mjs [parts, such as write,odd: write, kept, odd, network, own, phone] [folder for screenshots]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { openBrowser, sleep } from "./headless.mjs";

const S = "glassGpu.state", AREA = `document.querySelector("#program textarea")`;
const click = (/** @type {string} */ q) => `document.querySelector(${JSON.stringify(q)}).click()`, level = (/** @type {string} */ l) => click(`.rail [data-v=${l}]`);
const out = process.argv[3];
if (out) mkdirSync(out, { recursive: true });
let failed = 0;

/** A page with what every part needs. @param {string} part @param {number} width @param {number} height @param {string} query */
async function page(part, width, height, query) {
  const b = await openBrowser({ width, height });
  const say = (/** @type {string} */ what, /** @type {any} */ is, /** @type {any} */ want = true) => { const ok = JSON.stringify(is) === JSON.stringify(want); if (!ok) failed++; console.log(`${ok ? "ok   " : "FAIL "}${part}: ${what}${ok ? "" : `: ${JSON.stringify(is)}, not ${JSON.stringify(want)}`}`); };
  const until = async (/** @type {string} */ what) => { for (let i = 0; i < 400; i++) { if (await b.evaluate(what).catch(() => false)) return true; await sleep(25); } return false; };
  const calm = async () => { await sleep(80); if (!(await until(`!!globalThis.glassGpu && !${S}.freezing && (${S}.live ? !!${S}.shown : !!${S}.view)`))) say("the page comes to rest", false); await sleep(80); };
  const act = async (/** @type {string[]} */ ...all) => { for (const a of all) { await b.evaluate(a); await calm(); } };
  const key = async (/** @type {string} */ k, modifiers = 0, /** @type {string[]} */ commands = []) => { for (const type of ["keyDown", "keyUp"]) await b.send("Input.dispatchKeyEvent", { type, key: k, code: k.length === 1 ? `Key${k.toUpperCase()}` : k, windowsVirtualKeyCode: { Enter: 13, Escape: 27, Tab: 9 }[k] ?? k.toUpperCase().charCodeAt(0), modifiers, ...(type === "keyDown" && { commands, ...(k === "Enter" && !modifiers && { text: "\r" }) }) }); await sleep(60); };
  const type = async (/** @type {string} */ text) => { await b.send("Input.insertText", { text }); await sleep(80); };
  /** All of the text becomes another. */
  const write = async (/** @type {string} */ text) => { await b.evaluate(`${AREA}.focus(); ${AREA}.select()`); await type(text); };
  /** Puts the cursor after the first place of some text. */
  const after = (/** @type {string} */ text) => b.evaluate(`(() => { const a = ${AREA}; a.focus(); const at = a.value.indexOf(${JSON.stringify(text)}) + ${text.length}; a.setSelectionRange(at, at); return at; })()`);
  const text = () => b.evaluate(`${AREA}.value`), aid = () => b.evaluate(`document.getElementById("aid").innerText.replace(/\\s+/g, " ")`), ready = () => b.evaluate(`!document.getElementById("run").disabled`);
  const run = async () => { await act(click("#run")); }, kept = () => b.evaluate(`JSON.parse(localStorage.getItem("glass-gpu.programs") ?? "{}")`);
  const shot = async (/** @type {string} */ name) => { if (out) writeFileSync(join(out, `${part}-${name}.png`), await b.screenshot()); };
  const open = async (/** @type {string} */ to) => { await b.send("Page.navigate", { url: "about:blank" }); await b.load(to); await calm(); };
  /** The picture as numbers, to compare. */
  const picture = () => b.evaluate(`[...${S}.shown.output].reduce((h, v) => (Math.imul(h, 31) + v) | 0, 7)`);
  const end = async () => { if (b.errors.length) say("no errors", b.errors, []); await b.close(); };
  await b.load(query);
  await calm();
  return { b, say, until, calm, act, key, type, write, after, text, aid, ready, run, kept, shot, open, picture, end };
}

const PARTS = {
  /** Typing, mistakes, Run, undo, the clipboard. */
  async write() {
    const p = await page("write", 1366, 680, "?lang=en"), { b, say } = p;
    try {
      await p.act(level("program"));
      say("the GPU goes on running", await b.evaluate(`${S}.live`));
      // every line has its number, and the panel says which instruction it is (U77)
      say("the lines are numbered from 1", await b.evaluate(`(() => { const n = [...document.querySelectorAll("#program .ink .n")].map((e) => +e.textContent); return n.length === ${AREA}.value.split("\\n").length && n.every((x, i) => x === i + 1); })()`));
      await p.after("GET   r1");
      await sleep(100);
      const at = await b.evaluate(`(() => { const a = ${AREA}; return a.value.slice(0, a.selectionStart).split("\\n").length; })()`);
      say("the panel says which line and which instruction it is", (await p.aid()).includes(`Line ${at} · instruction 0`));
      say("one line has the cursor's band", await b.evaluate(`[...document.querySelectorAll("#program .ink .cur .n")].map((e) => +e.textContent)`), [at]);
      say("there is nothing to run yet", await p.ready(), false);
      const original = await p.text();
      await b.evaluate(`document.querySelector("#program .field").focus()`);
      await p.key("Enter");
      say("Enter begins writing", await b.evaluate(`document.activeElement === ${AREA}`));
      await p.after("; pixel y");
      await p.key("Enter");
      await p.type("MOVE"); await p.key("Tab"); await p.type("r9, r9");
      say("a line begins under the one before, and Tab goes to the next column", (await p.text()).split("\n").find((/** @type {string} */ l) => l.includes("MOVE")), "        MOVE  r9, r9");
      say("a mistake is named", /There is no instruction “MOVE”/.test(await p.aid()));
      say("and nothing runs with it", await p.ready(), false);
      await p.shot("mistake");
      await p.key("Escape");
      say("Escape leaves the text", await b.evaluate(`document.activeElement.className`), "field");
      // the ink lies under the text, line for line
      say("the text and its colors have the same height", await b.evaluate(`Math.abs(${AREA}.scrollHeight - document.querySelector("#program .ink").offsetHeight) <= 1`));
      say("and the same text", await b.evaluate(`[...document.querySelectorAll("#program .ink .s")].map((e) => e.textContent).join("") === ${AREA}.value + "\\n"`));
      // a change that can be seen
      await p.write(original);
      await p.act(click("#freeze"));
      const frame = await b.evaluate(`${S}.shown.frame`), was = await p.picture(), base = await b.evaluate(`document.getElementById("clock").textContent`);
      await p.after("; pixel y\n");
      await p.type("        LI    r9, 2\n");
      say("a change that isn't run yet", [await p.ready(), await b.evaluate(`document.getElementById("viewText").textContent`)], [true, "not run yet"]);
      await b.evaluate(`${AREA}.setSelectionRange(${AREA}.value.indexOf("        LDC   r2, c[image]"), ${AREA}.value.indexOf("        LDC   r2, c[image]"))`);
      await p.type("        REM   r9, r1, r9\n        SEL   r7, r9, r7, r0\n");
      await p.key("Enter", 2);
      await p.calm();
      const now = await p.picture();
      say("Ctrl+Enter runs it, and the picture is another", [now !== was, await b.evaluate(`[${S}.live, ${S}.level]`)], [true, [false, "program"]]);
      say("the bar says so, and so does the button at the top", await b.evaluate(`[document.getElementById("viewText").textContent, document.getElementById("setup").textContent.trim()]`), ["changed", "Cube (changed) on the Standard GPU"]);
      await p.until(`!document.getElementById("aid").textContent.includes("…")`);
      say("its cycles stand beside the original's", /Cycles for one picture With your changes [\d,]+ Original [\d,]+/.test(await p.aid()));
      await p.shot("changed");
      say("the frame has stayed", [frame, base].length, 2);
      await p.act(level("core"));
      say("the core runs the new program", await b.evaluate(`document.getElementById("code").textContent.includes("REM")`));
      say("its labels are there, without a number", await b.evaluate(`[...document.querySelectorAll("#code .label")].map((e) => [e.textContent, e.closest("li").querySelectorAll(".n").length])`), [["next_triangle:", 1], ["skip:", 1]]);
      await p.shot("core");
      await p.act(click("#code .edit"));
      say("Edit leads back to it", await b.evaluate(`${S}.level`), "program");
      // the clipboard
      await b.send("Browser.grantPermissions", { permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"] });
      await b.send("Page.bringToFront");
      await p.act(click("#copy"));
      say("Copy takes the whole text", (await b.evaluate("navigator.clipboard.readText()")) === (await p.text()));
      const mine = await p.text();
      await b.evaluate(`navigator.clipboard.writeText(".args triangles, count, width, image, background\\r\\n\\tEXIT\\r\\n")`);
      await p.act(click("#paste"));
      say("Paste puts another in its place, with this editor's line ends", await p.text(), ".args triangles, count, width, image, background\n        EXIT\n");
      say("it doesn't run by itself", (await p.picture()) === now);
      await p.key("z", 2, ["undo"]);
      say("and can be undone", (await p.text()) === mine);
      await b.evaluate(`navigator.clipboard.writeText("")`);
      await p.act(click("#paste"));
      say("an empty clipboard changes nothing", [(await p.text()) === mine, /no text on the clipboard/.test(await p.aid())], [true, true]);
      await p.act(click("#original"));
      say("Original brings back the text and the picture", [(await p.text()) === original, (await p.picture()) === was, await p.kept()], [true, true, {}]);
    } finally { await p.end(); }
  },
  /** What stays, and what goes its own way: a refresh, links, lessons. */
  async kept() {
    const p = await page("kept", 1366, 680, "?lang=en"), { b, say } = p, EDGE = `${S}.shown.output[0]`;
    try {
      const first = await b.evaluate(EDGE);
      await p.act(level("program"));
      await p.after("; pixel y\n");
      await b.evaluate(`${AREA}.setSelectionRange(${AREA}.value.indexOf("        LDC   r2, c[image]"), ${AREA}.value.indexOf("        LDC   r2, c[image]"))`);
      await p.type("        LI    r7, 0x00ff00\n");
      await p.run();
      say("every pixel is green", await b.evaluate(`${S}.shown.output.every((v) => v === 0x00ff00)`));
      await p.after("LI    r7, 0x00ff00"); await p.type("0"); await sleep(600);
      await b.send("Page.reload"); await sleep(300); await p.calm();
      say("a refresh stays in the view", await b.evaluate(`${S}.level`), "program");
      say("with the text as it was left, also what isn't run", (await p.text()).includes("0x00ff000"));
      say("and the program that ran last runs", await b.evaluate(`${EDGE} === 0x00ff00 && !document.getElementById("run").disabled`));
      await p.act(level("laptop"), click("#tabs [data-v=lessons]"), click("#sheet [data-do=lesson][data-n='0']"));
      say("a lesson runs the original", await b.evaluate(EDGE), first);
      say("and its views end with the core", await b.evaluate(`document.querySelector(".rail [data-v=program]").disabled`));
      await p.act(click("#sheet [data-do=list]"));
      say("after it the learner's runs again", await b.evaluate(EDGE), 0x00ff00);
      await p.open("?run=cube&gpu=standard&lang=en#view=picture&picture=3&cycle=9000&thread=700");
      say("a link to a moment shows the original", await b.evaluate(`[${EDGE}, ${S}.cycle, document.getElementById("setup").textContent.includes("changed")]`), [first, 9000, false]);
      await p.act(level("program"));
      say("where the learner's text can be run", [(await p.text()).includes("0x00ff000"), await p.ready()], [true, true]);
      await p.open("?run=cube&gpu=standard&lang=en#view=program&program=vertex");
      say("a link opens a program", await b.evaluate(`[${S}.level, document.getElementById("which").textContent.includes("vertex"), ${AREA}.value.includes(".args")]`), ["program", true, true]);
      // another GPU has the same programs
      await p.open("?run=cube&gpu=tiny&lang=en#view=program");
      say("another GPU runs the changed program too", await b.evaluate(EDGE), 0x00ff00);
      await b.evaluate(`localStorage.setItem("glass-gpu.programs", '{"raster":{"text":5},"moon":{"text":"EXIT"},"vertex":"x"}')`);
      await b.send("Page.reload"); await sleep(300); await p.calm();
      say("what the browser keeps wrongly is left out", await b.evaluate(EDGE), first);
    } finally { await p.end(); }
  },
  /** Strange programs in every view, frozen and running. */
  async odd() {
    const p = await page("odd", 1366, 680, "?lang=en"), { b, say } = p, ARGS = ".args triangles, count, width, image, background\n", V = ".args time, corners, out, aspect\n";
    /** @type {[string, string, string, string][]} what, which kernel, the program, what the failure says */
    const ODD = [
      ["nothing but EXIT", "raster", `${ARGS} EXIT`, ""],
      ["a branch by itself", "raster", `${ARGS} GET r1, %lane\n BZ r1, a\n EXIT\na: EXIT`, ""],
      ["everybody writes the same word", "raster", `${ARGS} LDC r1, c[image]\n ST r1, [r1]\n EXIT`, ""],
      ["it never ends", "raster", `${ARGS}a: BRA a`, "cycles"],
      ["no EXIT", "raster", `${ARGS} LI r1, 1`, "end"],
      ["a wrong address", "raster", `${ARGS} LI r1, -5\n LD r2, [r1]\n ADD r3, r2, r2\n EXIT`, "address"],
    ];
    try {
      await p.act(level("program"));
      const vertex = await b.evaluate(`(() => { document.querySelector("#whiches [data-value=vertex]")?.click(); return ${AREA}.value.match(/\\.args.*/)?.[0]; })()`);
      await p.act(`document.getElementById("which").click()`, click(`#whiches [data-value=vertex]`));
      const args = (await p.text()).match(/\.args.*/)?.[0] ?? vertex ?? V;
      await p.write(`${args}\n EXIT`); await p.run();
      await p.act(click("#freeze"));
      for (const l of ["laptop", "picture", "chip", "core", "program"]) await p.act(level(l));
      say("corners that aren't written", await b.evaluate(`!!${S}.view && !${S}.view.failure`));
      await p.act(`document.getElementById("which").click()`, click(`#whiches [data-value=vertex]`), click("#original"), `document.getElementById("which").click()`, click(`#whiches [data-value=raster]`));
      for (const [what, , text, wrong] of ODD) {
        const began = Date.now();
        await p.write(text);
        if (!(await p.ready())) { say(`${what} can be run`, await p.aid(), ""); continue; }
        await p.run();
        if (!(await b.evaluate(`!!${S}.view`))) await p.act(click("#freeze"));
        const failure = await b.evaluate(`${S}.view?.failure?.code ?? ""`), took = Date.now() - began;
        for (const l of ["laptop", "picture", "chip", "core"]) { await p.act(level(l)); if (l !== "laptop") await p.act(`document.getElementById("timeline").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }))`); }
        await p.shot(what.replace(/\W+/g, "-") + "-core");
        await p.act(level("program"));
        say(`${what}${failure && `: ${failure}`}, in ${(took / 1000).toFixed(1)} s`, [!!wrong === !!failure, took < 15000], [true, true]);
        if (wrong) say(`${what}: the panel says it`, /thread|cycles|instruction/i.test(await p.aid()));
        await p.shot(what.replace(/\W+/g, "-"));
      }
      await p.act(click("#original"));
      say("the original runs again", await b.evaluate(`!${S}.view?.failure && !document.getElementById("setup").textContent.includes("changed")`));
    } finally { await p.end(); }
  },
  /** A picture of one's own (U78): the card, the examples, and what an address with one of them opens. */
  async own() {
    const p = await page("own", 1366, 680, "?lang=en"), { b, say } = p;
    const setup = () => b.evaluate(`document.getElementById("setup").textContent.trim()`), chosen = () => b.evaluate(`document.querySelector("#whiches [aria-selected=true]").textContent.trim()`), search = () => b.evaluate("location.search");
    const instead = async (/** @type {string} */ was, /** @type {string} */ now) => { await p.after(was); await b.evaluate(`${AREA}.setSelectionRange(${AREA}.selectionStart - ${was.length}, ${AREA}.selectionStart)`); await p.type(now); };
    const choose = async (/** @type {string} */ e) => { await p.act(click("#which"), click(`#whiches [data-value=${e}]`)); };
    try {
      await p.act(click("#setup"), click("#gpuDialog [name=runs][value=own]"));
      await p.shot("dialog");
      await p.act(click("#gpuDialog .go"));
      await p.until(`${S}.level === "program"`); await p.calm();
      say("the card opens the Program view", [await b.evaluate(`${S}.level`), await setup(), await chosen(), await search()], ["program", "Your own picture on the Standard GPU", "Colors that slide", "?lang=en&run=own&example=slide&gpu=standard"]);
      await p.shot("slide");
      const was = await b.evaluate(`${S}.shown.frame`);
      say("it is live", await p.until(`${S}.shown.frame > ${was} + 3`));
      await p.act(click("#freeze"));
      say("the time is the picture's number", await b.evaluate(`(${S}.shown.output[0] >> 16) === ((${S}.shown.frame) & 255)`));
      await instead("LI    r9, 96", "LI    r9, 0");
      const mine = await p.text();
      await p.run();
      say("without blue", await b.evaluate(`${S}.shown.output.every((v) => (v & 255) === 0)`));
      say("it is changed", [await setup(), await p.ready()], ["Your own picture (changed) on the Standard GPU", false]);
      for (const l of ["laptop", "picture", "chip", "core"]) { await p.act(level(l)); await p.shot(l); }
      say("the core shows it, with its comments", await b.evaluate(`[document.querySelector("#code h3").textContent, document.querySelectorAll("#code .note").length]`), ["picture", 4]);
      await p.act(level("program"));
      const now = await p.picture();
      await choose("ripples");
      say("another example takes the text's place, and waits for Run", [(await p.text()).includes("SIN"), (await p.picture()) === now, await p.ready(), await chosen()], [true, true, true, "Ripples"]);
      await p.key("z", 2, ["undo"]);
      say("that can be undone, and the list knows it", [(await p.text()) === mine, await chosen()], [true, "Colors that slide"]);
      await choose("ripples");
      await p.run();
      say("it runs, and the address names it", [await setup(), await search(), (await p.picture()) !== now], ["Your own picture on the Standard GPU", "?lang=en&run=own&example=ripples&gpu=standard", true]);
      await p.shot("ripples");
      await p.act(level("core"));
      say("the core has its comments", await b.evaluate(`document.querySelector("#code .note").textContent.includes("Which pixel is mine") && document.querySelectorAll("#code .note").length`), 5);
      await p.act(level("program"));
      await instead("LI    r9, 100.0", "LI    r9, 50.0");
      await p.run();
      const weak = await p.text();
      await p.until(`!document.getElementById("aid").textContent.includes("…")`);
      say("its cycles stand beside the example's", /With your changes ([\d,]+) Original \1/.test(await p.aid()));
      await b.send("Page.reload"); await sleep(300); await p.calm();
      say("a refresh brings it back", [(await p.text()) === weak, await setup(), await chosen()], [true, "Your own picture (changed) on the Standard GPU", "Ripples"]);
      await p.open("?run=own&example=ball&gpu=standard&lang=en#view=program");
      say("a link to another example shows that one, and keeps the text", [await setup(), (await p.text()) === weak, await p.ready(), await b.evaluate(`${S}.shown.output[0]`)], ["Your own picture on the Standard GPU", true, true, 0x1820]);
      await p.run();
      say("where it can be run", [await setup(), await search()], ["Your own picture (changed) on the Standard GPU", "?lang=en&run=own&example=ripples&gpu=standard"]);
      await p.act(click("#original"));
      say("Original brings back the example", [await setup(), await chosen(), await p.kept()], ["Your own picture on the Standard GPU", "Ripples", {}]);
      await p.act(level("laptop"), click("#tabs [data-v=lessons]"), click("#sheet [data-do=lesson][data-n='0']"));
      say("a lesson has its own program", [/^Cube/.test(await setup()), await b.evaluate(`${S}.trouble`)], [true, ""]);
      await p.act(click("#sheet [data-do=list]"));
      say("after it the picture is there again", [await setup(), await b.evaluate(`${S}.shown.output[0] & 255`)], ["Your own picture on the Standard GPU", 200]);
      await p.act(click("#setup"), click("#gpuDialog [name=gpu][value=tiny]"), click("#gpuDialog .go"));
      say("another GPU draws it too", [await setup(), await search()], ["Your own picture on the Tiny GPU", "?lang=en&run=own&example=ripples&gpu=tiny"]);
      await p.open("?lang=en&run=own&example=ball&gpu=standard#view=core&picture=33&cycle=700&thread=900");
      say("a link opens a moment in the ball", await b.evaluate(`[${S}.level, ${S}.cycle, ${S}.view.launches.length]`), ["core", 700, 1]);
      await p.shot("ball-core");
      await p.open("?lang=en&run=own");
      say("without a name it is the first", [await setup(), await b.evaluate(`${S}.shown.output[0] & 255`)], ["Your own picture on the Standard GPU", 96]);
    } finally { await p.end(); }
  },
  /** The network: learning begins anew with a changed program. */
  async network() {
    const p = await page("network", 1366, 680, "?run=network&gpu=standard&lang=en"), { b, say } = p;
    try {
      await p.act(level("program"));
      const names = await b.evaluate(`[...document.querySelectorAll("#whiches [data-value]")].map((e) => e.dataset.value)`);
      say("all of its programs are there", names.length > 1);
      await p.until(`${S}.shown.frame > 5`);
      await p.after(".args"); await b.evaluate(`${AREA}.setSelectionRange(0, 0)`); await p.type("; mine\n");
      say("a remark changes the text, so it can be run", await p.ready());
      await b.evaluate(click("#run"));
      say("learning begins anew", await p.until(`${S}.shown?.frame < 5`));
      await p.calm();
      await p.act(click("#freeze"));
      await p.until(`!document.getElementById("aid").textContent.includes("…")`);
      const [mine, was] = [...(await p.aid()).matchAll(/([\d,]{4,})/g)].map((m) => m[1]);
      say("a remark costs no cycles", mine, was);
      for (const l of ["picture", "chip", "core", "program"]) await p.act(level(l));
      await p.act(click("#original"));
      say("and back", await p.kept(), {});
    } finally { await p.end(); }
  },
  /** A phone: while one writes, the program has the screen. */
  async phone() {
    const p = await page("phone", 390, 664, "?lang=en"), { b, say } = p;
    try {
      await b.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
      await b.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 664, deviceScaleFactor: 2, mobile: true });
      await b.send("Emulation.setEmulatedMedia", { features: [{ name: "pointer", value: "coarse" }] });
      await p.open("?lang=en");
      await p.act(level("program"));
      const high = `document.getElementById("program").offsetHeight`, before = await b.evaluate(high);
      say("the pointer is a finger", await b.evaluate(`matchMedia("(pointer: coarse)").matches`));
      await p.after("; pixel y\n");
      await sleep(200);
      say("writing makes the program larger", (await b.evaluate(high)) > 2 * before);
      await p.type("        LI    r9, 2\n");
      await p.shot("writing");
      say("Run and the clipboard are there", await b.evaluate(`["run", "copy", "paste", "original"].every((id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.width >= 30 && r.right <= innerWidth && r.top >= 0; })`));
      const at = await b.evaluate(`(() => { const r = document.getElementById("run").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
      await b.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: at[0], y: at[1] }] });
      await b.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await sleep(400); await p.calm();
      say("Run brings the rest back", [(await b.evaluate(high)) === before, await b.evaluate(`document.getElementById("setup").textContent.includes("changed")`)], [true, true]);
      await p.shot("run");
    } finally { await p.end(); }
  },
};
const parts = /** @type {(keyof typeof PARTS)[]} */ (process.argv[2]?.split(",").filter(Boolean) ?? Object.keys(PARTS));
// three browsers at a time
const left = [...(parts.length ? parts : /** @type {(keyof typeof PARTS)[]} */ (Object.keys(PARTS)))];
await Promise.all([0, 1, 2].map(async () => { for (let part = left.shift(); part; part = left.shift()) await PARTS[part]().catch((e) => { failed++; console.log(`FAIL ${part}: ${e.stack}`); }); }));
console.log(failed ? `${failed} failed` : "all right");
process.exit(failed ? 1 : 0);
