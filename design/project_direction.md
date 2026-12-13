# Glass GPU: Project Direction

> **See inside a GPU**, from a spinning cube, a learning neural network or a swarm of planets down to every thread and every clock cycle.

> [!NOTE]
> **This document is frozen.** It is the early research report the project started from, kept as the baseline for discussion and not updated as decisions are made. Where a later document decides differently, the later document wins. Decisions, and the questions still open, are tracked in [open_questions.md](open_questions.md). The only edits since freezing are corrections of plain errors (§5.4).

| | |
|---|---|
| **Status** | **Frozen** research baseline, 2026-12-09 (was Draft v0.1) |
| **License (planned)** | Apache-2.0 |
| **Audience** | Secondary-school students, undergraduate CS/EE students, science enthusiasts, educators |
| **One-line pitch** | A zero-install, browser-native GPU you can see through: run real GPU workloads, then click any pixel, weight or particle to trace it back to the thread, core, register and cycle that produced it. |

---

## Contents

1. [Summary](#1-summary)
2. [Why this project](#2-why-this-project)
3. [Landscape](#3-landscape)
4. [Positioning](#4-positioning)
5. [Showcase workloads](#5-showcase-workloads)
6. [The machine](#6-the-machine)
7. [Experience design](#7-experience-design)
8. [Architecture and technology](#8-architecture-and-technology)
9. [Classroom requirements](#9-classroom-requirements)
10. [Licensing and intellectual property](#10-licensing-and-intellectual-property)
11. [Roadmap](#11-roadmap)
12. [Risks](#12-risks)
13. [Open decisions](#13-open-decisions)
14. [References](#14-references)

---

## 1. Summary

GPUs now power three of the most visible kinds of computing: real-time 3D graphics, artificial intelligence and scientific simulation. Few people can explain how one chip does all three. Existing learning tools tend to fall into one of two camps. Some teach the hardware without the workloads: Verilog designs, waveform viewers, architecture simulators. Others teach the workloads without the hardware: videos, GPU programming playgrounds, neural-network explainers.

Glass GPU closes that gap with one idea: **workload-first traceability**. The learner starts from something they recognize, such as a shaded cube, a decision boundary or orbiting particles. They then follow any piece of it down through a small, fully visible GPU to the exact thread, instruction and clock cycle that computed it.

The project combines four things no single existing tool offers together:

1. **Workload-first traceability**, from task to output to silicon and back. This is the top priority.
2. **Timing that is honest about memory.** Cores really run in parallel, requests queue for a limited number of memory channels, and latency is configurable.
3. **One machine, several workloads, honest differences.** Graphics, AI and physics all run on the same small SIMT cores, and the UI notes what real GPUs add for each.
4. **Lessons, not just a simulator.** Guided activities follow the learning-science principle that what learners *do* with a visualization matters more than what it shows.

---

## 2. Why this project

### 2.1 The learning problem

Learners today choose between realism with heavy friction and intuition with no transparency:

| Resource type | Examples | Strength | What's missing for general education |
|---|---|---|---|
| Minimal GPU RTL | tiny-gpu, VectorCore, OpenGPU | Real hardware design | Toolchains to install; waveforms hide the spatial intuition |
| Research simulators | Accel-Sim / GPGPU-Sim, Macsim Mini | Accurate, validated models | Command-line, trace-driven, graduate level |
| GPU programming playgrounds | WebGPU Puzzles, LeetGPU, Compiler Explorer | Write real kernels | The hardware stays a black box |
| CPU and logic simulators | Ripes, DigitalJS, Logisim, Nand2Tetris | Excellent linked views | Scalar CPUs; no SIMT, warps or parallel memory traffic |
| Pop-science explainers | Videos, LLM Visualization, GPU Glossary | Intuition, reach | Passive, or no hardware layer |

### 2.2 Why now

- **WebGPU ships in every major browser** (Chrome and Edge 113+, Firefox 141+ on Windows, Safari 26). A browser-only tool can now also run the *same* kernel on the learner's real GPU for comparison.
- **AI has made GPUs a general-audience topic.** The question "why do AI models need GPUs?" is asked in classrooms and at dinner tables, and there are few good interactive answers.
- **Curricula ask for it.** ACM/IEEE-CS/AAAI CS2023 includes Parallel and Distributed Computing, and Architecture and Organization, as knowledge areas. The NSF/IEEE-TCPP curriculum gives parallel-computing outcomes for undergraduates.
- **The minimal-GPU ecosystem is ready.** tiny-gpu established a widely understood minimal SIMT design, and several projects now build on it or alongside it.

---

## 3. Landscape

The tools below are the closest neighbors. Each is a source of ideas or a potential collaborator, and most are not direct substitutes.

| Project | What it is | Runs in browser | What we learn or reuse |
|---|---|---|---|
| **tiny-gpu** | Minimal GPU in about 12 SystemVerilog files: 11-instruction ISA, 6-stage instruction control flow, multi-channel memory controllers | No | The reference *classic* machine model and its teaching narrative |
| **tiny-gpu-compiler** | MLIR-based compiler for tiny-gpu, with a web UI: in-browser compiler, stage-stepping simulator, per-thread debugger, divergence and coalescing analysis, shared memory with barriers | Yes | A natural front end and collaborator; adopt its SLDR/SSTR/BAR encodings for compatibility |
| **SIMT-Flow** | Browser simulator of a 5-stage CPU plus an 8-lane SIMT SM with warp schedulers, bank conflicts and a 4×4 tensor-core array | Yes | Dashboard-style microarchitecture views |
| **Cpp-SIMT-GPU-Emulator** | C++17 SIMT emulator: warps, scoreboarding, divergence stack, coalescing, L1, bank conflicts, warp timeline viewer | Viewer only | Reference semantics for the extensions |
| **Macsim Mini** | About 3.8K lines of code; cycle-level educational GPU simulator, used by about 1,000 Georgia Tech students | No | Key design insight: model memory and scheduling in detail, keep compute simple |
| **Accel-Sim / GPGPU-Sim (+ AerialVision)** | Validated research simulators | No | Plot types for stalls, IPC and bandwidth |
| **Triton-Viz** | Visualizer for Triton GPU programs in AI courses (SIGCSE 2025) | No | Tensor-level views of memory access; evidence from classroom studies |
| **WebGPU Puzzles** | Browser GPU-programming puzzles on real hardware | Yes | Puzzle-style engagement |
| **LLM Visualization** | Interactive 3D walk-through of a small GPT | Yes | Proof that scrolling, guided 3D explanation works at massive scale |
| **Ripes / DigitalJS / Surfer** | RISC-V datapath simulator / Verilog-to-schematic / waveform viewer | Yes | Linked-view UX; Surfer for VCD export |
| **Modal GPU Glossary** | Cross-linked reference text | Yes | Vocabulary and the "explain one term at a time" structure |

**The gap.** Several tools already run SIMT simulations in a browser. None starts from a recognizable workload and lets the learner click an output element to reach the hardware state. None shows memory contention faithfully in the browser. None packages graphics, AI and physics on one machine as a guided curriculum.

---

## 4. Positioning

### 4.1 Four pillars, in priority order

1. **Workload-first traceability.** Every showcase workload produces a picture. Every element of that picture can be clicked to find who computed it: thread, block, core, registers, instruction, cycle. The reverse also works: select a thread or a core and its outputs light up.
2. **Memory-honest timing.** Memory channels, queueing and latency are first-class, visible and adjustable. This is where most real GPU performance lessons live.
3. **Same pattern, different bottleneck.** Graphics, AI and physics share a data-parallel, multiply-accumulate-heavy pattern, but they stress different parts of the chip. The project teaches both the shared pattern and the differences. Callouts such as "a real GPU has a rasterizer here" or "a real GPU has matrix units here" keep it honest.
4. **Lessons and activities.** Predict, run, explain, change, construct (see §7.3).

### 4.2 Non-goals

- Not a production GPU model: no IEEE-754 floating point, no multi-level cache hierarchy, no PTX/SPIR-V binaries.
- Not a CUDA learning platform. Kernels are written in the project's own small assembly or C-like language.
- Not a performance-prediction tool for real hardware.

### 4.3 Relationship to tiny-gpu-compiler

The preferred direction is a **new, interoperable engine**. It reads the same 16-bit binaries and assembly, so tiny-gpu-compiler can act as a front end. Its maintainer should be contacted early about collaboration. Glass GPU's distinct contributions are traceability, contention-faithful timing, the workload suite and the lesson layer.

---

## 5. Showcase workloads

### 5.1 Selection criteria

A showcase workload must:

1. **Produce a picture you can click.** Ideally one thread produces one output element.
2. **Teach a distinct hardware lesson.** Together, the suite covers parallelism, divergence, memory-bound vs compute-bound work, data reuse and synchronization.
3. **Fit a tiny machine.** It runs in 16-bit fixed point with up to a few thousand threads and a person-followable cycle budget.
4. **Be recognizable** to a non-specialist.

### 5.2 The suite

| # | Workload | Domain | What you see | Thread ↔ output | Headline hardware lesson |
|---|---|---|---|---|---|
| 0 | **Game of Life** | On-ramp | Living pixel grid | 1 thread = 1 cell | Thread indexing, neighbor reads, double buffering, memory-bound work |
| 1 | **Spinning shaded cube** | 3D graphics | Flat-shaded rotating cube | Vertex threads → triangle threads → pixel threads | Pipeline stages with very different parallelism; divergence at edges |
| 2 | **Mandelbrot explorer** | General computing | Fractal you can pan and zoom | 1 thread = 1 pixel | Branch divergence and uneven work per thread |
| 3 | **MLP dot classifier** | AI | Decision-boundary map plus training dots | 1 thread = 1 grid point (inference) | Matrix multiply, batching, reductions, memory-bound vs compute-bound |
| 4 | **N-body gravity** | Physics simulation | Orbiting particles | 1 thread = 1 body | Shared-memory tiling, barriers, compute-bound work |

### 5.3 Workload specifications

#### 0. Game of Life (on-ramp)

- **Story:** "Every cell decides its own fate at the same moment."
- **Kernel:** each thread reads its 8 neighbors from buffer A, counts them, and writes its next state to buffer B. The rule is a lookup table, `next = RULE[alive * 9 + count]`, so the kernel needs no data-dependent branches. That lets it run correctly on the classic machine, and it doubles as a mini-lesson: *rules can be data*.
- **Sizes:** classic mode fits a 10×10 board (two 100-byte buffers plus an 18-byte rule table, within 256 bytes). Extended mode runs 32×32 and up.
- **Experiments:** row-major vs column-major thread mapping (memory access pattern); number of memory channels.

#### 1. Spinning shaded cube (3D graphics)

- **Story:** "How does a game draw a 3D object 60 times a second?"
- **Kernels** (three launches per frame):

  | Stage | Threads | Work |
  |---|---|---|
  | Vertex transform | 8 | Rotate and project each corner (4×4 matrix × vector, sin/cos from a lookup table) |
  | Triangle setup | 12 | Edge-function coefficients, face normal → flat shade (normal · light), back-face flag |
  | Raster + depth | 32×32 to 64×64 | For each front-facing triangle: inside test, depth compare, keep nearest color |

- **Why it teaches well:** the jump from 8 to 12 to about 1,000 busy threads *is* the reason GPUs have so many cores. Each pixel thread owns its depth value, so the depth test needs no atomic operations. Pixels along triangle edges diverge, which links naturally to workload 2.
- **Experiments:** toggle back-face culling (half the triangle work disappears); framebuffer resolution vs cycles; tile-based vs row-based pixel-to-thread mapping.
- **Honesty callout:** real GPUs do rasterization, depth testing and blending in fixed-function hardware.

#### 2. Mandelbrot explorer (general computing, divergence spotlight)

- **Story:** "Why don't all threads finish at the same time, and why does that cost so much?"
- **Kernel:** per pixel, iterate `z ← z² + c` up to `MAX_ITER`, exiting when |z|² > 4.
- **Why it teaches well:** neighboring pixels need very different iteration counts. Idle threads in each block form a visible pattern that lines up with the fractal's boundary.
- **Experiments:** divergence handling off (every thread runs `MAX_ITER`) vs active-mask reconvergence; block shape (1×N rows vs square tiles) and how it changes idle time.
- **Requires** the divergence extension (§6.2).

#### 3. MLP dot classifier (AI)

- **Story:** "How does a neural network learn to tell red dots from blue dots, and why does it need a GPU?"
- **Model:** a 2-8-8-2 multilayer perceptron (114 parameters), ReLU hidden layers, a mean-squared-error loss on ±1 targets. Using no exponential function keeps it within the integer ALU. Datasets: two moons, concentric circles, XOR.
- **Inference (headline view):** run the forward pass for every point of a 32×32 grid of the plane, one thread per grid point, and color each by predicted class. **The decision-boundary map is the GPU's output image.** Clicking a pixel traces it through the three matrix multiplies to the threads and cycles involved.
- **Training (deep-dive view):** a single training step shown in full cycle detail:
  1. Batched forward pass (one thread per sample).
  2. Backward pass.
  3. **Gradient reduction** across the batch, as a tree reduction in shared memory with barriers.
  4. Parameter update (one thread per parameter).

  All other steps run in fast mode (§6.6), so the boundary visibly reshapes itself as the model learns.
- **Experiments:**
  - Batch size 1 vs 64: one sample at a time is memory-bound; batching reuses the weights.
  - Weights in global vs shared memory.
  - Learning rate.
- **Bridge to LLMs:** generating one token at a time is like batch size 1, which is memory-bound. Processing a whole prompt is like a large batch, which is compute-bound.
- **Honesty callout:** real AI accelerators add dedicated matrix units and low-precision formats.

#### 4. N-body gravity (physics simulation)

- **Story:** "Simulate a tiny galaxy: every star pulls on every other star."
- **Kernel:** one thread per body. Each thread loops over all bodies to accumulate softened gravitational acceleration, then integrates velocity and position. 1/r³ comes from a reciprocal-square-root lookup plus a Newton step.
- **Why it teaches well:** this is the canonical **shared-memory tiling** lesson. Load a tile of bodies into shared memory once, synchronize, let every thread reuse it, repeat. Memory stalls visibly collapse, and the workload flips from memory-bound to compute-bound.
- **Sizes:** 32–64 bodies.
- **Experiments:** tiling on or off; tile size; number of bodies (the O(N²) growth).

### 5.4 Coverage and requirements

| Concept | Life | Cube | Mandelbrot | MLP | N-body |
|---|:-:|:-:|:-:|:-:|:-:|
| Thread indexing, SIMT lockstep | ● | ● | ● | ● | ● |
| Multi-kernel pipeline | | ● | | ● | ● |
| Branch divergence | | ◐ | ● | | |
| Memory-bound behavior | ● | | | ● | ◐ |
| Compute-bound behavior | | ◐ | ● | ◐ | ● |
| Shared memory and barriers | | | | ● | ● |
| Reduction | | | | ● | |
| Lookup tables (data-driven compute) | ● | ● | | | ● |

| Requirement | Life | Cube | Mandelbrot | MLP | N-body |
|---|:-:|:-:|:-:|:-:|:-:|
| Runs on the classic machine | ✔ (10×10) | | | | |
| 16-bit data, fixed-point multiply | | ✔ | ✔ | ✔ | ✔ |
| 16-bit addresses | for > 10×10 | ✔ | ✔ | ✔ | ✔ |
| Divergence support | | ✔ | ✔ | | |
| Shared memory + barrier | | | | ✔ | ✔ |
| MAX (ReLU, clamping) | | ✔ | | ✔ | |

### 5.5 Order-of-magnitude budgets

These are rough estimates for planning. They assume 4 cores × 8 threads per block, about 6 cycles per instruction and no memory stalls. Real numbers will be measured.

| Workload (one frame / step) | Threads | Instructions per thread | Cycles |
|---|---|---|---|
| Life, 32×32 | 1,024 | ~10² | ~10⁴ |
| Cube, 32×32 | 8 + 12 + 1,024 | ~10² per triangle test | ~10⁴–10⁵ |
| Mandelbrot, 32×32, 32 iterations | 1,024 | ~10²–10³ | ~10⁵ |
| MLP inference, 32×32 grid | 1,024 | ~10²–10³ | ~10⁵ |
| MLP training, 200 steps | — | — | ~10⁷ |
| N-body, 64 bodies | 64 | ~10³ | ~10⁴ |

These budgets are why the engine needs two speeds (§6.6).

---

## 6. The machine

### 6.1 Classic mode

Classic mode is bit-compatible with the published tiny-gpu ISA and behavior. It is implemented from the documented architecture, not by copying RTL (see §10).

| Property | Value |
|---|---|
| Instructions | 11: `NOP`, `BRnzp`, `CMP`, `ADD`, `SUB`, `MUL`, `DIV`, `LDR`, `STR`, `CONST`, `RET` |
| Encoding | 16-bit: `[15:12]` opcode, `[11:8]` rd, `[7:4]` rs, `[3:0]` rt |
| Registers | 16 per thread: R0–R12 general purpose; `%blockIdx`, `%blockDim`, `%threadIdx` read-only |
| Data memory | 8-bit addresses (256 rows) × 8-bit data |
| Program memory | 8-bit addresses × 16-bit instructions |
| Defaults | 2 cores, 4 threads per block, 4 data-memory channels, 1 program-memory channel |
| Execution | Each core runs one block to completion; per instruction: FETCH → DECODE → REQUEST → WAIT → EXECUTE → UPDATE; no pipelining, no warp switching; threads assumed to converge |

Classic mode is the baseline every extension is compared against. A lesson can show "before" in classic mode and "after" with an extension switched on.

### 6.2 Extensions

Each extension is a named, independently toggleable feature. The UI always shows which ones are active.

| Extension | What it adds | Lessons it unlocks |
|---|---|---|
| **Wide addressing** | 16-bit addresses (64K words) | Real images, framebuffers, datasets |
| **Wide data** | 16-bit registers and memory words, fixed-point arithmetic (§6.4) | All non-trivial workloads |
| **Divergence** | Per-block active mask plus a reconvergence stack | Mandelbrot, cube edges, if/else cost |
| **Shared memory** | Per-block scratchpad plus barrier (`SLDR`, `SSTR`, `BAR`, using tiny-gpu-compiler's encodings 1010, 1011, 1100) | Tiling, reductions |
| **Warps** | Several resident warps per core, round-robin and greedy-then-oldest schedulers | Latency hiding, occupancy |
| **Coalescing** | Merge consecutive addresses into one channel request | Access patterns |
| **Matrix unit** (later) | Small 2×2 or 4×4 multiply-accumulate array, shown as "what real chips add" | Why AI accelerators exist |

**Deliberately excluded for now:** instruction pipelining (it would blur the six-stage story), caches, floating point.

### 6.3 ISA additions

The 4-bit opcode space has two free codes left once tiny-gpu-compiler's shared-memory instructions are taken: `1101` and `1110`.

**Proposal.** `1110` = `EXT`, a two-word instruction. The first word keeps the usual rd/rs/rt fields, and the second word carries a function code. `1101` stays reserved.

| EXT function | Semantics | Used by |
|---|---|---|
| `SHL`, `SHR` (arithmetic) | Shift by rt or by an immediate | Fixed-point scaling, indexing |
| `MAX`, `MIN` | Branch-free select | ReLU, clamping, depth test |
| `MULQ` | `rd = (rs × rt) >> FRAC`, with a 32-bit internal product | Fixed-point multiply without overflow |
| `AND`, `OR` | Bitwise | Masks, packing |

A two-word instruction costs a second fetch. That is visible in the timeline, and it is a small lesson in itself about the cost of instruction size.

### 6.4 Number format

- 16-bit two's-complement fixed point. `FRAC` (the number of fractional bits) is a **launch parameter** held in the device control register, so each kernel picks its range and precision.
  - Q8.8 (range ±128, step 1/256) for the cube and MLP.
  - Q4.12 (range ±8, step 1/4096) for Mandelbrot and N-body.
- Overflow wraps. Saturation would hide arithmetic mistakes that are themselves teachable.

### 6.5 Memory system model

- Configurable number of channels, fixed latency per request, and a selectable arbitration policy (round-robin or fixed priority).
- Every request is an object that can be traced: issue cycle, queue position, channel, completion cycle.
- Program memory has its own channel(s), so instruction-fetch contention is visible too.

This follows the Macsim Mini insight: **model memory and scheduling in detail, keep compute simple.**

### 6.6 Two-speed simulation

| Mode | Purpose | Fidelity |
|---|---|---|
| **Fast** | Animate frames, run hundreds of training steps, explore parameters | Functional: same results, cycle counts estimated or not tracked |
| **Cycle** | Freeze and zoom into one frame, one training step or one tile | Full cycle-level state, with every event recorded |

Both modes must produce bit-identical outputs, and this is checked in CI. The user moves from fast to cycle mode with one action ("freeze here and look inside").

---

## 7. Experience design

### 7.1 Four zoom levels

| Level | View | Shows | Rendering |
|---|---|---|---|
| 1. **Outcome** | Output canvas | Image, cube, boundary map, particles; elements light up as threads finish | Canvas 2D / PixiJS |
| 2. **System** | Chip map | Dispatcher → cores → memory controller → memory; request packets queuing at channels | SVG / React Flow |
| 3. **Core** | Inside one core | Per-thread registers, PC, active mask, current stage, ALU/LSU activity | DOM / SVG |
| 4. **Cycle** | Timeline | Gantt chart of stages and stalls per thread; binary instruction decode | Canvas / D3 |

**Rule:** each level introduces at most one new mechanism, and panels stay hidden until a lesson needs them.

### 7.2 Traceability interactions

- **Click an output** to highlight its thread, block and core, scrub the timeline to its final write, and show the register values that produced it.
- **Click a thread or core** to highlight every output it produced.
- **Click a memory request** to see its queue wait and the channel it used.
- **Compare two runs** side by side, for example with the divergence extension off and on.
- **Time travel:** step backwards and forwards; machine state is small enough to snapshot frequently.

### 7.3 Lesson pattern

Research on algorithm visualization finds that how learners *engage* matters more than visual polish. The Naps et al. engagement taxonomy is: no viewing, viewing, responding, changing, constructing, presenting. Every lesson reaches at least *changing*:

| Step | Learner action | Engagement level |
|---|---|---|
| 1. Predict | Commit to a guess ("4 cores instead of 2: how many cycles?") | Responding |
| 2. Run | Watch the outcome and the timeline | Viewing |
| 3. Explain | Click a slow element and find the cause | Responding |
| 4. Change | Toggle an extension or slider and compare | Changing |
| 5. Construct | Edit the kernel to beat a cycle target | Constructing |

### 7.4 Honesty callouts

Wherever Glass GPU simplifies, the UI says so briefly, in context:

- "Real GPUs rasterize in fixed-function hardware."
- "Real GPUs have caches here."
- "Real warps are usually 32 threads wide."
- "Real AI chips use dedicated matrix units."

Callouts link to a short glossary.

---

## 8. Architecture and technology

```mermaid
flowchart LR
    SRC[Kernel source<br/>assembly / C-like] --> FE[Front end<br/>assembler, optional compiler]
    FE --> BIN[16-bit binary]
    BIN --> ENG[Engine<br/>fast + cycle modes]
    CFG[Machine config<br/>classic + extensions] --> ENG
    ENG --> TR[(Event trace<br/>+ snapshots)]
    TR --> L1[Outcome view]
    TR --> L2[System view]
    TR --> L3[Core view]
    TR --> L4[Cycle view]
    TR --> VCD[VCD export → Surfer]
    BIN -. same kernel in WGSL .-> WGPU[Optional real-GPU panel<br/>WebGPU]
```

| Component | Direction |
|---|---|
| **Engine** | Deterministic, single top-level cycle loop. **Rust → WebAssembly** (speed, native CLI for tests) or **TypeScript** (lower contributor barrier); decision open (§13). Target: small enough to read, on the order of a few thousand lines. |
| **Front end** | Own assembler first. Accept tiny-gpu-compatible binaries and tiny-gpu-compiler's assembly syntax. |
| **Trace** | Structured event log (fetch, issue, request, grant, complete, write) as the single source for all views; VCD export for waveform tools. |
| **Snapshots** | Full machine state every N cycles; replay forward for backward stepping. |
| **UI** | Web app; React (or Svelte) with fine-grained state for 60 FPS stepping; PixiJS for large grids; React Flow or SVG for the chip map; D3 or Canvas for timelines. |
| **Real-GPU panel** | Optional WebGPU compute path running a WGSL port of the same workload at full size. Progressive enhancement: hidden where WebGPU is unavailable. |
| **Testing** | Conformance kernels with expected memory images; fast-vs-cycle equivalence; differential tests against a reference interpreter. |

---

## 9. Classroom requirements

- **Zero install:** a static site that works on managed Chromebooks and locked-down lab machines, and works offline as an installable web app.
- **No accounts, no telemetry by default:** this simplifies school procurement and protects minors' privacy.
- **Shareable state:** lesson, workload, configuration and cycle are encoded in the URL, so a teacher can project an exact moment.
- **Accessibility:** full keyboard stepping, screen-reader text for cycle events, a color-blind-safe palette. Status (stall vs active) is never encoded by red and green alone.
- **Internationalization from day one:** UI strings live outside the code; English and Chinese first.
- **Teacher materials:** a one-page guide per lesson, with learning objectives, expected results, common misconceptions and discussion prompts. Map lessons to CS2023 (Parallel and Distributed Computing; Architecture and Organization) and to the NSF/IEEE-TCPP curriculum.
- **Evaluation:** a short pre/post concept quiz for pilot classes (SIMT vs SIMD, divergence cost, memory-bound vs compute-bound, why more cores don't always help).

---

## 10. Licensing and intellectual property

*General information, not legal advice.*

| Item | Status | Approach |
|---|---|---|
| **tiny-gpu** | No license file in the repository, so default copyright applies | Implement classic mode from the documented ISA and architecture, not from its RTL, text or figures. Credit tiny-gpu prominently. Ask the author whether a license can be added. |
| **tiny-gpu-compiler** | Apache-2.0 with LLVM exceptions | Compatible; keep notices if code is reused. |
| **Cpp-SIMT-GPU-Emulator, SIMT-Flow, TinyGPU (Python)** | MIT | Compatible; keep notices if code is reused. |
| **Trademarks** | CUDA and GeForce are NVIDIA trademarks; "Tensor Core" and "Warp" are NVIDIA product terms | Use vendor terms only descriptively in documentation. Use neutral terms (thread, block, core, lane, matrix unit) in the UI and the project name. |
| **Name** | `glass-gpu` | Before a public launch, check GitHub, npm, the domain and trademark registers (USPTO, EUIPO; CNIPA for a Chinese edition). |

---

## 11. Roadmap

| Phase | Scope | Exit criterion |
|---|---|---|
| **0. Foundations** | Classic-mode spec and conformance kernels; reach out to the tiny-gpu and tiny-gpu-compiler authors; settle the open decisions in §13 | Spec and conformance suite published in this repo |
| **1. MVP** | Classic engine with memory-channel contention; Game of Life on the classic machine; Outcome, System and Cycle views; click-to-trace; time travel | A teacher can run a 20-minute lesson from one URL |
| **2. Wide machine** | Wide addressing and wide data, EXT ops, two-speed engine; Mandelbrot with the divergence extension; Core view | Mandelbrot divergence lesson works end to end |
| **3. Three domains** | Cube (graphics), MLP inference and one-step training (AI), N-body with shared memory (physics) | All five workloads traceable from output to cycle |
| **4. Depth** | Warps and schedulers, coalescing, lesson pack with teacher guides, Chinese localization | First classroom pilot with pre/post quiz |
| **5. Reach** | WebGPU real-GPU panel, matrix-unit extension, write-up for SIGCSE / ITiCSE | Adopted beyond the pilot institution |

---

## 12. Risks

| Risk | Mitigation |
|---|---|
| Feature creep toward a production GPU | No lesson, no feature. Classic mode never changes. |
| Visual overload | One new mechanism per zoom level; panels hidden until needed |
| Teaching wrong mental models | Expected-result notes, honesty callouts, misconception lists in teacher guides |
| Simulation too slow for animated workloads | Two-speed engine; cycle mode only for frozen windows |
| Fixed-point precision artifacts (jittery orbits, blocky fractals) | Per-kernel `FRAC`; softening in N-body; show artifacts as a lesson about number formats |
| Duplicated effort with neighboring projects | Interoperate on binaries and assembly; early contact with maintainers |
| IP exposure from an unlicensed upstream | Clean-room implementation from public documentation |
| Small maintainer base | Small engine, good-first-issue labels, contributor guide, workloads as self-contained plug-ins |

---

## 13. Open decisions

> Status for these decisions, and for further open questions, is tracked in [open_questions.md](open_questions.md) (items D1–D6 below, plus groups A–F).

1. **Engine language:** Rust → WASM, or TypeScript.
2. **Kernel language for learners:** assembly only at first, or a small C-like language (own, or via tiny-gpu-compiler) from Phase 2.
3. **EXT encoding:** confirm the two-word `EXT` scheme (§6.3), and agree on encodings with tiny-gpu-compiler if collaborating.
4. **Warp width and default machine size** for extended mode (e.g., 4 cores × 8 lanes).
5. **Lesson-series branding:** whether the lesson pack gets its own name, separate from the simulator.
6. **Hosting:** GitHub Pages or a custom domain.

---

## 14. References

**Hardware and simulators**

- tiny-gpu: https://github.com/adam-maj/tiny-gpu
- tiny-gpu-compiler: https://github.com/gautam1858/tiny-gpu-compiler (demo: https://gautam1858.github.io/tiny-gpu-compiler/)
- SIMT-Flow: https://github.com/tg8618024-lang/GPU-SMIT-PIPELINE-SIMULATOR
- Cpp-SIMT-GPU-Emulator: https://github.com/agmankaruse/Cpp-SIMT-GPU-Emulator
- TinyGPU (Python): https://github.com/deaneeth/tinygpu
- E. Chung, S. Singh et al., "Macsim Mini: A Lightweight Cycle-Level GPU Simulator for Architecture Education," ISPASS 2026.
- M. Khairy, Z. Shen, T. Aamodt, T. Rogers, "Accel-Sim: An Extensible Simulation Framework for Validated GPU Modeling," ISCA 2020: https://accel-sim.github.io
- GPGPU-Sim 4.0 with AerialVision: https://github.com/accel-sim/gpgpu-sim_distribution
- B. Tine et al., "Vortex: Extending the RISC-V ISA for GPGPU and 3D-Graphics Research," MICRO 2021.

**Learning tools and explainers**

- T. Ramesh, K. Zhou et al., "Triton-Viz: Visualizing GPU Programming in AI Courses," SIGCSE TS 2025.
- WebGPU Puzzles (S. Pan, A. Huang, Answer.AI): https://gpupuzzles.answer.ai, based on S. Rush's GPU Puzzles: https://github.com/srush/GPU-Puzzles
- B. Bycroft, LLM Visualization: https://bbycroft.net/llm
- Modal GPU Glossary: https://modal.com/gpu-glossary
- LeetGPU: https://leetgpu.com
- Ripes: https://github.com/mortbopet/Ripes · DigitalJS: https://digitaljs.tilk.eu · Surfer: https://surfer-project.org

**Platform**

- F. Beaufort, "WebGPU is now supported in major browsers," web.dev, 25 Nov 2025: https://web.dev/blog/webgpu-supported-major-browsers

**Learning science and curricula**

- C. Hundhausen, S. Douglas, J. Stasko, "A Meta-Study of Algorithm Visualization Effectiveness," *Journal of Visual Languages & Computing* 13(3), 2002.
- T. Naps et al., "Exploring the Role of Visualization and Engagement in Computer Science Education," ITiCSE Working Group Reports, 2002.
- ACM/IEEE-CS/AAAI, *Computer Science Curricula 2023*: https://csed.acm.org
- NSF/IEEE-TCPP Curriculum on Parallel and Distributed Computing for Undergraduates, Version II.

**Workload background**

- Z. Yuan et al., "LLM Inference Unveiled: Survey and Roofline Model Insights," arXiv:2402.16363 (prefill vs decode arithmetic intensity).
- L. Nyland, M. Harris, J. Prins, "Fast N-Body Simulation with CUDA," *GPU Gems 3*, ch. 31 (tiled all-pairs N-body).
