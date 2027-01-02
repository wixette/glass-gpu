// The GPU runs, is frozen, and is opened again with something else. While it runs, the page asks
// the Worker for one frame at a time; freezing runs the frame on the screen again, recording everything.
import { machineState } from "../../gpu/machine.js";
import { t } from "../../l10n/l10n.js";
import { RUNS, searchOf } from "../../run/gpu.js";
import { learned, stepsBefore } from "../../workloads/mlp.js";
import { frozenFrame, givenPoints } from "../frozen.js";
import { $, STILL, sleep } from "./dom.js";
import { PACE, keyOf } from "./state.js";

/** @typedef {import("./state.js").Page} Page */
/** @typedef {import("../../run/session.js").FrameResult} FrameResult */

/**
 * @param {Page} page
 * @returns {Pick<Page, "freeze" | "fetchMachine" | "openOn" | "fullSpeed" | "set" | "turn" | "toWork" | "change" | "from" | "shown">}
 */
export function runPart(page) {
  const { S, client, timings, reopen } = page;

  /** A frame is on the screen. @param {FrameResult} r */
  function shown(r) {
    S.shown = r;
    if (page.opened.changed && r.frame === 0 && !r.failure) page.took.is = r.cycles;
    S.trouble = "";
    S.learned = null;
    if (page.choice.runs !== "mlp" || !r.watched) return;
    const p = /** @type {import("../../workloads/mlp.js").MlpParams} */ (/** @type {any} */ (page.params)), before = stepsBefore(r.frame, p);
    S.learned = { step: before + (p.train ? 1 : 0), ...learned(r.watched.after) };
    if (page.curve.length !== p.steps + 1) page.curve = new Float64Array(p.steps + 1).fill(NaN);
    if (Number.isNaN(page.curve[before])) page.curve[before] = learned(r.watched.before).error;
    page.curve[S.learned.step] = S.learned.error;
  }

  // The simulator itself can fail, for want of memory for example. Then what was under way ends here:
  // the controls are free, the status line says what happened, and Full speed tries again.
  client.failed((e) => {
    S.trouble = e.message; S.freezing = false; S.playing = false; S.trying = false;
    if (!S.view) S.live = false;
    page.draw();
  });

  let turning = false;
  async function turn() {
    if (turning) return;
    turning = true;
    let first = true, failed = false;
    try {
      while (S.live && !page.setting) {
        // a guess about what the GPU will do comes before it goes on; a guess about a change to the
        // program doesn't: it is made while looking at what the program draws now (E23)
        if (!first && page.player.step?.live && page.player.locked && page.player.step.tools !== "program") { await sleep(PACE); continue; }
        first = false;
        const began = performance.now();
        const r = await client.run();
        if (!r || !S.live || page.setting) break;
        shown(r);
        timings.pictures.push(performance.now());
        if (timings.pictures.length > 40) timings.pictures.shift();
        page.draw();
        // there is no next picture: the page shows this one, in the cycle in which it went wrong (U71)
        if (r.failure) { failed = true; break; }
        const rest = PACE - (performance.now() - began);
        if (rest > 0) await sleep(rest);
      }
    } finally { turning = false; }
    if (failed && S.live) freeze();
  }

  /** @param {number[]} hand */
  function set(hand) {
    S.hand = page.wanted = hand;
    if (page.setting || page.opening || page.player.step?.tools !== "neuron") return;
    page.setting = (async () => {
      try {
        while (page.wanted) {
          const p = { ...page.player.step?.params, hand: page.wanted };
          page.wanted = null;
          client.stop();
          const now = await reopen(page.choice, p), r = await client.run();
          page.config = now.config; page.params = now.params;
          page.opened = { key: keyOf(page.choice, p), free: false, base: 0 };
          S.live = true; S.playing = false; S.view = null; S.pick = null; S.machine = null; S.note = false;
          if (S.level === "chip" || S.level === "core") S.level = "picture";
          if (r) shown(r);
          page.draw();
        }
      } finally { page.setting = null; }
      turn();
    })();
  }

  /** Freezes the picture on the screen, or a frame that is named. @param {() => void} [then] @param {number} [frame] */
  async function freeze(then, frame = S.shown?.frame) {
    if (frame === undefined || S.freezing) return;
    if (page.setting) { await page.setting; frame = S.shown?.frame ?? 0; }
    S.live = false; S.playing = false; S.freezing = true;
    // what the core shows is of the picture before, even in the same cycle
    S.machine = null;
    client.stop();
    page.draw();
    const began = performance.now();
    const result = await client.freeze(frame);
    S.freezing = false;
    if (!result) return;
    shown(result);
    S.view = frozenFrame(page.config, result, page.workload, page.params, page.opened.changed);
    timings.freeze.push(performance.now() - began);
    S.cycle = S.view.end - 1; S.fresh = true;
    const { failure } = S.view;
    if (failure && failure.thread >= 0) S.pick = { launch: S.view.launches.length - 1, thread: failure.thread };
    if (S.level === "chip" || S.level === "core") toWork();
    then?.();
    page.draw();
  }

  /**
   * In the last cycle the picture is done and the chip is empty. So who goes in there right after
   * freezing comes to where the selected thread is at work; a moment the learner chose stays (U4).
   */
  function toWork() {
    const v = S.view, th = page.selected();
    if (!v || !th || v.failure || S.other || !S.fresh || S.cycle !== v.end - 1) return false;
    S.cycle = v.workOf(th);
    // one that was over before the recording begins isn't there: another one of its core is
    const now = v.isEarly(th) ? v.threadIn(th.core, S.cycle) : null;
    if (now) page.choose(now.launch, now.thread, false);
    return true;
  }

  function fullSpeed() {
    S.live = true; S.playing = false; S.view = null; S.pick = null; S.note = false; S.machine = null; S.other = null;
    if (S.level === "chip" || S.level === "core") S.level = "laptop";
    page.draw();
    turn();
  }

  // ---- the machine, for the core view: two copies, as the cycle begins and as it ends
  let fetching = false;
  async function fetchMachine() {
    if (fetching || S.level !== "core" || !S.view || S.machine?.cycle === S.cycle) return;
    fetching = true;
    const { cycle, view } = S, spare = S.machine && S.machine.cycle !== cycle ? S.machine.buffers : [];
    try {
      const a = await client.seek(cycle, spare[0]), b = a && await client.seek(cycle + 1, spare[1]);
      if (a && b && view && S.view === view) S.machine = { cycle, before: machineState(page.config, a.copy), after: machineState(page.config, b.copy), buffers: [a.copy, b.copy] };
      if (a && b && S.trouble) { S.trouble = ""; page.draw(); }
    } finally { fetching = false; }
    if (S.level === "core" && S.view && S.machine?.cycle !== S.cycle) fetchMachine();
    else page.drawView();
  }

  /** Is it the program that runs already, on whatever GPU? @param {import("../../run/gpu.js").Choice} c */
  const sameProgram = (c) => c.runs === page.choice.runs && c.mine === page.choice.mine;

  /** What the page shows by itself, but beginning with a later picture: what differs, and what it is then opened as. @param {number} n */
  function from(n) {
    const { workload: own, params: its } = RUNS[page.chosen.runs ?? "cube"], /** @type {import("../frozen.js").Described} */ w = own;
    return { p: n && w.from ? w.from(n, { ...w.defaults, ...its }) : {}, as: { key: `${keyOf(page.chosen)}${n ? ` from ${n}` : ""}`, free: true, base: n } };
  }

  /**
   * Opens the same picture on another GPU, or something else to run. If it is the same
   * picture and it was frozen, it is frozen again at the same cycle, or the new end if that
   * comes first, so the two can be compared by eye.
   * `again` runs changed programs (U76): the same picture, whole. The network learns from the
   * beginning, since its picture depends on every step before.
   * @param {import("../../run/gpu.js").Choice} next @param {boolean} [again]
   */
  async function change(next, again = false) {
    if (S.freezing || page.opening) return;
    const same = sameProgram(next), frozen = !S.live, frame = S.shown?.frame ?? 0, { cycle, fresh } = S;
    const on = again && page.workload.watch ? from(0) : page.opened.free ? from(page.opened.base + frame) : { p: page.workload.from ? page.workload.from(frame, page.params) : {}, as: { ...page.opened, key: `${page.opened.key} from ${frame}` } };
    await openOn(next, same ? on.p : {}, same ? on.as : undefined);
    if (!same && (S.level === "chip" || S.level === "core")) S.level = "laptop";
    const r = await client.run();
    S.freezing = false;
    if (r) shown(r);
    if (frozen && same) await freeze(() => { if (S.view && !again) { S.cycle = Math.max(S.view.first, Math.min(cycle, S.view.end - 1)); S.fresh = fresh; } });
    else if (STILL.matches) await freeze();
    else { S.live = true; turn(); }
  }

  /** Stops everything, and opens something to run on a GPU. Its first frame comes next: until then, `freezing` keeps the controls still. @param {import("../../run/gpu.js").Choice} next @param {object} [p]  what differs from how it runs on the page @param {Page["opened"]} [as] */
  async function openOn(next, p = {}, as) {
    page.wanted = null;
    await page.setting;
    page.keepMine();
    S.live = false; S.playing = false; S.view = null; S.machine = null; S.pick = null; S.other = null; S.mark = null; S.freezing = true; S.note = false;
    client.stop();
    $("status").textContent = t("status.changing");
    // the kernels that the learner has changed, if it is a program of their own: a lesson's choice never is
    const changed = page.useOwn(next), { was, limit } = changed.length ? await page.limitOf(next, p) : { was: 0, limit: undefined };
    page.took = { frame: 0, is: 0, was };
    const now = await reopen(next, p, limit);
    // the picture and the network of what ran before are over
    S.learned = null;
    if (!sameProgram(next)) S.shown = null;
    page.config = now.config; page.params = now.params; page.choice = next;
    page.workload = RUNS[page.choice.runs ?? "cube"].workload;
    page.opened = { ...(as ?? { key: keyOf(next, p), free: !Object.keys(p).length, base: 0 }), ...(changed.length && { changed }) };
    page.given = givenPoints(page.workload, page.params);
    // the address names the reader's own choice, never a lesson's (U67)
    if (!page.player.step) {
      page.chosen = next;
      page.query = searchOf(location.search, next);
      history.replaceState(history.state, "", page.query);
    }
    page.texts();
  }

  return { freeze, fetchMachine, openOn, fullSpeed, set, turn, toWork, change, from, shown };
}
