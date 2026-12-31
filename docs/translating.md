# Translating Glass GPU

Every text of the page is a message in `js/l10n/en.js`, and each other language has a file like it (`js/l10n/zh.js` for Simplified Chinese). This page says how to write one, and which word stands for which thing ([U55](../design/open_questions.md#u55-english-that-can-be-translated-texts-that-say-what-they-are-about)).

## How to write

1. **Translate the meaning, not the words.** The reader is a student who knows how a simple processor works, and no GPU. Write what one would say to them in your language. Short, friendly sentences; the informal "you" if students are addressed so.
2. **One thing has one word,** the one in the list below, in every text.
3. **A text can be understood alone.** Where English says "it", say the noun if your language needs it.
4. **Buttons keep their names.** Where a text says “Freeze”, it names the button `player.freeze`: use the very same words. A test checks this.
5. **Leave as they are:** the name "Glass GPU", instructions (`FMAD`), registers (`r7`), kernel names (`raster`), "NVIDIA", placeholders such as `{cycles}`, and the word in round brackets of a marked word: `[threads](thread)` becomes `[线程](thread)`. A placeholder can move to where the sentence needs it.
6. **The English word beside a term,** in brackets, where a lesson explains it for the first time and in the list of words, if a learner will meet it elsewhere: warp, lane, kernel, batch.
7. **Numbers come from the page.** Never type one that English has as a placeholder.

## The terms

| English | What it is here | Not to be mistaken for |
|---|---|---|
| thread | one run of a small program, for one pixel, triangle or point | an operating system's thread |
| warp | a group of threads that run the same instruction together | bending something |
| lane | the part of a core that runs the instructions for one thread | a memory channel: some languages have one word for both |
| core | a processor inside the GPU | the kernel, which some languages call by the same word |
| kernel | a program that many threads run at once | an operating system's kernel; a core |
| memory channel | a way to the memory, with a queue | a lane |
| cycle | one tick of the clock | a loop in a program |
| stage | a part of the work that must be done before the next begins | a theater's; a step of a lesson |
| register | a place for one number, in a core | |
| dispatcher | the part of the GPU that gives new threads to the cores | a person who sends out trains or taxis |
| simple processor | our GPU with one core, one lane and one warp | a real CPU, which is much faster |
| corner | of the cube: what graphics calls a vertex | the corner of the screen |
| picture | what the GPU draws, once from beginning to end; also the view of it | a photo; the screen |
| to freeze | to stop the GPU and look at one picture, cycle by cycle | a computer that hangs |
| full speed | the GPU runs on, picture after picture | the fastest speed of Play |
| point | a pink or green dot that the network learns from | the score of a game |
| coin | what the parts of one's own GPU cost, in lesson 7 | |
| neuron, weight, bias, neural network | as in every text about machine learning | a prejudice |
| error | how far an answer is from the right one | a fault in a program |
| SIMT, latency, gradient descent, mini-batch | the textbooks' names, once each, in the meanings of warp, memory channel, training step and batch ([U74](../design/open_questions.md#u74-the-textbooks-names-for-what-the-lessons-show)). Use the word that courses in your language use, with the English one in brackets if students will meet it | |
| training step | finding all errors once, and moving every weight | a step of a lesson |
| batch | the points that one training step learns from | a batch file |
| Tiny, Standard, Big | the names of the three GPUs | |

## The terms in each language

A term is the same in every text of a language. Where a word looks odd, the reason is in the list above: it keeps two things apart.

| English | Español | Français | Deutsch | Italiano | Português (Brasil) | 简体中文 | 繁體中文 | 日本語 | 한국어 |
|---|---|---|---|---|---|---|---|---|---|
| thread | hilo | thread | Thread | thread | thread | 线程 | 執行緒 | スレッド | 스레드 |
| warp | warp | warp | Warp | warp | warp | 线程束 | 執行緒束 | ワープ | 워프 |
| lane | carril | voie | Spur | corsia | pista | 运算单元 | 運算單元 | レーン | 레인 |
| core | núcleo | cœur | Kern | core | núcleo | 核心 | 核心 | コア | 코어 |
| kernel | kernel | kernel | Kernel | kernel | kernel | 核函数 | kernel 函式 | カーネル | 커널 |
| memory channel | canal de memoria | canal mémoire | Speicherkanal | canale di memoria | canal de memória | 内存通道 | 記憶體通道 | メモリチャネル | 메모리 채널 |
| cycle | ciclo | cycle | Takt | ciclo | ciclo | 周期 | 週期 | サイクル | 사이클 |
| stage | etapa | phase | Stufe | fase | etapa | 阶段 | 階段 | ステージ | 스테이지 |
| register | registro | registre | Register | registro | registrador | 寄存器 | 暫存器 | レジスタ | 레지스터 |
| dispatcher | repartidor | répartiteur | Verteiler | distributore | distribuidor | 调度器 | 調度器 | ディスパッチャ | 디스패처 |
| simple processor | procesador simple | processeur simple | einfacher Prozessor | processore semplice | processador simples | 简单处理器 | 簡單處理器 | 単純なプロセッサ | 단순한 프로세서 |
| corner | vértice | sommet | Ecke | vertice | vértice | 顶点 | 頂點 | 頂点 | 꼭짓점 |
| picture | imagen | image | Bild | immagine | imagem | 画面 | 畫面 | 画像 | 그림 |
| to freeze | congelar | figer | einfrieren | congelare | congelar | 定格 | 定格 | 静止 | 멈추기 |
| full speed | al máximo | plein gaz | Vollgas | al massimo | ao máximo | 全速 | 全速 | 全速 | 전속력 |
| point | punto | point | Punkt | punto | ponto | 点 | 點 | 点 | 점 |
| coin | moneda | pièce | Münze | moneta | moeda | 金币 | 金幣 | コイン | 코인 |
| neuron | neurona | neurone | Neuron | neurone | neurônio | 神经元 | 神經元 | ニューロン | 뉴런 |
| weight | peso | poids | Gewicht | peso | peso | 权重 | 權重 | 重み | 가중치 |
| bias | sesgo | biais | Bias | bias | viés | 偏置 | 偏置 | バイアス | 편향 |
| neural network | red neuronal | réseau de neurones | neuronales Netz | rete neurale | rede neural | 神经网络 | 神經網路 | ニューラルネットワーク | 신경망 |
| error | error | erreur | Fehler | errore | erro | 误差 | 誤差 | 誤差 | 오차 |
| training step | paso de entrenamiento | pas d’apprentissage | Trainingsschritt | passo di addestramento | passo de treinamento | 训练步 | 訓練步驟 | 学習ステップ | 학습 스텝 |
| batch | lote | lot | Batch | lotto | lote | 批次 | 批次 | バッチ | 배치 |
| latency | latencia | latence | Latenz | latenza | latência | 延迟 | 延遲 | レイテンシ | 지연 시간 |
| gradient descent | descenso de gradiente | descente de gradient | Gradientenabstieg | discesa del gradiente | descida do gradiente | 梯度下降 | 梯度下降 | 勾配降下法 | 경사 하강법 |
| mini-batch | minilote | mini-lot | Mini-Batch | mini-lotto | minilote | 小批次 | 小批次 | ミニバッチ | 미니배치 |
| Tiny, Standard, Big | Mini, Estándar, Maxi | Mini, Standard, Maxi | Mini, Standard, Maxi | Mini, Standard, Maxi | Mini, Padrão, Maxi | 微型、标准、大型 | 微型、標準、大型 | 小型、標準、大型 | 소형, 표준, 대형 |
| the reader | tú | vous | Sie | tu | você | 你 | 你 | です・ます | 합니다・하세요 |

- **Traditional Chinese** is the Chinese of Taiwan. A row of the picture is 列 there and a column 行, the other way round than in Simplified Chinese.
- **Korean:** the ending after a noun depends on its last sound, so a number or a name that the page puts in has a noun after it: "스레드 {n}번이", not "스레드 {n}이".

## Texts that need a word of explanation

| Message | What it means |
|---|---|
| `plain.*` | The comments in a program, each over the instructions that it explains. The thread speaks: "Which pixel is mine?" is what it asks itself. The page puts `;;` before each line. The comments of single instructions are in the kernels, and stay in English |
| `core.to`, `core.at` | Before an address, where a number is written to or read from: "to r2", "at r5 + 16" |
| `core.if`, `core.then`, `core.else` | Before the three numbers of an instruction that chooses: "if r9, then r7, else r8" |
| `core.jumps` | Does the program jump to another line? The answer is `core.yes` or `core.no` |
| `chip.waiting` | `{stage}` is what the threads are for: "Pixels: 576 threads wait" |
| `code.*`, `{what}` | "Instruction 5". An instruction is the machine's, numbered from 0; a line is one of the text in the Program view, numbered from 1. Never use one word for the other |
| `setup.what*` | The button in the top bar. `{program}` is a `program.*.short`, `{gpu}` is Tiny, Standard or Big. Both are put in as they are, so write the sentence so that no ending has to change. `setup.whatShort` is for a phone |
| `launch.other` | The name of a stage that has none |
| `region.triangles.trail` | The triangle that covers the selected pixel. Lesson 4 tells the reader to select these words |
| `lesson.right`, `lesson.wrong` | How a guess or an answer to a question turned out. Friendly: one may try again in the next step |
| `lesson.guesses` | How many guesses and questions were right at the first try |
| `step.*.check.q0` | The first question of "Check yourself"; `q0a`, `q0b` and `q0c` are its three answers, and `q0why` says why. The wrong answers are what one could well believe: don't make them silly |
| `lesson.note` | Stands before a sentence that says how a real GPU differs |
| `neuron.across`, `neuron.down`, `neuron.shift` | The names of three sliders. The first two turn the border between pink and green, the third moves it |
| `build.price.*` | What one more of a part costs: "in a core, 3 each" |
| `build.over`, `build.spent` | Stand before "120 of 250 coins" |
| `text.*` | The comma, the colon and the full stop between parts that the page puts together, with the space after them if the language has one |

**Little room:** the tabs (`tab.*`), the views (`rail.*`), the buttons of the player (`player.*`), the legend (`state.*`), and every message whose name ends in `Short`. Try a phone's width.

## Adding a language

1. Copy `js/l10n/en.js` to `js/l10n/<language>.js`, and translate it. A message with `.one` and `.other` needs the forms that the language has ([plural rules](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html)): Chinese, Japanese and Korean have only `.other`, and Spanish, French, Italian and Portuguese have `.many` too.
2. Add the language to `LOCALES` and `LOCALE_NAMES` in `js/l10n/l10n.js`, and its words to the table above.
3. Run `pnpm stamp`, `pnpm typecheck` and `pnpm test`. The tests find every message, placeholder, marked word or button's name that is missing.
4. Look at it: `?lang=<language>` in the address, `node tools/try-layout.mjs <folder> <language>`, and `node tools/try-lessons.mjs <folder> <language>-laptop,<language>-phone`.
