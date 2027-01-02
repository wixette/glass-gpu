// What runs, and on which GPU (U14): the cube, the neural network, or a picture of one's own (U78); a preset, and the
// settings that lessons turn, each from a short list (cores and lanes came with U33 and U36). The choice is kept in the page's
// address, so that a link or a lesson can name it.
import { PRESETS, configure } from "../gpu/config.js";
import { cube } from "../workloads/cube.js";
import { mlp } from "../workloads/mlp.js";
import { EXAMPLES, isExample, own } from "../workloads/own.js";

/** @typedef {import("../gpu/config.js").Config} Config */
/** @typedef {keyof typeof PRESETS} Preset */

/** The settings that can be changed, the values each can take, and its name in the address. */
export const SETTINGS = /** @type {const} */ ([
  { knob: "cores", key: "cores", values: [1, 2, 3, 4, 5, 6, 7, 8] },
  { knob: "lanes", key: "lanes", values: [1, 2, 4, 8, 16, 32] },
  { knob: "warps", key: "warps", values: [1, 2, 4, 8] },
  { knob: "channels", key: "channels", values: [1, 2, 4, 8, 32] },
  { knob: "latency", key: "delay", values: [6, 24, 96] },
]);

/**
 * What can run, and the parameters it has on the page: the network trains and draws its
 * picture in every frame (U28).
 */
export const RUNS = { cube: { workload: cube, params: {} }, mlp: { workload: mlp, params: { picture: true } }, own: { workload: own, params: {} } };
/** Their names in the address: ?run=network. @type {Record<string, keyof typeof RUNS>} */
const NAMES = { cube: "cube", network: "mlp", own: "own" };

/** `runs` is there only if it isn't the cube; `example`, with a picture of one's own, is what it began with. @typedef {{runs?: "mlp" | "own", example?: import("../workloads/own.js").Example, preset: Preset, changes: Partial<Record<(typeof SETTINGS)[number]["knob"], number>>}} Choice */

/** The choice an address names; anything it doesn't name, or names wrongly, is left as the preset has it. @param {string} search @returns {Choice} */
export function choiceOf(search) {
  const q = new URLSearchParams(search), asked = q.get("gpu") ?? "";
  const preset = /** @type {Preset} */ (Object.hasOwn(PRESETS, asked) ? asked : "standard");
  /** @type {Choice["changes"]} */ const changes = {};
  for (const s of SETTINGS) {
    const v = Number(q.get(s.key));
    if (/** @type {readonly number[]} */ (s.values).includes(v) && v !== PRESETS[preset][s.knob]) changes[s.knob] = v;
  }
  const run = q.get("run") ?? "", runs = Object.hasOwn(NAMES, run) ? NAMES[run] : "cube", example = q.get("example");
  return { ...(runs !== "cube" && { runs: /** @type {"mlp" | "own"} */ (runs) }), ...(runs === "own" && { example: isExample(example) ? example : EXAMPLES[0] }), preset, changes };
}

/** Is what an address asks to run something that there is, or doesn't it say? A later version may have more. @param {string} search */
export function knownRun(search) {
  const run = new URLSearchParams(search).get("run");
  return run === null || Object.hasOwn(NAMES, run);
}

/**
 * The address for a choice: the old one, with what runs, the preset, and the settings that differ from it.
 * It always names the first two: what the page shows by itself may change one day, and a link may not (U50).
 * @param {string} search @param {Choice} c
 */
export function searchOf(search, { runs, example, preset, changes }) {
  const q = new URLSearchParams(search);
  q.delete("run");
  q.delete("example");
  q.delete("gpu");
  q.set("run", Object.keys(NAMES).find((n) => NAMES[n] === (runs ?? "cube")) ?? "cube");
  if (runs === "own") q.set("example", example ?? EXAMPLES[0]);
  for (const s of SETTINGS) q.delete(s.key);
  q.set("gpu", preset);
  for (const s of SETTINGS) if (changes[s.knob] !== undefined) q.set(s.key, String(changes[s.knob]));
  return `?${q}`;
}

/** @param {Choice} c @returns {Config} */
export const configOf = ({ preset, changes }) => configure(PRESETS[preset], changes);

/** The GPU cut down to a core that does one thing after the other (U33). The lessons call it "the simple processor". */
export const WORKER = /** @type {Choice} */ ({ preset: "standard", changes: { cores: 1, lanes: 1, warps: 1 } });
/** @param {Config} c */
export const isWorker = (c) => c.cores * c.lanes * c.warps === 1;

// ---- a GPU of one's own (U36). The prices are made up; only what they are weighed against is measured.
/** What a learner chooses. @typedef {{cores: number, lanes: number, warps: number, channels: number}} Parts */
/** Points for a core, a lane, a lane's place for each of its core's warps, and a memory channel. */
export const PRICES = { cores: 6, lanes: 3, warps: 1, channels: 4 };
export const BUDGET = 250;
/** Each part's share of the cost. @param {Parts} p @returns {Parts} */
export const costsOf = ({ cores, lanes, warps, channels }) => ({ cores: cores * PRICES.cores, lanes: cores * lanes * PRICES.lanes, warps: cores * lanes * warps * PRICES.warps, channels: channels * PRICES.channels });
/** @param {Parts} p */
export const costOf = (p) => Object.values(costsOf(p)).reduce((a, b) => a + b, 0);
/** The Standard GPU with these parts, naming only what differs. @param {Parts} p @returns {Choice} */
export const builtOf = (p) => ({ preset: "standard", changes: Object.fromEntries(Object.entries(p).filter(([k, v]) => v !== PRESETS.standard[/** @type {keyof Parts} */ (k)])) });
