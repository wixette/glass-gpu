// The page in headless Chrome, for the tools: serves the repository on a free port,
// starts Chrome at a window size and talks to it over the DevTools protocol. Chrome is found
// at its usual place, or set CHROME. Taken over from the Leibniz simulator.

import { spawn } from "node:child_process";
import { createReadStream, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("..", import.meta.url));

/** @type {Record<string, string>} */
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".asm": "text/plain", ".webmanifest": "application/manifest+json" };

const CHROME = process.env.CHROME ?? { darwin: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", win32: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" }[/** @type {string} */ (process.platform)] ?? "google-chrome";

/** @param {number} ms */
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Every Chrome that runs now. @type {Set<import("node:child_process").ChildProcess>} */
const running = new Set();
// a script that ends, fails or is stopped takes its Chromes with it
process.on("exit", () => { for (const chrome of running) chrome.kill(); });
for (const [signal, code] of /** @type {const} */ ([["SIGINT", 130], ["SIGTERM", 143], ["SIGHUP", 129]])) process.on(signal, () => process.exit(code));

/**
 * What the watcher runs: a small process beside each Chrome, for a script that is killed and can't
 * do anything any more. Its input ends when the script does, however that happens. Then it stops
 * Chrome, unless it was told that Chrome is gone already, and removes the profile's folder.
 */
const WATCHER = `
  const { rmSync } = require("node:fs"), [pid, profile] = process.argv.slice(1);
  let gone = false;
  const kill = (signal) => { try { process.kill(+pid, signal); return true; } catch { return false; } };
  process.stdin.on("data", () => { gone = true; }).on("error", () => {}).on("close", async () => {
    if (!gone) {
      kill("SIGTERM");
      for (let i = 0; i < 50 && kill(0); i++) await new Promise((r) => setTimeout(r, 100));
      kill("SIGKILL");
    }
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });`;

/**
 * @typedef {object} Browser
 * @property {string} site  the page's address
 * @property {(method: string, params?: object) => Promise<any>} send  a DevTools command
 * @property {(expression: string) => Promise<any>} evaluate  JavaScript in the page, awaiting a promise
 * @property {(width: number, height: number, scale?: number) => Promise<void>} resize  `scale`: pixels of the screen for one of the page
 * @property {(query: string) => Promise<void>} load  loads the page afresh, and waits until it runs, or is frozen by what the address says
 * @property {() => Promise<Buffer>} screenshot  a PNG
 * @property {string[]} errors  what the page threw or logged as errors since the last load
 * @property {() => Promise<void>} close
 */

/**
 * `answer` can change what the server says to a path, for a test: other bytes, or null for no answer at all.
 * `keep` says for how many seconds the browser may keep the file of a path, as GitHub does; nothing if it has no say.
 * @param {{width: number, height: number, answer?: (path: string, body: Buffer) => Buffer | string | null | Promise<Buffer | string | null>, keep?: (path: string) => number}} options
 * @returns {Promise<Browser>}
 */
export async function openBrowser({ width, height, answer, keep }) {
  const server = createServer(async (req, res) => {
    let file = normalize(join(ROOT, decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname)));
    try {
      if (!file.startsWith(ROOT)) throw new Error();
      if (statSync(file).isDirectory()) file = join(file, "index.html");
      statSync(file);
    } catch {
      res.writeHead(404).end();
      return;
    }
    if (answer) {
      const { pathname } = new URL(req.url ?? "/", "http://x"), body = await answer(pathname, readFileSync(file)), seconds = keep?.(pathname);
      if (body === null) req.socket.destroy();
      else res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", ...(seconds && { "cache-control": `max-age=${seconds}` }) }).end(body);
      return;
    }
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", () => r(undefined)));
  const address = server.address();
  const site = `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}/`;

  const profile = mkdtempSync(join(tmpdir(), "glass-gpu-headless-"));
  const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--hide-scrollbars", `--window-size=${width},${height}`, "--force-device-scale-factor=1", "--mute-audio", "--accept-lang=en-US", "about:blank"], { stdio: "ignore" });
  running.add(chrome);
  // a process group of its own, so that what stops the script's group doesn't stop the watcher
  const watcher = spawn(process.execPath, ["-e", WATCHER, String(chrome.pid), profile], { stdio: ["pipe", "ignore", "ignore"], detached: true });
  watcher.unref();
  const gone = new Promise((r) => chrome.once("exit", () => { running.delete(chrome); watcher.stdin.write("gone"); r(undefined); }));
  /** @type {{type: string, webSocketDebuggerUrl: string} | undefined} */
  let target;
  let failed = false;
  chrome.once("error", () => { failed = true; });
  // Chrome picks a free port and writes it down, so that several can run at once, each with its own.
  // Where five start together on a machine that has just started itself, as on GitHub, it takes its time
  for (const began = Date.now(); !target && !failed && chrome.exitCode === null && chrome.signalCode === null && Date.now() - began < 60000; ) {
    try {
      const port = readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0];
      /** @type {{type: string, webSocketDebuggerUrl: string}[]} */
      const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      target = targets.find((t) => t.type === "page");
    } catch { /* not yet */ }
    if (!target) await sleep(200);
  }
  if (!target) throw new Error(failed || chrome.exitCode !== null || chrome.signalCode !== null ? `Chrome did not start (${CHROME}); set CHROME to its path` : `Chrome (${CHROME}) was not ready within a minute`);
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r));

  let nextId = 0;
  /** @type {Map<number, (m: any) => void>} */ const replies = new Map();
  /** @type {string[]} */ const errors = [];
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(String(e.data));
    replies.get(m.id)?.(m);
    replies.delete(m.id);
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(m.params.args.map((/** @type {any} */ a) => a.value ?? a.description).join(" "));
    if (m.method === "Log.entryAdded" && m.params.entry.level === "error") errors.push(`${m.params.entry.text} ${m.params.entry.url ?? ""}`);
  });
  /** @type {Browser["send"]} */
  const send = (method, params = {}) => new Promise((r) => { const id = ++nextId; replies.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
  /** @type {Browser["evaluate"]} */
  const evaluate = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text);
    return r.result?.result?.value;
  };
  await send("Runtime.enable");
  await send("Log.enable");
  /** @type {Browser["resize"]} */
  const resize = async (w, h, scale = 1) => { await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: scale, mobile: w < 600 }); };
  await resize(width, height);

  return {
    site, send, evaluate, errors, resize,
    async load(query) {
      errors.length = 0;
      await send("Page.navigate", { url: `${site}${query}` });
      await sleep(300);
      for (let i = 0; i < 100; i++) {
        if (await evaluate("!!(globalThis.glassGpu && (glassGpu.timings.pictures.length > 2 || (glassGpu.state.view && !glassGpu.state.freezing)))").catch(() => false)) break;
        await sleep(100);
      }
    },
    async screenshot() { return Buffer.from((await send("Page.captureScreenshot", { format: "png" })).result.data, "base64"); },
    async close() {
      ws.close();
      chrome.kill();
      await gone;
      server.close();
      // Chrome's helpers may write there a moment longer than Chrome itself
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
      watcher.stdin.end();
    },
  };
}
