// Tries the page without a network, and across a release (U45, sw.js), in headless Chrome:
//
//     node tools/try-offline.mjs
//
// The server here can stop answering, be slow, or have a next release. It takes about half a
// minute, and exits with 1 if anything is wrong.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { WORKER_FILES } from "../js/run/files.js";
import { ROOT, openBrowser, sleep } from "./headless.mjs";
import { stampPolicy } from "./stamp.mjs";

const NOW = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version, NEXT = "9.9.9";
/** What the server does. */
const server = { up: true, version: NOW, slow: 0, broken: "" };
/** The paths it was asked for. @type {string[]} */ let asked = [];

const browser = await openBrowser({
  width: 1366, height: 650,
  // GitHub says so for every file. Here only for the page, so that no other file is there without its copy
  keep: (path) => (path === "/" ? 600 : 0),
  async answer(path, body) {
    if (!server.up) return null;
    asked.push(path);
    if (path === "/") await sleep(server.slow);
    if (path === server.broken) return null;
    const next = /\.(js|css|json)$|^\/$/.test(path) ? body.toString().replaceAll(`?v=${NOW}`, `?v=${server.version}`).replaceAll(`"${NOW}"`, `"${server.version}"`) : body;
    return path === "/" ? stampPolicy(next.toString()) : next;
  },
});
let wrong = 0;
/** @param {string} what @param {unknown} is @param {unknown} should */
const check = (what, is, should) => { const ok = JSON.stringify(is) === JSON.stringify(should); if (!ok) wrong++; console.log(`${ok ? "ok   " : "WRONG"} ${what}${ok ? "" : `: ${JSON.stringify(is)}, not ${JSON.stringify(should)}`}`); };
const run = browser.evaluate;
const version = () => run(`new URL(document.querySelector("script[type=module]").src).searchParams.get("v")`);
const works = () => run(`glassGpu.timings.pictures.length > 2 || !!glassGpu.state.view`);
/** The copies that the browser keeps, once the newest service worker has settled. */
const copies = async (/** @type {string} */ want) => {
  for (let i = 0; i < 60; i++) { if (JSON.stringify(await run("caches.keys()")) === JSON.stringify([`glass-gpu ${want}`]) && await run("!!navigator.serviceWorker.controller")) break; await sleep(100); }
  await sleep(200);
  return run("caches.keys()");
};

try {
  await browser.load("?lang=en");
  // js/main.js does this on the real site
  await run(`navigator.serviceWorker.register("sw.js").then(() => 1)`);
  check("after the first visit there is a copy", await copies(NOW), [`glass-gpu ${NOW}`]);
  check("of every file", await run(`caches.open("glass-gpu ${NOW}").then((c) => c.keys()).then((k) => k.length)`), readFileSync(join(ROOT, "sw.js"), "utf8").split("const FILES = [")[1].split("]")[0].split("\n").filter((l) => l.includes('"')).length);

  asked = [];
  await browser.load("?lang=en");
  check("online, only the page and the script are asked for", [...new Set(asked)].filter((p) => p !== "/sw.js"), ["/"]);

  server.up = false;
  for (const [what, query] of [["the cube", "?lang=en"], ["the network", "?lang=en&run=network"], ["a link to a moment", "?lang=en&gpu=big#view=core&picture=3&cycle=900&thread=100"], ["a lesson never opened", "?lang=en#lesson=build"]]) {
    await browser.load(query);
    await sleep(500);
    check(`without a network: ${what}`, [await works(), browser.errors], [true, []]);
  }
  check("and the font", await run(`document.fonts.ready.then(() => [...document.fonts].some((f) => f.status === "loaded"))`), true);

  Object.assign(server, { up: true, slow: 8000 });
  const began = performance.now();
  await browser.load("?lang=en");
  const took = performance.now() - began;
  check("a network too slow: the copy opens after about 3 seconds", [await works(), took > 2900 && took < 5500], [true, true]);

  Object.assign(server, { slow: 0, version: NEXT, broken: "/kernels/raster.asm" });
  await browser.load("?lang=en");
  await sleep(1500);
  server.up = false;
  await browser.load("?lang=en");
  check("a release of which a file is missing: without a network, the old one opens", [await works(), await version()], [true, NOW]);

  // the old service worker stays, since the new one lacks a file that the page itself can do without
  Object.assign(server, { up: true, broken: "/images/tu104.jpg" });
  await browser.load("?lang=en");
  await browser.send("ServiceWorker.enable");
  await browser.send("ServiceWorker.stopAllWorkers");
  await sleep(300);
  asked = [];
  await run(`fetch("js/run/worker.js").then((r) => r.text())`);
  check("the old script was stopped and started again: it still knows that the page is of another version", [await version(), asked.includes("/js/run/worker.js")], [NEXT, true]);

  Object.assign(server, { up: true, broken: "" });
  asked = [];
  // opened as from a bookmark: the same address twice in a row would be a refresh, which always asks
  await browser.send("Page.navigate", { url: "about:blank" });
  await sleep(200);
  await browser.load("?lang=en");
  check("a new release opens at once, though the browser may keep the page", [await works(), await version(), browser.errors], [true, NEXT, []]);
  check("with the Worker's files from the network", WORKER_FILES.every((f) => asked.includes(new URL(f, "http://x/js/run/").pathname)), true);
  check("then only its copy is kept", await copies(NEXT), [`glass-gpu ${NEXT}`]);
  server.up = false;
  await browser.load("?lang=en");
  check("and opens without a network", [await works(), await version(), browser.errors], [true, NEXT, []]);
} finally { await browser.close(); }
process.exit(wrong ? 1 : 0);
