// A scene without a page: what js/ui/page.js gives the lessons, made of a session and its
// recordings alone, so that tests can play every lesson. Time runs only while `play` does.
import { finish, openSession } from "../../js/run/session.js";
import { frozenFrame } from "../../js/ui/frozen.js";
import { disassemble } from "../../js/gpu/asm.js";
import { BUDGET, RUNS, builtOf, configOf, costOf, searchOf } from "../../js/run/gpu.js";
import { PIXEL } from "../../js/teach/lessons.js";
import { createPlayer } from "../../js/teach/player.js";
import { learned, stepsBefore } from "../../js/workloads/mlp.js";
import { t } from "../../js/l10n/l10n.js";
import { check, textOf } from "../../js/ui/source.js";
import { KERNELS, SOURCES, program as made } from "../kernels.js";

/** @typedef {import("../../js/teach/lessons.js").Scene} Scene */
/** @typedef {import("../../js/teach/lessons.js").Choice} Choice */

/** @type {Map<string, {view: import("../../js/ui/frozen.js").Frozen, config: import("../../js/gpu/config.js").Config}>} */
const frozen = new Map();
/** What runs, as the page runs it. @param {Choice} choice @param {object} [params] */
const open = (choice, params, /** @type {Record<string, import("../../js/gpu/asm.js").Program>} */ programs = KERNELS) => { const { workload, params: own } = RUNS[choice.runs ?? "cube"]; return { workload, s: openSession({ config: configOf(choice), workload: /** @type {any} */ (workload), params: { ...own, ...params }, programs }) }; };

/** The cube or the network frozen on a GPU, as the page does it. @param {Choice} choice @param {number} [frame] @param {object} [params] */
export function frozenOn(choice, frame = 0, params = {}) {
  const key = `${searchOf("", choice)} ${frame} ${JSON.stringify(params)}`, had = frozen.get(key);
  if (had) return had;
  const { workload, s } = open(choice, params);
  for (let i = 0; i <= frame; i++) finish(s.run());
  const made = { view: frozenFrame(s.config, finish(s.freeze(frame)), workload, /** @type {object} */ (s.params)), config: s.config };
  frozen.set(key, made);
  return made;
}

const STANDARD = /** @type {Choice} */ ({ preset: "standard", changes: {} });

/** A program with one kernel, as the learner gets it. @param {string} name */
const textFor = (name) => textOf(SOURCES[name], (n) => t(`plain.${name}.${n}`));
/** Its first picture, and the cycles that it took. @param {"ripples"} runs @param {string} text */
function drawn(runs, text) {
  const { s } = open({ ...STANDARD, runs }, {}, { picture: made(text) }), { output, cycles, failure } = finish(s.run());
  return { output: failure ? null : output, cycles };
}

/** @param {import("../../js/teach/lessons.js").Lesson[]} lessons @param {import("../../js/teach/player.js").Log} log */
export function stage(lessons, log) {
  let speed = 3000, opened = "";
  /** @type {Scene} */
  const scene = {
    level: "laptop", live: true, cycle: 0, pixel: PIXEL, pick: null, view: null, other: null, learned: null, hand: null, config: configOf(STANDARD), program: null, output: null,
    code: (kernel, pc) => disassemble(KERNELS[kernel].words[pc]) ?? "",
    run(trained) {
      if (player.locked) return; // the page holds the GPU until the guess is made
      const { s } = open({ ...STANDARD, runs: "mlp" }, { trained }), p = /** @type {any} */ (s.params);
      for (let n = 0; n < p.steps && !player.done; n++) { const { watched } = finish(s.run()); if (watched) scene.learned = { step: stepsBefore(n, p) + 1, ...learned(watched.after) }; player.update(); }
    },
    write(make) {
      if (!scene.program || player.locked) return; // Run waits for the guess
      const { original } = scene.program, text = make(original);
      // with a mistake in it, or if it is what runs already, there is no Run
      if (check(text, "picture", KERNELS.ripples.args).errors.length || text === scene.program.runs) return;
      const now = drawn("ripples", text);
      scene.program = { original, runs: text, ...(text !== original && { cost: { is: now.cycles, was: drawn("ripples", original).cycles } }) };
      scene.output = now.output;
      player.update();
    },
    turn(hand) {
      const { s } = open({ ...STANDARD, runs: "mlp" }, { ...player.step?.params, hand }), { watched } = finish(s.run());
      scene.hand = hand;
      if (watched) scene.learned = { step: 0, ...learned(watched.after) };
      player.update();
    },
    build(parts) {
      if (costOf(parts) > BUDGET) return;
      scene.other = frozenOn(builtOf(parts));
      scene.cycle = 0;
      scene.play();
    },
    thread: () => (scene.view ? (scene.pick ? scene.view.thread(scene.pick.launch, scene.pick.thread) : scene.view.image?.thread(scene.pixel) ?? null) : null),
    core: () => scene.thread()?.core ?? 0,
    go(level) { scene.level = level; player.update(); },
    freeze() { const f = frozenOn(STANDARD, 7); scene.live = false; scene.view = f.view; scene.config = f.config; scene.cycle = f.view.end - 1; player.update(); },
    seek(c) { scene.cycle = Math.max(0, Math.min(end() - 1, Math.round(c))); player.update(); },
    play() { while (scene.cycle < end() - 1 && !player.done) scene.seek(scene.cycle + Math.max(1, Math.round(speed / 60))); },
    selectPixel(i) {
      scene.pixel = i; scene.pick = null;
      const at = scene.view?.image?.appears[i] ?? -1;
      if (at > scene.cycle) scene.cycle = at;
      player.update();
    },
    choose(launch, thread, jump = true) {
      const r = scene.view?.recordOf(launch, thread);
      if (r?.held.region.kind === "map") scene.pixel = r.record;
      if (r && r.held === scene.view?.image) { scene.pixel = r.record; scene.pick = null; const at = r.held.appears[r.record]; if (jump && at > scene.cycle) scene.cycle = at; } else scene.pick = { launch, thread };
      player.update();
    },
    pickCore(k) { const th = scene.view?.nearestOn(k, scene.cycle); if (th) scene.choose(th.launch, th.thread); },
  };
  const end = () => Math.max(scene.view?.end ?? 0, scene.other?.view.end ?? 0);
  const player = createPlayer(lessons, scene, log);

  /** Opens a step, and brings the machine to where it begins. @param {number} lesson @param {number} n */
  function enter(lesson, n) {
    player.open(lesson, n);
    const { runs } = lessons[lesson], step = lessons[lesson].steps[n], gpu = { ...(step.gpu ?? STANDARD), ...(runs && { runs }) }, params = step.params ?? {}, key = JSON.stringify([gpu, params]);
    scene.pick = null;
    scene.learned = null; scene.program = null; scene.output = null;
    if (step.tools === "program") { const original = textFor("ripples"); Object.assign(scene, { program: { original, runs: original }, output: drawn("ripples", original).output }); }
    if (step.live) Object.assign(scene, { live: true, view: null, other: null, level: step.level });
    else {
      if (!(step.keep && scene.view && !scene.other && key === opened)) Object.assign(scene, frozenOn(gpu, 0, params));
      scene.other = step.other ? frozenOn({ ...step.other, ...(runs && { runs }) }, 0, step.otherParams ?? params) : null;
      scene.live = false;
      scene.level = step.level;
      if (step.pixel !== undefined || !step.keep) scene.pixel = step.pixel ?? PIXEL;
      if (step.pick) scene.pick = step.pick(scene);
      scene.cycle = step.at?.(scene) ?? end() - 1;
    }
    opened = key;
    if (step.speed) speed = step.speed;
    player.begin();
  }
  return { scene, player, enter };
}
