// The GPU an address names (U14): a preset and its settings, each from its short list.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CYCLE_LIMIT, PRESETS } from "../../js/gpu/config.js";
import { finish, openSession } from "../../js/run/session.js";
import { BUDGET, RUNS, SETTINGS, WORKER, builtOf, choiceOf, configOf, costOf, costsOf, isWorker, knownRun, nameOf, ofRuns, runsOf, searchOf } from "../../js/run/gpu.js";
import { cube } from "../../js/workloads/cube.js";
import { KERNELS, programsOf } from "../kernels.js";

test("an address names a preset and settings; anything else is left as the preset has it", () => {
  assert.deepEqual(choiceOf(""), { preset: "standard", changes: {} });
  assert.deepEqual(choiceOf("?gpu=big&warps=1&delay=96&lang=en"), { preset: "big", changes: { warps: 1, latency: 96 } });
  assert.deepEqual(choiceOf("?gpu=huge&warps=3&channels=4&delay=-1"), { preset: "standard", changes: {} }, "unknown, not in the list, or the preset's own");
  for (const name of ["toString", "constructor", "__proto__", ""]) assert.deepEqual(choiceOf(`?gpu=${name}`), { preset: "standard", changes: {} }, name);
  assert.equal(searchOf("?lang=en&gpu=big", { preset: "standard", changes: { channels: 1 } }), "?lang=en&run=cube&gpu=standard&channels=1");
  assert.equal(searchOf("?gpu=big", { preset: "standard", changes: {} }), "?run=cube&gpu=standard");
  for (const c of [{ preset: "tiny", changes: { warps: 8 } }, { preset: "big", changes: { channels: 2, latency: 6 } }, WORKER, { preset: "standard", changes: { cores: 3, lanes: 16 } }]) assert.deepEqual(choiceOf(searchOf("", /** @type {any} */ (c))), c);
});

test("an address can name the neural network", () => {
  assert.deepEqual(choiceOf("?run=network&gpu=big"), { runs: "mlp", preset: "big", changes: {} });
  assert.deepEqual(choiceOf("?run=planets"), { preset: "standard", changes: {} });
  // the page says so, if it doesn't have what the address asks for
  assert.deepEqual(["", "?gpu=big", "?run=cube", "?run=network&gpu=tiny", "?run=planets", "?run="].map(knownRun), [true, true, true, true, false, false]);
  assert.equal(searchOf("?lang=en", { runs: "mlp", preset: "standard", changes: { warps: 1 } }), "?lang=en&run=network&gpu=standard&warps=1");
  assert.equal(searchOf("?run=network&gpu=big", { preset: "standard", changes: {} }), "?run=cube&gpu=standard");
});

test("every preset with every value of every setting runs the cube, and draws the same picture", () => {
  const want = finish(openSession({ config: PRESETS.standard, workload: cube, programs: KERNELS }).run()).output;
  for (const preset of /** @type {(keyof typeof PRESETS)[]} */ (Object.keys(PRESETS))) for (const s of SETTINGS) for (const v of s.values) {
    const r = finish(openSession({ config: configOf({ preset, changes: { [s.knob]: v } }), workload: cube, programs: KERNELS }).run());
    assert.equal(r.failure, null);
    assert.deepEqual(r.output, want, `${preset}, ${s.knob} ${v}`);
  }
});

test("going on from frame n on another GPU shows the same picture", () => {
  const s = openSession({ config: PRESETS.standard, workload: cube, programs: KERNELS });
  for (let i = 0; i < 17; i++) finish(s.run());
  const at17 = finish(s.run()).output;
  const t = openSession({ config: PRESETS.big, workload: cube, params: cube.from(17, cube.defaults), programs: KERNELS });
  assert.deepEqual(finish(t.run()).output, at17);
});

test("a GPU of one's own: what it costs, and what it is", () => {
  const standard = { cores: 4, lanes: 8, warps: 4, channels: 4 }, mine = { cores: 2, lanes: 16, warps: 4, channels: 2 };
  assert.deepEqual(costsOf(mine), { cores: 12, lanes: 96, warps: 128, channels: 8 });
  assert.ok(costOf(standard) > BUDGET, "the Standard GPU can't simply be copied");
  assert.deepEqual(builtOf(standard), { preset: "standard", changes: {} });
  assert.deepEqual(builtOf(mine).changes, { cores: 2, lanes: 16, channels: 2 });
  assert.ok(isWorker(configOf(WORKER)) && !isWorker(configOf(builtOf(mine))));
});

test("the slowest GPU that the dialog can make gets to the end of both, within the cycle limit", () => {
  const changes = /** @type {any} */ (Object.fromEntries(SETTINGS.map((s) => [s.knob, s.knob === "latency" ? Math.max(...s.values) : Math.min(...s.values)])));
  for (const [r, { workload, params }] of Object.entries(RUNS)) {
    const { failure, launches } = finish(openSession({ config: configOf({ preset: "standard", changes }), workload: /** @type {any} */ (workload), params, programs: programsOf(/** @type {any} */ (r)) }).run());
    assert.equal(failure, null);
    assert.ok(Math.max(...launches.map((l) => l.cycles)) < CYCLE_LIMIT * 0.8, "with room to spare");
  }
});

test("an address names each built-in program, and a program of the reader's own (U80)", () => {
  const all = /** @type {import("../../js/run/gpu.js").Runs[]} */ (Object.keys(RUNS));
  assert.deepEqual(all.map(nameOf), ["cube", "network", "ripples", "ball", "cylinder"], "a name in a link is for good");
  for (const r of all) {
    assert.equal(runsOf(nameOf(r)), r);
    assert.deepEqual(choiceOf(`?run=${nameOf(r)}&gpu=tiny`), { ...ofRuns(r), preset: "tiny", changes: {} });
    assert.ok(knownRun(`?run=${nameOf(r)}`));
  }
  assert.ok(!knownRun("?run=toString") && !knownRun("?run=mlp") && !knownRun("?run=own"));
  assert.deepEqual(choiceOf("?run=ball&mine=k3mfq7ab&gpu=big"), { runs: "ball", mine: "k3mfq7ab", preset: "big", changes: {} });
  for (const q of ["", "a b", "<b>", "Ab", "../x", "a".repeat(17)]) assert.deepEqual(choiceOf(`?run=ball&mine=${encodeURIComponent(q)}`), { runs: "ball", preset: "standard", changes: {} }, q);
  assert.equal(searchOf("?lang=en&run=cube&mine=old", { runs: "ball", mine: "abc", preset: "big", changes: { warps: 1 } }), "?lang=en&run=ball&mine=abc&gpu=big&warps=1");
  assert.equal(searchOf("?run=ball&mine=abc", { preset: "big", changes: {} }), "?run=cube&gpu=big");
});

test("each built-in program has a picture that stands for it, and every kernel has its file", () => {
  for (const [r, { workload, params, card }] of Object.entries(RUNS)) {
    const w = /** @type {any} */ (workload), programs = programsOf(/** @type {any} */ (r));
    assert.ok(Object.values(programs).every(Boolean), r);
    const { output, failure } = finish(openSession({ config: PRESETS.standard, workload: w, params: w.from(card, { ...w.defaults, ...params }), programs }).run());
    assert.equal(failure, null);
    assert.ok(new Set(output).size > 3, `${r}: there is something to see`);
  }
});
