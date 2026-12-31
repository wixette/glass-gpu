// The recording: it agrees with the machine's own totals, and its answers are right.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PRESETS } from "../../js/gpu/config.js";
import { STATE, TOTAL, TOTALS } from "../../js/gpu/machine.js";
import { createTrace } from "../../js/gpu/trace.js";
import { finish, openSession } from "../../js/run/session.js";
import { CUBE, INDICES, cube } from "../../js/workloads/cube.js";
import { mlp } from "../../js/workloads/mlp.js";
import { KERNELS } from "../kernels.js";

/** @typedef {import("../../js/gpu/trace.js").Access} Access */

const ones = (/** @type {number} */ mask) => { let n = 0; for (let m = mask >>> 0; m; m = (m & (m - 1)) >>> 0) n++; return n; };

/** @param {import("../../js/gpu/config.js").Config} config @param {number} [recordingLimit] */
function freezeCube(config, recordingLimit) {
  const s = openSession({ config, workload: cube, programs: KERNELS, recordingLimit });
  const result = finish(s.freeze(0));
  return { s, result, trace: createTrace(s.config, result.recording) };
}

test("the recording's counts equal the totals, on every preset and both workloads", () => {
  for (const config of Object.values(PRESETS)) {
    const network = openSession({ config, workload: mlp, params: { picture: true }, programs: KERNELS });
    for (const { recording: r, launches, cycles } of [freezeCube(config).result, finish(network.freeze(0))]) {
      assert.equal(r.end, cycles);
      assert.equal(r.states.length, cycles * config.cores * config.warps);
      assert.equal(r.queues.length, cycles * config.channels);
      launches.forEach((l, i) => {
        const { start, end } = r.launches[i];
        assert.equal(end - start, l.cycles);
        const sum = (/** @type {number} */ which) => Array.from({ length: config.cores }, (_, c) => l.totals[c * TOTALS + which]).reduce((a, b) => a + b);
        let issued = 0, lanes = 0, requests = 0, loads = 0, stores = 0, states = 0;
        r.issues.cycle.forEach((c, k) => { if (c >= start && c < end) { issued++; lanes += ones(r.issues.mask[k]); } });
        r.requests.queued.forEach((c, k) => { if (c >= start && c < end) { requests++; if (r.requests.store[k]) stores += ones(r.requests.mask[k]); else loads += ones(r.requests.mask[k]); } });
        for (let k = start * config.cores * config.warps; k < end * config.cores * config.warps; k++) if (r.states[k] === STATE.issued) states++;
        assert.deepEqual([issued, lanes, requests, loads, stores, states], [sum(STATE.issued), sum(TOTAL.lanes), sum(TOTAL.requests), sum(TOTAL.loads), sum(TOTAL.stores), sum(STATE.issued)]);
      });
    }
  }
});

test("every load got the value of the last store accepted before it", () => {
  const { trace, result: { recording: r } } = freezeCube(PRESETS.standard);
  /** Our own memory, changed in the order of acceptance. @type {Map<number, number>} */
  const memory = new Map();
  let checked = 0;
  for (let k = 0; k < r.order.length; k++) {
    const request = r.order[k], last = r.requests.access[request + 1] ?? r.accesses.thread.length;
    if (k) assert.ok(r.requests.accepted[request] >= r.requests.accepted[r.order[k - 1]]);
    assert.ok(r.requests.accepted[request] > r.requests.queued[request]);
    for (let a = r.requests.access[request]; a < last; a++) {
      const address = r.accesses.address[a];
      assert.equal(Math.floor(address / 8) % 4, r.requests.channel[request]);
      if (r.requests.store[request]) memory.set(address, r.accesses.value[a]);
      else if (memory.has(address)) {
        assert.equal(r.accesses.value[a], memory.get(address));
        if (checked++ % 97 === 0) assert.equal(trace.sourceOf(trace.access(a, request))?.value, r.accesses.value[a]);
      }
    }
  }
  assert.ok(checked > 10000, `${checked}`);
});

test("from a pixel back to the cube's corners, one hop at a time", () => {
  for (const config of Object.values(PRESETS)) {
    const { trace, result } = freezeCube(config);
    const pixel = 15 * 48 + 24, color = result.output[pixel];
    const pixelStore = trace.writerOf(CUBE.image + pixel);
    assert.ok(pixelStore);
    assert.deepEqual([pixelStore.launch, pixelStore.thread, pixelStore.value], [2, pixel, color]);
    // the triangle whose color it is
    const colorLoad = trace.loadsOf(2, pixel).find((l) => l.value === color && (l.address - CUBE.triangles) % 16 === 1);
    assert.ok(colorLoad);
    const triangleStore = trace.sourceOf(colorLoad);
    assert.ok(triangleStore);
    const triangle = (colorLoad.address - CUBE.triangles - 1) / 16;
    assert.deepEqual([triangleStore.launch, triangleStore.thread, triangleStore.value], [1, triangle, color]);
    // the corners that this triangle read, and who made them
    const sources = trace.loadsOf(1, triangle).map((l) => trace.sourceOf(l)).filter((x) => x !== null);
    assert.deepEqual([...new Set(sources.map((x) => x.thread))].sort(), [...INDICES[triangle]].sort());
    assert.ok(sources.every((x) => x.launch === 0));
    // what the host wrote has no writer in the frame
    const fromHost = trace.loadsOf(0, 3);
    assert.equal(fromHost.length, 3);
    assert.ok(fromHost.every((l) => trace.sourceOf(l) === null));
    // before it was stored, the pixel had no writer
    assert.equal(trace.writerOf(CUBE.image + pixel, pixelStore.accepted), null);
    assert.ok(trace.writerOf(CUBE.image + pixel, pixelStore.accepted + 1));
  }
});

test("who is in a warp place", () => {
  const { trace, result: { recording: r } } = freezeCube(PRESETS.standard);
  for (let k = 0; k < r.requests.queued.length; k += 101) {
    const who = trace.warpIn(r.requests.warp[k], r.requests.queued[k]);
    assert.ok(who);
    const lane = 31 - Math.clz32(r.requests.mask[k] & -r.requests.mask[k]);
    assert.equal(r.accesses.thread[r.requests.access[k]], who.thread + lane);
  }
  assert.equal(trace.warpIn(15, 0), null);
});

test("a frame too long to be recorded whole has its end, and all that was true stays true", () => {
  const whole = freezeCube(PRESETS.standard), part = freezeCube(PRESETS.standard, 2 ** 20);
  const a = whole.result.recording, b = part.result.recording;
  assert.ok(b.first > 1000 && b.end === a.end, `${b.first} to ${b.end}`);
  assert.deepEqual(part.result.output, whole.result.output);
  for (let c = b.first; c < b.end; c += 7) {
    assert.deepEqual(part.trace.statesAt(c), whole.trace.statesAt(c));
    assert.deepEqual(part.trace.queuesAt(c), whole.trace.queuesAt(c));
  }
  const [from] = whole.trace.issuesIn(b.first, b.end);
  assert.deepEqual(b.issues.pc, a.issues.pc.slice(from));
  const skipped = a.requests.queued.length - b.requests.queued.length;
  assert.ok(skipped > 0);
  assert.deepEqual(b.requests.accepted, a.requests.accepted.slice(skipped));
  assert.deepEqual(b.accesses.value, a.accesses.value.slice(a.requests.access[skipped]));
  const pixel = CUBE.image + 1000, x = whole.trace.writerOf(pixel), y = part.trace.writerOf(pixel);
  assert.deepEqual({ ...y, access: 0, request: 0 }, { ...x, access: 0, request: 0 });
  for (let c = b.first; c < b.end; c += 501) for (let w = 0; w < 16; w++) assert.deepEqual(part.trace.warpIn(w, c), whole.trace.warpIn(w, c));
  // who wrote what, and when, is known for the whole frame
  let early = 0;
  for (let l = 0; l < 3; l++) {
    const all = whole.trace.storesOf(l), kept = part.trace.storesOf(l);
    assert.equal(kept.size, all.size);
    for (const [address, { launch, thread, value, accepted }] of all) {
      const k = kept.get(address);
      assert.ok(k);
      assert.deepEqual([k.launch, k.thread, k.value, k.accepted], [launch, thread, value, accepted], `launch ${l}, address ${address}`);
      if (accepted < b.first) early++;
    }
    assert.deepEqual(part.trace.threadsOf(l), whole.trace.threadsOf(l));
  }
  assert.ok(early > 100, `${early}`);
});
