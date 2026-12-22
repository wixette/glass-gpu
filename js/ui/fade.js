// While the GPU plays, a lane doesn't jump from the color of one state to the next: it fades
// (U46). Many lanes that jump many times a second are flashes, which can set off seizures; the
// limit is WCAG 2.2, 2.3.1, and tools/try-flashes.mjs measures it. Where a lane changes faster
// than one can see, its color becomes a mixture, which says how much it works.

/** How long a lane takes for most of the way, in ms. */
const MOST = 200;

export function createFade() {
  /** The numbers that each lane is drawn with now. @type {Map<number, number[]>} */ const shown = new Map();
  let on = false, last = 0, share = 1;
  return {
    /** A drawing begins. When nothing plays, every lane has the color of its state at once. @param {boolean} playing @param {number} now  in ms */
    begin(playing, now) {
      if (!playing) shown.clear();
      share = on ? 1 - Math.exp(-Math.max(0, now - last) / MOST) : 1;
      on = playing; last = now;
    },
    /** Does anything fade now? */
    get on() { return on; },
    /**
     * A part of the way from what a lane was drawn with last to what it is now.
     * @param {number} key  which lane @param {number[]} target @returns {number[]}
     */
    to(key, target) {
      const was = shown.get(key);
      if (!was) { shown.set(key, [...target]); return target; }
      for (let i = 0; i < target.length; i++) was[i] += (target[i] - was[i]) * share;
      return was;
    },
  };
}
/** @typedef {ReturnType<typeof createFade>} Fade */
