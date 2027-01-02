# Development

There is nothing to build: everything is plain JavaScript modules, which the page loads as they are. For the checks you need Node.js 24 (22 or later works) and pnpm.

```
pnpm install
pnpm check:refs   # no local paths or broken links
pnpm typecheck    # the JSDoc types of the page, the tests and the tools, checked strictly (tsconfig.json); nothing is compiled
pnpm test         # everything in tests/, and the tests of the tools
```

GitHub runs them on every push, together with the license check (`reuse lint`) and a short try in Chrome (`tools/try-faults.mjs`).

`tests/gpu/model.js` is a second model of the GPU, written from the documents alone. The engine must agree with it in every cycle of random programs on random sizes. After a change to the engine, try many more: `PROGRAMS=5000 SEED=7 node --test tests/gpu/model.test.js`.

## Writing

**English is in US spelling,** in every text of the page, in the documents and in the code: color, gray, neighbor, toward, labeled. `tests/ui/spelling.test.js` looks for the common British forms.

## Trying the page

Any web server for the repository's folder will do, for example:

```
pnpm serve        # python3 -m http.server 8000, then open http://localhost:8000/
```

Other languages need more room than English. The layout tools below try the page in all of them, and also with every English word about 40% longer; `tools/long-words.mjs` makes them, and the tools' own server sends them, so the page itself knows nothing of it.

`node tools/try-page.mjs [folder]` tries it in headless Chrome, as [the plan](../design/mvp-plan.md) asks of each release: at the four sizes of the UI design, in English and with long words. It measures how many pictures a second the cube turns at, how long freezing takes, and playing; does the same with the neural network; opens the picture, the chip and a core with its close-up, checks that there is work to see in them right after freezing, and that nothing is cut off or larger than the window; also with the processor slowed down, and saves a screenshot of each size in the folder. It fails if the page throws or misses a target. Chrome is found at its usual place, or set `CHROME`.

`node tools/try-lessons.mjs [folder]` plays every lesson in the same way, with "Do it for me", at the same sizes, in English and with long words, or in the languages that are named (`zh-phone`), and only some lessons if a third argument names them (`0,1,2,3`). It checks that each step opens, waits for its task or guess and can be done, that a guess isn't given away and then says how it turned out, that every question of "Check yourself" can be answered and says why, that a step and a lesson can start over, and that the focus stays in the card. It takes several minutes, since it watches the runs at their own speed. Both take sizes as a second argument, such as `en-phone,long-phone`, so that parts can run at the same time; the speeds `try-page.mjs` measures are only right when nothing else runs.

`node tools/try-links.mjs` sets the page up in ten ways, on the smallest and the largest GPU, and opens the link that Share gives for each: everything must be as it was, field by field. It also checks what the browser keeps for the next visit, Back and Forward, that a step unfolds the program, that a lesson leaves nothing behind, that a changed GPU can be reset, and that a link opens each step of each lesson. It takes about four minutes; its parts (`links`, `kept`, `views`, `lessons`, `reset`, `steps`) can be named, such as `kept,links`, and run at the same time.

All of these start the installed Chrome without a window, through `tools/headless.mjs`, each with a profile of its own in the temporary folder. It goes away with the script, also when that fails or is stopped: a Chrome left behind can keep one's own from opening. If a script is killed outright, a small watcher process does it. `pgrep -fl glass-gpu-headless-` lists any that run.

`node tools/try-layout.mjs [folder]` resizes the page through 30 windows, from a small phone to a wide screen, at every level, in every language and with long words, with the cube, with the neural network and with a program of one's own that has the longest name, in about a minute for two languages. It checks what [principle P13](ui-design.md#p13-everything-stands-on-an-edge) asks: that no part moves between levels, that the panel stands on its edge, and that nothing is cut off. It saves a screenshot of each window that fails. Run it after every change to `css/style.css`.

`node tools/try-flashes.mjs [gpu] [width] [height] [network]` counts how much of the stage flashes while the GPU plays, and `node tools/try-offline.mjs` opens the page without a network after a first visit.

`node tools/try-editor.mjs [parts] [folder]` writes in the Program view as a reader would: a change, a mistake, undo, the clipboard, the original again; what stays after a refresh, a link and a lesson; strange programs, also one that never ends, in every view; the network; programs of one's own, their names, and the two dialogs; programs in links, from Share to "Keep it as mine"; links that try to do harm, which must not run anything in the page; and a phone. It takes about 40 seconds.

`node tools/try-faults.mjs [parts] [folder]` tries what is unusual or goes wrong: strange addresses, a picture too long to be recorded whole, programs that stop with an error, files that don't come, and an engine that fails. The page must say what is so, and never stand still without a word. It takes about 20 seconds, and GitHub runs it too.

### Which checks, and when

Playing every lesson at every size takes minutes, so not every change gets every check (the owner's rule, 2026-12-23):

| When | What runs |
|---|---|
| Every commit | `pnpm check:refs`, `pnpm typecheck`, `pnpm test`, and what has changed is tried in a real browser, with screenshots. For documents alone, `pnpm check:refs` |
| Layout or texts changed | `try-layout.mjs` |
| Lessons or the player changed | `try-lessons.mjs` with `en-laptop,en-phone` |
| The simulator, the drawing or the timing changed | `try-page.mjs`, with nothing else running |
| What is recorded, what the page asks the Worker, or how it starts | `try-faults.mjs` |
| The Program view, the dialog of the programs, programs in links, or the assembler | `try-editor.mjs` |
| The lanes' colors or the playing changed | `try-flashes.mjs` |
| Links, what the browser keeps, Back and Forward, what a lesson leaves behind, or the GPU dialog | `try-links.mjs` |
| The list of files or `sw.js` changed | `try-offline.mjs` |
| The 3D laptop, dragging and keys, or a browser feature not used before | a short try in Firefox and in Safari's engine |

**The full check** is all of them at every size, in English and with long words, with the lessons in all three browsers. It runs:

1. before a release;
2. after a change that reaches the whole page: its structure, the shared styles, the lesson player, or a new version of a library;
3. at the end of a batch of fixes, such as those from a manual test;
4. when the owner asks.

Whoever makes a change says which checks ran and which didn't.

## Screenshots and videos

The README's pictures, and a larger set for posts, are taken from the page itself in headless Chrome:

```
node tools/shots.mjs --readme        # the README's pictures and the one for links, into screenshots/ (needs ffmpeg)
node tools/shots.mjs                 # all of them in English, into ~/Downloads/glass-gpu-v<version>-media/shots/en/
node tools/shots.mjs --lang en,ja    # in other languages, or `--lang all`
```

`--only <name>` takes those whose names hold it. Each shot in [tools/shots.mjs](../tools/shots.mjs) names a place in the page as a link does, and what is pressed there, so it shows nothing that a reader couldn't have on the screen. A shot can put numbers on some parts of the page, for the text beside the picture.

The page runs on a clock that the tool moves on ([tools/film.mjs](../tools/film.mjs)), so a picture is the same whenever it is taken: the same turn of the cube, the same cycle. The GPU's Worker keeps the real clock, and the tool's waits for each of its answers.

After a change to the page that can be seen in them, take the README's pictures again.

`node tools/video.mjs`, with the same `--lang`, `--only` and `--out`, makes short clips: the laptop turning, the way from its screen into a core, the race against a simple processor, and the network learning. They are 1920 × 1080 in MP4, without sound, made frame by frame on the same clock, so they are smooth however long the frames take. A drawn mouse pointer shows what is pressed. The scenes are listed in [tools/video.mjs](../tools/video.mjs).

## The page's files

Four more commands write files that are made from others:

```
pnpm icons        # writes the logo's files and the icons in images/ from js/scene/logo.js, with Chrome
pnpm diagrams     # writes the diagrams in docs/images/ from the simulator's own tables
pnpm vendor       # copies three.js, the font and the icons from node_modules into vendor/
pnpm stamp        # writes the version into every file name the page uses
pnpm version X.Y.Z  # sets the version, then stamps
```

The diagrams take their numbers from `js/gpu/config.js` and `js/gpu/isa.js`, and a test fails while one of them is older than its numbers. What they draw is in [tools/diagrams.mjs](../tools/diagrams.mjs).

Every file the page names carries the version (`?v=` and the version), and its import map gives every module the same, so a cache can't serve an old file after a release. The tests fail while the page and `package.json` disagree, or `vendor/` and `node_modules`. The Worker's modules can't be mapped, so the page renews them itself after a release ([app-architecture.md](app-architecture.md), section 5).

## Trying the machine

A few lines in Node.js show what the machine can do without the page. Save them as a `.mjs` file in the repository's root:

```js
import { PRESETS } from "./js/gpu/config.js";
import { createTrace } from "./js/gpu/trace.js";
import { finish, openSession } from "./js/run/session.js";
import { CUBE, cube } from "./js/workloads/cube.js";
import { KERNELS } from "./tests/kernels.js";

const session = openSession({ config: PRESETS.standard, workload: cube, programs: KERNELS });
const { cycles, output, recording } = finish(session.freeze(0));
console.log(`${cycles} cycles`);
for (let y = 0; y < 30; y++) console.log([...output.slice(y * 48, y * 48 + 48)].map((c) => (c === 0x101820 ? "  " : "##")).join(""));

const trace = createTrace(session.config, recording);
console.log(trace.writerOf(CUBE.image + 15 * 48 + 24)); // who drew the pixel in the middle?
```

## Versions and branches

The version is in `package.json`. Each release is developed on a branch `dev-vX.Y.Z` and merged into `main` by a pull request. [CHANGELOG.md](../CHANGELOG.md) lists what changed, and the [plan](../design/mvp-plan.md) what is to come.
