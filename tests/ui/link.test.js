// Links into the page (U43). These tests are the promise that a link given out goes on
// working: change them only to add a field.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PRESETS } from "../../js/gpu/config.js";
import { finish, openSession } from "../../js/run/session.js";
import { LESSONS } from "../../js/teach/lessons.js";
import { createPlayer, readLog } from "../../js/teach/player.js";
import { RUNS, choiceOf, searchOf } from "../../js/run/gpu.js";
import { hashOf, placeOf, setupOf } from "../../js/ui/link.js";
import { programsOf } from "../kernels.js";

test("a link names a lesson, or a moment", () => {
  assert.deepEqual(placeOf("#lesson=wait"), { lesson: "wait" });
  assert.deepEqual(placeOf("#view=core&picture=37&cycle=8249&thread=744"), { view: "core", picture: 37, cycle: 8249, thread: 744 });
  assert.deepEqual(placeOf("#view=chip&picture=0&cycle=80&stage=1&thread=3"), { view: "chip", picture: 0, cycle: 80, stage: 1, thread: 3 });
  assert.deepEqual(placeOf("#view=laptop"), { view: "laptop" });
  for (const hash of ["#lesson=wait", "#view=core&picture=37&cycle=8249&thread=744", "#view=picture&picture=0&cycle=80&stage=1&thread=3", "#view=laptop"]) assert.equal(hashOf(placeOf(hash)), hash);
});

test("a link names a step of a lesson, from 1", () => {
  assert.deepEqual(placeOf("#lesson=wait/4"), { lesson: "wait", step: 4 });
  assert.equal(placeOf("#lesson=wait%2F4&dockwidth=620") && hashOf(placeOf("#lesson=wait%2F4")), "#lesson=wait/4");
  assert.equal(hashOf({ lesson: "wait", step: 4 }, { dockwidth: 620 }), "#lesson=wait/4&dockwidth=620");
  for (const hash of ["#lesson=wait/", "#lesson=wait/0", "#lesson=wait/x", "#lesson=wait/-1"]) assert.deepEqual(placeOf(hash), { lesson: "wait" });
  assert.equal(placeOf("#lesson=/4"), null);
});

test("what a link says wrongly is left out", () => {
  for (const hash of ["", "#", "#view=attic", "#hello", "#lesson="]) assert.equal(placeOf(hash), null);
  assert.deepEqual(placeOf("#view=chip&picture=-1&cycle=1e9&thread=x&planet=mars"), { view: "chip" });
  assert.deepEqual(placeOf("#cycle=80"), { view: "picture", cycle: 80 });
  assert.equal(hashOf(null), "");
});

test("a link always names what runs and the GPU, and the names keep their meaning", () => {
  // whatever the page shows by itself one day, these open the same
  assert.equal(searchOf("", choiceOf("")), "?run=cube&gpu=standard");
  assert.deepEqual(choiceOf("?run=cube&gpu=standard"), { preset: "standard", changes: {} });
  assert.deepEqual(choiceOf("?run=network&gpu=standard"), { runs: "mlp", preset: "standard", changes: {} });
  // another GPU gets another name: a preset isn't changed once links name it
  const speed = { latency: 24, alu: 4, special: 16, branch: 2 };
  assert.deepEqual(PRESETS, {
    tiny: { cores: 2, lanes: 4, warps: 1, blocks: 1, channels: 4, queue: 16, ...speed },
    standard: { cores: 4, lanes: 8, warps: 4, blocks: 1, channels: 4, queue: 16, ...speed },
    big: { cores: 8, lanes: 32, warps: 4, blocks: 1, channels: 32, queue: 32, ...speed },
  });
});

test("the lessons' names stay", () => assert.deepEqual(LESSONS.map((l) => l.id), ["look", "worker", "many", "wait", "stages", "neuron", "learning", "build", "change"]));

// a link names a step by its number: a new one goes to the end, or the links to those after it open another
test("the lessons' steps keep their places", () => assert.deepEqual(Object.fromEntries(LESSONS.map((l) => [l.id, l.steps.map((s) => s.id).join(" ")])), {
  look: "freeze pixel time race end",
  worker: "begin finish whole number end",
  many: "cores lanes warp door check end",
  wait: "ask way turns four check end",
  stages: "corners triangles trail crowd end",
  neuron: "hand undecided more sum check end",
  learning: "run errors weights batch check end",
  build: "channels yours end",
  change: "read waves mistake cost yours end",
}));

test("a link to a step opens it, and marks nothing as done", () => {
  const log = readLog(null), player = createPlayer(LESSONS, /** @type {any} */ ({}), log), wait = LESSONS.findIndex((l) => l.id === "wait");
  assert.equal(player.whereIn(wait, 4), 3);
  assert.equal(player.whereIn(wait, 99), 0, "there is no such step: as the lesson alone");
  player.open(wait, player.whereIn(wait, 4));
  assert.equal(player.doneIn(wait), 0);
  assert.ok(!player.isOpen(wait, 1) && !player.isOpen(wait, 4), "the circles stay as they are");
  assert.equal(player.whereIn(wait), 3, "the learner left off there");
});

test("a link to a lesson opens it where the learner left off", () => {
  const log = readLog(null), player = createPlayer(LESSONS, /** @type {any} */ ({}), log), n = LESSONS[0].steps.length;
  assert.equal(player.whereIn(0), 0);
  player.open(0, 2);
  assert.equal(player.whereIn(0), 2);
  LESSONS[0].steps.forEach((s, i) => { if (i < n - 2) log.entries[`look.${s.id}`] = { done: true }; });
  player.open(1, 0);
  assert.equal(player.whereIn(0), n - 2, "the first that isn't done");
  LESSONS[0].steps.forEach((s) => { log.entries[`look.${s.id}`] = { done: true }; });
  assert.equal(player.whereIn(0), 0, "all are done: from the beginning");
});

test("a picture is the same, cycle by cycle, whether the GPU came to it or began with it", () => {
  for (const [r, { workload, params }] of Object.entries(RUNS)) {
    const all = /** @type {any} */ ({ ...workload.defaults, ...params }), open = (/** @type {object} */ p) => openSession({ config: PRESETS.standard, workload: /** @type {any} */ (workload), params: p, programs: programsOf(/** @type {any} */ (r)) });
    const came = open(all);
    for (let i = 0; i < 7; i++) finish(came.run());
    const a = finish(came.freeze(7)), b = finish(open(/** @type {any} */ (workload).from(7, all)).freeze(0));
    assert.equal(a.cycles, b.cycles);
    assert.deepEqual(a.output, b.output);
    // a launch's number counts from when the machine was opened
    const plain = (/** @type {typeof a} */ r) => ({ ...r.recording, launches: r.recording.launches.map(({ number, ...l }) => l) });
    assert.deepEqual(plain(a), plain(b));
  }
});

test("a link says how the page is set up, and only what was changed", () => {
  const all = { tab: "refs", speed: 300, closeup: "open", pane: "code", code: "plain", line: 3, dockwidth: 620, dockheight: 400 };
  const hash = "#view=core&picture=37&cycle=8249&thread=744&tab=refs&speed=300&closeup=open&pane=code&code=plain&line=3&dockwidth=620&dockheight=400";
  assert.deepEqual(setupOf(hash), all);
  assert.equal(hashOf(placeOf(hash), setupOf(hash)), hash);
  assert.equal(hashOf({ lesson: "wait" }, { dockheight: "full" }), "#lesson=wait&dockheight=full");
  assert.deepEqual(setupOf("#lesson=wait&dockheight=full"), { dockheight: "full" });
  assert.equal(hashOf(null, { tab: "lessons" }), "#tab=lessons");
  assert.equal(placeOf("#tab=lessons"), null);
  // links from before have none of it, and what is wrong is left out
  for (const h of ["#view=core&picture=37&cycle=8249&thread=744", "#lesson=wait", "#tab=attic&speed=fast&closeup=1&dockwidth=-5&line=x&code=c", ""]) assert.deepEqual(setupOf(h), {});
});

test("a link names the Program view, and one of the programs (U76)", () => {
  assert.deepEqual(placeOf("#view=program"), { view: "program" });
  assert.deepEqual(setupOf("#view=program&program=vertex"), { program: "vertex" });
  assert.deepEqual(setupOf("#view=program&program=moon"), {});
  assert.equal(hashOf({ view: "program" }, { program: "raster" }), "#view=program&program=raster");
  const all = [...new Set(Object.values(RUNS).map((r) => r.workload))].flatMap((w) => w.kernels);
  assert.equal(new Set(all).size, all.length, "a program's name is its own, whatever runs");
});
