// The page as tools/shots.mjs and tools/video.mjs take it: in headless Chrome, on a clock that
// the tool moves on. As in the 8800 simulator, with one thing more: our GPU runs in a Worker.
//
// Before the page's own scripts, its clock is replaced: performance.now, requestAnimationFrame
// and the timers. It stands still until `pass` or `frame` moves it on. The Worker keeps the real
// clock, since the page asks it and waits for its answers (js/run/client.js): the film's clock
// stands still until every question has its answer. So for the page the GPU's work takes no time,
// a picture is the same whenever it is taken, and a clip runs smoothly however slowly it is made.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { LOCALES } from "../js/l10n/l10n.js";
import { ROOT, openBrowser, sleep } from "./headless.mjs";

/** Where the pictures and clips go: outside of the repository. @param {string} kind */
export function mediaDir(kind) {
  const { version } = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  return join(homedir(), "Downloads", `glass-gpu-v${version}-media`, kind);
}

/** The languages that `--lang` asks for: some, or `all`. @param {string} asked @returns {string[]} */
export function langsOf(asked) {
  const all = /** @type {readonly string[]} */ (LOCALES), langs = asked === "all" ? [...all] : asked.split(","), wrong = langs.filter((l) => !all.includes(l));
  if (wrong.length) { console.error(`no language ${wrong.join(", ")}; there are ${all.join(", ")}`); process.exit(2); }
  return langs;
}

const CLOCK = `(() => {
  // a turn of the browser's own loop, without the pause that timers have
  const line = new MessageChannel(), turns = [], Real = window.Worker;
  line.port1.onmessage = () => turns.shift()();
  const turn = () => new Promise((r) => { turns.push(r); line.port2.postMessage(0); });
  let t = 0, last = 0, asked = 0, frames = [];
  const timers = new Map();
  try { localStorage.clear(); } catch { /* about:blank has none */ }
  performance.now = () => t;
  window.requestAnimationFrame = (cb) => { frames.push([++last, cb]); return last; };
  window.cancelAnimationFrame = (id) => { frames = frames.filter((f) => f[0] !== id); };
  window.setTimeout = (cb, ms, ...args) => { timers.set(++last, { at: t + Math.max(0, ms || 0), cb, args }); return last; };
  window.clearTimeout = (id) => { timers.delete(id); };
  window.Worker = class extends Real {
    constructor(...a) { super(...a); this.addEventListener("message", () => { asked--; }); }
    postMessage(m, transfer) { if (m.id) asked++; super.postMessage(m, transfer); }
  };
  // until the GPU has answered everything, and the page has made what it wants of it
  const quiet = async () => { for (let still = 0; still < 3; still++) { await turn(); if (asked) still = -1; } };
  // what the style sheet moves goes by the browser's own clock, so it is moved by hand
  const styles = (ms) => { for (const a of document.getAnimations()) { a.pause(); const end = a.effect.getComputedTiming().endTime, at = (a.currentTime ?? 0) + ms; if (at >= end) a.finish(); else a.currentTime = at; } };
  const frame = async (ms) => {
    const end = t + ms;
    for (;;) {
      const next = [...timers].filter(([, x]) => x.at <= end).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
      if (!next) break;
      timers.delete(next[0]);
      t = Math.max(t, next[1].at);
      next[1].cb(...next[1].args);
      await quiet();
    }
    t = end;
    const due = frames;
    frames = [];
    for (const [, cb] of due) cb(t);
    await quiet();
    styles(ms);
  };
  window.film = { quiet, frame, async pass(ms) { for (let left = ms; left > 0; left -= 1000 / 60) await frame(Math.min(left, 1000 / 60)); } };
})();`;

/** What a shot or a scene can do with the page besides pressing: run in the page before its setup. */
export const HELPERS = `
  const { pass, quiet } = film, $ = (q) => document.querySelector(q), S = glassGpu.state, stage = glassGpu.stage;
  const press = async (q) => { const e = $(q); if (!e || e.disabled) throw new Error("can't press " + q); e.click(); await quiet(); await pass(1200); };
  const level = (v) => press('.rail [data-v="' + v + '"]');
  const speed = (v) => press('#speeds [data-value="' + v + '"]');
  const key = async (q, k) => { $(q).dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true })); await quiet(); await pass(100); };
  // turns the laptop (radians: to the right, up), sees it larger (above 1), and moves it (points)
  const turn = async (yaw, pitch = 0, larger = 1, x = 0, y = 0) => { stage.turn(yaw, pitch); await pass(400); stage.zoom(larger); await pass(400); stage.move(x, y); await pass(400); };
  // the current step of a lesson is done, as "Do it for me" does it; a guess is one of the answers, from 1
  const solve = async (guess = 1) => {
    if ($("#sheet [data-do=guess]") && !$("#sheet .options .mine")) await press("#sheet .options button:nth-of-type(" + guess + ")");
    if (!$("#sheet .turn.done")) $("#sheet [data-do=show]")?.click();
    for (let i = 0; i < 400 && !$("#sheet .turn.done"); i++) await pass(100);
    $("#sheet .turn").scrollIntoView({ block: "nearest" });
    await pass(400);
  };
  // on to a step of the open lesson, from 1
  const step = async (n) => { for (let i = 1; i < n; i++) { await solve(); await press("#sheet [data-do=next]"); } };
`;

/**
 * @typedef {object} Film
 * @property {import("./headless.mjs").Browser} browser
 * @property {(lang: string, address: string) => Promise<void>} open  loads the page; `address` is what comes after the site, such as `gpu=big#view=chip&cycle=900`
 * @property {(js: string) => Promise<any>} run  code in the page, with HELPERS
 * @property {(type: "jpeg" | "png", clip?: {x: number, y: number, width: number, height: number}) => Promise<Buffer>} take
 */

/** @param {{width: number, height: number, scale: number}} size @returns {Promise<Film>} */
export async function openFilm({ width, height, scale }) {
  const browser = await openBrowser({ width, height }), { send, evaluate, errors } = browser;
  await send("Page.enable");
  await send("Page.addScriptToEvaluateOnNewDocument", { source: CLOCK });
  await browser.resize(width, height, scale);
  return {
    browser,
    async open(lang, address) {
      const [query, hash] = address.split("#");
      // another page in between: the same address with another # wouldn't load again
      await send("Page.navigate", { url: "about:blank" });
      errors.length = 0;
      await send("Page.navigate", { url: `${browser.site}?lang=${lang}${query && `&${query}`}${hash ? `#${hash}` : ""}` });
      const ready = "!!(globalThis.film && globalThis.glassGpu?.stage)";
      for (let i = 0; i < 200 && !(await evaluate(ready).catch(() => false)); i++) await sleep(50);
      if (!(await evaluate(ready))) throw new Error(`the page didn't start: ${errors.join("; ")}`);
      await evaluate("document.fonts.ready.then(() => film.quiet()).then(() => film.pass(200))");
      // a lesson, or a moment that a link names, has its picture a little later
      if (!(await evaluate("(async () => { for (let i = 0; i < 100 && !(glassGpu.state.shown && !glassGpu.state.freezing); i++) await film.pass(50); await film.pass(300); return !!glassGpu.state.shown; })()"))) throw new Error("the page shows no picture");
    },
    run: (js) => evaluate(`(async () => { ${HELPERS} ${js} })()`),
    async take(format, clip) {
      const r = await send("Page.captureScreenshot", { format, ...(format === "jpeg" && { quality: 92 }), ...(clip && { clip: { ...clip, scale: 1 } }) });
      return Buffer.from(r.result.data, "base64");
    },
  };
}

/** ffmpeg, with what it is given on its input. @param {string[]} args */
export function ffmpeg(args) {
  const child = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["pipe", "ignore", "inherit"] });
  const done = new Promise((resolve, reject) => {
    child.on("error", () => reject(new Error("ffmpeg isn't installed")));
    child.on("exit", (code) => (code ? reject(new Error(`ffmpeg ended with ${code}`)) : resolve(undefined)));
  });
  // it is looked at when the input is closed
  done.catch(() => {});
  child.stdin.on("error", () => {});
  return {
    /** @param {Buffer} b */
    async write(b) { if (!child.stdin.write(b)) await Promise.race([new Promise((r) => child.stdin.once("drain", r)), done]); },
    end() { child.stdin.end(); return done; },
  };
}

/**
 * Does all jobs, a few at a time: each worker takes the next one when it is free.
 * @template T @param {T[]} jobs @param {number} many @param {(take: () => T | undefined) => Promise<void>} work
 */
export async function atOnce(jobs, many, work) {
  const left = [...jobs];
  await Promise.all(Array.from({ length: Math.min(many, jobs.length) }, () => work(() => left.shift())));
}
