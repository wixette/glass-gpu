# Translating Glass GPU

Every text of the page is a message in `js/l10n/en.js`, and each other language has a file like it (`js/l10n/zh.js` for Chinese). This page says how to write one, and which word stands for which thing ([U55](../design/open_questions.md#u55-english-that-can-be-translated-texts-that-say-what-they-are-about)).

## How to write

1. **Translate the meaning, not the words.** The reader is a student who knows how a simple processor works, and no GPU. Write what one would say to them in your language. Short, friendly sentences; the informal "you" if students are addressed so.
2. **One thing has one word,** the one in the list below, in every text.
3. **A text can be understood alone.** Where English says "it", say the noun if your language needs it.
4. **Buttons keep their names.** Where a text says “Freeze”, it names the button `player.freeze`: use the very same words. A test checks this.
5. **Leave as they are:** the name "Glass GPU", instructions (`FMAD`), registers (`r7`), kernel names (`raster`), "NVIDIA", placeholders such as `{cycles}`, and the word in round brackets of a marked word: `[threads](thread)` becomes `[线程](thread)`. A placeholder can move to where the sentence needs it.
6. **The English word beside a term,** in brackets, where a lesson explains it for the first time and in the list of words, if a learner will meet it elsewhere: warp, lane, kernel, batch.
7. **Numbers come from the page.** Never type one that English has as a placeholder.

## The terms

| English | What it is here | Not to be mistaken for | 简体中文 |
|---|---|---|---|
| thread | one run of a small program, for one pixel, triangle or point | an operating system's thread | 线程 |
| warp | a group of threads that run the same instruction together | bending something | 线程束 |
| lane | the part of a core that runs the instructions for one thread | a memory channel: some languages have one word for both | 运算单元 |
| core | a processor inside the GPU | the kernel, which some languages call by the same word | 核心 |
| kernel | a program that many threads run at once | an operating system's kernel; a core | 核函数 |
| memory channel | a way to the memory, with a queue | a lane | 内存通道 |
| cycle | one tick of the clock | a loop in a program | 周期 |
| stage | a part of the work that must be done before the next begins | a theater's; a step of a lesson | 阶段 |
| register | a place for one number, in a core | | 寄存器 |
| simple processor | our GPU with one core, one lane and one warp | a real CPU, which is much faster | 简单处理器 |
| corner | of the cube: what graphics calls a vertex | the corner of the screen | 顶点 |
| picture | what the GPU draws, once from beginning to end; also the view of it | a photo; the screen | 画面 |
| to freeze | to stop the GPU and look at one picture, cycle by cycle | a computer that hangs | 定格 |
| full speed | the GPU runs on, picture after picture | the fastest speed of Play | 全速 |
| point | a pink or green dot that the network learns from | the score of a game | 点 |
| coin | what the parts of one's own GPU cost, in lesson 7 | | 金币 |
| neuron, weight, neural network | as in every text about machine learning | | 神经元、权重、神经网络 |
| error | how far an answer is from the right one | a fault in a program | 误差 |
| training step | finding all errors once, and moving every weight | a step of a lesson | 训练步 |
| batch | the points that one training step learns from | a batch file | 批次 |
| Tiny, Standard, Big | the names of the three GPUs | | 微型、标准、大型 |

## Texts that need a word of explanation

| Message | What it means |
|---|---|
| `plain.*` | The program in plain words. The thread speaks: "Which pixel is mine?" is what it asks itself. Each message is one sentence of a list |
| `core.to`, `core.at` | Before an address, where a number is written to or read from: "to r2", "at r5 + 16" |
| `core.if`, `core.then`, `core.else` | Before the three numbers of an instruction that chooses: "if r9, then r7, else r8" |
| `core.jumps` | Does the program jump to another line? The answer is `core.yes` or `core.no` |
| `chip.waiting` | `{stage}` is what the threads are for: "Pixels: 576 threads wait" |
| `code.*`, `{what}` | "Line 5" or "Sentence 3" |
| `setup.what*` | The button in the top bar. `{program}` is a `program.*.short`, `{gpu}` is Tiny, Standard or Big. Both are put in as they are, so write the sentence so that no ending has to change. `setup.whatShort` is for a phone |
| `launch.other` | The name of a stage that has none |
| `region.triangles.trail` | The triangle that covers the selected pixel. Lesson 4 tells the reader to select these words |
| `lesson.wrong` | The guess was wrong. Friendly: one may guess again in the next step |
| `lesson.note` | Stands before a sentence that says how a real GPU differs |
| `neuron.across`, `neuron.down`, `neuron.shift` | The names of three sliders. The first two turn the border between pink and green, the third moves it |
| `build.price.*` | What one more of a part costs: "in a core, 3 each" |
| `build.over`, `build.spent` | Stand before "120 of 250 coins" |
| `text.*` | The comma, the colon and the full stop between parts that the page puts together, with the space after them if the language has one |

**Little room:** the tabs (`tab.*`), the views (`rail.*`), the buttons of the player (`player.*`), the legend (`state.*`), and every message whose name ends in `Short`. Try a phone's width.

## Adding a language

1. Copy `js/l10n/en.js` to `js/l10n/<language>.js`, and translate it. A message with `.one` and `.other` needs the forms that the language has ([plural rules](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html)): Chinese has only `.other`, French has `.many` too.
2. Add the language to `LOCALES` and `LOCALE_NAMES` in `js/l10n/l10n.js`, and its words to the list above.
3. Run `pnpm stamp`, `pnpm typecheck` and `pnpm test`. The tests find every message, placeholder, marked word or button's name that is missing.
4. Look at it: `?lang=<language>` in the address, `node tools/try-layout.mjs <folder> <language>`, and `node tools/try-lessons.mjs <folder> <language>-laptop,<language>-phone`.
