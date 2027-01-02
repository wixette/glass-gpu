// The page's end of the line to the Worker (docs/app-architecture.md, section 5): every
// question gets a promise for its answer. A job that was stopped answers null. One that goes wrong,
// or a Worker that can't be loaded or breaks down, rejects it.
import { WORKER_FILES } from "./files.js";

/** @typedef {import("./worker.js").Request} Request */
/** @typedef {import("./worker.js").Answer} Answer */
/** @typedef {import("./session.js").FrameResult} FrameResult */
/** @typedef {import("../gpu/trace.js").Recording} Recording */
/** @typedef {{cycle: number, kernel: string, start: number, copy: ArrayBuffer}} State */
/** A request without its number, which the client gives. @typedef {{[K in Request["type"]]: Omit<Extract<Request, {type: K}>, "id">}[Request["type"]]} Body */

/** @typedef {{postMessage: (message: any, transfer: Transferable[]) => void, onmessage: ((e: MessageEvent<Answer>) => void) | null, onerror?: ((e: any) => void) | null, onmessageerror?: ((e: any) => void) | null}} Port */

/** @param {Port} port */
export function createClient(port) {
  let last = 0;
  /** Hears of every question that gets an error, before the one who asked. @type {((e: Error) => void) | null} */ let onFailure = null;
  /** It has answered before, so its files are there. */ let alive = false;
  /** It can't be loaded: nothing will be answered. @type {Error | null} */ let dead = null;
  /** @type {Map<number, {resolve: (a: Answer | null) => void, reject: (e: Error) => void}>} */
  const pending = new Map();
  port.onmessage = (e) => {
    alive = true;
    const a = e.data, p = pending.get(a.id);
    if (!p) return;
    pending.delete(a.id);
    if (a.type === "error") fail(p, new Error(a.message));
    else p.resolve(a.type === "stopped" ? null : a);
  };
  /** @param {{reject: (e: Error) => void}} p @param {Error} e */
  function fail(p, e) { onFailure?.(e); p.reject(e); }
  /** The Worker itself breaks down: whoever waits for it is told. @param {string} message */
  function broken(message) {
    const e = new Error(message), waiting = [...pending.values()];
    if (!alive) dead = e;
    pending.clear();
    for (const p of waiting) fail(p, e);
  }
  // a Worker whose files can't be loaded says so without a message
  port.onerror = (e) => broken(e?.message || "the Worker could not be loaded");
  port.onmessageerror = () => broken("the Worker's answer could not be read");
  /** @param {Body} body @param {Transferable[]} [transfer] @returns {Promise<any>} */
  const ask = (body, transfer = []) => new Promise((resolve, reject) => {
    if (dead) { fail({ reject }, dead); return; }
    const id = ++last;
    pending.set(id, { resolve, reject });
    port.postMessage({ id, ...body }, transfer);
  });

  /** @param {number} cycle @param {ArrayBuffer} [into] @returns {Promise<State | null>} */
  const seek = (cycle, into) => ask({ type: "seek", cycle, into }, into ? [into] : []);

  return {
    /**
     * `cycleLimit` ends a program that doesn't end by itself; without it, the machine's own limit does.
     * @param {{config: import("../gpu/config.js").Config, workload: keyof typeof import("./gpu.js").RUNS, params?: object, programs: Record<string, {words: Int32Array, args: string[]}>, cycleLimit?: number}} options
     * @returns {Promise<{config: import("../gpu/config.js").Config, params: any, blocksize: number}>}
     */
    open: (options) => ask({ type: "open", ...options }),
    /**
     * Records the first frame of a workload on another GPU, for a comparison. The one that
     * is open stays as it is.
     * @param {{config: import("../gpu/config.js").Config, workload: keyof typeof import("./gpu.js").RUNS, params?: object, programs: Record<string, {words: Int32Array, args: string[]}>}} options
     * @returns {Promise<{config: import("../gpu/config.js").Config, result: FrameResult & {recording: Recording}} | null>}
     */
    record: (options) => ask({ type: "record", ...options }),
    /**
     * Runs the first frame of a workload beside the one that is open, only to see how long it takes.
     * @param {{config: import("../gpu/config.js").Config, workload: keyof typeof import("./gpu.js").RUNS, params?: object, programs: Record<string, {words: Int32Array, args: string[]}>}} options
     * @returns {Promise<FrameResult | null>}
     */
    measure: (options) => ask({ type: "measure", ...options }).then((a) => a && a.result),
    /** Runs a frame: the next one, or one run before. @param {number} [frame] @returns {Promise<FrameResult | null>} */
    run: (frame) => ask({ type: "run", frame }).then((a) => a && a.result),
    /** Runs a frame again, recording everything. @param {number} frame @returns {Promise<(FrameResult & {recording: Recording}) | null>} */
    freeze: (frame) => ask({ type: "freeze", frame }).then((a) => a && a.result),
    /** The whole machine at a cycle of the frozen frame. */
    seek,
    /** Who hears of every question that gets an error, before the one who asked. @param {(e: Error) => void} hear */
    failed(hear) { onFailure = hear; },
    /** Stops the job under way, and drops those waiting. */
    stop() { port.postMessage({ id: 0, type: "stop" }, []); },
  };
}

/** @typedef {ReturnType<typeof createClient>} Client */

/**
 * Starts the Worker. An import map doesn't reach into a Worker, so after a release the
 * browser could go on giving it its old files from the cache. When the version is not the
 * one of the last visit, the page first asks the server for each of them again, which
 * renews the cache (docs/app-architecture.md, section 5). On other visits it costs nothing.
 * @param {string} version
 * @returns {Promise<Worker>}
 */
export async function startWorker(version) {
  const key = "glass-gpu.worker-version";
  let known = null;
  try { known = localStorage.getItem(key); } catch { /* no storage: renew every time */ }
  if (known !== version) {
    try {
      await Promise.all(WORKER_FILES.map((f) => fetch(new URL(f, import.meta.url), { cache: "no-cache" })));
      localStorage.setItem(key, version);
    } catch { /* offline, or no storage: the cache has what it has */ }
  }
  return watched(new Worker(new URL("./worker.js", import.meta.url), { type: "module" }));
}

/**
 * A browser says when the Worker's own file can't be loaded, but Firefox says nothing if it is one
 * that the Worker imports. So if there is no answer after a while, the page looks for the files
 * itself. If they are all there, a slow computer gets some more time.
 * @template {{addEventListener: Function, dispatchEvent: (e: Event) => any}} W
 * @param {W} worker @param {{patience?: number, look?: (file: string) => Promise<{ok: boolean}>}} [o]
 * @returns {W}
 */
export function watched(worker, { patience = 5000, look = (f) => fetch(new URL(f, import.meta.url)) } = {}) {
  let silent = true;
  for (const type of ["message", "error"]) worker.addEventListener(type, () => { silent = false; }, { once: true });
  const wait = () => new Promise((r) => setTimeout(r, patience));
  (async () => {
    await wait();
    if (!silent) return;
    const there = await Promise.all(WORKER_FILES.map((f) => look(f).then((r) => r.ok, () => false)));
    if (there.every(Boolean)) { await wait(); await wait(); }
    if (silent) worker.dispatchEvent(new Event("error"));
  })();
  return worker;
}
