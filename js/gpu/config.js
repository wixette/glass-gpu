// The machine's size and speed: the three presets, and the knobs with their limits.

/**
 * @typedef {object} Config
 * @property {number} cores
 * @property {number} lanes     threads in a warp
 * @property {number} warps     warps a core has room for
 * @property {number} blocks    blocks a core works on at once, at most
 * @property {number} channels  memory channels
 * @property {number} queue     requests each core can have waiting per channel (at least `lanes`)
 * @property {number} latency   cycles from a channel accepting a request until it is done
 * @property {number} alu       cycles until most results can be used
 * @property {number} special   cycles until the special unit's results can be used
 * @property {number} branch    cycles until a warp's next instruction after a branch
 */

/** Words that travel together: the lanes of a warp that touch one line share a request. */
export const LINE = 8;
/** A launch that takes longer is stopped. The slowest GPU that the page offers needs 14.2 million for the network's picture. */
export const CYCLE_LIMIT = 20_000_000;

const SPEED = { latency: 24, alu: 4, special: 16, branch: 2 };

/** @type {Record<"tiny" | "standard" | "big", Config>} */
export const PRESETS = {
  tiny: { cores: 2, lanes: 4, warps: 1, blocks: 1, channels: 4, queue: 16, ...SPEED },
  standard: { cores: 4, lanes: 8, warps: 4, blocks: 1, channels: 4, queue: 16, ...SPEED },
  big: { cores: 8, lanes: 32, warps: 4, blocks: 1, channels: 32, queue: 32, ...SPEED },
};

/** The smallest and largest value of each knob. @type {Record<keyof Config, [number, number]>} */
export const LIMITS = {
  cores: [1, 8],
  lanes: [1, 32],
  warps: [1, 8],
  blocks: [1, 8],
  channels: [1, 32],
  queue: [1, 64],
  latency: [1, 400],
  alu: [1, 64],
  special: [1, 64],
  branch: [1, 64],
};

/**
 * A preset with some knobs changed. Throws a RangeError for a value the machine can't
 * have. A queue too short for a warp whose lanes all go to one channel would stop the
 * machine forever, so it is never shorter than a warp is wide.
 * @param {keyof typeof PRESETS | Config} base
 * @param {Partial<Config>} [knobs]
 * @returns {Config}
 */
export function configure(base, knobs = {}) {
  const config = { ...(typeof base === "string" ? PRESETS[base] : base), ...knobs };
  config.queue = Math.max(config.queue, config.lanes);
  for (const name of /** @type {(keyof Config)[]} */ (Object.keys(LIMITS))) {
    const [low, high] = LIMITS[name], value = config[name];
    if (!Number.isInteger(value) || value < low || value > high) throw new RangeError(`${name} must be a whole number from ${low} to ${high}, not ${value}`);
  }
  return config;
}

/** Threads a core has room for: the largest block there can be. @param {Config} config */
export const coreThreads = (config) => config.lanes * config.warps;
