// The line between the page and the Worker, through a real message channel: answers,
// handing over without copying, stopping, and the Worker's list of files.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PRESETS } from "../../js/gpu/config.js";
import { machineState } from "../../js/gpu/machine.js";
import { createClient, watched } from "../../js/run/client.js";
import { WORKER_FILES } from "../../js/run/files.js";
import { createServer } from "../../js/run/worker.js";
import { CUBE, cubeReference } from "../../js/workloads/cube.js";
import { KERNELS } from "../kernels.js";

/** A client and a server, with a MessageChannel between them. */
function line() {
  const { port1, port2 } = new MessageChannel();
  const server = createServer((answer, transfer = []) => port2.postMessage(answer, transfer));
  port2.onmessage = (e) => server.receive(e.data);
  const client = createClient(/** @type {any} */ (port1));
  return { client, close: () => { port1.close(); port2.close(); } };
}
const programs = Object.fromEntries(Object.entries(KERNELS).map(([k, p]) => [k, { words: p.words, args: p.args }]));

test("open, run, freeze and seek", async () => {
  const { client, close } = line();
  try {
    const ready = await client.open({ config: PRESETS.standard, workload: "cube", programs });
    assert.equal(ready.config.cores, 4);
    assert.equal(ready.blocksize, 32);
    for (let i = 0; i < 3; i++) {
      const r = await client.run();
      assert.ok(r);
      assert.equal(r.frame, i);
      assert.deepEqual(r.output, cubeReference(i, ready.params));
    }
    const frozen = await client.freeze(1);
    assert.ok(frozen);
    assert.ok(frozen.recording.states instanceof Uint8Array);
    assert.equal(frozen.recording.states.length, frozen.cycles * 16);
    assert.deepEqual(frozen.output, cubeReference(1, ready.params));
    const end = await client.seek(Infinity);
    assert.ok(end);
    assert.equal(end.cycle, frozen.cycles);
    const { memory } = machineState(ready.config, end.copy);
    assert.deepEqual(memory.slice(CUBE.image, CUBE.image + frozen.output.length), frozen.output);
    const early = await client.seek(100, end.copy);
    assert.equal(early?.cycle, 100);
  } finally { close(); }
});

test("another GPU's frame is recorded, and the one that is open stays as it is", async () => {
  const { client, close } = line();
  try {
    const { params } = await client.open({ config: PRESETS.standard, workload: "cube", programs });
    await client.run();
    const mine = await client.freeze(0), was = await client.seek(5000);
    const other = await client.record({ config: { ...PRESETS.standard, warps: 1 }, workload: "cube", params, programs });
    assert.ok(mine && was && other);
    assert.equal(other.config.warps, 1);
    assert.deepEqual(other.result.output, mine.output, "the same picture");
    assert.ok(other.result.cycles > 2 * mine.cycles);
    assert.equal(other.result.recording.states.length, other.result.cycles * 4);
    const now = await client.seek(5000);
    assert.deepEqual(new Uint8Array(/** @type {any} */ (now).copy), new Uint8Array(was.copy));
  } finally { close(); }
});

test("a job can be stopped, and the next one is right", async () => {
  const { client, close } = line();
  try {
    await client.open({ config: PRESETS.big, workload: "mlp", params: { train: true }, programs });
    const asked = Array.from({ length: 30 }, () => client.run());
    await asked[0];
    client.stop();
    const results = await Promise.all(asked);
    assert.ok(results.includes(null), "something was stopped");
    const next = await client.run();
    assert.ok(next && next.failure === null);
    assert.equal(next.frame, results.filter(Boolean).length);
  } finally { close(); }
});

test("mistakes are answered, not thrown", async () => {
  const { client, close } = line();
  try {
    await assert.rejects(client.run(), /nothing is open/);
    await assert.rejects(client.open({ config: PRESETS.standard, workload: /** @type {any} */ ("teapot"), programs }), /no workload/);
    await client.open({ config: PRESETS.standard, workload: "cube", programs });
    await assert.rejects(client.seek(5), /no frame is frozen/);
  } finally { close(); }
});

test("the Worker's list of files is complete", () => {
  const base = new URL("../../js/run/", import.meta.url), seen = new Set(), todo = ["./worker.js"];
  while (todo.length) {
    const f = /** @type {string} */ (todo.pop()), url = new URL(f, base);
    const name = url.href.slice(base.href.length) ? (url.href.startsWith(base.href) ? "./" + url.href.slice(base.href.length) : "../" + url.href.slice(new URL("..", base).href.length)) : f;
    if (seen.has(name)) continue;
    seen.add(name);
    for (const m of readFileSync(url, "utf8").matchAll(/^import [^"]*"(\.[^"]+)";/gm)) todo.push(new URL(m[1], url).href);
  }
  assert.deepEqual([...seen].sort(), [...WORKER_FILES].sort());
});

test("a Worker that can't be loaded, or breaks down, leaves nobody waiting", async () => {
  /** @type {any} */ const port = { postMessage() {}, onmessage: null };
  const client = createClient(port), /** @type {string[]} */ heard = [];
  client.failed((e) => heard.push(e.message));
  const run = client.run(), freeze = client.freeze(0);
  port.onerror({});
  await assert.rejects(run, /could not be loaded/);
  await assert.rejects(freeze, /could not be loaded/);
  await assert.rejects(client.run(), /could not be loaded/, "nor later");
  assert.equal(heard.length, 3);
});

test("a Worker that has answered before may answer again after an error", async () => {
  /** @type {any[]} */ const asked = [];
  /** @type {any} */ const port = { postMessage: (/** @type {any} */ m) => asked.push(m), onmessage: null };
  const client = createClient(port), first = client.run();
  port.onmessage({ data: { id: asked[0].id, type: "frame", result: 1 } });
  assert.equal(await first, 1);
  const second = client.run();
  port.onerror({ message: "out of memory" });
  await assert.rejects(second, /out of memory/);
  const third = client.run();
  port.onmessage({ data: { id: asked[2].id, type: "error", message: "no" } });
  await assert.rejects(third, /^Error: no$/);
  const fourth = client.run();
  port.onmessageerror({});
  await assert.rejects(fourth, /could not be read/);
});

test("a Worker that says nothing is looked after: some browsers don't say that a file it imports is missing", async () => {
  const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
  /** What happens to a silent Worker, or to one that answers after so many ms. @param {(file: string) => Promise<{ok: boolean}>} look @param {number} [answers] */
  const errorAfter = async (look, answers) => {
    const worker = new EventTarget(), began = performance.now();
    let at = Infinity;
    worker.addEventListener("error", () => { at = performance.now() - began; });
    watched(worker, { patience: 40, look });
    if (answers !== undefined) setTimeout(() => worker.dispatchEvent(new Event("message")), answers);
    await sleep(300);
    return at;
  };
  const all = async () => ({ ok: true }), one = async (/** @type {string} */ f) => ({ ok: !f.includes("session") }), none = async () => { throw new Error("offline"); };
  const [missing, offline, there, soon, late] = await Promise.all([errorAfter(one), errorAfter(none), errorAfter(all), errorAfter(one, 5), errorAfter(all, 70)]);
  assert.ok(missing >= 35 && missing < 115, `${missing}`);
  assert.ok(offline < 115);
  assert.ok(there >= 115 && there < 300, "with all files there it gets more time");
  assert.deepEqual([soon, late], [Infinity, Infinity], "one that answers is left alone");
});

test("a program of the reader's own can be stopped early, and the original measured beside it", async () => {
  const { client, close } = line();
  try {
    const { assemble } = await import("../../js/gpu/asm.js");
    const endless = assemble(`${".args " + KERNELS.raster.args.join(", ")}\nagain: BRA again`, "raster"), own = { ...programs, raster: { words: endless.words, args: endless.args } };
    await client.open({ config: PRESETS.standard, workload: "cube", programs: own, cycleLimit: 5000 });
    const measured = await client.measure({ config: PRESETS.standard, workload: "cube", programs }), mine = await client.run();
    assert.equal(measured?.failure ?? null, null);
    assert.deepEqual(measured?.output, cubeReference(0, (await client.open({ config: PRESETS.standard, workload: "cube", programs })).params));
    assert.equal(mine?.failure?.code, "cycle-limit");
    assert.ok((mine?.cycles ?? 0) <= 5000 + (measured?.cycles ?? 0), "it ends at its own limit, after the launches before it");
    assert.deepEqual((await client.run())?.output, measured?.output, "without a limit of its own, the next one isn't stopped");
  } finally { close(); }
});
