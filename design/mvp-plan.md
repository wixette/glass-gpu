# The plan to v1.0.0

**Status:** agreed on 2026-12-17 ([R1 to R4](open_questions.md#r-releases)). v0.0.1 and v0.0.2 were released on 2026-12-18, v0.0.3 on 2026-12-19, v0.0.4, v0.0.5 and v0.0.6 on 2026-12-22, v0.1.0 on 2026-12-25, and v1.0.0 on 2026-12-31. The plan is done; what may follow is [below](#after-v100).

v1.0.0 is the first public release (A1, A3): Get started and eight lessons, on the cube and the neural network, in ten languages. This plan says in which order it is built, and how we know that each part is done. What to build is in [gpu-architecture.md](../docs/gpu-architecture.md), [isa.md](../docs/isa.md), [app-architecture.md](../docs/app-architecture.md) and [ui-design.md](../docs/ui-design.md).

## The releases

Each pre-release is something the owner can use and judge, on its own branch `dev-v0.x.y`, and ends with a pull request to `main`.

| Release | In one sentence | What is new |
|---|---|---|
| **v0.0.1** | The machine runs, without a page | `js/gpu/`, the session, the six kernels and their two workloads; the project's tools, tests and licenses |
| **v0.0.2** | The cube turns in the browser, and can be frozen | The Worker; the page with rail, player, dock and status line; laptop (flat) and picture with its trail; the timeline |
| **v0.0.3** | You can go inside | Chip and core; single cycles; the kernels in plain words; choosing and changing the GPU; the corners and triangles on the picture, from each workload's description of its memory (U13) |
| **v0.0.4** | It teaches | Lessons with tasks, guesses and comparisons; Get started and lessons 1 to 3; References |
| **v0.0.5** | It learns | The neural network, sorting points and then learning to; the training loss; lessons 4 and 5 |
| **v0.0.6** | It begins where you are | The lessons reviewed and improved for students who know a CPU but no GPU (U32 to U36), and their buttons and steps made clearer (U37 to U42) |
| **v0.1.0** | It is ready for everyone | The 3D laptop; nine more languages; links to a lesson or a cycle; works offline; checks on slow computers, phones and with screen readers; a real README, and scripts for screenshots and videos (R6) |
| **v1.0.0** | Public | No new features: corrections from early testers of v0.1.0, a review of all code and documents, the pictures taken again, and nothing says "preview" any more (R6, R7; [step by step](#v100-step-by-step)) |

### Why in this order

- **The machine comes first** because everything the page shows must come from it (P8). Its mistakes are cheapest to find while there is no page.
- **The cube comes before the neural network** because its data, views and two lessons have been tried in the mockups. What we learn there makes the second workload cheap.
- **Lessons come before the second workload,** so that the way they work is settled when there are five of them to write.
- **Languages come last,** when the English texts no longer change. Every text is in a language file from v0.0.2 on, and the made-up language with long words is checked all the time.

## When a release is done

For every release:

- All tests pass, on the developer's computer and on GitHub.
- It has been tried in Chrome, Firefox and Safari, and at the four sizes of the UI design.
- The documents in `docs/` say what the program does.
- The owner has tried it.

And for each one:

| Release | It is done when |
|---|---|
| **v0.0.1** | Every instruction gives the results written by hand. Every kernel gives the same bits as its plain-JavaScript reference on Tiny, Standard and Big. Small kernels take the number of cycles worked out by hand. A frame replayed from any point is identical to the first run. The cube frame of the mockups takes the same 11,903 cycles, or we can say why not. (It takes 11,916: each launch now starts with every turn at the first core and warp, as [gpu-architecture.md](../docs/gpu-architecture.md#the-same-every-time) says. The 24,613 instructions are the same) |
| **v0.0.2** | The cube turns at 10 pictures per second or more on Standard. Freezing takes less than a tenth of a second. Every pixel's trail is right |
| **v0.0.3** | The checks of the mockups pass on the real page: nothing moves by itself, the numbers shown can be recomputed, everything fits at all four sizes. Everything can be done by keyboard |
| **v0.0.4** | A test plays every lesson as a learner would, and also with "Show me". No guess is given away. Every number in a lesson's text is measured by the test, not typed in |
| **v0.0.5** | 200 training steps take less than 10 seconds. (The machine takes 1.1 seconds for them, and 9.7 with a picture of each step. The page shows at most 20 pictures a second on purpose, so there they take about 10.) The same lesson tests pass for lessons 4 and 5 |
| **v0.0.6** | A test checks how the lessons teach: one new word in a step at most, none used before it is explained, no more than 45 words before a task (50 since v1.0.0, [U72](open_questions.md#u72-the-lessons-as-a-teacher-sees-them)). All goals of the last lesson can be reached. Early testers who know no GPU play the lessons again, once it is released |
| **v0.1.0** | Every text exists in all ten languages and fits. The page works without a network after the first visit. Nothing flashes faster than the accessibility limit. The owner finishes a lesson on a phone. The README shows and says what a visitor can do, and one command each takes its pictures and the videos again |
| **v1.0.0** | Everything the testers found is corrected, or put off by the owner. Nothing found in the reviews is left without an answer. No text says "preview", and search engines may list the page. The full check passes, and the owner has played every lesson, on a computer and on a phone |

## v1.0.0, step by step

Agreed on 2026-12-25 ([R7](open_questions.md#r7-what-v100-consists-of)). The testers' findings can come at any time; the other steps go in this order, so that nothing is polished or photographed that a later step changes.

1. **What early testers find in v0.1.0.** A few people try the live site, and the owner passes on what they find. Each finding goes into the table below. A fault is corrected. A question of design becomes an entry in [open_questions.md](open_questions.md), with options, for the owner to choose.
2. **The code review,** all of it, file by file:
   - faults, and cases that no test tries;
   - what is no longer used, or is there twice, and comments that no longer say what the code does;
   - the largest files, `js/ui/page.js` first: whether to divide them;
   - safety: what comes from an address or from the browser's store is never trusted;
   - what can't be changed after the release: the fields of links (P12), the names in the browser's store, and `sw.js`, which must always be able to replace itself;
   - the tools and the tests, and whether the libraries are up to date.

   What is found is listed for the owner first, faults apart from tidying.
3. **The review of the documents:** that `docs/` and the README say what is true now, without repeating each other; every link; US spelling; whether a newcomer finds the way. The texts on the page too, in English first. The other languages follow what changes.
4. **What the public sees first:**
   - "Preview" goes from the page's title, Get started, About, the README and the comments that explain it, in all ten languages.
   - Search engines may list the page: `noindex` goes from `index.html`.
   - A title and a description of the page for them, and what a link to the page shows when it is shared. The words come to the owner first ([U75](open_questions.md#u75-how-the-page-introduces-itself-to-search-engines)).
   - A picture for links to the repository, made from our screenshots. The owner uploads it, in the repository's settings on GitHub.
5. **The pictures and clips taken again,** with the tools of R6.
6. **The full check, and tests by hand** by the owner: every lesson once, on a computer and on a phone; Firefox, Safari and Chrome; installed and without a network; with a screen reader; coming from v0.1.0 to the new release.
7. **The release,** when the owner asks for it. It is the first that isn't marked as a pre-release.

### Found in v0.1.0

| Found by | What | What became of it |
|---|---|---|
| Early testers | "Plain words" in the code panel isn't recognized as a program, and lesson 1 begins with it | [U64](open_questions.md#u64-a-program-that-is-recognized-as-one): one list, with comments that fold as in a code editor |
| The owner | Comments at the ends of the program's lines are cut off | [U65](open_questions.md#u65-comments-at-the-ends-of-lines-that-are-cut-off): one that doesn't fit stands above its instruction |
| The owner | The comments of sections and of lines look the same | [U66](open_questions.md#u66-two-kinds-of-comments-in-a-program): `;;` in green, and `;` in gray |
| The owner | A lesson's GPU stays when the lesson is left | [U67](open_questions.md#u67-what-a-lesson-leaves-behind): the reader's own program, GPU and settings come back |
| The owner | No way to undo the changes to a GPU at once | [U68](open_questions.md#u68-resetting-the-settings-of-a-gpu): "Reset to Standard" in the dialog |
| Early testers | In a lesson it is unclear where one is, and Next is hard to find | [U69](open_questions.md#u69-where-one-is-in-a-lesson-and-where-next-is): the lesson's name at the top, Next always in the bottom right corner |

### Found in the code review

Steps 2 and 3, on 2026-12-31. All of the code, the tests, the tools and the documents were read. A second model of the GPU, written from the documents alone, agreed with the engine on thousands of random programs, and all lessons passed in Chrome, Firefox and Safari's engine.

| What | What became of it |
|---|---|
| On a very slow GPU a picture is recorded only in part, and the page didn't know | [U70](open_questions.md#u70-pictures-too-long-to-be-recorded-whole): the time begins with the recording |
| A program that stops with an error was run again and again, without a word; the slowest GPUs hit the cycle limit | [U71](open_questions.md#u71-when-a-program-stops-with-an-error): the page shows it, and the limit is 20 million cycles |
| "Starting the GPU…" stayed forever if a file was missing, and all buttons gray if freezing failed | Both say what happened; the controls are free again |
| `?gpu=toString` and the like stopped the page | The Standard GPU opens |
| A core could show the numbers of the picture before; Play could run in two loops at once; after a restart the service worker forgot that a newer page was open | Corrected |
| The listing lost a branch to the end of a program; `LI r0` warned twice | Corrected |
| "1 cores", "after 1 steps" | Every language has a form for one |
| Hardly any test looked at the page when something goes wrong | `tools/try-faults.mjs`, which GitHub runs too, and the second model as a test |
| Sentences in the documents that had stopped being true | Corrected, and the numbers in them have tests |
| Exports, two functions and an option that nothing used; the same search written twice; tools without a type check | Gone, or done. `js/run/gpu.js` was in `js/ui/`, though the lessons need it too |
| `js/ui/page.js` is large; newer versions of three.js and of the tools for development are out | First in v1.1 (the owner, 2026-12-31): neither is a fault, and both touch the whole page |

### Tested by hand

By the owner, on 2026-12-31. The first row was before the release, the others were on v1.0.0. No faults were found.

| What | Where | Result |
|---|---|---|
| The page in browsers | Firefox and Safari on macOS; Chrome on Android 17; Chrome and Safari on an iPhone Pro with iOS 27.3 | Works |
| Read aloud | macOS: Safari with VoiceOver, and Chrome with its own speech feature | The texts of the lessons and of the page work in both |
| Installed from the browser, as an app or a shortcut | iPhone and Android | Works |
| Windows | Edge | Works |

## What the design documents still lack

Comparing the decisions with the mockups showed some gaps. Each is settled in the release that needs it, and comes to the owner if there is something to choose.

| Gap | Release |
|---|---|
| **The kernels in plain words** (E20) have no place in the core view yet. Decided (U15) and done: a switch in the code panel, with sentences in the language files and `;@ n` marks in the kernels. The neural network's kernels get theirs in v0.0.5 | v0.0.3 |
| **Comparing two GPUs** needs two machines at once. The architecture has one per Worker. Solved in v0.0.4: the Worker records the other GPU's frame in a session of its own, and a comparison is drawn from the two recordings | v0.0.4 |
| **Which triangle made a pixel** isn't stored by the kernel. Done: the page works it out again in JavaScript (`trianglesOf` in `js/workloads/cube.js`), and a test checks it against every pixel of a turn on every preset (U8) | v0.0.2 |
| **The cube's corners** could lie outside the picture. Done: the camera stepped back from 4 to 4.75, and a test turns the cube through all angles | v0.0.1 |
| **The stages before the pixels** show nothing on the picture. Decided (U13): each workload describes its memory as plain data (points, triangles, image now; map and numbers with the neural network), the picture draws what is written so far, and the trail follows any workload's data through the same description. Done: `js/workloads/regions.js`, and `js/ui/frozen.js` no longer knows the cube | v0.0.3 |
| **Number or fraction?** Loads don't say which. The assembler may be able to tell from how the number is used next (U10). Done for v0.0.3 in the page: a register is read as a fraction when every instruction that writes it makes one, as a whole number when none does, and otherwise by its size (`registersOf` and `looksFloat` in `js/ui/core.js`). The assembler's way stays open | v0.0.3 |
| **The neural network's views:** its regions need kinds of their own (U13), and the training loss has no place to be drawn. Decided (U26): the screen shows only colors that a kernel wrote, so the network's map gets a small coloring kernel of its own; weights and the loss are drawn beside the screen; and a workload without a picture leaves it dark and says why. Done (U28 to U31): the error is a curve in the player, and the network is drawn in the picture's panel, by `js/ui/network.js` | v0.0.5 |
| **The menu:** language, about, and what else. Done: Share, the language and About, side by side, and a menu only where the window is narrow (U50). All ten languages are there since v0.1.0. Turning motion off follows the system's setting | v0.0.2 |
| **The form of links** to a lesson or a cycle, which can never change once public (P12) | v0.1.0 |

## Time

The goal was one to two weeks (A1), and v0.1.0 was out within it. For v1.0.0 the pace is set by what early testers find, and by the time the owner needs to try and review each step.

The biggest risks, and what we do about them:

| Risk | What we do |
|---|---|
| Phones and Safari have never been tried | Try them from v0.0.2 on, not at the end. v0.0.2 worked in Firefox, Safari and on an iPhone |
| Slow school computers | The machine is fast enough with a wide margin; drawing was measured in v0.0.2: with the processor slowed six times, the cube still turns at about 20 pictures a second and freezes in 44 ms (Chrome may not slow the Worker as much) |
| Lessons that are correct but don't teach | The owner plays each one in v0.0.4 and v0.0.5, before it is translated |
| The 3D laptop looks poor, or takes long | It is separate from everything else, and the flat one already works |

## After v1.0.0

Decided on 2026-12-31 ([R8](open_questions.md#r8-the-order-of-the-releases-after-v100-set-again)), in place of the order of 2026-12-24 (R5):

| Release | What is new |
|---|---|
| **v1.1** | First three small things: `js/ui/page.js` divided, newer versions of the libraries and tools, and links that open a step of a lesson ([U73](open_questions.md#u73-opening-any-step-of-a-lesson)). Then the kernel editor, designed and built; "Your own picture"; and kernels shared in a link ([C25](open_questions.md#c25-a-learners-own-programs-and-workloads-their-form-and-their-links)) |
| **v1.2** | Mandelbrot, and why threads don't finish together; the Game of Life; the dialog with a picture for each workload ([U53](open_questions.md#u53-the-dialog-for-what-runs-with-more-than-two-workloads)). One release, not divided |
| **v1.3** | Kernels in a small subset of CUDA C ([E22](open_questions.md#e22-the-c-like-language-a-subset-of-a-real-one)) |
| **v1.4** | Learners' own workloads, described as plain data (C25); a race detector, and a lesson on races ([C13](open_questions.md#c13-data-races-and-determinism)); a lesson on determinism; atomic additions in the machine, which both lessons need ([C26](open_questions.md#c26-atomic-additions-for-the-lessons-of-v14)) |
| **v1.5** | N-body, with shared memory and barriers in the machine, and how they add up numbers |

**A lesson on determinism** (asked for by the owner, 2026-12-18). Our GPU is deterministic: the same frame always runs the same way, which rewinding and lessons with exact numbers need. Real GPUs are not: threads finish in a different order from run to run, and that is a key idea for anyone who programs them. The lesson would show why the order changes on real hardware, why a program must not count on it, and where it shows anyway: floating-point sums made by many threads at once (atomic additions, reductions) can differ in their last digits, which matters for training neural networks. It needs a way to run with the order shaken up, as a choice in the setup, so that two runs can be compared side by side. Until then, References says it in "Where this GPU is simpler than a real one" (v0.0.2).
