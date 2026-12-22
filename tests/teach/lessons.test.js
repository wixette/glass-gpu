// Every lesson is played twice: as a learner would, with the controls of the page, and with
// "Show me". No step is done before it is, no guess is given away, and no number in a text
// is typed in (design/mvp-plan.md, v0.0.4).
import assert from "node:assert/strict";
import { test } from "node:test";
import { STATE } from "../../js/gpu/machine.js";
import en from "../../js/l10n/en.js";
import { setLocale, t, written } from "../../js/l10n/l10n.js";
import { LATER, LESSONS, PIXEL, WANTED } from "../../js/teach/lessons.js";
import { readLog } from "../../js/teach/player.js";
import { frozenOn, stage } from "./scene.js";

const fresh = () => readLog(null);
/** The parts of a step's text. @param {import("../../js/teach/lessons.js").Step} s */
const parts = (s) => (s.kind === "end"
  ? ["title", ...Array.from({ length: s.points ?? 0 }, (_, i) => `point${i}`), ...(s.note ? ["note"] : [])]
  : ["title", "text", "done", ...(s.kind === "guess" ? ["ask", "find", ...Array.from({ length: s.options ?? 0 }, (_, i) => `option${i}`)] : ["task"])]);

/** @typedef {ReturnType<typeof stage>} Stage */
/**
 * What a learner does in each step with the controls, one cycle, warp or pixel at a time,
 * and something they may do first that isn't the task.
 * @type {Record<string, {wrong?: (s: Stage["scene"]) => void, right: (s: Stage["scene"]) => void}>}
 */
const LEARNER = {
  "look.freeze": { wrong: (s) => s.go("picture"), right: (s) => s.freeze() },
  "look.pixel": { wrong: (s) => s.selectPixel(1), right: (s) => s.selectPixel(PIXEL - 50) },
  "look.time": { wrong: (s) => s.seek(s.cycle - 10), right: (s) => s.seek(0) },
  "look.chip": { wrong: (s) => s.go("laptop"), right: (s) => s.go("chip") },
  "pixels.play": { wrong: (s) => s.seek(s.cycle + 100), right: (s) => { for (let i = 0; i < 400; i++) s.seek(s.cycle + 10); } },
  "pixels.number": { wrong: (s) => s.selectPixel(WANTED - 1), right: (s) => { while (s.pixel > WANTED + 24) s.selectPixel(s.pixel - 48); while (s.pixel > WANTED) s.selectPixel(s.pixel - 1); while (s.pixel < WANTED) s.selectPixel(s.pixel + 1); } },
  "pixels.core": { wrong: (s) => s.selectPixel(s.pixel + 1), right: (s) => s.pickCore(1) },
  "pixels.step": { wrong: (s) => s.seek(s.cycle + 4), right: (s) => { for (let i = 0; i < 12; i++) s.seek(s.cycle + 1); } },
  "pixels.next": { wrong: (s) => s.selectPixel(s.pixel - 1), right: (s) => s.selectPixel(PIXEL + 1) },
  "stages.corners": { wrong: (s) => s.seek(100), right: (s) => s.seek(150) },
  "stages.triangles": { wrong: (s) => s.seek(s.cycle + 100), right: (s) => s.seek(700) },
  "stages.trail": { wrong: (s) => s.choose(1, 1), right: (s) => s.choose(0, 0) },
  "stages.crowd": { wrong: (s) => s.seek(0), right: (s) => { while (s.cycle < 5000 && !s.view?.launches.every((_, k) => k > 3) && ![0, 1, 2, 3].every((k) => s.view?.coreState(s.cycle, k) === STATE.issued)) s.seek(s.cycle + 1); } },
  "memory.ask": { wrong: (s) => s.seek(s.cycle + 3), right: (s) => { for (let i = 0; i < 25; i++) s.seek(s.cycle + 1); } },
  "memory.way": { wrong: (s) => s.seek(s.cycle + 10), right: (s) => s.seek(s.cycle + 40) },
  "memory.turns": { wrong: (s) => s.pickCore(1), right: (s) => { const { end } = /** @type {import("../../js/ui/frozen.js").Frozen} */ (s.view); for (let c = s.cycle; c < end && ![0, 1, 2, 3].every((w) => [STATE.memory, STATE.result].includes(/** @type {any} */ (s.view?.trace.statesAt(s.cycle)[s.core() * 4 + w]))); c++) s.seek(c); } },
  "memory.one": { wrong: (s) => s.seek(16584), right: (s) => s.seek(Infinity) },
  "memory.channels": { wrong: (s) => s.seek(3883), right: (s) => s.seek(Infinity) },
};

/** @param {number} l @param {(step: import("../../js/teach/lessons.js").Step, name: string, at: Stage) => void} act */
function play(l, act) {
  const log = fresh(), at = stage(LESSONS, log), lesson = LESSONS[l];
  lesson.steps.forEach((step, i) => {
    const name = `${lesson.id}.${step.id}`;
    at.enter(l, i);
    if (step.kind === "end") { assert.ok(at.player.done, name); return; }
    at.player.update();
    assert.ok(!at.player.done, `${name} is done before it has begun`);
    act(step, name, at);
    assert.ok(at.player.done, `${name} isn't done`);
    // what it says then has every number, and stays as it was when the learner goes on
    const said = t(`step.${name}.done`, written(at.player.entry.values ?? {}));
    assert.ok(!/[{}]|NaN|undefined/.test(said), `${name}: ${said}`);
    at.scene.seek(5);
    assert.equal(t(`step.${name}.done`, written(at.player.entry.values ?? {})), said);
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
      assert.equal(player.entry.guess, undefined);
      player.guess(0);
      player.update();
      assert.ok(!player.done, `${name} is done by guessing alone`);
    }
    me.wrong?.(scene);
    assert.ok(!player.done, `${name} is done by something else`);
    me.right(scene);
  }));
});

test("every lesson can be done with “Show me”, once the guess is made", () => {
  LESSONS.forEach((lesson, l) => {
    const r = play(l, (step, name, { player }) => {
      if (step.kind === "guess") {
        player.solve();
        assert.ok(!player.done, `${name}: “Show me” before the guess`);
        player.guess(step.right?.(stageOf(player, name)) ?? 0);
      }
      player.solve();
    });
    const asked = lesson.steps.filter((s) => s.kind === "guess").length;
    assert.deepEqual(r?.at.player.guesses(l), { all: asked, hit: asked }, "the right answers are counted as right");
  });
  /** The right answer, worked out from the machine as the lesson does. @param {Stage["player"]} player @param {string} name @returns {any} */
  function stageOf(player, name) {
    const step = /** @type {import("../../js/teach/lessons.js").Step} */ (player.step), gpu = frozenOn(step.gpu ?? { preset: "standard", changes: {} });
    assert.ok(step.right, name);
    return { ...gpu, cycle: 0, other: step.other ? frozenOn(step.other) : null };
  }
});

test("the answers are what the machine says, and only one of them is right", () => {
  const four = frozenOn({ preset: "standard", changes: {} }), one = frozenOn({ preset: "standard", changes: { warps: 1 } });
  assert.equal(Math.round(one.view.end / four.view.end), 3);
  assert.equal(one.view.trace.recording.issues.cycle.length, four.view.trace.recording.issues.cycle.length, "both GPUs run the same instructions");
  const few = frozenOn({ preset: "big", changes: { channels: 4 } }), many = frozenOn({ preset: "big", changes: {} });
  assert.ok(many.view.end < few.view.end && many.view.end > few.view.end * 0.9);
  assert.equal(four.view.image?.thread(WANTED)?.thread, WANTED, "the thread with the pixel's number makes it");
  assert.equal(four.view.trail("pixels", WANTED).steps.length, 3, "and it is on the cube");
  const tri = four.view.shapes(four.view.end).triangles;
  assert.equal(tri.filter((x) => x.shown).length, tri.length / 2);
});

test("what the texts say about the machine is so", () => {
  const { view, config } = frozenOn({ preset: "standard", changes: {} });
  // "one core does them all": the corners and the triangles
  for (const l of [0, 1]) assert.deepEqual([...new Set(Array.from({ length: view.launches[l].threads }, (_, i) => view.thread(l, i).core))], [0]);
  // "Their threads only wrote that they aren't drawn"
  const back = /** @type {import("../../js/ui/frozen.js").Held} */ (view.held.get("triangles"));
  const stores = view.trace.storesOf(1);
  view.shapes(view.end).triangles.filter((x) => !x.shown).forEach((x) => {
    for (let w = 1; w < 16; w++) assert.ok(!stores.has(back.region.address + x.record * 16 + w));
  });
  // "The program begins with just this division", in three instructions after the first
  const { issues } = view.trace.recording, th = view.thread(2, PIXEL), place = th.core * config.warps + th.warp, from = th.begun, pcs = [];
  assert.equal(th.lane, 0, "the first of its warp");
  for (let i = view.trace.issuesIn(from, view.end)[0]; pcs.length < 4; i++) if (issues.warp[i] === place) pcs.push(issues.pc[i]);
  assert.deepEqual(pcs, [0, 1, 2, 3]);
  assert.equal(config.lanes, 8);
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
    const right = t(`${name}.option${step.right?.(at.scene)}`, written(at.player.facts));
    assert.ok(!said.includes(right), `${name} says “${right}”`);
  }));
});

test("leaving, going back and starting over", () => {
  const log = fresh(), { player, enter, scene } = stage(LESSONS, log);
  assert.deepEqual(player.resume(), { lesson: 0, step: 0 });
  enter(2, 1);
  player.guess(2);
  player.solve();
  assert.equal(player.entry.hit, false);
  // another picture: nothing counts until the step starts over
  enter(1, 2);
  scene.view = frozenOn({ preset: "standard", changes: {} }, 7).view;
  assert.ok(player.away);
  scene.pickCore(3);
  assert.ok(!player.done);
  // going back keeps what was done, and a guess without its run is made again
  enter(2, 1);
  assert.ok(player.done && !player.locked);
  enter(3, 3);
  player.guess(1);
  enter(3, 3);
  assert.ok(player.locked && player.secret);
  player.leave();
  assert.equal(player.step, null);
  assert.deepEqual(player.resume(), { lesson: 3, step: 3 });
  // it survives a visit
  const again = stage(LESSONS, readLog(JSON.stringify(log)));
  assert.deepEqual(again.player.resume(), { lesson: 3, step: 3 });
  assert.ok(again.player.isDone(2, 1));
  again.enter(2, 1);
  again.player.forget();
  again.enter(2, 1);
  assert.ok(again.player.locked);
  assert.deepEqual(readLog("{broken"), { entries: {}, last: null });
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
  for (const k of have) assert.ok(!/\d/.test(en[k]), `${k} has a number typed in`);
  for (const n of [...LESSONS.map((x) => x.number), ...LATER]) assert.ok(`lesson.${n}` in en);
  // every placeholder is filled
  LESSONS.forEach((x, l) => x.steps.forEach((s, i) => {
    const at = stage(LESSONS, fresh());
    at.enter(l, i);
    for (const p of parts(s)) if (p !== "done") assert.ok(!/[{}]|NaN|undefined/.test(t(`step.${x.id}.${s.id}.${p}`, written(at.player.facts))), `step.${x.id}.${s.id}.${p}`);
  }));
});
