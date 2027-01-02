// Every lesson is played twice: as a learner would, with the controls of the page, and with
// "Do it for me". No step is done before it is, no guess is given away, no number in a text is
// typed in (design/mvp-plan.md, v0.0.4), and no word is used before it is explained (U34).
import assert from "node:assert/strict";
import { test } from "node:test";
import { floatOf } from "../../js/gpu/bits.js";
import { STATE } from "../../js/gpu/machine.js";
import en from "../../js/l10n/en.js";
import { marked, setLocale, t, written } from "../../js/l10n/l10n.js";
import { GOALS, LADDER, LESSONS, PIXEL, QUICK, SET, START_PARTS, SURE, WANTED, WAVES, WRITES, BLUE, PLAIN, waves } from "../../js/teach/lessons.js";
import { readLog } from "../../js/teach/player.js";
import { disassemble } from "../../js/gpu/asm.js";
import { BUDGET, WORKER, costOf } from "../../js/run/gpu.js";
import { SIZES, START, WEIGHTS, byHand, data, forward, right, trainReference } from "../../js/workloads/mlp.js";
import { KERNELS, SOURCES } from "../kernels.js";
import { frozenOn, stage } from "./scene.js";

const fresh = () => readLog(null);
/** The parts of a step's text. @param {import("../../js/teach/lessons.js").Step} s */
const parts = (s) => (s.kind === "end"
  ? ["title", ...Array.from({ length: s.points ?? 0 }, (_, i) => `point${i}`), ...(s.note ? ["note"] : []), ...(s.next ? ["next"] : [])]
  : s.answers ? ["title", "text", ...s.answers.flatMap((_, q) => ["", "a", "b", "c", "why"].map((p) => `q${q}${p}`))]
  : ["title", "text", "done", ...(s.kind === "guess" ? ["ask", "find", ...Array.from({ length: s.options ?? 0 }, (_, i) => `option${i}`)] : ["task"])]);

/** @typedef {ReturnType<typeof stage>} Stage */
/** The network's answer for the selected pixel. @param {Stage["scene"]} s */
const answerAt = (s) => floatOf(s.view?.held.get("answers")?.word(s.pixel, 0) ?? 0);
/** The instruction that the selected thread's warp runs in this cycle. @param {Stage["scene"]} s */
function running(s) {
  const v = /** @type {import("../../js/ui/frozen.js").Frozen} */ (s.view), th = s.thread(), [i0, i1] = v.trace.issuesIn(s.cycle, s.cycle + 1), { issues } = v.trace.recording;
  for (let i = i0; i < i1; i++) if (th && issues.warp[i] === th.core * s.config.warps + th.warp) return s.code(v.launches[v.trace.launchAt(s.cycle)].kernel, issues.pc[i]);
  return "";
}
/**
 * What a learner does in each step with the controls, one cycle, warp or pixel at a time,
 * and something they may do first that isn't the task.
 * @type {Record<string, {wrong?: (s: Stage["scene"]) => void, right: (s: Stage["scene"]) => void}>}
 */
const LEARNER = {
  "look.freeze": { wrong: (s) => s.go("picture"), right: (s) => s.freeze() },
  "look.pixel": { wrong: (s) => s.selectPixel(1), right: (s) => s.selectPixel(PIXEL - 50) },
  "look.time": { wrong: (s) => s.seek(s.cycle - 10), right: (s) => s.seek(0) },
  "look.race": { wrong: (s) => s.seek(16000), right: (s) => s.seek(16594) },
  "worker.begin": { wrong: (s) => s.seek(s.cycle + 5), right: (s) => { for (let i = 0; i < 6; i++) s.seek(s.cycle + 1); } },
  "worker.finish": { wrong: (s) => s.seek(s.cycle + 1000), right: (s) => s.seek(s.cycle + 200) },
  "worker.whole": { wrong: (s) => s.seek(1400000), right: (s) => s.seek(Infinity) },
  "worker.number": { wrong: (s) => s.selectPixel(WANTED - 1), right: (s) => { while (s.pixel > WANTED + 24) s.selectPixel(s.pixel - 48); while (s.pixel > WANTED) s.selectPixel(s.pixel - 1); while (s.pixel < WANTED) s.selectPixel(s.pixel + 1); } },
  "many.cores": { wrong: (s) => s.seek(365000), right: (s) => s.seek(365717) },
  "many.lanes": { wrong: (s) => s.seek(49000), right: (s) => s.seek(49100) },
  "many.warp": { wrong: (s) => s.seek(s.cycle + 5), right: (s) => { for (let i = 0; i < 6; i++) s.seek(s.cycle + 1); } },
  "many.door": { wrong: (s) => s.selectPixel(s.pixel - 1), right: (s) => s.selectPixel(PIXEL + 1) },
  "wait.ask": { wrong: (s) => s.seek(s.cycle + 3), right: (s) => { for (let i = 0; i < 25; i++) s.seek(s.cycle + 1); } },
  "wait.way": { wrong: (s) => s.seek(s.cycle + 10), right: (s) => s.seek(s.cycle + 20) },
  "wait.turns": {
    // a warp that waits, too; and the own one, when it is its turn again
    wrong: (s) => { const { cycle, pixel } = s, th = /** @type {any} */ (s.thread()); for (let w = 0; w < 4; w++) { const who = s.view?.trace.warpIn(th.core * 4 + w, cycle); if (who && s.view?.trace.statesAt(cycle)[th.core * 4 + w] !== STATE.issued) s.choose(2, who.thread); } s.choose(2, pixel); for (let i = 0; i < 40 && !running(s); i++) s.seek(s.cycle + 1); s.seek(cycle); },
    right: (s) => { const th = /** @type {any} */ (s.thread()); for (let w = 0; w < 4; w++) { const who = s.view?.trace.warpIn(th.core * 4 + w, s.cycle); if (who && s.view?.trace.statesAt(s.cycle)[th.core * 4 + w] === STATE.issued) s.choose(2, who.thread + 5); } },
  },
  "wait.four": { wrong: (s) => s.seek(16000), right: (s) => s.seek(20000) },
  "stages.corners": { wrong: (s) => s.seek(100), right: (s) => s.seek(150) },
  "stages.triangles": { wrong: (s) => s.seek(s.cycle + 100), right: (s) => s.seek(700) },
  "stages.trail": { wrong: (s) => s.choose(1, 1), right: (s) => s.choose(0, 0) },
  "stages.crowd": { wrong: (s) => s.seek(0), right: (s) => { while (s.cycle < 5000 && ![0, 1, 2, 3].every((k) => s.view?.coreState(s.cycle, k) === STATE.issued)) s.seek(s.cycle + 1); } },
  "neuron.hand": { wrong: (s) => s.turn([2, 0, 0]), right: (s) => s.turn([0, -2, 0.2]) },
  "neuron.undecided": { wrong: (s) => s.selectPixel(SURE + 1), right: (s) => { while (s.pixel < 29 * 48 && Math.abs(answerAt(s)) >= 0.1) s.selectPixel(s.pixel + 48); } },
  "neuron.more": { wrong: (s) => s.seek(s.cycle + 1000), right: (s) => s.seek(Infinity) },
  "neuron.sum": { wrong: (s) => s.seek(s.cycle + 1), right: (s) => { for (let i = 0; i < 200 && !/^FMAD/.test(running(s)); i++) s.seek(s.cycle + 1); } },
  "learning.run": { right: (s) => s.run(0) },
  "learning.errors": { wrong: (s) => s.seek(5000), right: (s) => s.seek(9246) },
  "learning.weights": { wrong: (s) => s.seek(s.cycle + 1000), right: (s) => s.seek(Infinity) },
  "learning.batch": { wrong: (s) => s.seek(s.view?.end ?? 0), right: (s) => s.seek(Infinity) },
  "build.channels": { wrong: (s) => s.seek(3883), right: (s) => s.seek(Infinity) },
  // one that is too slow, and one that costs too much
  "build.yours": { wrong: (s) => { s.build(START_PARTS); s.build({ cores: 8, lanes: 32, warps: 8, channels: 32 }); }, right: (s) => s.build({ cores: 2, lanes: 16, warps: 4, channels: 2 }) },
  // red in place of blue; any other blue will do
  "change.read": { wrong: (s) => s.write((x) => x.replace("r11, 40", "r11, 0")), right: (s) => s.write((x) => x.replace("r11, 200", "r11, 90")) },
  // wider waves, and faster ones
  "change.waves": { wrong: (s) => { s.write((x) => x.replace("0.75", "0.3")); s.write((x) => x.replace("-0.25", "-1.0")); }, right: (s) => s.write((x) => x.replace("0.75", "1.5")) },
  // the wrong line taken out, and the mistake still there
  "change.mistake": { wrong: (s) => { s.write((x) => WRITES.wrong(x)); s.write((x) => WRITES.wrong(x).replace(/.*SINE.*\n/, "")); }, right: (s) => s.write((x) => WRITES.wrong(x).replace("SINE", "SIN")) },
  "change.cost": { wrong: (s) => s.write((x) => x), right: (s) => s.write(WRITES.more) },
  "change.yours": { wrong: (s) => s.write((x) => x), right: (s) => s.write((x) => x.replace("-24", "0")) },
};

/** Answers a quiz, whose Next stays shut until the last question. @param {Stage["player"]} player @param {number[]} all */
function answer(player, all) {
  all.forEach((k, q) => {
    assert.ok(!player.done);
    player.ask();
    assert.equal(player.visit.asked ?? 0, q, "a question can’t be left out");
    player.guess(3);
    assert.equal(player.visit.guess, undefined);
    player.guess(k);
    player.guess((k + 1) % 3);
    assert.equal(player.visit.guess, k, "the first answer stays");
  });
  assert.ok(player.done);
}

/** @param {number} l @param {(step: import("../../js/teach/lessons.js").Step, name: string, at: Stage) => void} act */
function play(l, act) {
  const log = fresh(), at = stage(LESSONS, log), lesson = LESSONS[l];
  lesson.steps.forEach((step, i) => {
    const name = `${lesson.id}.${step.id}`;
    at.enter(l, i);
    if (step.kind === "end") { assert.ok(at.player.done, name); return; }
    if (step.answers) { answer(at.player, step.answers); return; }
    at.player.update();
    assert.ok(!at.player.done, `${name} is done before it has begun`);
    act(step, name, at);
    assert.ok(at.player.done, `${name} isn't done`);
    // what it says then has every number, and stays as it was when the learner goes on
    const said = t(`step.${name}.done`, written(at.player.visit.values ?? {}));
    assert.ok(!/[{}]|NaN|undefined/.test(said), `${name}: ${said}`);
    at.scene.seek(5);
    assert.equal(t(`step.${name}.done`, written(at.player.visit.values ?? {})), said);
  });
  assert.equal(at.player.doneIn(l), lesson.steps.length);
  return { log, at };
}

test("every lesson can be done with the controls, and nothing else counts", () => {
  LESSONS.forEach((_, l) => play(l, (step, name, { scene, player }) => {
    const me = LEARNER[name];
    if (step.kind === "guess") {
      // before the guess, not even the task itself counts
      const { cycle, pixel } = scene;
      me.right(scene);
      assert.ok(!player.done, `${name} is done without a guess`);
      Object.assign(scene, { cycle, pixel });
      player.guess(99);
      assert.equal(player.visit.guess, undefined);
      player.guess(0);
      player.update();
      assert.ok(!player.done, `${name} is done by guessing alone`);
    }
    me.wrong?.(scene);
    assert.ok(!player.done, `${name} is done by something else`);
    me.right(scene);
  }));
});

test("every lesson can be done with “Do it for me”, once the guess is made", () => {
  LESSONS.forEach((lesson, l) => {
    const r = play(l, (step, name, { player, scene }) => {
      if (step.kind === "guess") {
        player.solve();
        assert.ok(!player.done, `${name}: “Do it for me” before the guess`);
        player.guess(step.right?.(scene) ?? -1);
      }
      player.solve();
    });
    const asked = lesson.steps.reduce((n, s) => n + (s.kind === "guess" ? 1 : s.answers?.length ?? 0), 0);
    assert.deepEqual(r?.at.player.guesses(l), { all: asked, hit: asked }, "the right answers are counted as right");
  });
});

test("one worker, and what each part of the GPU adds, are what the machine says", () => {
  const on = (/** @type {any} */ changes) => frozenOn({ preset: "standard", changes }).view;
  const worker = frozenOn(WORKER).view, cores = on({ lanes: 1, warps: 1 }), lanes = on({ warps: 1 }), standard = on({});
  assert.deepEqual(LADDER, { worker: worker.end, cores: cores.end, lanes: lanes.end, warps: standard.end });
  // "The same program and the same clock": every thread writes the same color
  for (const v of [worker, cores, lanes]) for (let i = 0; i < 1440; i++) assert.equal(v.pixel(i, v.end), standard.pixel(i, standard.end));
  // "carry it out for several threads at once": eight lanes need an eighth of the instructions,
  // and a few more, where some threads skip what others have to do
  const count = (/** @type {typeof worker} */ v) => v.trace.recording.issues.cycle.length;
  assert.equal(count(worker), count(cores));
  assert.equal(count(lanes), count(standard));
  assert.ok(count(lanes) > count(cores) / 8 && count(lanes) < (count(cores) / 8) * 1.1);
  // "they hardly ever wait for each other": for a memory channel that another core uses
  const { requests: q } = cores.trace.recording;
  assert.ok(q.queued.reduce((n, at, i) => n + (q.accepted[i] - at > 1 ? 1 : 0), 0) < q.queued.length * 0.1);
  // the rounded numbers of lesson 3, multiplied, give the rounded number of the race
  const round2 = (/** @type {number} */ x) => Math.round(x * 100) / 100;
  assert.equal(Math.round(round2(worker.end / cores.end) * round2(cores.end / lanes.end) * round2(lanes.end / standard.end)), Math.round(worker.end / standard.end));
});

test("a GPU of one's own: every goal can be reached with the budget, and none by the one it begins with", () => {
  const cycles = (/** @type {any} */ p) => frozenOn({ preset: "standard", changes: p }).view.end;
  assert.ok(costOf(START_PARTS) <= BUDGET && cycles(START_PARTS) > GOALS[0]);
  const best = { cores: 2, lanes: 16, warps: 4, channels: 2 }, second = { cores: 7, lanes: 4, warps: 4, channels: 2 };
  assert.ok(costOf(best) <= BUDGET && cycles(best) < GOALS[2]);
  assert.ok(costOf(second) <= BUDGET && cycles(second) < GOALS[1] && cycles(second) > GOALS[2]);
});

test("the answers are what the machine says, and only one of them is right", () => {
  const four = frozenOn({ preset: "standard", changes: {} });
  const few = frozenOn({ preset: "big", changes: { channels: 4 } }), many = frozenOn({ preset: "big", changes: {} });
  assert.ok(many.view.end < few.view.end && many.view.end > few.view.end * 0.9);
  assert.equal(four.view.image?.thread(WANTED)?.thread, WANTED, "the thread with the pixel's number makes it");
  assert.equal(four.view.trail("pixels", WANTED).steps.length, 3, "and it is on the cube");
  const tri = four.view.shapes(four.view.end).triangles;
  assert.equal(tri.filter((x) => x.shown).length, tri.length / 2);
});

test("what the texts say about the machine is so", () => {
  const { view } = frozenOn({ preset: "standard", changes: {} });
  // "one core does them all": the triangles
  for (const l of [0, 1]) assert.deepEqual([...new Set(Array.from({ length: view.launches[l].threads }, (_, i) => view.thread(l, i).core))], [0]);
  // "Their threads only wrote that they aren't drawn"
  const back = /** @type {import("../../js/ui/frozen.js").Held} */ (view.held.get("triangles"));
  const stores = view.trace.storesOf(1);
  view.shapes(view.end).triangles.filter((x) => !x.shown).forEach((x) => {
    for (let w = 1; w < 16; w++) assert.ok(!stores.has(back.region.address + x.record * 16 + w));
  });
  // the program begins with the division that the text is about: the number, the width, and two more
  for (const changes of [WORKER.changes, { warps: 1 }]) {
    const g = frozenOn({ preset: "standard", changes }), { issues } = g.view.trace.recording, th = g.view.thread(2, PIXEL), place = th.core * g.config.warps + th.warp, pcs = [];
    assert.equal(th.lane, 0, "the first of its warp");
    for (let i = g.view.trace.issuesIn(th.begun, g.view.end)[0]; pcs.length < 4; i++) if (issues.warp[i] === place) pcs.push(issues.pc[i]);
    assert.deepEqual(pcs.map((pc) => disassemble(KERNELS.raster.words[pc])?.split(/\s+/)[0]), ["GET", "LDC", "REM", "DIV"]);
  }
  // "All that time, this core did nothing"
  const at = stage(LESSONS, fresh()), wait = LESSONS.findIndex((x) => x.id === "wait");
  at.enter(wait, 0);
  const { scene } = at, from = scene.cycle;
  for (let c = from + 1; c < from + 25; c++) assert.notEqual(scene.view?.coreState(c, scene.core()), STATE.issued);
});

test("what the texts say about the network is so", () => {
  const net = LESSONS.findIndex((x) => x.id === "neuron"), learn = LESSONS.findIndex((x) => x.id === "learning");
  const said = (/** @type {number} */ l) => { const all = /** @type {Record<string, any>} */ ({}); play(l, (step, _, { player }) => { if (step.kind === "guess") player.guess(0); player.solve(); all[step.id] = player.visit.values; }); return (/** @type {string} */ id) => all[id]; };
  const a = said(net), b = said(learn), { samples } = data();
  // "once for every line between the neurons"
  const lines = SIZES.slice(1).reduce((sum, n, l) => sum + n * SIZES[l], 0);
  assert.equal(a("sum").sums, lines);
  assert.equal(a("sum").all, lines * 48 * 30);
  // "less than … away from zero", and how much isn't rounded to nothing
  assert.ok(a("undecided").answer > 0 && a("undecided").answer < 0.1);
  // the third knob only moves the border: what turning one of them changes for the hand-set neuron
  assert.ok(right(byHand(SET), samples) >= 54 && right(byHand([1.2, 0.4, 0]), samples) < 45);
  // "Do it for me" leaves a few steps to watch, and then there are enough
  assert.ok(b("run").step > 121 && b("run").step < 200, `after ${b("run").step} steps`);
  // "The first layer still draws only straight lines": each of its neurons is a·x + b·y + c where it isn't 0
  // "nothing went through them at any of the points"
  let w = data().weights;
  for (let i = 0; i < 20; i++) w = trainReference(w, samples, 0.1);
  const through = Array.from({ length: WEIGHTS }, () => false);
  for (const s of samples) {
    const v = forward(w, s);
    let k = 0;
    // a neuron passes an error on only if its value is above 0, and somebody behind it does
    const open = [[], v[1].map((x, i) => x > 0 && v[2].some((y, j) => y > 0 && w[START[1] + j * 9 + 1 + i] !== 0)), v[2].map((x) => x > 0), [true, true]];
    for (let l = 0; l < 3; l++) for (let j = 0; j < SIZES[l + 1]; j++) for (let i = -1; i < SIZES[l]; i++, k++) if (open[l + 1][j] && (i < 0 || v[l][i] !== 0)) through[k] = true;
  }
  const { up, down, still } = b("weights");
  assert.equal(up + down + still, WEIGHTS);
  assert.equal(still, through.filter((x) => !x).length);
  // "hardly more time than from one"
  assert.ok(b("batch").times < 2 && b("batch").times > 1);
});

test("a step's question doesn't hold its answer", () => {
  LESSONS.forEach((lesson, l) => lesson.steps.forEach((step, i) => {
    if (step.kind !== "guess") return;
    const at = stage(LESSONS, fresh());
    at.enter(l, i);
    const name = `step.${lesson.id}.${step.id}`, said = ["title", "text", "ask", "find"].map((p) => t(`${name}.${p}`, written(at.player.facts))).join(" ");
    if (step.other) {
      const { view } = /** @type {NonNullable<Stage["scene"]["other"]>} */ (at.scene.other);
      assert.ok(at.player.secret);
      assert.ok(!said.includes(t("compare.cycles", { n: view.end })), `${name} says how long the right GPU takes`);
      assert.ok(!Object.values(at.player.facts).includes(view.end));
    }
    const answer = t(`${name}.option${step.right?.(at.scene)}`, written(at.player.facts));
    assert.ok(!said.includes(answer), `${name} says “${answer}”`);
  }));
});

test("leaving, going back, and starting over a step or a lesson (U37)", () => {
  const log = fresh(), { player, enter, scene } = stage(LESSONS, log);
  assert.deepEqual(player.resume(), { lesson: 0, step: 0 });
  const at = (/** @type {string} */ name) => { const [l, s] = name.split("."), i = LESSONS.findIndex((x) => x.id === l); return /** @type {[number, number]} */ ([i, LESSONS[i].steps.findIndex((x) => x.id === s)]); };
  const [triangles, crowd, four] = ["stages.triangles", "stages.crowd", "wait.four"].map(at), place = { lesson: four[0], step: four[1] };
  enter(...triangles);
  player.guess(2);
  player.solve();
  assert.equal(player.entry.hit, false);
  assert.ok(player.passed && player.visit.right !== undefined && player.visit.right !== player.visit.guess);
  // another picture: nothing counts until the step starts over
  enter(...crowd);
  scene.view = frozenOn({ preset: "standard", changes: {} }, 7).view;
  assert.ok(player.away);
  scene.seek(9000);
  assert.ok(!player.done);
  assert.ok(!player.passed);
  // going back begins the step anew: it asks again and says nothing of how it ends, but Next stays open
  enter(...triangles);
  assert.ok(!player.done && player.locked && player.passed && player.isDone(...triangles));
  // the first guess is the one that counts
  player.guess(1);
  player.solve();
  assert.ok(player.done && player.visit.right === 1);
  assert.equal(player.entry.hit, false);
  assert.deepEqual(player.guesses(triangles[0]), { all: 1, hit: 0 });
  // a guess without its run is made again
  enter(...four);
  player.guess(1);
  enter(...four);
  assert.ok(player.locked && player.secret);
  player.leave();
  assert.equal(player.step, null);
  assert.deepEqual(player.resume(), place);
  // it survives a visit
  const again = stage(LESSONS, readLog(JSON.stringify(log)));
  assert.deepEqual(again.player.resume(), place);
  assert.ok(again.player.isDone(...triangles));
  // a step can be opened if it was done, or everything before it
  assert.ok(again.player.isOpen(...triangles) && again.player.isOpen(triangles[0], 0) && !again.player.isOpen(...crowd));
  // a lesson that starts over has nothing done, and the others keep what they have
  const other = at("many.cores");
  again.enter(...other);
  again.player.guess(2);
  again.player.solve();
  again.enter(...triangles);
  again.player.restart(triangles[0]);
  assert.ok(!again.player.passed && again.player.doneIn(triangles[0]) === 0 && again.player.guesses(triangles[0]).all === 0);
  assert.ok(again.player.isDone(...other));
  // what can't be read, and what was kept of the lessons before v0.0.6, is a new beginning
  for (const old of ["{broken", JSON.stringify({ entries: { "look.freeze": { done: true } }, last: { lesson: 5, step: 2 } })]) assert.deepEqual([readLog(old).entries, readLog(old).last], [{}, null]);
  // at a lesson's end, the next one that isn't done
  enter(1, LESSONS[1].steps.length - 1);
  assert.deepEqual(player.resume(), { lesson: 0, step: 0 });
});

test("every text of the lessons is there, none is left over, and no number is typed in", () => {
  setLocale("en");
  const needed = new Set(LESSONS.flatMap((x) => x.steps.flatMap((s) => parts(s).map((p) => `step.${x.id}.${s.id}.${p}`))));
  const have = new Set(Object.keys(en).filter((k) => k.startsWith("step.")));
  assert.deepEqual([...needed].filter((k) => !have.has(k)), []);
  assert.deepEqual([...have].filter((k) => !needed.has(k)), []);
  // but those of a program that one reads and writes: they stand in it as they are here
  const code = Object.values(WRITES).map((make) => make(SOURCES.ripples)).join("\n") + SOURCES.ripples, own = new Set(code.match(/-?\d+(\.\d+)?/g));
  for (const k of have) for (const [n] of en[k].matchAll(/-?\d+(\.\d+)?/g)) assert.ok(k.startsWith("step.change.") && own.has(n), `${k} has a number typed in: ${n}`);
  for (const n of LESSONS.map((x) => x.number)) assert.ok(`lesson.${n}` in en);
  // every placeholder is filled
  LESSONS.forEach((x, l) => x.steps.forEach((s, i) => {
    const at = stage(LESSONS, fresh());
    at.enter(l, i);
    for (const p of parts(s)) if (p !== "done") assert.ok(!/[{}]|NaN|undefined/.test(t(`step.${x.id}.${s.id}.${p}`, written(at.player.facts))), `step.${x.id}.${s.id}.${p}`);
  }));
});

/** The words that the lessons explain (U34), as English writes them. */
const WORDS = {
  cycle: "cycles?", thread: "threads?", core: "cores?", lane: "lanes?", warp: "warps?", channel: "(?:memory )?channels?", stage: "stages?",
  neuron: "neurons?", weight: "weights?", network: "(?:neural )?networks?", step: "training steps?", error: "errors?", batch: "batch(?:es)?",
};
/** Words that a student has met elsewhere: they can be pressed once, where they first come up (U72). */
const MET = { pixel: "pixels?", register: "registers?" };

test("one new word in a step at most, none is used before it is explained, and each can be pressed where it first comes up", () => {
  setLocale("en");
  /** @type {Set<string>} */ const known = new Set();
  /** @type {Set<string>} */ const met = new Set();
  const ALL = /** @type {Record<string, string>} */ ({ ...WORDS, ...MET });
  const uses = (/** @type {string} */ s, /** @type {string} */ w) => new RegExp(`\\b(?:${ALL[w]})\\b`, "i").exec(s.replace(/\{\w+\}/g, (x) => "#".repeat(x.length)));
  for (const lesson of LESSONS) {
    for (const step of lesson.steps) {
      const name = `step.${lesson.id}.${step.id}`, all = parts(step).map((p) => en[`${name}.${p}`]).join("\n");
      if (step.word) {
        assert.ok(step.word in WORDS && !known.has(step.word), `${name} explains “${step.word}”`);
        assert.ok(`word.${step.word}.text` in en, `${step.word} has a meaning`);
        known.add(step.word);
      }
      for (const w of Object.keys(WORDS)) if (!known.has(w)) assert.ok(!uses(marked(all), w), `${name} uses “${w}” before it is explained`);
      // as it is read: what is pressed can't hold a word to press, and a title is no place for one
      const order = step.kind === "end" ? parts(step).slice(1) : step.answers ? parts(step).filter((p) => p !== "title" && !/^q\d[abc]$/.test(p)) : ["text", "ask", "task", "find", "done"];
      const read = order.map((p) => en[`${name}.${p}`] ?? "").join("\n"), marks = [...read.matchAll(/\[([^\]]+)\]\((\w+)\)/g)];
      assert.equal([...all.matchAll(/\]\(\w+\)/g)].length, marks.length, `${name} marks a word in its title or an answer`);
      assert.equal(new Set(marks.map((m) => m[2])).size, marks.length, `${name} marks a word twice`);
      for (const [, , w] of marks) assert.ok(known.has(w) || (w in MET && !met.has(w)), `${name}: (${w})`);
      for (const w of [...known, ...Object.keys(MET).filter((x) => !met.has(x))]) {
        const first = uses(marked(read), w), mark = marks.find((m) => m[2] === w);
        assert.equal(!!first, !!mark, `${name}: “${w}” ${first ? "isn't marked" : "is marked for nothing"}`);
        if (first && mark) { assert.equal(uses(read, w)?.index, mark.index + 1, `${name}: the first “${w}” is the one that is marked`); if (w in MET) met.add(w); }
      }
    }
  }
  assert.deepEqual([...known].sort(), Object.keys(WORDS).sort());
  assert.equal(met.size, Object.keys(MET).length);
});

test("the questions ask for what was shown, and their answers are what the machine says (U72)", () => {
  setLocale("en");
  const quizzes = LESSONS.flatMap((x, l) => x.steps.flatMap((s, i) => (s.answers ? [{ x, l, s, i, name: `step.${x.id}.${s.id}` }] : [])));
  assert.deepEqual(quizzes.map(({ x }) => x.id), ["many", "wait", "neuron", "learning"]);
  for (const { x, s, i, name } of quizzes) {
    assert.ok(s.answers && s.answers.length > 1 && s.answers.length < 4 && new Set(s.answers).size === s.answers.length, `${name}: not always the same place`);
    assert.equal(i, x.steps.length - 2, "after all that they ask about");
  }
  const facts = (/** @type {string} */ id) => { const q = quizzes.find(({ x }) => x.id === id), at = stage(LESSONS, fresh()); assert.ok(q); at.enter(q.l, q.i); return { at, facts: /** @type {Record<string, any>} */ (at.player.facts) }; };
  const many = facts("many");
  assert.equal(many.facts.needed, new Set(Array.from({ length: 1440 }, (_, i) => { const th = many.at.scene.view?.thread(2, i); return `${th?.core} ${th?.begun} ${th?.warp}`; })).size, "so many warps are there");
  // some threads of a warp do skip a triangle while the others look at it: then some lanes wait
  const { recording: r } = /** @type {any} */ (many.at.scene.view).trace;
  assert.ok(r.issues.mask.some((/** @type {number} */ m) => m !== 255 && m !== 0));
  // a core has nothing to run only when each of its warps waits for something
  const { view, config } = frozenOn({ preset: "standard", changes: {} });
  for (let c = view.launches[2].start; c < view.end; c++) {
    const states = view.trace.statesAt(c);
    for (let k = 0; k < config.cores; k++) { const mine = [...states.subarray(k * config.warps, (k + 1) * config.warps)]; assert.ok(mine.includes(STATE.issued) || !mine.includes(STATE.ready), `cycle ${c}`); }
  }
  // a memory that answers at once
  const quick = (/** @type {number} */ warps) => frozenOn({ preset: "standard", changes: { latency: 1, warps } }).view.end;
  assert.deepEqual(QUICK, { warp: quick(1), warps: quick(4) });
  const wait = facts("wait").facts;
  assert.ok(wait.less < wait.now * 0.75);
  // without a weight for x, the border has the same height everywhere
  const level = byHand([0, -2, 0.2]), row = (/** @type {number} */ y) => new Set([-1, -0.5, 0, 0.5, 1].map((x) => { const out = forward(level, /** @type {any} */ ([x, y])).at(-1) ?? []; return out[1] > out[0]; }));
  for (const y of [-1, -0.5, 0, 0.5, 1]) assert.equal(row(y).size, 1);
});

test("the timeline's line begins where one can see it, with more than half of the picture done", () => {
  const time = LESSONS[0].steps.findIndex((s) => s.id === "time");
  for (const frame of [0, 7, 90, 200]) {
    const at = stage(LESSONS, fresh());
    at.enter(0, time);
    const { view } = frozenOn({ preset: "standard", changes: {} }, frame), cycle = LESSONS[0].steps[time].at?.({ ...at.scene, view }) ?? 0;
    assert.ok(cycle < view.end * 0.9 && view.done(cycle) > 720, `frame ${frame}`);
  }
});

test("what the lesson on changing a program says of Ripples is so", () => {
  setLocale("en");
  const at = stage(LESSONS, fresh()), l = LESSONS.findIndex((x) => x.id === "change"), before = () => { at.enter(l, 4); return /** @type {{original: string, runs: string, cost?: {is: number, was: number}}} */ (at.scene.program); };
  const { original } = before();
  assert.ok(at.scene.output?.every((c) => (c & 255) === BLUE));
  assert.equal(waves(at.scene), WAVES);
  // each of its changes is one, and does what its text says
  for (const [name, make] of Object.entries(WRITES)) assert.notEqual(make(original), original, name);
  assert.equal(WRITES.wrong(original).split("\n").filter((s, i) => s !== original.split("\n")[i]).length, 2, "something to see, and a mistake");
  const cost = (/** @type {(x: string) => string} */ make) => { before(); at.scene.write(make); const c = at.scene.program?.cost; return c ? [c.was, c.is - c.was] : []; };
  assert.equal(cost(WRITES.fast)[0], PLAIN);
  assert.equal(cost(WRITES.close)[1], 0, "another number costs nothing");
  const [, more] = cost(WRITES.more);
  assert.ok(more > 0 && more < 1440 / 5, `${more}`);
  // "one more line can even be free"
  assert.equal(cost((x) => x.replace("        SIN   r8, r8\n", "        SIN   r8, r8\n        ADD   r20, r20, r0\n"))[1], 0);
  // the numbers and remarks that the texts name are there, once
  for (const s of ["200 ", "; blue", "0.75", "how close together", "-0.25", "-24", "-15", "; red"]) assert.equal(original.split(s).length, 2, s);
  at.scene.write(WRITES.back);
});

test("steps are short, a guess comes early, and each lesson leads to the next", () => {
  setLocale("en");
  LESSONS.forEach((lesson, l) => {
    const at = stage(LESSONS, fresh()), last = lesson.steps.length - 1;
    lesson.steps.forEach((step, i) => {
      at.enter(l, i);
      if (step.kind === "end") return;
      const words = marked(t(`step.${lesson.id}.${step.id}.text`, written(at.player.facts))).split(/\s+/).length;
      assert.ok(words <= 50, `step.${lesson.id}.${step.id}: ${words} words before the task`);
    });
    // lesson 0 first shows the controls, in three short steps
    if (l) assert.ok(lesson.steps.findIndex((s) => s.kind === "guess" || s.tools) < lesson.steps.length / 2, `${lesson.id} begins with too much to watch`);
    assert.equal(!!lesson.steps[last].next, l < LESSONS.length - 1);
    assert.equal(lesson.number, l);
  });
});
