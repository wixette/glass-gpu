// The Worker's end of the line to the page (docs/app-architecture.md, section 5). The engine
// runs only here. The page asks, and every answer names its question.
//
// It does one job at a time, in the order asked. Long jobs run in slices, and after about
// 50 ms let the Worker look at its messages, so a stop can always come through.
import { openSession } from "./session.js";
import { cube } from "../workloads/cube.js";
import { mlp } from "../workloads/mlp.js";
import { picture } from "../workloads/picture.js";

/** @typedef {import("./session.js").FrameResult} FrameResult */
/** @typedef {import("../gpu/trace.js").Recording} Recording */

/**
 * What the page can ask.
 * @typedef {{id: number, type: "open", config: import("../gpu/config.js").Config, workload: keyof typeof WORKLOADS, params?: object, programs: Record<string, {words: Int32Array, args: string[]}>, cycleLimit?: number}
 *   | {id: number, type: "run", frame?: number}
 *   | {id: number, type: "freeze", frame: number}
 *   | {id: number, type: "seek", cycle: number, into?: ArrayBuffer}
 *   | {id: number, type: "record", config: import("../gpu/config.js").Config, workload: keyof typeof WORKLOADS, params?: object, programs: Record<string, {words: Int32Array, args: string[]}>}
 *   | {id: number, type: "measure", config: import("../gpu/config.js").Config, workload: keyof typeof WORKLOADS, params?: object, programs: Record<string, {words: Int32Array, args: string[]}>}
 *   | {id: number, type: "stop"}} Request
 */

/**
 * What the Worker answers. A job that was stopped answers `stopped`.
 * @typedef {{id: number, type: "ready", config: import("../gpu/config.js").Config, params: object, blocksize: number}
 *   | {id: number, type: "frame", result: FrameResult}
 *   | {id: number, type: "frozen", result: FrameResult & {recording: Recording}}
 *   | {id: number, type: "recorded", config: import("../gpu/config.js").Config, result: FrameResult & {recording: Recording}}
 *   | {id: number, type: "state", cycle: number, kernel: string, start: number, copy: ArrayBuffer}
 *   | {id: number, type: "stopped"}
 *   | {id: number, type: "error", message: string}} Answer
 */

const WORKLOADS = { cube, mlp, picture };

/** How long a job runs before the Worker looks at its messages, in ms. */
const TURN = 50;

/** Every buffer under a recording's typed arrays, to be handed over without copying. @param {Recording} r */
const buffersOf = (r) => [r.issues, r.requests, r.accesses, r.blocks, r.early].flatMap((t) => Object.values(t).map((a) => a.buffer)).concat([r.order.buffer, r.states.buffer, r.queues.buffer]);

/**
 * @param {(answer: Answer, transfer?: Transferable[]) => void} post
 * @param {{later?: (go: () => void) => void}} [options]  how to give messages a chance; for tests
 */
export function createServer(post, { later = (go) => setTimeout(go, 0) } = {}) {
  /** @type {ReturnType<typeof openSession> | null} */ let session = null;
  /** @type {Request[]} */ const waiting = [];
  /** @type {{id: number, work: Generator<void, any>, done: (value: any) => void} | null} */ let job = null;
  let busy = false;

  /** @param {Request} m @returns {{work: Generator<void, any>, done: (value: any) => void} | null} */
  function start(m) {
    if (m.type === "open") {
      const workload = WORKLOADS[m.workload];
      if (!workload) throw new Error(`no workload ${m.workload}`);
      session = openSession({ config: m.config, workload: /** @type {any} */ (workload), params: m.params, programs: m.programs, cycleLimit: m.cycleLimit });
      post({ id: m.id, type: "ready", config: session.config, params: /** @type {object} */ (session.params), blocksize: session.blocksize });
      return null;
    }
    if (m.type === "record") {
      // another GPU, only for its first frame: the one that is open stays as it is
      const other = openSession({ config: m.config, workload: /** @type {any} */ (WORKLOADS[m.workload]), params: m.params, programs: m.programs });
      return { work: other.freeze(0), done: (result) => post({ id: m.id, type: "recorded", config: other.config, result }, buffersOf(result.recording)) };
    }
    if (m.type === "measure") {
      // how long the first frame takes, beside the one that is open
      const other = openSession({ config: m.config, workload: /** @type {any} */ (WORKLOADS[m.workload]), params: m.params, programs: m.programs });
      return { work: other.run(), done: (result) => post({ id: m.id, type: "frame", result }) };
    }
    if (!session) throw new Error("nothing is open");
    if (m.type === "run") return { work: session.run(m.frame), done: (result) => post({ id: m.id, type: "frame", result }) };
    if (m.type === "freeze") return { work: session.freeze(m.frame), done: (result) => post({ id: m.id, type: "frozen", result }, buffersOf(result.recording)) };
    if (m.type === "seek") return { work: session.seek(m.cycle, m.into), done: (s) => post({ id: m.id, type: "state", ...s }, [s.copy]) };
    throw new Error(`can't ${/** @type {any} */ (m).type}`);
  }

  function pump() {
    busy = false;
    const until = performance.now() + TURN;
    while (performance.now() < until) {
      if (!job) {
        const m = waiting.shift();
        if (!m) return;
        try {
          const next = start(m);
          if (next) job = { id: m.id, ...next };
        } catch (e) {
          post({ id: m.id, type: "error", message: e instanceof Error ? e.message : String(e) });
        }
        continue;
      }
      const current = job;
      try {
        const { done, value } = current.work.next();
        if (done) { job = null; current.done(value); }
      } catch (e) {
        post({ id: current.id, type: "error", message: e instanceof Error ? e.message : String(e) });
        job = null;
      }
    }
    busy = true;
    later(pump);
  }

  return {
    /** @param {Request} m */
    receive(m) {
      if (m.type === "stop") {
        // the job ends where it is; the session finds its way from there next time
        if (job) { post({ id: job.id, type: "stopped" }); job = null; }
        for (const w of waiting.splice(0)) post({ id: w.id, type: "stopped" });
        return;
      }
      waiting.push(m);
      if (!busy) { busy = true; later(pump); }
    },
  };
}

// In a Worker, the server listens to the page.
if (typeof self !== "undefined" && typeof window === "undefined" && "postMessage" in self) {
  const scope = /** @type {any} */ (self);
  const server = createServer((answer, transfer = []) => scope.postMessage(answer, transfer));
  scope.onmessage = (/** @type {MessageEvent<Request>} */ e) => server.receive(e.data);
}
