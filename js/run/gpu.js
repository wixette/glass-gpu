// What runs, and on which GPU (U14): one of the built-in programs, or one of the reader's own (U80); a preset, and the
// settings that lessons turn, each from a short list (cores and lanes came with U33 and U36). The choice is kept in the page's
// address, so that a link or a lesson can name it.
import { PRESETS, configure } from "../gpu/config.js";
import { cube } from "../workloads/cube.js";
import { mlp } from "../workloads/mlp.js";
import { picture } from "../workloads/picture.js";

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

/** One kernel that draws by itself. @param {string} file  in kernels/ @param {number} card */
const drawn = (file, card) => ({ workload: picture, engine: /** @type {const} */ ("picture"), params: {}, files: /** @type {Record<string, string>} */ ({ picture: file }), card });
/**
 * The built-in programs (U80), in the order in which the page lists them. Each has its workload, and
 * the Worker's name for it; the parameters it has on the page: the network trains and draws its
 * picture in every frame (U28); the file of a kernel, where it has another name than the kernel; and
 * the picture that stands for it in the dialog, counted from 0 (U81).
 */
export const RUNS = {
  cube: { workload: cube, engine: /** @type {const} */ ("cube"), params: {}, files: /** @type {Record<string, string>} */ ({}), card: 33 },
  mlp: { workload: mlp, engine: /** @type {const} */ ("mlp"), params: { picture: true }, files: /** @type {Record<string, string>} */ ({}), card: 40 },
  ripples: drawn("ripples", 6),
  ball: drawn("ball", 50),
  cylinder: drawn("cylinder", 12),
};
/** @typedef {keyof typeof RUNS} Runs */
/** What the Worker calls a workload. @typedef {(typeof RUNS)[Runs]["engine"]} Engine */
/** Their names in the address, and in what the browser keeps: ?run=network. @type {Record<string, Runs>} */
const NAMES = { cube: "cube", network: "mlp", ripples: "ripples", ball: "ball", cylinder: "cylinder" };
/** @param {unknown} name @returns {Runs | null} */
export const runsOf = (name) => (typeof name === "string" && Object.hasOwn(NAMES, name) ? NAMES[name] : null);
/** @param {Runs} runs */
export const nameOf = (runs) => Object.keys(NAMES).find((n) => NAMES[n] === runs) ?? "cube";
/** The file in kernels/ that one of its kernels is in. @param {Runs} runs @param {string} kernel */
export const fileOf = (runs, kernel) => RUNS[runs].files[kernel] ?? kernel;

/**
 * What runs, and on which GPU. `runs` is there only if it isn't the cube. `mine` names one of the
 * reader's own programs, or the one that came with a link; it was made from that one (U80, js/ui/mine.js).
 * @typedef {{runs?: Exclude<Runs, "cube">, mine?: string, preset: Preset, changes: Partial<Record<(typeof SETTINGS)[number]["knob"], number>>}} Choice
 */
/** What the page calls a program of the reader's own in an address. */
const MINE = /^[a-z0-9]{1,16}$/;

/** What is chosen to run: for the cube, nothing is said. @param {Runs} runs @returns {Pick<Choice, "runs">} */
export const ofRuns = (runs) => (runs === "cube" ? {} : { runs });

/** The choice an address names; anything it doesn't name, or names wrongly, is left as the preset has it. @param {string} search @returns {Choice} */
export function choiceOf(search) {
  const q = new URLSearchParams(search), asked = q.get("gpu") ?? "", mine = q.get("mine") ?? "";
  const preset = /** @type {Preset} */ (Object.hasOwn(PRESETS, asked) ? asked : "standard");
  /** @type {Choice["changes"]} */ const changes = {};
  for (const s of SETTINGS) {
    const v = Number(q.get(s.key));
    if (/** @type {readonly number[]} */ (s.values).includes(v) && v !== PRESETS[preset][s.knob]) changes[s.knob] = v;
  }
  return { ...ofRuns(runsOf(q.get("run")) ?? "cube"), ...(MINE.test(mine) && { mine }), preset, changes };
}

/** Is what an address asks to run something that there is, or doesn't it say? A later version may have more. @param {string} search */
export function knownRun(search) {
  const run = new URLSearchParams(search).get("run");
  return run === null || runsOf(run) !== null;
}

/**
 * The address for a choice: the old one, with what runs, the preset, and the settings that differ from it.
 * It always names the first two: what the page shows by itself may change one day, and a link may not (U50).
 * @param {string} search @param {Choice} c
 */
export function searchOf(search, { runs, mine, preset, changes }) {
  const q = new URLSearchParams(search);
  for (const k of ["run", "mine", "gpu", ...SETTINGS.map((s) => s.key)]) q.delete(k);
  q.set("run", nameOf(runs ?? "cube"));
  if (mine && MINE.test(mine)) q.set("mine", mine); // the name of a guest is not for an address: the program itself is in it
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
