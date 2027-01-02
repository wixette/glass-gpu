// Takes the pictures of the page: those of the README, and a larger set for posts, in any of
// the page's languages (R6). In headless Chrome, on a clock of the tool's own (tools/film.mjs),
// so that they come out the same whenever they are taken.
//
//     node tools/shots.mjs                    English, into ~/Downloads/glass-gpu-v<version>-media/shots/en/
//     node tools/shots.mjs --lang en,ja       other languages, or `all`
//     node tools/shots.mjs --only chip        those whose names hold "chip"
//     node tools/shots.mjs --readme           the README's own and the one for links, in English, into screenshots/
//     node tools/shots.mjs --out folder
//
// A shot says where the page is, as a link does (js/ui/link.js), and what is pressed there.
// It shows nothing that a reader couldn't have on the screen, except for the numbers that some
// carry, for the text beside the picture. The README's pictures need ffmpeg,
// which makes them smaller.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { atOnce, ffmpeg, langsOf, mediaDir, openFilm } from "./film.mjs";
import { ROOT } from "./headless.mjs";

/** A large window; a smaller one, whose words can still be read in a small picture; a high one, for a whole dialog; a phone; and the shape that links are shown in. */
const SIZES = { wide: { width: 1600, height: 900, scale: 2 }, near: { width: 1200, height: 675, scale: 8 / 3 }, high: { width: 1200, height: 1100, scale: 2 }, phone: { width: 390, height: 844, scale: 3 }, link: { width: 1280, height: 640, scale: 2 } };

/**
 * `at` is the address after the site; `setup` runs in the page, with the HELPERS of film.mjs;
 * `frame` is the picture that the running GPU is let come to; `part` is what is taken of the
 * page, a selector, or all of it; `marks` are the parts that get a number, from 1, several of
 * them the same if a selector finds several; `readme` is the README's name for it.
 * @typedef {{name: string, at?: string, size?: keyof typeof SIZES, part?: string, setup?: string, frame?: number, marks?: string[], readme?: string}} Shot
 */
/** The machine without the dock beside it, which is as narrow as it can be. */
const MACHINE = ".machine", DOCK = "dockwidth=280";
/** A frozen picture of the cube with two bright faces, and a thread that draws one of them. */
const CUBE = "picture=33&thread=598";
/** A cycle of it in which that thread multiplies and adds, and the other three warps of its core each do something else. */
const WORK = "cycle=6583";
/** What "Watch this thread" shows: the thread's last instruction before its pixel is written. */
const WATCH = `await press("#trail .watch");`;

/** What a shared link shows, of the page (index.html, og:image) and of the repository: the laptop, with the name and a line beside it. It is seen small, so there is little on it. The line is in English, and in Chinese for the Chinese set. */
const CARD = `
  $("#viewbar").style.display = "none";
  $("#stage").style.cssText = "position:fixed;inset:0;z-index:8;grid:'view' 100% / 100%";
  await pass(500);
  await turn(0, 0, 0.95, 260, 4);
  const card = document.createElement("div");
  card.style.cssText = "position:fixed;z-index:9;left:72px;top:0;bottom:0;width:440px;display:flex;flex-direction:column;justify-content:center;gap:30px;color:#fff;font-size:40px;line-height:1.25;font-weight:600";
  card.innerHTML = '<img src="images/logo-text.svg" alt="" style="width:400px" /><span>' + (document.documentElement.lang === "zh" ? "用来学习的<br>GPU 模拟器，<br>就在浏览器里" : "A GPU simulator<br>for learning,<br>in your browser") + '</span>';
  document.body.append(card);
  await card.querySelector("img").decode();`;

/** The dialog with the programs, once the GPU has drawn a picture for each. */
const PICK = `await press("#pick"); while (document.querySelectorAll("#pickDialog canvas").length < 5) await pass(20);`;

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
  // the player, while the GPU runs and once it is frozen, and the choice of what runs
  { name: "player-running", at: `#${DOCK}`, size: "near", part: ".player", readme: "player-running", frame: 33 },
  { name: "player-frozen", at: `#view=picture&${CUBE}&${WORK}&closeup=open&${DOCK}`, size: "near", part: ".player", marks: ["#freeze", "#play", "#back, #step", "#speed", "#timeline", "#more, #closeup"], readme: "player-frozen" },
  { name: "pick", size: "high", part: "#pickDialog", setup: PICK, frame: 93, readme: "pick" },
  { name: "setup", size: "high", part: "#gpuDialog", setup: `await press("#setup");`, frame: 93, readme: "setup" },
  // the network
  { name: "network", at: `run=network#view=picture&${DOCK}`, size: "near", part: MACHINE, readme: "network", frame: 320 },
  { name: "network-frozen", at: `run=network#view=picture&picture=300&thread=700&${DOCK}`, size: "near", part: MACHINE },
  // the lessons
  { name: "lesson-race", at: "#lesson=look&dockwidth=440", size: "near", readme: "lesson", setup: "await step(4); await solve(3);" },
  { name: "lesson-neuron", at: "#lesson=neuron", size: "near", setup: "await solve();" },
  { name: "lesson-build", at: "#lesson=build", setup: "await step(2); await solve();" },
  { name: "lessons", setup: `await press("#tab-lessons");`, frame: 93 },
  // for links
  { name: "social", size: "link", setup: CARD, readme: "social", frame: 93 },
  // on a phone
  { name: "phone-laptop", size: "phone", frame: 93 },
  { name: "phone-picture", at: `#view=picture&${CUBE}`, size: "phone" },
  { name: "phone-core", at: `#view=core&${CUBE}&${WORK}`, size: "phone" },
  { name: "phone-network", at: "run=network#view=picture", size: "phone", frame: 320 },
  { name: "phone-lesson", at: "#lesson=look", size: "phone", setup: "await step(4); await solve(3);" },
];

/** Puts the numbers on the page, each on the upper left corner of its part, or beside the rows of the timeline, whose names are above them. @param {string[]} marks */
const mark = (marks) => `${JSON.stringify(marks)}.forEach((q, i) => document.querySelectorAll(q).forEach((e) => {
  const { x, y, height } = e.getBoundingClientRect(), m = document.createElement("b");
  m.textContent = i + 1;
  m.style.cssText = "position:fixed;z-index:9;left:" + (x - 7) + "px;top:" + (q === "#timeline" ? y + height / 2 : y - 9) + "px;width:20px;height:20px;border-radius:50%;background:#fff;color:#0d1719;box-shadow:0 0 0 2px #142124;font:700 13px/20px sans-serif;text-align:center";
  document.body.append(m);
}));`;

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
        await film.run(`${shot.setup ?? ""} document.activeElement?.blur(); await pass(500); while (S.live && S.shown.frame < ${shot.frame ?? 0}) await pass(10); ${shot.marks ? mark(shot.marks) : ""}`);
        const box = shot.part && (await film.browser.evaluate(`(() => { const { x, y, width, height } = document.querySelector(${JSON.stringify(shot.part)}).getBoundingClientRect(); return { x, y, width, height }; })()`));
        const image = await film.take("jpeg", box || undefined);
        if (film.browser.errors.length) throw new Error(film.browser.errors.join("; "));
        if (o.readme) {
          // sharp on a page of GitHub, and light
          const small = ffmpeg(["-f", "image2pipe", "-c:v", "mjpeg", "-i", "-", "-vf", `scale=${shot.size === "link" ? size.width : shot.part ? 1200 : 1600}:-2:flags=lanczos`, "-q:v", "3", join(ROOT, name)]);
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
