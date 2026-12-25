// Makes short clips of the page for posts, in any of its languages (R6): 1920 × 1080, H.264 in
// MP4, without sound. Needs ffmpeg.
//
//     node tools/video.mjs                    English, into ~/Downloads/glass-gpu-v<version>-media/videos/en/
//     node tools/video.mjs --lang en,ja       other languages, or `all`
//     node tools/video.mjs --only race        those whose names hold "race"
//     node tools/video.mjs --fps 30 --out folder
//
// Frame by frame, on a clock of the tool's own (tools/film.mjs): it moves the page on by a
// frame, takes it, and so on. So a clip is smooth, and everything in it goes at the speed it has
// for a reader with a quick computer, however long the frames take to make. What happens is
// done with a mouse, whose pointer is drawn into the page.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { atOnce, ffmpeg, langsOf, mediaDir, openFilm } from "./film.mjs";

/** The page is 1280 × 720 points, so that its words can be read in a clip of 1920 × 1080. */
const SIZE = { width: 1280, height: 720, scale: 1.5 };

/**
 * What a scene can do. A place is a selector, whose middle is meant, or points across and down.
 * @typedef {string | [number, number]} Place
 * @typedef {object} Take
 * @property {(seconds: number) => Promise<void>} hold  lets the page go on
 * @property {(to: Place, seconds?: number) => Promise<void>} move  the pointer goes there
 * @property {(to: Place) => Promise<void>} press  it goes there and presses
 * @property {(x: number, y: number, seconds: number) => Promise<void>} drag  from where it is, so many points
 * @property {(js: string) => Promise<any>} run  code in the page, with the HELPERS of film.mjs, off the record
 */
/** `at` is the address, as in shots.mjs; `setup` runs off the record; `pointer` is where it is at first, or null without one. @typedef {{name: string, at: string, setup?: string, pointer: [number, number] | null, script: (t: Take) => Promise<void>}} Scene */

/** The laptop alone, as large as the window under the top bar, where the stage's own room begins. */
const ALONE = `const css = document.createElement("style"); css.textContent = ".stage { position: fixed !important; inset: 0; z-index: 9; } .viewbar { display: none !important; }"; document.head.append(css); await pass(500);`;

/** @type {Scene[]} */
const SCENES = [
  {
    // once around the laptop, with the picture turning on its screen
    name: "1-laptop", at: "", setup: ALONE, pointer: null,
    async script(t) {
      await t.move([1210, 330], 0.1);
      await t.hold(0.9);
      await t.drag(-1142, 0, 8);
      await t.hold(2.2);
    },
  },
  {
    // from the laptop's screen to a pixel, to the thread that made it, and its core at work
    name: "2-into-a-core", at: "#dockwidth=280", pointer: [800, 450],
    async script(t) {
      await t.hold(1);
      await t.press([500, 220]);
      await t.hold(2.4);
      await t.press("#freeze");
      await t.hold(1);
      await t.press([452, 285]);
      await t.hold(1.8);
      await t.press("#trail .watch");
      await t.hold(2);
      // back to when this thread had just begun
      await t.press(await t.run(`const r = $("#timeline").getBoundingClientRect(); return [r.x + r.width * 0.316, r.y + r.height * 0.55];`));
      await t.hold(1);
      for (let i = 0; i < 3; i++) { await t.press("#next"); await t.hold(0.5); }
      await t.press("#speed");
      await t.press('#speeds [data-value="30"]');
      await t.press("#play");
      await t.move([560, 500]);
      await t.hold(3.5);
      await t.press('.rail [data-v="chip"]');
      await t.move([560, 520]);
      await t.hold(4);
    },
  },
  {
    // the first lesson's race against a simple processor
    name: "3-race", at: "#lesson=look", setup: "await step(4);", pointer: [800, 480],
    async script(t) {
      await t.hold(1.5);
      await t.press("#sheet .options button:nth-of-type(3)");
      await t.hold(1);
      await t.press("#play");
      await t.move([530, 490], 0.8);
      await t.hold(9);
    },
  },
  {
    // the network learns to tell two kinds of points apart, then says who made a pixel
    name: "4-learning", at: "run=network#view=picture&dockwidth=280", pointer: [400, 515],
    async script(t) {
      await t.hold(13);
      await t.press("#freeze");
      await t.hold(0.8);
      await t.press([330, 240]);
      await t.hold(1.2);
      await t.press([520, 330]);
      await t.hold(2);
    },
  },
];

/** The pointer: an arrow over everything, and a ring where it presses. */
const POINTER = `(() => {
  const e = document.createElement("div");
  e.style.cssText = "position: fixed; left: 0; top: 0; z-index: 99; pointer-events: none; will-change: transform";
  e.innerHTML = '<svg width="60" height="60" viewBox="-30 -30 60 60" style="position: absolute; left: -30px; top: -30px; overflow: visible"><circle r="0" fill="none" stroke="#ffb020" stroke-width="3"/><path d="M0 0V19.5L4.6 15.3 7.9 22.6 11.4 21 8.2 13.9H14.2Z" fill="#fff" stroke="#000" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  document.body.append(e);
  const ring = e.querySelector("circle");
  // \`since\`: seconds since the last press
  film.pointer = (x, y, since) => { e.style.transform = "translate(" + x + "px, " + y + "px)"; const k = Math.min(1, since / 0.45); ring.setAttribute("r", 6 + 18 * k); ring.setAttribute("opacity", 1 - k); };
})()`;

const { values: o } = parseArgs({ options: { lang: { type: "string", default: "en" }, only: { type: "string", default: "" }, out: { type: "string", default: mediaDir("videos") }, fps: { type: "string", default: "60" } } });
const FPS = Number(o.fps), langs = langsOf(o.lang), scenes = SCENES.filter((s) => s.name.includes(o.only));
if (!(FPS > 0)) { console.error(`no number of frames a second: ${o.fps}`); process.exit(2); }
if (!scenes.length) { console.error(`no scene has "${o.only}" in its name; there are ${SCENES.map((s) => s.name).join(", ")}`); process.exit(2); }

/** Slow at both ends. @param {number} k  0 to 1 */
const ease = (k) => k * k * (3 - 2 * k);

/** @param {import("./film.mjs").Film} film @param {string} lang @param {Scene} scene */
async function shoot(film, lang, scene) {
  const { send, evaluate, errors } = film.browser, name = `${lang}/${scene.name}.mp4`;
  mkdirSync(resolve(o.out, lang), { recursive: true });
  await film.open(lang, scene.at);
  if (scene.setup) await film.run(scene.setup);
  await film.run("document.activeElement?.blur();");
  if (scene.pointer) await evaluate(POINTER);
  const clip = ffmpeg(["-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", resolve(o.out, name)]);
  let [x, y] = scene.pointer ?? [SIZE.width / 2, SIZE.height / 2], frames = 0, pressed = -9, down = false;
  const mouse = (/** @type {string} */ type) => send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" && !down ? "none" : "left", buttons: down ? 1 : 0, clickCount: type === "mouseMoved" ? 0 : 1 });
  async function frame() {
    await evaluate(`film.pointer?.(${x}, ${y}, ${frames / FPS - pressed}); film.frame(${1000 / FPS})`);
    await clip.write(await film.take("jpeg"));
    frames++;
  }
  /** @param {number} toX @param {number} toY @param {number} seconds */
  async function glide(toX, toY, seconds) {
    const [fromX, fromY, n] = [x, y, Math.max(1, Math.round(seconds * FPS))];
    for (let i = 1; i <= n; i++) { x = fromX + (toX - fromX) * ease(i / n); y = fromY + (toY - fromY) * ease(i / n); await mouse("mouseMoved"); await frame(); }
  }
  /** @type {Take} */
  const take = {
    run: film.run,
    async hold(seconds) { for (let i = Math.round(seconds * FPS); i > 0; i--) await frame(); },
    async move(to, seconds) {
      const at = typeof to === "string" ? await evaluate(`(() => { const e = document.querySelector(${JSON.stringify(to)}); if (!e || e.disabled) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`) : to;
      if (!at) throw new Error(`nothing to press at ${to}`);
      await glide(at[0], at[1], seconds ?? Math.min(0.9, 0.25 + Math.hypot(at[0] - x, at[1] - y) / 900));
    },
    async press(to) {
      await take.move(to);
      await take.hold(0.12);
      pressed = frames / FPS;
      down = true; await mouse("mousePressed");
      down = false; await mouse("mouseReleased");
      await take.hold(0.3);
    },
    async drag(dx, dy, seconds) { down = true; await mouse("mousePressed"); await glide(x + dx, y + dy, seconds); down = false; await mouse("mouseReleased"); },
  };
  try {
    await scene.script(take);
    if (errors.length) throw new Error(errors.join("; "));
  } finally { await clip.end(); }
  console.log(`${name}  ${(frames / FPS).toFixed(1)} s`);
}

let failed = 0;
await atOnce(langs.flatMap((lang) => scenes.map((scene) => ({ lang, scene }))), 4, async (next) => {
  const film = await openFilm(SIZE);
  try {
    for (let job = next(); job; job = next()) {
      try { await shoot(film, job.lang, job.scene); } catch (e) { failed++; console.log(`FAIL ${job.lang}/${job.scene.name}: ${e instanceof Error ? e.message : e}`); }
    }
  } finally { await film.browser.close(); }
});
process.exit(failed ? 1 : 0);
