// Takes the pictures of the page: those of the README, and a larger set for posts, in any of
// the page's languages (R6). In headless Chrome, on a clock of the tool's own (tools/film.mjs),
// so that they come out the same whenever they are taken.
//
//     node tools/shots.mjs                    English, into ~/Downloads/glass-gpu-v<version>-media/shots/en/
//     node tools/shots.mjs --lang en,ja       other languages, or `all`
//     node tools/shots.mjs --only chip        those whose names hold "chip"
//     node tools/shots.mjs --readme           the README's own, in English, into screenshots/
//     node tools/shots.mjs --out folder
//
// A shot says where the page is, as a link does (js/ui/link.js), and what is pressed there.
// It shows nothing that a reader couldn't have on the screen. The README's pictures need ffmpeg,
// which makes them smaller.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { atOnce, ffmpeg, langsOf, mediaDir, openFilm } from "./film.mjs";
import { ROOT } from "./headless.mjs";

/** A large window; a smaller one, whose words can still be read in a small picture; and a phone. All give 1600 or 390 points at two or three pixels each. */
const SIZES = { wide: { width: 1600, height: 900, scale: 2 }, near: { width: 1200, height: 675, scale: 8 / 3 }, phone: { width: 390, height: 844, scale: 3 } };

/**
 * `at` is the address after the site; `setup` runs in the page, with the HELPERS of film.mjs;
 * `frame` is the picture that the running GPU is let come to; `part` is what is taken of the
 * page, a selector, or all of it; `readme` is the README's name for it.
 * @typedef {{name: string, at?: string, size?: keyof typeof SIZES, part?: string, setup?: string, frame?: number, readme?: string}} Shot
 */
/** The machine without the dock beside it, which is as narrow as it can be. */
const MACHINE = ".machine", DOCK = "dockwidth=280";
/** A frozen picture of the cube with two bright faces, and a thread that draws one of them. */
const CUBE = "picture=33&thread=598";
/** A cycle of it in which that thread multiplies and adds, and the other three warps of its core each do something else. */
const WORK = "cycle=6583";
/** What "Watch this thread" shows: the thread's last instruction before its pixel is written. */
const WATCH = `await press("#trail .watch");`;

/** @type {Shot[]} */
const SHOTS = [
  // the whole page
  { name: "page-laptop", readme: "page", frame: 93 },
  { name: "page-picture", at: `#view=picture&${CUBE}&cycle=8600` },
  { name: "page-chip", at: `#view=chip&${CUBE}&cycle=6040` },
  { name: "page-core", at: `#view=core&${CUBE}&${WORK}` },
  // the laptop
  { name: "laptop", size: "near", part: "#view", readme: "laptop", frame: 93 },
  { name: "laptop-chip", size: "near", part: "#view", setup: "await turn(0.14, 0.2, 2.3, -230, -250);", frame: 93 },
  { name: "laptop-behind", size: "near", part: "#view", setup: "await turn(2.9, -0.1, 1.15);" },
  { name: "laptop-network", at: "run=network", size: "near", part: "#view", frame: 320 },
  // the picture
  { name: "picture", at: `#view=picture&${CUBE}&${DOCK}`, size: "near", part: MACHINE, readme: "picture" },
  { name: "picture-half", at: `#view=picture&${CUBE}&cycle=7000&${DOCK}`, size: "near", part: MACHINE },
  // the chip and the core
  { name: "chip", at: `#view=chip&${CUBE}&cycle=6040&${DOCK}`, size: "near", part: MACHINE, readme: "chip" },
  { name: "chip-big", at: `gpu=big#view=chip&${CUBE}&cycle=900&${DOCK}`, size: "near", part: MACHINE },
  { name: "core", at: `#view=core&${CUBE}&${WORK}&${DOCK}`, size: "near", part: MACHINE, readme: "core" },
  { name: "core-plain", at: `#view=core&${CUBE}&${WORK}&code=plain&${DOCK}`, size: "near", part: MACHINE },
  { name: "core-simple", at: `cores=1&lanes=1&warps=1#view=picture&${CUBE}&${DOCK}`, size: "near", part: MACHINE, setup: WATCH },
  // the network
  { name: "network", at: `run=network#view=picture&${DOCK}`, size: "near", part: MACHINE, readme: "network", frame: 320 },
  { name: "network-frozen", at: `run=network#view=picture&picture=300&thread=700&${DOCK}`, size: "near", part: MACHINE },
  // the lessons
  { name: "lesson-race", at: "#lesson=look&dockwidth=440", size: "near", readme: "lesson", setup: "await step(4); await solve(3);" },
  { name: "lesson-neuron", at: "#lesson=neuron", size: "near", setup: "await solve();" },
  { name: "lesson-build", at: "#lesson=build", setup: "await step(2); await solve();" },
  { name: "lessons", setup: `await press("#tab-lessons");`, frame: 93 },
  // on a phone
  { name: "phone-laptop", size: "phone", frame: 93 },
  { name: "phone-picture", at: `#view=picture&${CUBE}`, size: "phone" },
  { name: "phone-core", at: `#view=core&${CUBE}&${WORK}`, size: "phone" },
  { name: "phone-network", at: "run=network#view=picture", size: "phone", frame: 320 },
  { name: "phone-lesson", at: "#lesson=look", size: "phone", setup: "await step(4); await solve(3);" },
];

const { values: o } = parseArgs({ options: { lang: { type: "string", default: "en" }, only: { type: "string", default: "" }, out: { type: "string", default: mediaDir("shots") }, readme: { type: "boolean", default: false } } });
const langs = langsOf(o.readme ? "en" : o.lang);
const shots = SHOTS.filter((s) => s.name.includes(o.only) && (!o.readme || s.readme));
if (!shots.length) { console.error(`no shot has "${o.only}" in its name; there are ${SHOTS.map((s) => s.name).join(", ")}`); process.exit(2); }

let failed = 0;
const jobs = langs.flatMap((lang) => shots.map((shot) => ({ lang, shot })));
await atOnce(jobs, 4, async (take) => {
  /** @type {import("./film.mjs").Film | null} */ let film = null;
  try {
    for (let job = take(); job; job = take()) {
      const { lang, shot } = job, size = SIZES[shot.size ?? "wide"], name = o.readme ? `screenshots/${shot.readme}.jpg` : `${lang}/${shot.name}.jpg`;
      try {
        film ??= await openFilm(size);
        await film.browser.resize(size.width, size.height, size.scale);
        await film.open(lang, shot.at ?? "");
        // the focus ring of what was pressed last says nothing in a picture
        await film.run(`${shot.setup ?? ""} document.activeElement?.blur(); await pass(500); while (S.live && S.shown.frame < ${shot.frame ?? 0}) await pass(10);`);
        const box = shot.part && (await film.browser.evaluate(`(() => { const { x, y, width, height } = document.querySelector(${JSON.stringify(shot.part)}).getBoundingClientRect(); return { x, y, width, height }; })()`));
        const image = await film.take("jpeg", box || undefined);
        if (film.browser.errors.length) throw new Error(film.browser.errors.join("; "));
        if (o.readme) {
          // sharp on a page of GitHub, and light
          const small = ffmpeg(["-f", "image2pipe", "-c:v", "mjpeg", "-i", "-", "-vf", `scale=${shot.part ? 1200 : 1600}:-2:flags=lanczos`, "-q:v", "3", join(ROOT, name)]);
          await small.write(image);
          await small.end();
        } else {
          mkdirSync(resolve(o.out, lang), { recursive: true });
          writeFileSync(resolve(o.out, name), image);
        }
        console.log(name);
      } catch (e) { failed++; console.log(`FAIL ${name}: ${e instanceof Error ? e.message : e}`); }
    }
  } finally { await film?.browser.close(); }
});
process.exit(failed ? 1 : 0);
