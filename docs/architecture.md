# The engine's architecture

**Version 1, 2026-12-17.** How the simulator is built, below the user interface: the modules, the timing model, how a run is recorded and replayed, and how the page talks to the engine. What each instruction does is in [isa.md](isa.md); the decisions behind both are in [open_questions.md](../design/open_questions.md).

## 1. Overview

```mermaid
flowchart LR
    subgraph Page
        ASM[Assembler] --> CL[Client]
        CL --> VIEW[Views and lessons]
    end
    subgraph Worker
        S[Session] --> M[Machine]
        W[Workload] --> S
    end
    CL -- "programs, settings, run, freeze, seek" --> S
    S -- "results, recordings, copies of the machine" --> CL
```

- The **machine** is the GPU: cores, memory and the cycle loop. It knows nothing of cubes or neural networks.
- A **workload** is the CPU's side: which data to put in memory, and which kernels to launch for each frame.
- A **session** runs a workload on a machine, remembers its history, and can return to any cycle.
- The **client** is the page's end of the line to the session.

Below, a **frame** is one round of a workload: one picture of the cube, one training step, or one picture of the MLP's decision boundary.

## 2. Modules

| File | What it holds |
|---|---|
| `js/gpu/bits.js` | A float's bits, and back |
| `js/gpu/isa.js` | The instruction table: name, code, format, unit. The assembler, the disassembler, the docs check and the tests all read it |
| `js/gpu/semantics.js` | What each computing instruction does to one lane: one short function each |
| `js/gpu/sfu.js` | `SIN` and `COS` |
| `js/gpu/asm.js` | Assembler and disassembler |
| `js/gpu/config.js` | The presets, the knobs and their limits |
| `js/gpu/machine.js` | The machine's state and the cycle loop |
| `js/gpu/trace.js` | The recording of a frame, and the questions one can ask it |
| `js/run/session.js` | Frames, history, freeze and seek |
| `js/run/worker.js`, `js/run/client.js` | The two ends of the message channel, and nothing else. `js/run/files.js` lists the Worker's files |
| `js/workloads/cube.js`, `mlp.js` | Data, launches, and a plain-JavaScript reference for the tests (D18) |
| `js/workloads/screen.js` | The size of the laptop's screen, 48 × 30 pixels, and so of every workload's picture (U25). Only workloads import it; the machine and the session know no sizes of pictures |
| `js/workloads/regions.js` | How a workload describes what its memory holds, as plain data: regions of records, each of a fixed kind (points, triangles, image, map, numbers), and the kernel that writes it, if it isn't the CPU (U13). The page draws them, and follows the trail through them, without knowing the workload |
| `kernels/*.asm` | The kernels. A comment line `;@ n` marks where sentence n of the kernel in plain words begins (U15); the sentences are `plain.<kernel>.<n>` in the language files, and `js/ui/plain.js` finds which one each instruction belongs to. A test checks that every instruction of the cube's kernels belongs to exactly one |
| `js/ui/`, `js/l10n/` | The page: see [ui-design.md](ui-design.md). `js/ui/frozen.js` turns a recording and the workload's regions into what the views of a frozen frame need, and touches no page, so the tests use it. `js/ui/compare.js` draws two GPUs side by side, `js/ui/network.js` the neural network and its error, and `js/ui/lessons.js` writes a lesson's card |
| `js/scene/` | The laptop in 3D (U47). `pose.js`: its sizes and the camera, as plain numbers; `laptop.js`: the model as one group of three.js, which any scene could take; `logo.js`: the logo's one drawing, as plain shapes (U49); `stage.js`: the renderer, the light and the controls. It draws on a canvas of its own, which `js/ui/laptop.js` copies into the view |
| `js/teach/lessons.js`, `js/teach/player.js` | The lessons as data (E19), and what counts as done, guessed and kept. They touch no page: they see it as a small "scene", which the page and the tests both provide, so the tests play every lesson |

Four rules keep it clear:

1. `js/gpu/` imports nothing from outside itself.
2. Nothing in `js/gpu/`, `js/run/session.js` or `js/workloads/` touches the page or the Worker, so all of it runs in `node --test`.
3. Views read only copies of the machine and recordings, never the machine itself (D19). The laptop's model gets the same data.
4. three.js is imported only in `js/scene/laptop.js` and `js/scene/stage.js`, and the page loads those by itself, after the rest: it works before they are there, and without them. `modulepreload` in the page fetches them together.

**One definition per instruction.** Each computing instruction is one function, such as `ADD: (r, d, a, b) => { regs[r + d] = regs[r + a] + regs[r + b]; }`. A hand-written `switch`, as in the performance test, is only 1 to 8% faster in Chrome's and Safari's engines. One table that reads like the specification is worth more than that.

## 3. The machine

All state is in typed arrays with fixed sizes, allocated once: registers and PCs per thread; state per warp; queues per core and channel; global memory; the constant bank. Nothing is allocated while it runs. All arrays lie in one block of memory, so a copy of the machine is one copy of that block, and the page reads it with the same function that laid it out (`machineState`).

### Each cycle, in this order

1. **Blocks.** If the launch has blocks left, at most one is given to a core that has room, cores taking turns.
2. **Memory answers.** Requests whose latency is over finish. A load writes its registers.
3. **Memory accepts.** Each channel takes one waiting request, cores taking turns. Its words are read or written now: a load gets memory as it is in this cycle, and a store changes it in this cycle. Finishing, 24 cycles later, only tells the warp.
4. **Cores issue.** Each core issues one instruction of one ready warp, or records why it can't.

### The timing numbers

C15 fixed the shape of this model but not all its numbers. These were used in the performance test, and are now the defaults.

| What | Cycles |
|---|---|
| Most results can be used | 4 after issue |
| `DIV`, `REM`, `RCP`, `RSQRT`, `SIN`, `COS` | 16 after issue |
| A warp's next instruction | 1 after issue; 2 after a branch, or after an `EXIT` that leaves some of its threads running |
| Memory latency | 24 after the channel accepts |
| Requests a channel accepts | 1 per cycle |

- **Memory is read in lines of 8 words** (32 bytes, like an NVIDIA sector), and the lines are spread over the channels: line *n* belongs to channel *n* mod the number of channels (C21).
- **A warp's lanes share requests.** A load or store makes one request for each line its lanes touch. If all lanes read the same word, or 8 neighbouring words, that is one request; if they read 8 scattered words, it is 8. This is called coalescing.
- **Each core has a queue of 16 requests per channel**, or as many as a warp has lanes if that is more (32 on Big). A warp's load or store waits until there is room for all its requests. A smaller queue could never take a warp whose lanes all go to one channel, and the machine would stop forever.
- **A warp doesn't wait for a load until it needs the result.** An instruction that uses the register, or writes it, waits. The warp waits as a whole, even if only some of its threads loaded the register.
- **A thread's requests to one address stay in order:** they go through the same queue and channel. So a load after a store to the same address sees the store, as isa.md requires.
- **Memory latency is far shorter than on a real GPU,** where it is hundreds of cycles. With 24, a timeline isn't mostly waiting, and a few warps can hide it. An honesty callout says so, and the latency is a knob.
- **Schedulers take turns:** after a warp issues, the next one is asked first.
- **Channels:** 4 on Tiny and Standard, 32 on Big (C20).

### Why a warp isn't issuing

In every cycle each warp is in one of these states. They are the timeline's colors:

| State | Meaning |
|---|---|
| Issued | Its instruction went out |
| Ready | It could issue, but another warp had the turn |
| Waiting for memory | A register it needs is still being loaded, or its threads have ended and their last stores haven't |
| Waiting for a result | A register it needs is still being computed |
| Queue full | No room for its memory requests |
| Branch | The cycle after a branch |
| Empty | No warp here |

A core that issues nothing takes the state of its first warp, in turn order, that isn't empty.

### Every launch starts fresh

A launch ends when all threads are done and all stores have arrived. The next one starts with empty queues and with every turn back at the first core and warp. So **a launch's cycle count depends only on its program, its arguments, the memory and the settings**, not on what ran before. A task such as "finish in under 20,000 cycles" then has one answer, and two runs can be compared fairly. We tried it with the performance test's engine: after 12 different histories, the same cube frame on Standard took 23,828 cycles every time. Without this rule it took between 23,674 and 24,039. (Those counts are without coalescing. With it, the demo's cube frames take between 9,479 and 12,083 cycles, depending on the angle.)

Nothing in the machine is left to chance, so it is deterministic: the same launch always runs the same way, cycle by cycle, and the threads finish in the same order. A real GPU's order changes from run to run; the page says so in References (P8).

Between launches the only state is global memory. That makes history cheap (section 5).

## 4. Workloads

A workload is data and two functions, and may have a third:

```js
setup(params)         // → commands that fill the memory at the start
frame(number, params) // → commands for one frame
watch(params)         // → the part of the memory that the page wants to see after every frame, too
```

There are two commands: **write** these words at this address, and **launch** this kernel with these arguments, this many threads and this block size. A launch that names no block size gets the largest that a core has room for. The commands run strictly one after another, and take no cycles of their own (D21): neither starting a launch nor writing memory from the host. The timeline's host lane shows them.

The functions return the same commands for the same inputs, and can't read the GPU's memory. So any frame can be repeated exactly, without saving what the host was doing. Charts such as the training loss are computed from results afterwards, and never feed back.

The neural network has the third function, for its weights. The page gets them as they were when the frame's first launch began and as they are at its end. From them it draws the network and works out the error.

## 5. Time: running, freezing, going back

**Running.** The machine keeps only totals per launch and core: cycles in each state, instructions, loads and stores. For each memory word it also keeps the number of the launch that last wrote it. At the start of a frame, the session copies the memory. When the copies pass 64 MB, it drops every second one, and reaches the frames between by running forward from the one before.

**Freezing a frame.** The session goes back to the frame's start and runs it again, this time recording everything. That takes about as long as running it: some 14 ms for a cube frame on Standard. The recording has:

| Part | One entry per | Fields |
|---|---|---|
| Issues | Instruction issued | Cycle, warp, PC, active mask |
| Requests | Request | Warp, PC, channel, load or store, lanes; cycles when queued and accepted |
| Accesses | Lane of a request | Thread, address, value |
| Blocks | Block given to a core | Cycle, core, warps, block number, threads |
| Warp states | Cycle and warp | One byte, from the table above |
| Queue lengths | Cycle and channel | Two bytes: the requests waiting when the cycle began |

A request is done a fixed number of cycles after it was accepted, so that isn't stored. For a cube frame on Standard the recording has about 1.4 MB. This is narrower than D16, which wanted states per cycle all the time (D22).

**A recording is at most 64 MB**, which is about half a million cycles on Standard and fewer on Big. A longer frame, such as a runaway kernel stopped by the cycle limit, is recorded in part: the recording drops its oldest quarter whenever it is full, so it has the frame's last part, or the last part before a cycle that the learner picks.

**Going to a cycle.** While recording, the session also copies the whole machine every 4,096 cycles; past 64 MB it drops every second copy, as above. To show cycle *c*, it restores the last copy before *c* and runs on from there. That makes stepping back as easy as stepping on, and registers needn't be recorded: the views get them from the machine at that cycle.

Measured in Chrome and Firefox, with the machine in a Worker and a full copy sent to the page each time:

| | Standard | Big |
|---|---|---|
| One cycle on | 0.1 ms | 0.2 ms |
| One cycle back | 1–2 ms | 3 ms |
| Jump to any cycle of the frame | 1 ms | 2 ms |

The largest of all was 9 ms. A screen frame lasts 16.7 ms.

### Following a value back (D17)

From a pixel, the recording answers each hop:

1. **Who wrote this word?** The last store to the address *accepted* before this cycle: a thread, a PC and a cycle. Requests are ordered by the cycle their channel accepted them, since that is when memory changes.
2. **What had that thread read?** Its loads, with their addresses.
3. Each of those addresses leads back to step 1, across launches: pixel → triangle → vertices.

If the store is older than the frame, the word's launch number names the frame it came from, and the learner can freeze that one. A word the host wrote says so.

## 6. Between the page and the Worker

The engine runs only in the Worker (D20). The page asks, the Worker answers, and every answer names its question.

| The page asks | The Worker answers |
|---|---|
| **open:** settings, workload and parameters, programs | Ready |
| **run:** *n* frames | After each frame: the output words, the watched words and the totals. A run can be stopped |
| **freeze:** frame *n* | The recording, handed over without copying |
| **seek:** cycle *c* | A copy of the machine at *c* |
| **record:** settings, workload and parameters, programs | The recording of the first frame on another GPU. The one that is open stays as it is |

- **The page sets the pace.** For animation it asks for one frame at a time, so frames can't pile up.
- **A long run can always be stopped.** The engine runs in slices of a few thousand cycles, inside a launch as well as between frames, and after about 50 ms gives the Worker a moment to see a stop. An endless loop doesn't have to reach the cycle limit first.
- **Scrubbing stays smooth.** While the learner drags along the timeline, only one seek is under way at a time, and only the newest waiting one is sent next. The copies travel in two buffers, which the page hands back after drawing, so there is nothing for the garbage collector to clean up.
- **Comparing two GPUs** needs no second machine that stays. A comparison is shown at Picture and Chip, and both are drawn from recordings alone; only a core's numbers need the machine itself. So the Worker runs the other GPU's frame in a session of its own, hands over the recording, and forgets the session.
- **Learners' kernels** are assembled on the page, so errors appear as they type. The Worker gets only instruction words.
- **An error in a kernel** (isa.md, section 8) ends the run with a normal answer: what, launch, thread, PC, cycle. The frame can be frozen and looked at up to that cycle. The other cores finish the cycle in which it happened, and the failing warp stays where it is.
- **A launch stops after 10 million cycles** with "cycle limit": a few seconds. Learners will write endless loops.

**After a release.** The series puts the version into file names through the page's import map, which doesn't reach into a Worker. We tested it: after a release the Worker went on using its old files from the browser's cache. A version in the Worker's own address doesn't help, as we tested: it isn't passed on to the files it imports. Bundling them into one file would need a build step (D1). So when the version differs from the one at the last visit, the page asks the server whether the Worker's files have changed (`fetch` with `cache: 'no-cache'`), which also renews the cache, and only then starts the Worker. On other visits it costs nothing. A test computes the list of those files from their imports, so it can't fall behind.

**Without a network** ([U45](../design/open_questions.md#u45-working-without-a-network)). The service worker `sw.js` keeps a copy of every file of the site (about 3 MB, of which three.js is half; 0.85 MB sent, compressed) after the first visit:

- **The page comes from the network** if it answers within 3 seconds, and from the copy otherwise. So whoever is online always has the newest release, and no message about updates is needed.
- **The other files come from the copy** if the version in their name is the copy's. The Worker's files have none in theirs: they come from the copy unless the page that was opened last is of another version, which is so once after a release.
- **A release changes `sw.js`,** since `pnpm stamp` writes the version and the list of files into it. The browser then fetches all the files in the background and lets go of the old ones; if one is missing it keeps the old copy, whole.
- **It is registered on the real site only,** so that nobody who works on the page looks at an old copy. `tools/try-offline.mjs` tries it, in half a minute.

## 7. Tests

- **Instructions:** each one against results written by hand, as in `experiments/isa-check`.
- **Workloads:** each kernel against its reference in plain JavaScript, bit for bit, on all presets.
- **Timing:** small kernels with cycle counts worked out by hand from section 3. Until `js/gpu/` is settled, whole workloads are also compared, launch by launch, with the engine of `experiments/coalescing`.
- **Random programs** on machines of random sizes, against the interpreter of `experiments/isa-check`, which knows nothing of time.
- **Replay:** a frame frozen, or reached from any copy, equals the first run in memory and cycles.
- **Recording:** its counts equal the totals; every load's value is that of the last store accepted before it.
- **Coalescing:** small kernels with known access patterns make the expected number of requests.
- **Errors:** every message, and that the machine can be looked at afterwards.
- **The message channel:** its two ends with a real `MessageChannel` between them, in Node.js; and the page in headless Chrome (`tools/try-page.mjs`, `tools/try-lessons.mjs`).
- **Lessons:** every step is played with the controls and with "Do it for me", without a page; nothing else counts as doing it. The texts have no digits: each number is a placeholder that the lesson measures. What the texts claim about the machine is tested too, and so is how they teach: one new word in a step at most, none used before it is explained, few words before the task, and goals that can be reached.

## 8. Room for later

| Later | What it touches |
|---|---|
| Barriers, shared memory (v1.x) | One more warp state; one array per core; three instructions |
| fp16, bf16 | New rows in `isa.js` and functions in `semantics.js` |
| Other schedulers | The choice in step 4 of the cycle |
| Caches | Between the cores' queues and the channels |
| The C-like language | In front of the assembler, with a map from source lines to PCs. It keeps the code in source order, which is fastest under lowest-PC-first |
| WebAssembly | `machine.js` alone, behind the same interface (D1) |
| A 3D view | Nothing here: it reads the same copies and recordings |
