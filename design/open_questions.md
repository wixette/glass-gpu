# Glass GPU: Open Questions

This is the tracker for the questions we must settle before (and during) planning and design. It started from [project_direction.md](project_direction.md), the research report that is now frozen as a baseline; §13 of that doc ("Open decisions") is folded in here as items D1–D6. This file is the single place to track decision status.

| | |
|---|---|
| **Started** | 2026-12-09 |
| **Last updated** | 2026-12-31 |
| **Branch** | `dev-v1.1.0` |

## How to use this doc

- Each question has a stable ID (e.g. `C9`). Reference it in commits, PRs and issues.
- Update the **Status** in both the summary table and the detail entry when it changes.
- When a question is decided, fill in **Decision** with the outcome, the date and a link to the PR, issue or design doc that records it. Don't delete decided items; they are the project's decision log.
- New questions get the next free ID in their section.
- A `Proposed` entry lists candidate options with pros and cons, then a **Recommendation**. The owner picks one (or another), and the entry becomes `Decided`.

**Status values**

| Status | Meaning |
|---|---|
| `Open` | Not yet discussed |
| `Discussing` | Under active discussion or investigation |
| `Proposed` | Candidate options written up; waiting for the owner's choice |
| `Blocked` | Waiting on something external (named in the entry) |
| `Decided` | Settled; see the Decision field |
| `Deferred` | Consciously postponed to a later phase (named in the entry) |

**Priority**

| Priority | Meaning |
|---|---|
| **P0** | Blocks planning; settle first |
| **P1** | Must be settled before the spec and the MVP plan are written |
| **P2** | Can wait until the release that needs it |

---

## Summary

| ID | Question | Area | Priority | Status |
|---|---|---|---|---|
| A1 | Who builds this, and on what timeline? | Scope | P0 | Decided |
| A2 | Which audience comes first? Is there a pilot partner? | Scope | P0 | Decided |
| A3 | MVP scope and the order of workloads and lessons | Scope | P0 | Decided |
| A4 | What does success look like at 6 and 12 months? | Scope | P0 | Decided |
| B5 | Build from scratch, or depend on tiny-gpu / tiny-gpu-compiler? | Dependencies | P0 | Decided |
| B6 | Compatibility with tiny-gpu | Dependencies | P0 | Decided |
| C7 | Data width, number format and constants | Machine | P0 | Decided |
| C8 | Memory sizes, addressing and branch range | Machine | P1 | Decided |
| C9 | Divergence mechanics | Machine | P1 | Decided |
| C10 | Execution hierarchy (grid, block, warp, lane); barriers | Machine | P1 | Decided |
| C11 | Signedness, comparisons and branches | Machine | P1 | Decided |
| C12 | The host program model | Machine | P1 | Decided |
| C13 | Data races and determinism | Machine | P1 | Decided |
| C14 | Numerics: precision, special functions, validation | Machine | P1 | Decided |
| C15 | Core timing model | Machine | P0 | Decided |
| C16 | ISA design principles and reference pattern | Machine | P0 | Decided |
| C17 | ISA: does `r0` always read as zero? | Machine | P0 | Decided |
| C18 | ISA: grid dimensions, and the thread's own number | Machine | P0 | Decided |
| C19 | ISA: instructions that no MVP kernel uses | Machine | P0 | Decided |
| C20 | Memory channels of the Big preset | Machine | P1 | Decided |
| C21 | Coalescing: do a warp's lanes share memory requests? | Machine | P0 | Decided |
| C22 | Registers read before they are written | Machine | P2 | Decided |
| C25 | A learner's own programs and workloads: their form, and their links | Machine | P1 | Decided |
| C26 | Atomic additions, for the lessons of v1.4? | Machine | P2 | Decided |
| D15 | One engine or two? Engine performance target | Engine | P0 | Decided |
| D16 | Trace storage | Engine | P1 | Decided |
| D17 | Depth of click-to-trace provenance | Engine | P1 | Decided |
| D18 | Reference implementation for testing | Engine | P2 | Decided |
| D19 | UI stack and rendering | Engine | P1 | Decided |
| D20 | Where the machine lives while the learner steps through it | Engine | P0 | Decided |
| D21 | How long a launch takes to start | Engine | P1 | Decided |
| D22 | What is recorded while running | Engine | P1 | Decided |
| E19 | Lesson authoring format | Lessons | P1 | Decided |
| E20 | Who writes the workload kernels, and in what language? | Lessons | P1 | Decided |
| E21 | Teaching purpose of the real-GPU panel | Lessons | P2 | Decided |
| E22 | The C-like language: a subset of a real one? | Lessons | P1 | Decided |
| E23 | A lesson on changing a program | Lessons | P1 | Decided (2027-01-02): 1A, 2A, 3A |
| U1 | Layout: what is on screen, and where | UI | P0 | Decided |
| U2 | Does the zoom start outside, at a laptop? | UI | P1 | Decided |
| U3 | Home: what the page opens with | UI | P0 | Decided |
| U4 | What happens to time when the learner zooms in? | UI | P0 | Decided |
| U5 | Nothing moves by itself | UI | P0 | Decided |
| U6 | Visual language: how things look | UI | P0 | Decided |
| U7 | One dock, and the player | UI | P0 | Decided |
| U8 | The picture view | UI | P0 | Decided |
| U9 | The chip view | UI | P0 | Decided |
| U10 | The core view | UI | P0 | Decided |
| U11 | The timeline | UI | P0 | Decided |
| U12 | Lessons: steps, tasks, guesses and comparisons | UI | P0 | Decided |
| U13 | The stages before the pixels: showing them, and how general to make it | UI | P2 | Decided |
| U14 | Choosing and changing the GPU: presets, and which knobs | UI | P1 | Decided |
| U15 | The kernels in plain words: where and how | UI | P1 | Decided |
| U16 | The code panel: its switch, and what selecting a line does | UI | P1 | Decided |
| U17 | Keyboard and focus, across the whole page | UI | P1 | Decided |
| U18 | Where the controls for a warp's instructions are | UI | P1 | Decided |
| U19 | What amber means | UI | P1 | Decided |
| U20 | One frame, and the same three places at every level | UI | P0 | Decided |
| U21 | The palette: glass, seen from its edge | UI | P1 | Decided |
| U22 | Type, sizes, and one look for each control | UI | P1 | Decided |
| U23 | The one filled button is the next step | UI | P1 | Decided |
| U24 | The small live picture: a button of the rail, or a part of its own? | UI | P1 | Decided |
| U25 | The shape of the picture: square, or as wide as a laptop's screen? | UI | P1 | Decided |
| U26 | What does the screen show when a workload makes no picture? | UI | P1 | Decided |
| U27 | How the dock uses its width when it is below the machine | UI | P1 | Decided |
| U28 | What the neural network does while it runs | UI | P1 | Decided |
| U29 | The colors of the two kinds of points | UI | P1 | Decided |
| U30 | Where the network, its points and its error are drawn | UI | P1 | Decided |
| U31 | What lessons 4 and 5 ask | UI | P1 | Decided |
| U32 | The lessons as a whole: polish, or build them anew | UI | P0 | Decided |
| U33 | How the lessons begin with what a student knows | UI | P0 | Decided |
| U34 | New words: one at a time, and at hand | UI | P1 | Decided |
| U35 | The neural network without knowing one | UI | P1 | Decided |
| U36 | Something to win: a GPU of one's own | UI | P1 | Decided |
| U37 | What starts over: a step, a lesson, or neither | UI | P0 | Decided |
| U38 | Where a lesson's buttons are | UI | P0 | Decided |
| U39 | How the steps of a lesson are shown, under the dock's tabs | UI | P1 | Decided |
| U40 | How a guess turns out | UI | P0 | Decided |
| U41 | What "Show me" promises | UI | P1 | Decided |
| U42 | What "Do it for me" is for while something runs | UI | P1 | Decided |
| U43 | Links to a lesson or a cycle | UI | P0 | Decided |
| U44 | Keys for the player, wherever the focus is | UI | P1 | Decided |
| U45 | Working without a network | UI | P1 | Decided |
| U46 | Lanes that flash while the GPU plays | UI | P0 | Decided |
| U47 | A laptop that can be turned, and looks like one | UI | P1 | Decided |
| U48 | The laptop without names around it, and the GPU inside it | UI | P1 | Decided |
| U49 | One logo, and where it is used | UI | P1 | Decided |
| U50 | The top bar, and what a link brings back | UI | P1 | Decided |
| U51 | What the browser keeps | UI | P1 | Decided |
| U52 | The browser's Back and Forward | UI | P1 | Decided |
| U53 | The dialog for what runs, with more than two workloads | UI | P2 | Replaced by U81 |
| U54 | Finding the way back from a dock that covers the stage | UI | P1 | Decided |
| U55 | English that can be translated: texts that say what they are about | UI | P1 | Decided |
| U56 | What Get started says when there are more workloads | UI | P1 | Decided |
| U57 | One kind of list to choose from | UI | P2 | Decided |
| U58 | The registers of a thread that sits out an instruction | UI | P1 | Decided |
| U59 | A number that is still on its way, in a cycle in which its warp runs | UI | P2 | Decided |
| U60 | How the page tells full speed and Play apart | UI | P1 | Decided |
| U61 | A picture of a real GPU | UI | P2 | Decided |
| U62 | Why to learn this, in the Lessons tab | UI | P1 | Decided |
| U63 | What References holds, and how it looks | UI | P1 | Decided |
| U64 | A program that is recognized as one | UI | P1 | Decided |
| U65 | Comments at the ends of lines that are cut off | UI | P1 | Decided |
| U66 | Two kinds of comments in a program | UI | P1 | Decided |
| U67 | What a lesson leaves behind | UI | P0 | Decided |
| U68 | Resetting the settings of a GPU | UI | P1 | Decided |
| U69 | Where one is in a lesson, and where Next is | UI | P0 | Decided |
| U70 | Pictures too long to be recorded whole | UI | P0 | Decided |
| U71 | When a program stops with an error | UI | P0 | Decided |
| U72 | The lessons, as a teacher sees them | UI | P0 | Decided |
| U73 | Opening any step of a lesson | UI | P1 | Decided |
| U74 | The textbook's names for what the lessons show | UI | P2 | Decided |
| U75 | How the page introduces itself to search engines | UI | P0 | Decided |
| U76 | The kernel editor | UI | P1 | Decided 2026-12-31 |
| U77 | The core's instructions and the program's text: how they differ, their numbers and colors | UI | P1 | Decided (2026-12-31): A in all three |
| U78 | "Your own picture": what it begins with, its number for the time, and where it is found | UI | P1 | Decided (2027-01-02): 1B, 2A, 3A |
| U79 | A kernel in a link: what the reader sees, and what Share offers | UI | P1 | Decided (2027-01-02): 2A; its first choice is part of U80 |
| U80 | Whose program it is, and what it is called | UI | P1 | Decided (2027-01-02): 1A, 2A, 3A, 4B |
| U81 | Choosing a program, and choosing a GPU | UI | P1 | Decided (2027-01-02): 1A, 2A; takes the place of U53 |
| U82 | A color that is made too bright | UI | P2 | Decided (2027-01-02), built |
| R1 | How to slice the way to v1.0.0 | Releases | P0 | Decided |
| R2 | Can learners edit kernels in v1.0.0? | Releases | P0 | Decided |
| R3 | Are pre-releases published? | Releases | P1 | Decided |
| R4 | What gives way if time runs short? | Releases | P1 | Decided |
| R5 | The order of the releases after v1.0.0 | Releases | P1 | Decided |
| R6 | When the README and the pictures for the public come | Releases | P1 | Decided |
| R7 | What v1.0.0 consists of | Releases | P0 | Decided |
| R8 | The order of the releases after v1.0.0, set again | Releases | P0 | Decided |
| F22 | Content license, DCO/CLA, code of conduct | Operations | P1 | Decided |
| F23 | Research ethics approval for classroom evaluation | Operations | P2 | Decided |
| F24 | Repo layout and spec format | Operations | P1 | Decided |
| F25 | Where the GPU is described, and how | Operations | P1 | Decided |
| D1 | Engine language | Direction §13 | P0 | Decided |
| D2 | Kernel language for learners | Direction §13 | P1 | Decided |
| D3 | Instruction encoding | Direction §13 | P0 | Decided |
| D4 | Warp width and default machine size | Direction §13 | P1 | Decided |
| D5 | Lesson-series branding | Direction §13 | P2 | Decided |
| D6 | Hosting: GitHub Pages or custom domain | Direction §13 | P2 | Decided |
| X1 | Fix §5.4 "for > 11×11" threshold | Doc fixes | P1 | Decided |
| X2 | Game of Life board-edge handling | Doc fixes | P2 | Decided |

**Next:** the [UI principles](../docs/ui-design.md) are agreed (2026-12-17). The layout is one stage that zooms (U1), starting at a laptop (U2). The page opens with the running simulator (U3), and going into the chip freezes the picture (U4). In the visual language, light is work (U6). There is one dock, and a player under the stage (U7). The picture view has a trail from pixel to corners (U8); the chip view reads from top to bottom (U9). The core view writes one instruction as a sum in columns (U10), and the timeline shows what each core did (U11). In a lesson, Next waits for the task, and "Show me" does it for a learner who is stuck (U12). That completes the UI design. The [plan to v1.0.0](mvp-plan.md) is agreed (R1 to R4), and v0.0.1, the machine without a page, was released on 2026-12-18. v0.0.2, the cube in the browser, was released the same day. v0.0.3, going inside, was released on 2026-12-19: the stages on the picture (U13), the chip and the core, the GPU dialog with the presets and three settings (U14), the kernels in plain words (U15), the code panel in HTML, where selecting a line only marks it (U16), and keys that follow focus by seven principles (U17). v0.0.4, the lessons, was released on 2026-12-22: Get started and lessons 1 to 3, with guesses and two comparisons (U12), and a page reviewed and drawn anew (U20 to U25, U27). v0.0.5, the neural network, was released the same day: its picture has a coloring kernel of its own (U26), it learns while one watches, drawn as lines and small pictures (U28 to U30), and lessons 4 and 5 are about it (U31). v0.0.6, released the same day too, has eight new lessons for those who know a CPU but no GPU (U32 to U36), with clearer buttons and steps (U37 to U42); "Show me" is now "Do it for me". v0.1.0, which makes it ready for everyone, was released on 2026-12-25: the laptop in 3D, ten languages, links, and use without a network. Next is v1.0.0, the public release ([R7](#r7-what-v100-consists-of)).

---

## Baseline

The decisions below fit together as one design. Since we neither depend on nor stay compatible with tiny-gpu (B5, B6), there is no "classic mode plus extensions". There is **one machine of our own**, designed for the workloads, with **knobs and presets** for the before/after comparisons the lessons need.

| ID | Decision |
|---|---|
| A3 | MVP v1.0.0 = Get started + four lessons: the cube (one thread per pixel; vertices → triangles → pixels), waiting for memory, and the MLP (decision boundary; one training step). Then Mandelbrot, N-body and Life in 1.x. |
| B5 | Build everything from scratch; no dependencies (but three.js, for the laptop: U47), no outreach. Credit tiny-gpu as an inspiration under References. |
| B6 | No compatibility. Our own ISA (its principles: C16); a "Tiny" preset gives tiny-gpu's scale. |
| C7 | 32-bit registers holding int32 or float32, with separate integer and float instructions. Constants via `LUI` + `ORI`, wrapped in an `LI` pseudo-instruction. |
| C8 | Separate program memory (4K instructions) with absolute 16-bit branch targets; word-addressed 32-bit data memory (64K words global, 4K words shared per core); no calls in v1; a 64-word constant bank per launch (K3). |
| C9 | A PC per thread; each warp runs the lowest PC among its threads that can run (min-PC). No reconvergence instructions. |
| C10 | Grid → blocks → warps → lanes. Several warps resident per core; block-wide barriers; a barrier that its threads can't all meet at is reported as an error (K1). |
| C11 | Signed int32 and IEEE float32. Compares write 0/1 into a register; `BZ`/`BNZ` branch on it; `SEL` for branch-free choice. No flags. |
| C12 | A JavaScript host driver per workload, shown as a host lane on the timeline; kernel arguments in a per-launch parameter block. |
| C13 | One engine (D15), so results are deterministic, races included. Races are bugs; a race detector comes later as a teaching feature. |
| C14 | float32 removes the fixed-point risk. `+ − × ÷ √` are exact via `Math.fround`; a special-function unit computes the rest with our own polynomials, so results are bit-identical in every browser. |
| C15 | In-order issue: each cycle each core's scheduler issues one instruction from one ready warp; fixed unit latencies; memory requests queue for channels. |
| C16 | NVIDIA's design patterns as the reference, eight principles of our own, and a short list of deliberate differences ([design/isa-rationale.md](isa-rationale.md)). |
| D15 | One cycle-accurate engine, in a Web Worker. "Fast" means tracing off, so cycle counts are always exact. A performance spike in v0.0.x checks the targets, in JavaScript and in WebAssembly. |
| D16 | Hybrid: always-on counters and a last-writer shadow memory; snapshots for time travel; full event logs only for a frozen "focus window", made by replay. |
| D17 | Hop by hop: each output knows its last writer, each thread knows what it read; the learner follows the chain one click at a time. |
| D18 | Plain-JavaScript reference implementations of each workload, plus per-instruction unit tests. No second ISA interpreter. |
| D19 | Plain JavaScript, HTML and CSS with Canvas 2D, the series' own components; no framework. The cube is drawn by the simulated GPU, so it needs no 3D library; the laptop has three.js (U47). |
| E19 | The series' format (as in `leibniz-stepped-reckoner`): lessons as JavaScript data with steps, highlights and checked tasks; texts in per-language message files; every lesson run headless in tests. |
| E20 / D2 | v1.0: assembly, written by the agent, heavily commented, with a read-only pseudo-code view. v1.3: a small subset of CUDA C (E22), compiled in the browser, with source-line ↔ instruction mapping. |
| E21 | Dropped: no real-GPU panel. |
| F24 | The series' layout and tooling: no build step, JSDoc checked by `tsc`, `node --test`, CI then Pages. The ISA defined once, as a JavaScript table that drives the assembler, disassembler, docs and tests. |
| D1 | Plain JavaScript (ES modules, JSDoc types), no build step; pre-compiled WebAssembly only if D15 calls for it. |
| D3 | Fixed 32-bit instructions: 6-bit opcode, 32 registers, 16-bit immediates. |
| D4 | Presets plus knobs: Tiny (2 cores × 4 lanes, 1 warp), Standard (4 cores × 8 lanes, 4 warps per core, the default), Big (8 cores × 32 lanes, for fast runs). |
| X2 | A wrap-around (torus) board with power-of-two sizes, so wrapping is a bitwise AND; mention halo cells as the GPU-standard stencil technique. |

**Consequences for the frozen direction doc:** §6.1–§6.3 (classic mode, extensions, the `EXT` opcode) and §6.4 (16-bit fixed point) are superseded by C7, D3 and B6; the non-goal "no IEEE-754 floating point" (§4.2) is reversed; the real-GPU panel (§8) is dropped (E21). The four pillars, the workloads, the zoom levels and the lesson pattern stay.

---

## Cross-check of the decisions

All 26 proposals were answered on 2026-12-12. Checked against each other, they hold together, with the points below. The owner confirmed K1, K3 and K7 the same day; the others are recorded as how the decisions are read.

| ID | Between | Point | Settled by |
|---|---|---|---|
| K1 | C9, C10 | The barrier rule can't detect a misplaced barrier | Owner, 2026-12-12 |
| K2 | C9, later features | Three rules that keep min-PC from blocking anything | Reading of the decisions |
| K3 | C7, C8, C12 | The constant bank has no size yet | Owner, 2026-12-12 |
| K4 | C7, C8, D3 | 16-bit floats must be packed in pairs | Reading of the decisions |
| K5 | D15, D1, F24 | When WebAssembly is adopted | Reading of the decisions |
| K6 | A3, C10, D4 | Lesson 3 needs blocks of several warps | Reading of the decisions |
| K7 | C10, direction doc §10 | "Warp" in the UI | Owner, 2026-12-12 |
| K8 | C13, C14, D15 | NaN must have one bit pattern | Reading of the decisions |

- **K1. A misplaced barrier is never a deadlock.** C10 said that finished threads count as arrived, and that a `BAR` inside an `if` is reported as a deadlock. With a PC per thread (C9), both can't be true: the threads that skip the barrier simply run on and finish, the barrier opens, and the kernel ends normally with wrong synchronization and no message. Two different `BAR`s in the two arms of an `if` also open each other. **Decided:** a barrier opens only when every thread of the block is waiting at the *same* `BAR` instruction. If no thread of the block can run and that isn't so (some wait elsewhere, or have finished), the engine stops with "barrier mismatch" and points at the threads. This keeps the intent of option (i).
- **K2. Min-PC doesn't block later features**, given three rules. All three belong to the scheduler, not to the instruction encoding, so the policy can change later without changing a kernel.
  - *Barriers:* the warp runs the lowest PC among the threads that **can run**. If waiting threads counted, a warp with one thread at a barrier would hang.
  - *Function calls* (not in v1, C8): with plain min-PC, a function placed after its caller makes a diverged warp run the rest of the caller first, and rejoin only at the end. The known fix is to run the deepest call first, then the lowest PC (Collange, "Stack-less SIMT reconvergence at low cost", 2011, §3). The v1.x compiler can also inline.
  - *Spin locks* (they need atomics, which no planned lesson has): threads spinning at a low PC starve the one that holds the lock, forever. GPUs with a shared PC per warp have the same problem (ElTantawy and Aamodt, MICRO 2016). A `YIELD` instruction or a fairness rule fixes it. The engine needs a cycle limit in any case, since learners will write endless loops.
- **K3. The constant bank's size.** C8 sized every memory except this one. **Decided:** 64 words per launch, read by `LDC` without using a memory channel.
- **K4. fp16 and bf16 fit later as packed pairs.** Data memory is addressed in 32-bit words (C8), so one 16-bit value has no address of its own. Two per register and per word, with instructions that work on both at once, fits C8 and D3 as they are, and is what NVIDIA (`.f16x2`, `.bf16x2`) and AMD ("packed math") do.
- **K5. WebAssembly: measured in any case, adopted if needed.** D15 asks to try it; D1 moves to it only if the targets are missed. Read together: the spike times the same hot loop in both, on the Standard preset with the always-on counters of D16, and plain JavaScript ships if it meets the targets. If WebAssembly is adopted, the `.wasm` is committed with its source and build script, and the page still needs no build step.
- **K6. Lesson 3 hides latency with several warps**, but the early lessons keep one block per core. So its blocks must span several warps: 32 threads on Standard (4 warps × 8 lanes). The Tiny preset, with one warp, can't show it, which makes it the "before" machine. In general a block holds at most lanes × warps per core, and kernels read the block size from a special register instead of assuming one.
- **K7. The word "warp".** The direction doc (§10) keeps vendor terms out of the UI and lists "Warp" as NVIDIA's, but C10 and the lessons use it throughout. Options: (a) **keep "warp"**, the usual word in textbooks and papers, with a glossary entry giving AMD's "wavefront" and Apple's "SIMD-group"; (b) a neutral word such as "wave" or "thread group". **Decided:** (a), since learners will meet the word everywhere else; "lane", "core" and "block" stay neutral.
- **K8. NaN.** JavaScript and WebAssembly both leave the bits of a NaN open, and our registers can show their bits. The engine writes every NaN result as one fixed pattern, so that runs are identical in every browser.

---

## A. Scope and people

### A1. Who builds this, and on what timeline?

- **Priority:** P0 · **Status:** Decided
- **Context:** The roadmap (§11) has phases but no dates or headcount.
- **Decision:** The owner (GitHub user `wixette`) builds it with an AI coding agent (Claude Code). Glass GPU joins the owner's series of simulators that trace how today's computers and AI came about (`8800-simulator`, `leibniz-stepped-reckoner`, `agt30-simulator`). Unlike the others, it simulates a core technology of computer science, not a specific real machine or chip. Timeline: 2–3 days for requirements, tech and UI design; 1–2 weeks to the MVP, which is the first public release, **v1.0.0**; then 1–2 weeks to a mature educational app. Pre-releases are `v0.x.y`, each developed on a `dev-v0.x.y` branch. (owner, 2026-12-09)

### A2. Which audience comes first? Is there a pilot partner?

- **Priority:** P0 · **Status:** Decided
- **Decision:** **P0:** students in the last 1–2 years of high school at schools with a strong STEM or computing program (the `8800-simulator` is used by such a school, which asked for an assembler and disassembler), and undergraduates in their first 1–2 years who are learning computer architecture. **P1:** general-audience readers interested in how AI works and how it came to be. No pilot partner for now. (owner, 2026-12-09)

### A3. MVP scope and the order of workloads and lessons

- **Priority:** P0 · **Status:** Decided
- **Decided so far (owner, 2026-12-09):** the MVP is the minimal *public launch*, not a pilot tool, and includes at least one 3D-graphics example and one AI example. The shaded cube leads: it is the most visible and attractive, and closest to the GPU's original job.
- **Proposal.** The logic: start from the picture everyone recognizes, add one mechanism per lesson, and save divergence and shared memory, the two hardest mechanisms, for after the launch.

  | # | Lesson | Workload | New mechanism | Release |
  |---|---|---|---|---|
  | 0 | Get started (5 minutes) | Cube | Freeze a frame, click a pixel to find its thread, click a core to light up its pixels | v1.0 |
  | 1 | One thread per pixel | Cube, raster stage | Thread index → pixel; lanes run in lockstep | v1.0 |
  | 2 | Vertices, triangles, pixels | Cube, all three stages | 8 → 12 → 1,024 threads: why GPUs have so many cores; back-face culling | v1.0 |
  | 3 | Waiting for memory | Cube or MLP | Memory channels, latency, warps taking turns to hide it | v1.0 |
  | 4 | A neural network on the GPU | MLP inference | Matrix multiply; the decision boundary *is* the output image | v1.0 |
  | 5 | Learning, one step | MLP training | Batching; memory-bound vs compute-bound; the bridge to LLMs | v1.0 |
  | 6 | Why threads don't finish together | Mandelbrot | Divergence | v1.x |
  | 7 | A tiny galaxy | N-body | Shared memory, tiling, barriers | v1.x |
  | 8 | Rules as data | Game of Life | Stencils; free play | v1.x |

- **Scope controls if time runs short:** lesson 3 can move to v1.x; in v1.0, training can use one thread per parameter, each looping over the batch, which needs no shared memory or reduction. The shared-memory tree reduction then arrives with lesson 7.
- **Decision:** As proposed: lessons 0–5 in v1.0.0, lessons 6–8 in v1.x, with the same scope controls. (owner, 2026-12-12)
- **Added later: "Everyone wants the same memory"** (idea agreed by the owner, 2026-12-17). On the Big GPU, all 8 cores start with the same triangle, so they all ask the same memory channel, and up to 31 others are idle. Measured with the test engine on the cube frame: with 4, 8, 16, 32 and 64 channels it takes 2,626, 2,597, 2,588, 2,587 and 2,587 cycles. Sixteen times the channels save 1.5%. So the lesson's point is: *more memory channels don't help when everyone asks for the same thing.* The learner can predict that number first, then try it. It fits as the last step of lesson 3, or as a lesson of its own in v1.x; to be settled when the lessons are designed.

### A4. What does success look like at 6 and 12 months?

- **Priority:** P0 · **Status:** Decided
- **Decision:** Out of scope for this repo (owner, 2026-12-09). Marketing and long-term objectives are handled elsewhere; the project focuses on product and tech: a unique, valuable GPU visualizer.

---

## B. External dependencies

### B5. Build from scratch, or depend on tiny-gpu / tiny-gpu-compiler?

- **Priority:** P0 · **Status:** Decided
- **Owner's preference (2026-12-09):** if the core features are easy to build from scratch, depend on neither project and don't reach out to similar projects (fewer dependencies, fewer conversations with possible future competitors).
- **Assessment: building from scratch is easy.** What we would have taken from them, and what it costs to build:

  | Piece | From them | From scratch |
  |---|---|---|
  | ISA | tiny-gpu's 11 instructions | A table we design for our workloads (C7, D3); a day's work |
  | Assembler and disassembler | tiny-gpu-compiler's syntax | About 500 lines of JavaScript, driven by the ISA table |
  | Simulator engine | Not reusable: tiny-gpu is SystemVerilog, and the compiler's simulator has no memory-contention timing or tracing | Needed anyway: our engine is the product |
  | Compiler | An MLIR/C++ toolchain targeting *their* ISA | Optional; a small JavaScript compiler for a C subset in v1.x (E20) |

  Nothing we would take is hard to build, and the compiler, the one substantial piece, targets an ISA we wouldn't use.
- **Recommendation:** build from scratch, with no dependency and no outreach. Credit tiny-gpu (and Macsim Mini's "detailed memory, simple compute" insight) under References as inspirations; that is good practice and costs nothing.
- **Decision:** Build from scratch, with no dependency and no outreach; credit tiny-gpu and Macsim Mini under References. (owner, 2026-12-12)

### B6. Compatibility with tiny-gpu

- **Priority:** P0 · **Status:** Decided
- **Options:**
  - **A. Bit-compatible classic mode** (the direction doc's plan).
    - Pros: can claim "runs tiny-gpu programs"; a ready-made minimal baseline.
    - Cons: ties our ISA to 16-bit instructions with 4-bit opcodes and 8-bit immediates, which causes C7, C8 and D3's problems; the clean-room rule makes every compatibility detail a legal chore; no learner needs it, since we're not using their tools (B5).
  - **B. Inspired by, not compatible** (our own ISA, in tiny-gpu's spirit of "small enough to read").
    - Pros: the ISA is designed for our workloads and our visualizations; no clean-room constraints; a "Tiny" preset (D4) still gives tiny-gpu's 2 cores × 4 threads for a first look.
    - Cons: we lose the "runs tiny-gpu programs" claim.
  - **C. Source-level aliases only**: our ISA, but the assembler accepts tiny-gpu mnemonics.
    - Pros: a nod to familiarity.
    - Cons: a half-measure; the semantics differ underneath (8-bit data, flags), which misleads more than it helps.
- **Recommendation:** B.
- **Decision:** B: no compatibility with tiny-gpu. The principles and the reference pattern for our own ISA are a question of their own, C16. (owner, 2026-12-12)

---

## C. Machine specification

### C7. Data width, number format and constants

- **Priority:** P0 · **Status:** Decided
- **Context:** The direction doc chose 16-bit fixed point to stay near tiny-gpu. With no compatibility constraint (B6), the question is open again: what should a register hold, and how does a kernel load a constant? The instruction format itself is D3.
- **Options for the data:**
  - **A. 16-bit fixed point** (Q8.8, Q4.12, with a per-launch `FRAC`).
    - Pros: small numbers; a lesson about number formats for free.
    - Cons: every kernel juggles Q formats and shifts; MLP training may not converge (C14); register views show `0x00B5` where a learner wants `0.707`; extra instructions (`MULQ`) just to multiply.
  - **B. 32-bit integers with Q16.16 fixed point.**
    - Pros: plenty of headroom; still integer-only hardware.
    - Cons: the same readability and juggling problems as A; not what GPUs do.
  - **C. 32-bit registers holding int32 or float32, with separate integer and float instructions** (`ADD` vs `FADD`), as real GPUs do.
    - Pros: kernels read like the textbook math and like real shader code; the cube, MLP and N-body numerics just work; register views can show decimals (with the bits on hover); JavaScript computes float32 exactly with `Math.fround`, the same in every browser (C14); one more honest statement: "GPUs are floating-point machines".
    - Cons: reverses the direction doc's "no IEEE-754" non-goal; the float format is opaque (fine for this audience, and showable on demand); a few more opcodes.
  - **D. C, plus 16-bit floats later** (fp16 or bf16) for a "why AI uses low precision" lesson.
    - Pros: a real, current AI topic.
    - Cons: more work; not needed for v1.0.
- **Options for constants:**
  - **A. `LUI` (load upper 16 bits) + `ORI` (or in lower 16)**, as in RISC-V and MIPS, wrapped in an `LI rd, value` pseudo-instruction that the assembler expands.
    - Pros: fixed-length instructions; many floats (0.5, 1.0, 2.0, −1.0, 0.25) have a zero lower half and load in a single `LUI`.
    - Cons: other values take two instructions.
  - **B. A constant bank per launch** (as real GPUs hold kernel arguments and constants), read by an `LDC` instruction.
    - Pros: realistic; any 32-bit value in one instruction.
    - Cons: one more memory space to show.
  - **C. A two-word instruction with a 32-bit literal.**
    - Pros: one instruction for any value.
    - Cons: variable-length instructions complicate fetch and the program view.
- **Recommendation:** data C (D later); constants A for literals in code, plus B's mechanism for kernel arguments only (C12).
- **Decision:** Data: C for v1.0.0, with the encoding open to D (fp16 and bf16) afterward, depending on user feedback and new lessons. Constants: A for literals, plus B's constant bank for kernel arguments only; the bank is also shown on screen, to explain how a kernel is launched. (owner, 2026-12-12) How D fits later: see the cross-check, K4.

### C8. Memory sizes, addressing and branch range

- **Priority:** P1 · **Status:** Decided
- **Context:** With tiny-gpu's 16-bit format, branch targets were 8 bits, capping programs at 256 instructions. With 32-bit instructions (D3), we choose freely.
- **Options for program memory and branches:**
  - **A. PC-relative 16-bit branch offsets** (as most real ISAs).
    - Pros: relocatable code; the usual practice.
    - Cons: a learner reading the binary must add the offset to find the target.
  - **B. Absolute 16-bit branch targets**, program memory up to 64K instructions (4K by default).
    - Pros: the target is right there in the hex: easiest to read and to disassemble; relocation doesn't matter, since each kernel is loaded on its own.
    - Cons: not how most real ISAs do it (an honesty footnote).
- **Function calls:** none in v1. Kernels are short, and a v1.x compiler can inline. Add `CALL`/`RET` with a small per-thread return stack only if a lesson needs it.
- **Options for data memory:**
  - **A. Word-addressed 32-bit words.**
    - Pros: an address is an array index; no alignment rules; coalescing explained in words.
    - Cons: not byte-addressed like real machines (an honesty footnote).
  - **B. Byte-addressed.**
    - Pros: realistic; byte-level coalescing.
    - Cons: ×4 in every address calculation; alignment errors to explain.
- **Proposed sizes:** global memory 64K words (256 KB: room for a 64×64 framebuffer, depth buffer, datasets and weights); shared memory 4K words per core; registers up to 32 per thread (D3).
- **Recommendation:** branches B; data A; sizes as proposed.
- **Decision:** Branches B, data A, sizes as proposed. (owner, 2026-12-12) The constant bank, missing from the proposal, has 64 words per launch (K3).

### C9. Divergence mechanics

- **Priority:** P1 · **Status:** Decided
- **Context:** When threads of one warp take different branches, the hardware must run both paths with some threads masked off, then bring them back together (reconvergence). This drives Mandelbrot (lesson 6), and the cube's edges if its kernels use branches.
- **Options:**
  - **A. No divergence: uniform branches only**, with `SEL` (C11) for per-thread choices.
    - Pros: simplest; tiny-gpu's model.
    - Cons: Mandelbrot can't loop per pixel; we lose the divergence lesson.
  - **B. Explicit reconvergence instructions with a hardware stack** (older NVIDIA GPUs: a "set sync point" instruction before the branch, a "sync" at the join).
    - Pros: well documented; the stack is a visible mechanism.
    - Cons: assembly writers must place the instructions correctly; two more opcodes; the stack is one more panel.
  - **C. A hardware stack with reconvergence points computed by the assembler** (from the program's control-flow graph).
    - Pros: clean assembly for learners.
    - Cons: real compiler analysis inside the assembler; the reconvergence point is invisible "magic".
  - **D. Execution masks in registers, managed by the compiler** (AMD GCN style).
    - Pros: realistic for AMD; no hidden hardware.
    - Cons: assembly becomes mask bookkeeping; too heavy for high-school readers.
  - **E. A PC per thread, and min-PC scheduling:** each warp's next instruction is the lowest PC among its live threads, and the threads at that PC are the active ones.
    - Pros: no new instructions and no stack. Reconvergence happens by itself for code laid out in order (if/else, loops), which our kernels must follow. It is the most visual option: each thread's PC is an arrow in the program listing, and the arrows visibly split and rejoin. Mandelbrot works naturally: threads that leave the loop wait further down until the others finish.
    - Cons: not exactly what any single shipping GPU does (an honesty callout: NVIDIA GPUs since Volta also keep a PC per thread, but the compiler marks where threads rejoin; AMD uses masks and Apple a mask stack); badly laid-out code (jumping backward into earlier code) can serialize, which the assembler can warn about. Related research: Diamos et al., "SIMD Re-Convergence at Thread Frontiers", MICRO 2011.
- **Recommendation:** E.
- **Decision:** E, on condition that it doesn't block features planned after v1.0.0. (owner, 2026-12-12) Checked: it doesn't, given the three rules in the cross-check, K2.

### C10. Execution hierarchy (grid, block, warp, lane); barriers

- **Priority:** P1 · **Status:** Decided
- **Options:**
  - **A. Block = warp** (tiny-gpu): a core runs one block at a time, and a block is as wide as the core's lanes.
    - Pros: one fewer concept.
    - Cons: no latency hiding (a core idles while its only warp waits for memory), so lesson 3 can't exist; block size is capped by the lane count.
  - **B. Grid → blocks → warps → lanes**, as in CUDA: each core holds one or more resident blocks, each block is split into warps as wide as the core's lanes, and the core's scheduler chooses among warps (C15).
    - Pros: the real model; enables latency hiding and, later, occupancy lessons; shared memory and barriers belong naturally to the block.
    - Cons: more state to show (the Core view lists warps).
  - **C. B, but limited to one resident block per core.**
    - Pros: simpler views and dispatcher.
    - Cons: no "more blocks per core" lesson.
- **Barriers** (`BAR`): block-wide. A warp waits at `BAR` until every live thread of its block has arrived; finished threads count as arrived. Options under divergence:
  - **(i) Undefined, but detected:** if threads can never all arrive (for example, a `BAR` inside an `if`), the engine stops and reports a barrier deadlock, pointing at the threads. A teachable error.
  - **(ii) Required convergence:** a warp must be converged when it reaches `BAR`, or it's an error.
- **Recommendation:** B, with "maximum resident blocks per core" as a knob (1 in the early lessons); barriers (i).
- **Decision:** B, with "maximum resident blocks per core" as a knob (1 in the early lessons); barriers (i). (owner, 2026-12-12) **Corrected the same day:** barriers follow the rule in the cross-check, K1 ("barrier mismatch"), which replaces (i)'s deadlock report and "finished threads count as arrived".

### C11. Signedness, comparisons and branches

- **Priority:** P1 · **Status:** Decided
- **Options for comparisons and branches:**
  - **A. Condition flags per thread** (tiny-gpu: `CMP` sets N/Z/P flags, `BRnzp` tests them).
    - Pros: familiar from CPUs.
    - Cons: hidden state the views must show separately; awkward for branch-free choices.
  - **B. Compares write 0 or 1 into a register** (`SLT`, `SEQ`, `FSLT`, … as in RISC-V/MIPS); `BZ`/`BNZ` branch on a register; `SEL rd, cond, a, b` picks a value without branching.
    - Pros: all state is visible in registers; few instructions; `SEL` gives branch-free code for ReLU, clamping and depth tests.
    - Cons: conditions use up registers.
  - **C. Predicate registers** (PTX style: `SETP` writes a predicate, and any instruction can be guarded by one).
    - Pros: realistic; predication everywhere.
    - Cons: a second register file to show; guard syntax is heavier for beginners.
- **Proposed semantics (with C7's int32 + float32):** integers are two's complement, wrap on overflow, compare as signed (unsigned variants only if a kernel needs them); `SHR` (logical) and `SRA` (arithmetic) both exist; `DIV`/`REM` truncate toward zero, and divide-by-zero never traps (RISC-V's rule: quotient all ones, remainder the dividend). Floats are IEEE float32, round-to-nearest-even, no traps; float-to-int conversion truncates and saturates.
- **Recommendation:** B, with the semantics above.
- **Decision:** B, with the proposed semantics. (owner, 2026-12-12) Amended by C19: `SRA` is reserved, not in v1.0.

### C12. The host program model

- **Priority:** P1 · **Status:** Decided
- **Context:** Someone must allocate buffers, upload data, launch kernels in order (three per cube frame), loop the training, and read results back.
- **Options:**
  - **A. A JavaScript host driver per workload**, written by us; the learner changes it only through the parameters it exposes (sliders, toggles).
    - Pros: simple; fast to build; fits "workloads as self-contained plug-ins".
    - Cons: the launch sequence isn't editable by learners.
  - **B. A declarative launch script** (a list of steps: allocate, fill, launch kernel with grid/block/arguments, repeat N times), shown and editable in the page.
    - Pros: the host's work is visible and editable.
    - Cons: one more mini-language; the training loop's control flow stretches it.
  - **C. Learner-editable JavaScript host code**, like CUDA host code.
    - Pros: maximum flexibility; the real mental model.
    - Cons: running shared code from a URL is a security problem; far more complex.
- **Also proposed:** kernel arguments are passed in a small **parameter block** per launch, read with `LDC` (C7). The host's actions (copy, launch, read back) appear as a **host lane** on the timeline, without cycle costs in v1 (an honesty callout: "real transfers over PCIe take time").
- **Recommendation:** A, with the parameter block and host lane; B in v1.x if lessons want editable launches.
- **Decision:** A for v1.0.0, with the parameter block and the host lane. (owner, 2026-12-12)

### C13. Data races and determinism

- **Priority:** P1 · **Status:** Decided
- **Context:** The direction doc's fast and cycle modes had to agree bit for bit, which fails for kernels with races. If D15 goes with one engine, that problem disappears: every run is deterministic, races included, because the schedule is.
- **Options:**
  - **A. Races are bugs; behavior is deterministic but unspecified.** Our kernels are race-free, and tests prove it by comparing against reference outputs (D18).
    - Pros: no extra work.
    - Cons: a learner's racy kernel gives a consistent but wrong answer, with no hint why.
  - **B. A race detector:** a shadow entry per memory word records the last writer and readers since the last barrier or launch; conflicting accesses by different threads are reported.
    - Pros: a strong teaching feature ("race detected: threads 12 and 47 both wrote address 0x0400").
    - Cons: memory and speed costs (on only in focus windows, D16); real work.
  - **C. Atomic instructions** (`ATOM.ADD`) as the correct alternative.
    - Pros: completes the race story.
    - Cons: no v1.0 lesson needs it.
- **Recommendation:** A for v1.0; B in v1.x with the reduction lesson; C only when a lesson needs it.
- **Decision:** A for v1.0.0. Whether to add B (the race detector) is discussed after that. (owner, 2026-12-12) B comes in v1.4, with a lesson on races ([R8](#r8-the-order-of-the-releases-after-v100-set-again)). (owner, 2026-12-31)

### C14. Numerics: precision, special functions, validation

- **Priority:** P1 · **Status:** Decided
- **Context:** Fixed point risked MLP training underflow and unstable orbits. With float32 (C7), that risk mostly goes away; what's left is **determinism across browsers** and **special functions** (square root, sine and cosine for the cube's rotation).
- **Options for special functions:**
  - **A. Lookup tables in memory**, filled by the host (the direction doc's plan).
    - Pros: shows "rules as data".
    - Cons: memory traffic and table bookkeeping in every kernel that needs `sin`.
  - **B. A special-function unit (SFU)** with instructions `RSQRT`, `SQRT`, `RCP`, `SIN`, `COS`, `EXP2`, `LOG2` and a longer latency than the ALU, as real GPUs have. `SQRT`, `RCP` and `RSQRT` are computed in double precision with operations the language standard defines exactly, then rounded to float32 with `Math.fround`; `SIN`, `COS`, `EXP2` and `LOG2` use **our own fixed polynomial approximations in float32 arithmetic**, not JavaScript's `Math.sin` and friends (whose results the standard lets differ between browsers).
    - Pros: realistic; bit-identical results everywhere; a natural honesty callout ("real GPUs approximate these in special hardware").
    - Cons: a little numerical work to write and test the approximations.
  - **C. Host-computed values only** (e.g. the cube's rotation matrix computed in JavaScript and passed as kernel arguments).
    - Pros: no special functions at all.
    - Cons: hides work the GPU really does.
- **Validation:** the plain-JavaScript reference implementations (D18) run the same float32 math and must match the simulator's outputs bit for bit (or within a stated tolerance where the operation order differs). Multiply-add is defined unfused (round after multiply, then after add), so it can be reproduced exactly.
- **Recommendation:** B, validated through D18; a fixed-point prototype is no longer needed if C7 goes with float32.
- **Decision:** B, validated through D18. (owner, 2026-12-12) Amended by C19: `SQRT`, `EXP2` and `LOG2` are reserved, not in v1.0.
- **Reviewed (2026-12-17):** a design review suggested `Math.fround(a * b + c)` as a free fused multiply-add. It isn't one: the sum is rounded twice. With a = b = 1 + 2⁻¹² and c = 2⁻⁸⁰, the fused result is `0x3f801001`, the formula gives `0x3f801000`. A correct fused version needs a known extra step (rounding to odd). `FMAD` stays unfused.

### C15. Core timing model (new)

- **Priority:** P0 · **Status:** Decided
- **Context:** What does a core do each cycle? This decides what the timeline shows and which lessons work, and it was implicit in the direction doc (tiny-gpu's per-instruction state machine).
- **Options:**
  - **A. tiny-gpu's state machine:** each instruction goes FETCH → DECODE → REQUEST → WAIT → EXECUTE → UPDATE, one instruction at a time per core.
    - Pros: a legible step-by-step story inside each instruction.
    - Cons: about 6 cycles per instruction with no overlap; no warp switching, so no latency hiding; the cycle budgets grow about 6×.
  - **B. In-order issue:** each cycle, each core's scheduler picks one ready warp and issues its next instruction. Units have fixed latencies (ALU a few cycles, SFU longer); memory requests queue for channels; a per-warp scoreboard stalls a warp whose operands aren't ready. Instruction fetch is not contended in v1.
    - Pros: GPUs' core idea, switching warps every cycle to hide latency, falls out of the model; it follows Macsim Mini's insight (detailed memory, simple compute); the timeline gets one clear color per warp state (issuing, waiting for memory, waiting for an operand, at a barrier, done); 6× fewer cycles to simulate.
    - Cons: no visible stages inside an instruction (the Core view can still animate fetch, decode and execute as an explanation, without timing them).
  - **C. A full pipeline model.**
    - Pros: most realistic.
    - Cons: blurs every lesson; far more work; the direction doc already excluded it.
- **Recommendation:** B; warp scheduling policy as a knob (round-robin by default, greedy-then-oldest later).
- **Decision:** B. (owner, 2026-12-12)

### C16. ISA design principles and reference pattern (new)

- **Priority:** P0 · **Status:** Decided
- **Context:** Raised by the owner with B6 (2026-12-12): what principles did tiny-gpu follow, do production GPUs share design patterns, and which should be our reference, so that the ISA has a direction from day one? The full discussion, with sources, is in [design/isa-rationale.md](isa-rationale.md).
- **Findings:**
  - tiny-gpu: a kernel written for one thread, load/store, one small regular format, and just enough instructions for two matrix kernels. We keep all but the last, and its flags register.
  - NVIDIA, AMD and Apple share the same base (lockstep groups, switched-off threads, shared memory, barriers, and so on). They differ mainly in how they handle divergence, compare results, waiting and kernel arguments.
- **Options for the reference pattern:**
  - **A. NVIDIA's.** Pros: one thread's view, the easiest to learn and the most taught; it fits C7, C9, C14 and D3 as decided. Cons: the real encoding is unpublished; no separate instructions for values a whole warp shares.
  - **B. AMD's.** Pros: fully documented; masks and waits in plain sight. Cons: two register files and mask bookkeeping in every kernel; contradicts C9.
  - **C. Apple's.** Pros: control flow reads like source code. Cons: no official documents; contradicts C9.
  - **D. Only what all vendors share.** Pros: tied to nobody. Cons: hides divergence, which we want to show.
- **Proposed principles:** one thread's program; every instruction earns its place; the shape of a real GPU, smaller; no hidden state; regular; what, not when; room reserved; fully defined.
- **Recommendation:** A, for patterns only, with the eight principles, and C11's compares into ordinary registers kept as a deliberate difference. About 40 instructions for v1.0.
- **Decision:** A, NVIDIA's patterns (patterns only), with the eight principles as proposed. Compares keep writing to ordinary registers (C11): the difference from NVIDIA is worth it, since it clearly helps teaching. (owner, 2026-12-12)

### C17. ISA: does `r0` always read as zero? (new)

- **Priority:** P0 · **Status:** Decided
- **Context:** Found while drafting [isa.md](../docs/isa.md). D3 gave 32 registers but didn't say whether one of them is fixed.
- **Options:**
  - **A. `r0` is always 0,** as in RISC-V and MIPS; NVIDIA has a zero register too.
    - Pros: small constants, copies, negation and ReLU (`FMAX rd, ra, r0`) need no extra instructions; absolute addresses work.
    - Cons: one rule to learn; 31 registers to use (our largest kernel needs 25).
  - **B. All 32 are ordinary.**
    - Pros: no exception to explain.
    - Cons: needs separate instructions for loading small constants and copying; kernels keep a zero in a register anyway.
- **Recommendation:** A. The draft and its kernels are written that way.
- **Decision:** A. (owner, 2026-12-13)

### C18. ISA: grid dimensions, and the thread's own number (new)

- **Priority:** P0 · **Status:** Decided
- **Context:** Found while drafting [isa.md](../docs/isa.md). C10 fixed the hierarchy, but not whether a grid has one, two or three dimensions, or how a thread learns its number in the whole launch.
- **Options:**
  - **A. One dimension, and a `%index` register** with the thread's number in the launch.
    - Pros: every kernel starts with one clear line; kernels don't mention blocks at all until lesson 7; x and y come from `REM` and `DIV`, which is what lesson 1 teaches.
    - Cons: NVIDIA's GPUs have no such register; someone moving to CUDA must learn the formula.
  - **B. One dimension, without `%index`.** The kernel computes block × block size + thread.
    - Pros: exactly CUDA's idiom.
    - Cons: three `GET`s, a `MUL` and an `ADD` before anything happens, and blocks must be explained in lesson 1.
  - **C. Two dimensions,** with x and y registers for thread and block.
    - Pros: natural for pictures; square tiles are easy.
    - Cons: twice the registers and a larger launch; the MLP's training kernels have no second dimension.
- **Recommendation:** A, with B's formula shown in a callout. `%block`, `%thread` and `%blocksize` exist as well.
- **Decision:** A, with CUDA's formula explained in a callout. (owner, 2026-12-13)

### C19. ISA: instructions that no MVP kernel uses (new)

- **Priority:** P0 · **Status:** Decided
- **Context:** The draft has 41 instructions. The six MVP kernels use 32. Principle 2 (C16) says each instruction must earn its place. The other nine are `SUB`, `XOR`, `SHR`, `SRA`, `SLT`, `FMIN`, `FSEQ`, `SQRT` and `BRA`.
- **Options:**
  - **A. Keep all 41.**
    - Pros: learners who write kernels find what they expect.
    - Cons: bends principle 2 on day one.
  - **B. Only the 32 in use.**
    - Pros: the strictest reading.
    - Cons: no subtraction, no integer less-than and no plain jump. Learners would miss them in their first kernel.
  - **C. 37: keep the everyday five** (`SUB`, `SHR`, `SLT`, `FMIN`, `BRA`), since lessons ask learners to change kernels, and reserve the codes of `XOR`, `SRA`, `FSEQ` and `SQRT`.
    - Pros: small, and nothing a beginner misses.
    - Cons: changes two details decided earlier: `SRA` (C11) and `SQRT` (C14).
- **Recommendation:** C. A reserved instruction can be added the day a lesson needs it.
- **Decision:** C. This amends C11 (`SRA`) and C14 (`SQRT`, and `EXP2` and `LOG2`, which no v1.0 kernel uses): their codes are reserved. (owner, 2026-12-13)

### C20. Memory channels of the Big preset (new)

- **Priority:** P1 · **Status:** Decided
- **Context:** Found by the D15 performance test. D4 proposed 4 memory channels for every preset. Big has 8 times Standard's lanes, but with 4 channels a cube frame takes about as many cycles: 22,914 against 22,244. Its cores wait for memory 87% of the time. More channels would give 15,585 cycles with 16, and 9,484 with 32.
- **Options:**
  - **A. 32 channels on Big,** 4 on Tiny and Standard.
    - Pros: Big is 2.3 times faster than Standard on the cube, so a bigger machine looks bigger; memory grows with the cores, as in real GPUs.
    - Cons: 32 queues are many to draw in the memory view; 200 training steps take 3.3 s to simulate instead of 1.4 s (a cube frame gets quicker, 11 ms instead of 16 ms).
  - **B. 16 channels on Big.**
    - Pros: fewer queues to draw.
    - Cons: only 1.4 times faster than Standard.
  - **C. 4 everywhere.**
    - Pros: one number; a striking lesson that lanes without memory bandwidth are wasted.
    - Cons: the showcase preset isn't faster, which looks like a bug to anyone who doesn't know why.
- **Recommendation:** A. The channel count is a knob (D4), so lesson 3 can still set Big to 4 and show C's effect on purpose.
- **Decision:** A. (owner, 2026-12-13)

### C21. Coalescing: do a warp's lanes share memory requests? (new)

- **Priority:** P0 · **Status:** Decided
- **Context:** Raised by a design review (2026-12-17). In the draft, every lane makes its own request for one word. Real GPUs merge a warp's requests: neighboring words travel together, and a word all lanes read is fetched once. Making the best of this, called coalescing, is among the first things taught about GPU performance. In our kernels, 98% of the raster's loads and 78% of the MLP inference's have every lane reading the same word, so the draft makes 8 requests where a GPU makes one. Measured with the performance test's engine (on Standard unless noted):

  | | One request per lane (draft) | Same word merged | Lines of 8 words merged |
  |---|---|---|---|
  | Cube frame | 22,363 cycles | 11,061 | 11,136 |
  | Training step | 16,709 | 14,553 | 11,935 |
  | MLP picture | 55,715 | 36,659 | 30,779 |
  | Cube frame, Big | 8,229 | 2,154 | 2,382 |
  | Test: neighboring words | 4,939 | 4,939 | 2,251 |
  | Test: scattered words | 4,939 | 4,939 | 4,939 |
  | Test: every 8th word | 17,371 | 17,371 | 4,907 |

  The tests are a small kernel whose lanes each load 16 words in one of these patterns, 4 at a time. Results are bit-identical in all columns, and waiting for memory remains the largest cost on Standard after the change (28% of a cube frame's cycles, about half of the MLP picture's), so lesson 3 keeps its subject. Simulating gets faster, since there are fewer requests: 6.5 ms per cube frame instead of about 10.
- **Options:**
  - **A. One request per lane,** as drafted.
    - Pros: simplest.
    - Cons: memory traffic is 3 to 7 times what a real GPU's would be; neighboring and scattered words cost the same, so coalescing can't be taught; and every 8th word is 3.5 times slower, for a reason (all in one channel) that real GPUs avoid.
  - **B. Lanes reading the same word share a request.**
    - Pros: fixes our kernels' traffic; simple to explain.
    - Cons: still can't show why neighboring words are better.
  - **C. Lanes touching the same line of 8 words share a request,** and lines are spread over the channels.
    - Pros: the real GPU's rule, at NVIDIA's sector size of 32 bytes; neighboring words are 2.2 times faster than scattered ones in the test, as a lesson would want; includes B.
    - Cons: one more idea to explain; a request now carries several lanes, which the memory view must draw.
  - **D. Caches.**
    - Pros: most realistic.
    - Cons: far more to build and explain; listed under "Room for later" already.
- **Also proposed:** a queue of 16 requests per core and channel instead of 64, but never fewer than the lanes of a warp (32 on Big). At 8 or 16, "queue full" shows up in the MLP picture (9 to 10% of cycles) at almost no cost in cycles. Fewer places than lanes would let a warp whose lanes all go to one channel wait forever: we hit that in a test.
- **Recommendation:** C, with the queue as above. The architecture draft is written that way. Lesson 3 can then compare a good and a bad layout of the same data.
- **Decision:** C: lanes touching the same line of 8 words share a request; queues of 16 requests per core and channel, never fewer than a warp's lanes. (owner, 2026-12-17)

### C22. Registers read before they are written (new)

- **Priority:** P2 · **Status:** Decided
- **Context:** Raised by a design review (2026-12-17). Registers start at 0, so results are the same every time. On a real GPU they hold leftovers, and a kernel that reads one before writing it has a bug that may show only sometimes. Ours hides that bug.
- **Options:**
  - **A. Keep 0, with the honesty callout** (isa.md, section 10).
    - Pros: nothing to build.
    - Cons: the bug stays invisible.
  - **B. Keep 0, and the assembler warns,** as the learner types, about a register that may be read before anything is written to it.
    - Pros: catches the bug at once, with the line; results stay deterministic; no cost in the engine.
    - Cons: the check has to follow branches and loops, and can warn about a path that never happens.
  - **C. Keep 0, and the engine flags the first read of a register that thread never wrote.**
    - Pros: exact: only reads that really happen.
    - Cons: costs time in every instruction, or works only in a frozen frame.
  - **D. Fill registers with a fixed "garbage" pattern instead of 0.**
    - Pros: closer to real hardware, still deterministic.
    - Cons: wrong results without saying why, which is the worst way for a learner to meet it.
- **Recommendation:** B.
- **Decision:** B: registers start at 0, and the assembler warns about a register that may be read before it is written. (owner, 2026-12-17)

---

### C25. A learner's own programs and workloads: their form, and their links

- **Priority:** P1 · **Status:** Decided
- **Context:** Asked by the owner (2026-12-24). R2 puts an editor for kernels first in v1.1. U13 and U26 speak of learners' own *workloads* in v1.1, but no decision says what that is: a workload is also the data in memory and the launches of each frame, and today these are JavaScript functions (C12, A).
- **What is ready:** the assembler runs in the page and reports every mistake with its line. The Worker takes any program that it is given. A wrong instruction or address stops the machine, and so does a launch of more than 10 million cycles, so an endless loop ends too. What memory holds is described as plain data (U13). A link ignores fields that it doesn't know, so new ones can be added.
- **What is missing:**
  - The page does nothing with a failure that the engine reports.
  - The page and the Worker know two workloads by name. Unknown names in a link open the cube, without a word.
  - A link names a picture by its number and begins with it, which needs a workload that can say how picture *n* begins (`from`). The Game of Life, the galaxy and a learner's own workload can't: the GPU has to run through the pictures before it.
  - The part after `#` is written anew when one goes to another view (U52). A program in it would have to stay.
  - The sentences in plain words are written by hand for each kernel. An edited one has none.
- **Options for the form:**
  - **A. Own kernels only,** in a ready-made workload: change the cube's pixel kernel, and see what happens.
    - Pros: always something to see; small; what R2 decided.
    - Cons: the data, the number of threads and the launches stay ours.
  - **B. Own workloads, described as plain data** (C12, B): the kernels, the words to put in memory, and the launches of each frame with their threads and arguments, with a few numbers that change from frame to frame.
    - Pros: a real workload of one's own; data can be checked, shared and run without risk.
    - Cons: a small notation to design; a host program with decisions in it can't be said.
  - **C. Own workloads with JavaScript for the CPU's side.**
    - Pros: anything can be done.
    - Cons: a link would run a stranger's code in the reader's browser.
- **Options for the link:**
  - **1. The program in the link, after `#`,** deflated and in URL-safe base64, as the 8800 simulator does with its memory (`zip`). Measured, with their comments: the pixel kernel 808 characters, all kernels of the cube or of the network 3,136 each. The part after `#` isn't sent to the server, so its limit doesn't count (GitHub Pages refuses 16,000 characters).
    - Pros: no server and no accounts; the link holds everything, for good.
    - Cons: long; a changed program is another link.
  - **2. A short link to a program that is kept on a server.** Cons: a server, its costs, and other people's content to look after.
  - **3. A file only,** to save and open. Cons: a class can't be given a link.
- **Recommendation:** A first, then B, and never C. For links 1, with a file as well for large programs. What runs and the GPU stay where they are, and the program is a new field: `?run=cube&gpu=standard#zip=…&view=core&cycle=…`. Nothing in today's links has to change for it, so v1.0.0 needn't wait. One small thing is worth doing before v1.0.0: a link with an unknown workload says so.
- **Decision:** As recommended: own kernels in v1.1, own workloads as plain data in v1.3 (R5), both shared inside the link. (owner, 2026-12-24) The link with an unknown workload says so since v0.1.0.
- **Added on 2026-12-31** (owner, [R8](#r8-the-order-of-the-releases-after-v100-set-again)): v1.1 also has **"Your own picture"**, a ready-made workload with one kernel, one thread per pixel and a number that changes with time. The learner writes only the kernel, beginning with a short one that works. It needs no notation. Own workloads move from v1.3 to v1.4.

### C26. Atomic additions, for the lessons of v1.4?

- **Priority:** P2 · **Status:** Decided
- **Context:** R8 puts the lessons on races and on determinism in v1.4, and shared memory with barriers in v1.5. Measured on the engine: 1,440 threads that each load a counter, add 1 and store it leave 180 on Tiny, 12 on Standard and 2 on Big. The lesson on races should end with a way that works, and the one on determinism wants a sum whose last digits depend on the order of the threads. Codes for atomic operations are reserved (group 9), and C13 put them off until a lesson needs them.
- **Options:**
  - **A. Atomic additions in v1.4,** for whole numbers and fractions, as CUDA's `atomicAdd`.
    - Pros: one instruction puts the counter right; sums that depend on the order; what real programs do.
    - Cons: a change to the machine, its timing, the assembler, the compiler and the documents.
  - **B. Without.** Each thread writes to a place of its own, and a second launch adds them up. The sums that differ wait for v1.5.
    - Pros: nothing to build.
    - Cons: a detour instead of an answer; the lesson on determinism loses its link to training neural networks.
  - **C. Both lessons in v1.5,** with barriers.
    - Pros: all ways of working together in one release.
    - Cons: the race detector comes without its lesson.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-31)

## D. Engine and tools

### D15. One engine or two? Engine performance target

- **Priority:** P0 · **Status:** Decided
- **Context:** The direction doc planned a fast functional mode and a cycle mode that must agree. Rough sizes: a 32×32 cube frame is about 10⁵–10⁶ thread-instructions; 200 MLP training steps about 10⁸.
- **Options:**
  - **A. One cycle-accurate engine, run in a Web Worker; "fast" means tracing off.**
    - Pros: cycle counts are always exact, so every experiment can compare cycles; no equivalence problem (C13); half the engine code. A guess to be measured: plain JavaScript over typed arrays should run tens of millions of thread-instructions per second, so a cube frame takes 10–100 ms.
    - Cons: a speed ceiling; big runs (training) take seconds, with a progress bar.
  - **B. Two engines: a functional interpreter (fast) and a cycle engine.**
    - Pros: faster animation.
    - Cons: two engines kept equal by tests; fast mode shows estimated cycles, which confuses comparisons.
  - **C. One engine for timing, plus translation of kernels to JavaScript functions for functional runs.**
    - Pros: very fast functional runs.
    - Cons: a code generator to build and debug; the same two-engine equivalence problem as B.
- **Proposed targets** (checked by a performance spike in v0.0.x, on a mid-range laptop): a 32×32 cube frame in ≤ 100 ms (≥ 10 frames per second); 200 MLP training steps in ≤ 10 s; single-cycle stepping at 60 frames per second in the UI.
- **Recommendation:** A, with C or WebAssembly (D1) as the fallback if the spike misses its targets.
- **Decision:** A, with a precise performance test that also tries WebAssembly, to see how much it speeds up the cycles. (owner, 2026-12-12) How the result is used: cross-check, K5.
- **Result (2026-12-13):** On an M1 Max, a cube frame takes about 10 ms and 200 training steps about 1.4 s in plain JavaScript, on the Standard preset. WebAssembly takes roughly half of that. By K5, plain JavaScript ships. No mid-range laptop has been measured yet. Details: [experiments/perf-test](../experiments/perf-test/README.md).

### D16. Trace storage

- **Priority:** P1 · **Status:** Decided
- **Context:** A frame is roughly 10⁵ cycles and possibly millions of events.
- **Options:**
  - **A. Record every event of the whole run.**
    - Pros: every query is a lookup.
    - Cons: hundreds of MB for long runs; slows the engine.
  - **B. Snapshots every N cycles, and re-simulation on demand.**
    - Pros: small memory, since machine state is small; time travel = restore the nearest snapshot and replay (the engine is deterministic).
    - Cons: queries over a whole frame need a replay first.
  - **C. Hybrid:** always on, cheap: per-cycle counters per core (issued, stall reasons, queue depths) and a last-writer shadow per memory word; snapshots for time travel; full event logs only for a **focus window** the learner freezes (one frame, one training step), produced by replaying it with tracing on.
    - Pros: fast runs stay fast; the frozen moment gets full detail; memory stays bounded.
    - Cons: two data paths (summaries and events) to keep consistent.
- **Recommendation:** C, stored in typed arrays.
- **Decision:** C, in typed arrays. (owner, 2026-12-12) Amended by D22 (2026-12-17): while running, only totals per launch are kept; states per cycle are recorded in a frozen frame.

### D17. Depth of click-to-trace provenance

- **Priority:** P1 · **Status:** Decided
- **Options:**
  - **A. Last writer only:** a click on an output finds the thread, instruction and cycle that wrote it.
    - Pros: cheap: one shadow entry per word.
    - Cons: the trail stops at the last kernel (a cube pixel never leads back to its triangle or vertices).
  - **B. Hop by hop:** last writer, plus each thread's read set (the addresses it loaded). From a pixel, the learner clicks through to the triangle data it read, then to the triangle thread that wrote it, then to the vertex threads.
    - Pros: follows data across kernels at the learner's pace, one mechanism per click; read sets are recorded only in focus windows.
    - Cons: moderate work; reads must be stored per thread.
  - **C. Full data-flow graph:** every value's dependencies through registers and memory.
    - Pros: complete answers.
    - Cons: expensive; overwhelming to show; more than any lesson needs.
- **Recommendation:** B.
- **Decision:** B. (owner, 2026-12-12)

### D18. Reference implementation for testing

- **Priority:** P2 · **Status:** Decided
- **Options:**
  - **A. Golden files only:** expected outputs checked into the repo.
    - Pros: no extra code.
    - Cons: who checks the golden files? They only catch changes, not errors.
  - **B. A second, independent ISA interpreter** (e.g. in Python).
    - Pros: catches engine bugs independently.
    - Cons: a second codebase and toolchain; the series keeps its tooling in JavaScript.
  - **C. Plain-JavaScript reference implementations of each workload** (a simple rasterizer, a simple MLP, a simple N-body using the same float32 math), plus unit tests for each instruction.
    - Pros: checks the kernels *and* the engine end to end; cheap; runs in `node --test`; the references double as readable explanations.
    - Cons: not an independent ISA check (the instruction tests cover that).
- **Recommendation:** C.
- **Decision:** C. (owner, 2026-12-12)

### D19. UI stack and rendering (new)

- **Priority:** P1 · **Status:** Decided
- **Context:** The direction doc suggested React or Svelte, PixiJS, React Flow and D3. The series uses plain JavaScript with no build step.
- **Options:**
  - **A. Plain JavaScript, the series' own components; Canvas 2D for the output images, big grids and the timeline; SVG for the chip map.**
    - Pros: no build step; consistent with the series (and reusable patterns from it); full control of per-frame updates.
    - Cons: we write our own small components.
  - **B. A light framework usable without a build** (Preact with `htm`, or Lit), vendored and loaded through an import map.
    - Pros: declarative UI; still no build.
    - Cons: a new dependency and pattern unlike the rest of the series.
  - **C. React or Svelte with a bundler**, built in CI for Pages.
    - Pros: big ecosystems (React Flow, etc.).
    - Cons: a build step; heavier pages; unlike the series.
- **Note:** the cube is drawn by the simulated GPU into its framebuffer, so the page needs no 3D library for it. (A 3D view of the chip, as in the series' other simulators, would be a later, optional idea.)
- **Recommendation:** A.
- **Decision:** A. The MVP's UI is plain HTML and CSS with Canvas 2D. A 3D view showing the layers and flows of working hardware is considered only after v1.0.0; to keep that possible, views read the machine only through the engine's state and trace interface. (owner, 2026-12-12) One exception: the laptop, the outermost zoom level (U2, 2026-12-17).

### D20. Where the machine lives while the learner steps through it (new)

- **Priority:** P0 · **Status:** Decided
- **Context:** D15 put the engine in a Web Worker, so that long runs don't block the page. But a learner who freezes a frame steps through it, and every view needs the machine's state at once.
- **Options:**
  - **A. Only in the Worker; the page gets a copy for each step.**
    - Pros: one machine, one way to read it; the page never blocks; views can't change the machine by accident. Measured: 0.1 to 0.2 ms per step, 1 to 3 ms to jump anywhere in a frame.
    - Cons: every step is asynchronous, so lessons and views have to wait for an answer.
  - **B. Shared memory** (`SharedArrayBuffer`): the page looks straight into the Worker.
    - Pros: no copies.
    - Cons: browsers allow it only with special server headers, which GitHub Pages can't set; a view can catch the machine in the middle of a cycle.
  - **C. In the Worker for long runs, and a second machine on the page for frozen frames.**
    - Pros: views read it directly, without waiting.
    - Cons: two machines to hand over and keep equal; on a slow computer the page stutters while it replays.
- **Recommendation:** A. The measurements take away the reason for B and C.
- **Decision:** A: the machine lives only in the Worker; the page gets a copy for each step. (owner, 2026-12-17)

### D21. How long a launch takes to start (new)

- **Priority:** P1 · **Status:** Decided
- **Context:** On a real GPU, starting a kernel costs time, often thousands of cycles, and so does copying data from the CPU's memory to the GPU's. Our cube frame has three launches and takes about 11,000 cycles with coalescing (C21). Our workloads write data from the host only at the start, and the cube's angle each frame goes in the launch's arguments.
- **Options:**
  - **A. No time.** The next launch starts in the next cycle.
    - Pros: every cycle shown is the GPU's work; small launches such as the 8 vertices aren't buried.
    - Cons: hides a real cost, so it needs an honesty callout.
  - **B. A fixed time,** say 200 cycles.
    - Pros: shows why real programs avoid many small launches.
    - Cons: empty stretches in the timeline, with a number we made up.
  - **C. A knob,** 0 by default.
    - Pros: both.
    - Cons: one more knob, which no v1.0 lesson uses.
  - **D. Host writes cost time too,** say one cycle for every 8 words, shown on the host lane.
    - Pros: shows why data should stay on the GPU, the point of training there.
    - Cons: in our workloads it only lengthens the start, which no lesson looks at.
- **Recommendation:** A for both, with an honesty callout; C or D on the day a lesson needs them.
- **Decision:** A: neither launches nor host writes take cycles, with an honesty callout; C or D when a lesson needs them. (owner, 2026-12-17)

### D22. What is recorded while running (new)

- **Priority:** P1 · **Status:** Decided
- **Context:** D16 decided on states per core and queue lengths for every cycle, always on, and full events only in a frozen frame. The performance test showed that freezing a frame, which runs it again, takes only about 11 ms. So the always-on history per cycle has little use, and with Big's 32 channels (C20) a million cycles of it take 40 MB.
- **Options:**
  - **A. Totals per launch while running; everything per cycle only in a frozen frame.**
    - Pros: simpler and smaller; only one source for the per-cycle timeline.
    - Cons: the timeline of a frame appears once it is frozen. While running, the page shows totals.
  - **B. As D16 says.**
    - Pros: a per-cycle overview across many frames at once.
    - Cons: two sources for the same picture, to be kept equal; more memory.
- **Recommendation:** A. It amends D16; the rest of D16 stays.
- **Decision:** A: totals per launch while running; everything per cycle only in a frozen frame. This amends D16. (owner, 2026-12-17)

---

## E. Lessons and content

### E19. Lesson authoring format

- **Priority:** P1 · **Status:** Decided
- **Context:** The owner's reference is `leibniz-stepped-reckoner`: lessons as JavaScript data (`js/teach/lessons.js`), each a list of steps with an action to run (`do`), a view, parts to highlight, callouts, a text key, and optionally a learner task (`check`, `solve`, `wrong`, the controls it uses) or an `expect` check; texts in one message file per language (`js/l10n/*.js`); tests check every key exists in every language and run every lesson headless. The dock has *Get started*, *Lessons* and *References* tabs.
- **Options:**
  - **A. The series' format, as above**, adapted to Glass GPU's subjects (a step highlights threads, cores, warps, addresses or timeline ranges instead of 3D parts, and tasks check machine state, such as "make it finish in under 20,000 cycles").
    - Pros: proven in the series; typed; testable headless; no build step.
    - Cons: lessons are written as code, not prose.
  - **B. Markdown files with a step schema in front matter**, parsed in the page.
    - Pros: prose-friendly.
    - Cons: tasks still need code; a parser to maintain; departs from the series.
  - **C. JSON or YAML with a small condition language for tasks.**
    - Pros: pure data.
    - Cons: the condition language grows into a programming language.
- **Languages:** English and Chinese first, as in the direction doc; more later through the same per-language files. **Changed (owner, 2026-12-17):** v0.0.x in English only, with every text in a language file; all ten languages of the series by the last pre-release before v1.0.0.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-12)

### E20. Who writes the workload kernels, and in what language?

- **Priority:** P1 · **Status:** Decided
- **Decided so far (owner, 2026-12-09):** the agent writes the workload kernels.
- **Options for the language:**
  - **A. Assembly only.**
    - Pros: closest to the hardware, and every instruction maps to what the views show; fits the P0 audience (the school using `8800-simulator` asked for an assembler); the only tool is the assembler.
    - Cons: long kernels (MLP training, the rasterizer) are hard for learners to read; "construct" tasks are harder.
  - **B. A small C-like kernel language of our own**, compiled in the browser (JavaScript, roughly 2–3K lines: parser, structured control flow, simple register allocation, no pointers beyond array indexing, no recursion), with source-line ↔ instruction highlighting.
    - Pros: readable kernels; traceability extends from source line to cycle; syntax can stay close to CUDA C and shader code, so it transfers.
    - Cons: a compiler to build, test and document; its output must stay readable, since learners see it.
  - **C. A WGSL subset.**
    - Pros: a real web standard; the same source could run on the real GPU (E21).
    - Cons: WGSL's verbosity (types, attributes, bindings) is a lot for beginners; any subset confuses ("why doesn't this valid WGSL work?").
  - **D. Block-based (Blockly).**
    - Pros: friendly for young learners.
    - Cons: far from GPU practice; poor fit for the P0 audience.
- **Recommendation:** v1.0 uses A: kernels hand-written in assembly, heavily commented, each with a read-only pseudo-code view alongside. B comes in v1.x, compiling to the same assembly; this also settles D2.
- **Decision:** A for v1.0: kernels hand-written in assembly, heavily commented, each with a read-only pseudo-code view alongside. B in v1.x, compiling to the same assembly. (owner, 2026-12-12) B is a subset of CUDA C, in v1.3 ([E22](#e22-the-c-like-language-a-subset-of-a-real-one)).

### E21. Teaching purpose of the real-GPU panel

- **Priority:** P2 · **Status:** Decided
- **Context:** The owner suggested two purposes: (1) compare the simulator with a real GPU; (2) understand how a real GPU works underneath the simulation.
- **Assessment:** (2) isn't achievable: WebGPU deliberately exposes nothing of the hardware (no warps, cores or stalls), and its timestamp queries are coarse and often unavailable. (1) works as a **scale contrast**: run the same algorithm in WGSL at full size (a 512×512 cube, 100,000 bodies) in real time, next to our tiny GPU's cycle count for 32×32. With float32 (C7) the images match closely, which is reassuring rather than instructive.
- **Options:**
  - **A. Drop it.**
    - Pros: no scope.
    - Cons: loses a memorable "your real GPU is this much bigger" moment.
  - **B. A small "scale contrast" epilogue in v1.x**, shown only where WebGPU is available.
    - Pros: a strong ending to the lesson path; little code.
    - Cons: a second implementation of each workload to keep in step.
- **Recommendation:** not in the MVP; B later if time allows, otherwise A.
- **Decision:** A: dropped. (owner, 2026-12-12)

---

### E22. The C-like language: a subset of a real one?

- **Priority:** P1 · **Status:** Decided
- **Context:** Asked by the owner (2026-12-31). E20 chose a small language of our own, close to CUDA C and shader code. If it is a true subset of a real language, those who know that one feel at home, and what learners write is worth something elsewhere.
- **Options:**
  - **A. CUDA C.**
    - Pros: known from courses on AI, science and GPUs; our words (warp, block) and instructions follow NVIDIA's (C16); `%block`, `%blocksize` and `%thread` are its `blockIdx`, `blockDim` and `threadIdx`; `__shared__` and `__syncthreads()` fit shared memory and barriers later.
    - Cons: `0.5` is a `double` there, which we don't have; one company's language; not a shader language.
  - **B. OpenCL C.**
    - Pros: tied to no company; a short way to the thread's number.
    - Cons: less used today; other words than ours for the same things.
  - **C. GLSL.**
    - Pros: good for pictures; known from Shadertoy.
    - Cons: real shaders use vectors everywhere, so a subset without them feels broken.
  - **D. WGSL.**
    - Pros: could run on the learner's real GPU.
    - Cons: a lot of notation for beginners.
  - **E. HLSL or Metal.** Like C, each tied to a platform.
- **Recommendation:** A, with three rules:
  1. What we accept means the same as in CUDA. We may leave things out, but never change a meaning. Only the last digits of functions such as `sin` may differ.
  2. A message says what is missing: "Glass GPU doesn't have `double`", not "syntax error".
  3. We call it "a small subset of CUDA C", so that nobody expects all of it, or takes it for NVIDIA's.
- **Decision:** A, in v1.3 ([R8](#r8-the-order-of-the-releases-after-v100-set-again)). (owner, 2026-12-31)

### E23. A lesson on changing a program

- **Priority:** P1 · **Status:** Decided (2027-01-02)
- **Context:** Asked by the owner on 2027-01-02. v1.1.0 brings the editor, programs of one's own and links with programs, and no lesson on any of them was planned. The lesson pattern (project direction, 7.3) ends with "construct: edit the kernel". Our eight lessons reach "change" with the GPU's parts, but never with a program, since v1.0.0 had no editor. During a lesson the editor is closed.
- **Choices:**
  1. **Is there such a lesson?** A: yes, in v1.1.0. B: in v1.3, with the C-like language. C: no lesson, a list of things to try beside the editor.
  2. **Which program?** A: Ripples. B: Cylinder. C: the cube.
  3. **What stays of what the learner writes in it?** A: nothing, as with every lesson (U67). B: it becomes a program of their own in the last step, if they want to keep it.
- **Measured** with Ripples on the Standard GPU, 2,412 cycles: with another number in it, the same; with one more instruction in every thread, 2,412 or 2,556, depending on whether the next one has to wait for its result.
- **Recommendation:** 1A, 2A, 3B.
- **Decision:** 1A, 2A, 3A, to keep it simple: a lesson in v1.1.0, with Ripples, which leaves nothing behind, like every other. (owner, 2027-01-02)
  - So there is nothing to share at its end. Its last page says how to go on: what one changes outside a lesson is one's own, stays in the browser, and goes into a link with Share.
- **As built:** lesson 8, "Change the program", ten minutes, six steps, all in the Program view:
  1. Write 0 in place of 200 in the line of the blue: one line, and every pixel is another.
  2. Guess what 1.5 in place of 0.75 does: wider waves, more waves, or faster ones. The page counts the waves in the picture, 3 before and 5 or 6 after.
  3. A text with a mistake, `SINE`. The GPU goes on with the old program; the learner reads the message and corrects the line.
  4. Guess what one more line costs: 144 cycles, where 1,440 threads run it. The card also says that it can cost nothing.
  5. Anything they like, with three ideas.
  6. What to take along, and how to keep and share a program outside the lessons.
  - Each step has a program of its own, which goes with it ([ui-design.md](../docs/ui-design.md)). `tools/try-editor.mjs lesson` writes the steps by hand and looks for anything that stays.

## U. User interface

### U1. Layout: what is on screen, and where

- **Priority:** P0 · **Status:** Decided
- **Context:** The learner needs four views (picture, chip, core, timeline), the lesson and the controls. They have to fit a 1366 × 768 laptop and a phone, where the browser leaves the page about 390 × 664. The [principles](../docs/ui-design.md) pull two ways: "One moment, many views" (P3) wants everything visible, "One new idea at a time" (P7) wants little.
- **Mockups:** open [experiments/ui-layouts/index.html](../experiments/ui-layouts/index.html) in a browser (no server needed). They work: play, step, click a pixel, a core or the timeline. All three replay the same recorded cube frame. Judge where things are, not colors, shapes or wording; those come later.
- **The same in all three:** the picture is always on screen, one playhead drives every view, there is one status line, and nothing but the lesson text scrolls.
- **Options:**
  - **A. All views at once:** picture on the left, machine beside it (chip or one core), timeline below, lesson dock on the right.
    - Pros: the link between a pixel and its lane is always in plain sight; the picture stays large (11 px per pixel on the laptop); nothing moves around.
    - Cons: the machine gets only about 600 px, tight for register values in 8 lanes and for the Big preset; a beginner meets everything at once, unless early lessons leave panes out and the layout then changes between lessons; on a phone the picture shrinks to about 110 px and has no large view.
  - **B. One stage that zooms:** the stage shows the picture, the chip or one core. When the learner zooms in, the picture shrinks into the corner but stays live and clickable. Timeline below, lesson dock on the right.
    - Pros: one main thing to look at; "zoom into the picture until you see the lanes" is itself the idea we teach; the machine gets about 800 px; a lesson step only has to say which level it shows; the phone works the same way, with the timeline's details as a fourth level.
    - Cons: zoomed in, the picture is small (5 px per pixel on the laptop, under 2 on a phone), so picking an exact pixel means going back to the picture; chip and core are never side by side; one more control to learn.
  - **C. The lesson leads:** an article on the left, and a drawing on the right that changes as the learner scrolls.
    - Pros: the easiest to start; reads well on a phone.
    - Cons: the text gets almost half the screen, against "The picture comes first" (P2); scrolling changes the view, so the learner doesn't hold the controls (P5); free play needs a second layout; the least like the rest of the series.
- **Recommendation:** B, with two additions: the corner picture can be dragged larger, and the zoom is animated, so that the learner sees the chip come out of the picture. Neither is in the mockup yet.
- **Decision:** B. (owner, 2026-12-17) One correction to the arguments above: the chip is not *inside* the picture, it *makes* the picture. A zoom that makes the chip come out of the picture would show something false (P8). How the zoom gets from one to the other is U2. Reviewed with the laptop added, for every page: it works, with the changes listed in [ui-design.md](../docs/ui-design.md#layout). On a phone, the timeline's details open from the timeline itself rather than being a fourth level, because time is not a place.

### U2. Does the zoom start outside, at a laptop?

- **Priority:** P1 · **Status:** Decided
- **Context:** The owner's idea (2026-12-17): start from a low-poly 3D laptop of no real brand, with two places highlighted: the screen, where the picture appears, and a square chip labeled "Glass GPU", where everything else happens. The learner zooms from this familiar object into the chip.
- **What it would teach:** where a GPU is, and that the picture and the chip are two different places, joined by memory: the chip computes the pixels, memory holds them, the screen shows them. None of our views says this.
- **Options:**
  - **A. No laptop.** The outermost level is the picture.
    - Pros: nothing to build.
    - Cons: the jump from picture to chip is unexplained; a beginner never learns where the chip is.
  - **B. The laptop is the outermost level, and only that level is 3D.** Its screen shows the live picture. Zooming into the screen gives the picture. Zooming into the chip moves the camera until it looks straight down on it; the lid lifts and the flat chip view takes over.
    - Pros: teaches the point above with something everyone knows; a memorable opening; the views that must be read exactly stay flat.
    - Cons: about one more view to build; it needs an exception to D19, which put 3D after v1.0.0; one more level to fit on a phone.
  - **C. 3D all the way down,** chip and cores too.
    - Pros: the most spectacular.
    - Cons: perspective and overlap make lanes, registers and colors harder to read; the most work by far, and the hardest to make work on phones and by keyboard.
- **Rules that would come with B:**
  - Moving is the learner's choice. The zoom takes a second or two, can be skipped, and becomes a plain cut when motion is turned off. No lesson waits for it.
  - The picture on the laptop's screen is the real framebuffer, and large enough that the page still opens with the spinning cube (P2).
  - It is labeled as an illustration: in many laptops the GPU shares one chip with the CPU, and a real GPU has far more lanes than ours (P1, P8).
  - No 3D library: a laptop made of a few dozen flat faces can be drawn with Canvas 2D.
  - Everything else works without it, so it can't hold up a release.
- **Recommendation:** B, after a throwaway prototype shows that it looks good, stays smooth and reads well on a phone.
- **Decision:** B. (owner, 2026-12-17) The prototype is put off: the model is simple, so the layout goes first, with a flat stand-in for the laptop. D19 gets one exception: this level is drawn in 3D before v1.0.0, without a library.
- **As built** (v0.1.0, `js/ui/laptop.js`): one camera for everything, so that the way into the screen ends with every pixel exactly where the picture view has it, and a test checks that. The way takes 0.9 seconds. The chip has the place of the pad below the keys, with as many cores as this GPU has. Nothing else moves, and nothing can be turned by dragging: only the dock's edge and the timeline are dragged.

### U3. Home: what the page opens with

- **Priority:** P0 · **Status:** Decided
- **Context:** The page must open with the spinning cube (P2), offer the lessons to a newcomer, and let others look around. In the series' other simulators, free play is home and lessons are a mode.
- **Mockups:** open [experiments/ui-pages/index.html](../experiments/ui-pages/index.html) in a browser. It has every page of the app on laptop and phone, with a flat stand-in for the 3D laptop.
- **Options:**
  - **A. The simulator itself, already running.** The laptop is on the stage with the cube turning on its screen. The dock says in three sentences what this is, with one button: "Start the first lesson". The screen and the chip can be selected at once, without any lesson. For someone who comes back, the button says "Go on with lesson 1, step 2".
    - Pros: nothing between the learner and the machine; lessons and free play share one stage, so leaving a lesson loses nothing; like the rest of the series.
    - Cons: little room to say what the project is about.
  - **B. A front page first,** with a headline, pictures and a Start button.
    - Pros: room to explain and to attract.
    - Cons: something to read before anything happens, against P2; a second page to keep up to date and to translate.
  - **C. Straight into the first lesson.**
    - Pros: the newcomer is guided from the first second.
    - Cons: wrong for everyone who comes back, for teachers, and for those who just want to play.
- **Recommendation:** A. What the project is about belongs in the README and in the menu's About.
- **Decision:** A. (owner, 2026-12-17)

### U4. What happens to time when the learner zooms in?

- **Priority:** P0 · **Status:** Decided
- **Context:** At 60 pictures a second the cube takes about 700,000 cycles a second: inside the chip that is only flicker. And while it runs there is nothing to show per cycle, because that is recorded only for a frozen picture (D22).
- **Options:**
  - **A. Going in freezes the picture.** Selecting the chip or a core freezes the current picture and opens its timeline. Inside, Play runs through that one picture slowly: at 3,000 cycles a second it takes about 4 seconds. "Full speed" lets the GPU run on, and goes back out to the laptop. The picture can be frozen without going in, too.
    - Pros: one idea for both: closer in space is slower in time; the learner never meets an empty chip or a grayed button; no new engine work.
    - Cons: something stops that the learner didn't ask to stop, so the page must say so at that moment.
  - **B. Freeze first.** Chip and Core are grayed until the learner freezes a picture.
    - Pros: nothing happens by itself.
    - Cons: on the first page, the chip we invite people to select would refuse.
  - **C. The chip also shows something while running,** such as how each core spent its time in the last picture.
    - Pros: shows the GPU at full speed, useful for training runs.
    - Cons: a second look for the same cores (P10); more to build and explain.
- **Recommendation:** A. C can be added later without changing A.
- **Decision:** A. (owner, 2026-12-17) Going back out keeps the picture frozen, at the same cycle: the learner may only want to look, or to pick another pixel. Only "Full speed" lets the GPU run on.
- **Mended in v0.0.4** (2026-12-22): the learner did meet an empty chip, since freezing stops in the last cycle, when all threads have left. Going in now moves the time to when the selected thread is at work, unless the learner chose the moment. Freezing itself still shows the finished picture: stopping it halfway would show the chip at work too, but Laptop and Picture would lose the picture the learner has just stopped, and the pixels to ask about. And a core now opens on a thread that is in it; keeping the selection and moving the time instead is what "Watch this thread" does.

### U5. Nothing moves by itself

- **Priority:** P0 · **Status:** Decided
- **Context:** The owner found in the mockups (2026-12-17) that going to Chip or Core opened the time strip, that going back didn't close it, and that the zoom buttons therefore sat in different places. The same fault was in four more places: the strip changed its height by itself; on a phone the zoom buttons shifted when the small picture appeared, and disappeared behind the lesson list; and "Picture" had two controls.
- **Decision:** The default layout is the same at every level, running or frozen, in lessons or not. Controls stay where they are; those that can't be used are grayed. Only the learner opens, closes or resizes a part, and it stays as they left it. This is now part of [P12](../docs/ui-design.md#p12-it-feels-like-the-rest-of-the-series). (asked for by the owner, 2026-12-17)

### U6. Visual language: how things look

- **Priority:** P0 · **Status:** Decided
- **Context:** A thread, a warp and a memory request must look the same at every level (P10), from 26 px in the core down to under 4 px on the Big GPU. A color has one meaning and is never the only sign. The hard part is the state of a warp: six of them, shown everywhere.
- **Mockups:** [experiments/ui-pages/index.html](../experiments/ui-pages/index.html) switches between the three looks, and shows each in gray and as someone with red-green color blindness sees it. "Colors and shapes" is the legend, as it would be in the app.
- **The same in all three options:**
  - **Shapes.** A thread is a square, like the pixel it makes. The place it sits in, the lane, is an outline that stays when the thread is gone. A warp is one band around its threads. A memory request is round, and waits in a tube. A core is a box.
  - **Four groups of colors that never mix.** Orange belongs to the page: what can be pressed, what is chosen, and the moment on the timeline. White outlines are the learner's own selection. The machine has the state colors. The cube's colors appear only inside pictures.
  - **Motion.** Something that moves goes from one place to another, such as a request from a core to memory. Something that lights up is working. At speeds where one can't follow a single request, nothing travels; only states change.
  - **Type and icons** as in the rest of the series: Roboto Flex with digits of equal width, and Material Symbols.
- **Options for the states:**
  - **A. Light is work.** Color says *where*: teal is computing, blue is memory. Brightness says *whether anything happens*: bright is running, dark is waiting, and an outline is a thread that could go on but is held back. One that waits for memory carries the round dot of a request.

    | State | Look |
    |---|---|
    | Running | Bright teal `#78f3cf` |
    | Waiting for a result (also after a branch) | Dark teal `#2b9c7d` |
    | Waiting for memory | Dark blue `#1c6ed0`, with a dot |
    | Ready, not its turn | Gray outline `#a7b5b3` |
    | Queue full | Violet-blue outline `#9690fb`, with a ring |
    | No threads | The empty lane |

    - Pros: a rule, not a list to learn; how bright the chip and the timeline are *is* how busy the GPU is; every pair of colors can be told apart with each kind of color blindness (smallest difference 11.5 for red-green, 7.3 for the rare blue-yellow kind), and in gray by brightness and form.
    - Cons: two teals and two blues look related, which is meant but takes one explanation.
  - **B. A color for each state:** green, violet, blue, gray, orange.
    - Pros: familiar from other tools; the states are far apart in full color.
    - Cons: a list to learn; in gray, running and waiting look the same; the orange for "queue full" collides with the page's own orange.
  - **C. Patterns:** gray tiles told apart by stripes and crosses.
    - Pros: needs no color at all.
    - Cons: stripes blur below about 8 px, so the timeline and the Big GPU need a second system; looks like print, not like a machine at work.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-17)

### U7. One dock, and the player

- **Priority:** P0 · **Status:** Decided
- **Context:** The owner asked (2026-12-17) whether two docks, lessons on the right and time controls below, are hard to fit in narrow windows. They are. The mockups had been tried only as a laptop and a phone; at 1024 px the code covered the lanes, and at 768 px the Play button lost its label. The owner suggested putting the lessons below the time controls when narrow, or making the time controls a part of the main view, as the rounded strip in the Leibniz simulator is.
- **Options:**
  - **A. Two docks,** with more rules for the widths between.
    - Pros: nothing to change in the concept.
    - Cons: two edges that compete for room; the time controls look optional, though nothing works without them; against our own "one dock" (P12).
  - **B. The time controls float over the stage,** exactly as in the Leibniz simulator.
    - Pros: the same as the series; the stage keeps its height.
    - Cons: theirs is one row of buttons. Ours carries a timeline that needs the full width, so it would cover the drawing.
  - **C. One dock, and a player.** Both of the owner's ideas together. The time controls become **the player**, a rounded card that belongs to the main view, under the stage, like the controls under a video: play, step, and a timeline to drag. It can't be closed. The lessons are then the only dock: beside the main view, or under it when the window is narrower than 900 px or upright, the same rule as in the Leibniz simulator.
    - Pros: one dock with one edge to drag, so the learner shares out the room with one move; everyone knows a player; one rule for all widths.
    - Cons: the card's margins cost the timeline about 25 px.
- **How it adapts,** tested in the mockups at 1366 × 650, 1024 × 640, 768 × 950 and 390 × 664:

  | Page width | Dock | Rail | Core view |
  |---|---|---|---|
  | 1200 px and more | Right | Buttons with names beside the icons | Lanes, registers and code |
  | 900 to 1199 px | Right, a little narrower | Tiles | Lanes, and code or registers |
  | 600 to 899 px, or upright | Below | Tiles | Lanes, and code or registers |
  | Under 600 px | Below | A row above the stage | Lanes, code or registers |

  In a narrow player, words go before controls do: first "Play" and "cycle", then the speed, which moves into the opened player. Dragging the dock's edge resizes it; below the main view, a tap on the edge opens it fully, and no drag is ever needed (P11).
- **Recommendation:** C.
- **Decision:** C. (owner, 2026-12-17)

### U8. The picture view

- **Priority:** P0 · **Status:** Decided
- **Context:** The picture is what every learner already understands, so this view must lead from a pixel into the machine. Its question is **"Who made this pixel?"**
- **Options:**
  - **A. The picture only,** with the facts of the selected pixel in the status line.
    - Pros: the largest picture; nothing to learn.
    - Cons: a dead end. The learner sees that thread 528 made the pixel, but not where its color came from.
  - **B. The picture and a trail.** Beside the picture, newest first: the pixel, its triangle, and that triangle's three corners. Each is a thread with its core and cycle, and each can be selected. The triangle and corners are outlined on the picture. "Watch this thread" opens the core at that thread's last instruction.
    - Pros: shows in one look that corners, triangles and pixels are all made by threads on the same cores, which is the main idea of the cube demo; leads on to the core.
    - Cons: takes about a third of the width; only works for kernels that draw.
  - **C. The picture with layers** to switch on: which core made each pixel, in which cycle, how many instructions it took.
    - Pros: patterns at a glance.
    - Cons: needs colors for the layers, which then compete with the state colors (P10) and the cube's own; answers questions a beginner doesn't have yet.
- **Details of B:**
  - While the picture turns, the trail says what to do: "Select a pixel to see who made it." Selecting one freezes the picture (U4).
  - A pixel that isn't written yet moves the time forward to the moment it is. One that is already there leaves the time alone.
  - Background pixels have no triangle, and the trail says so.
  - A triangle or corner selected in the chip view is the selected one here too, if it made any pixel.
  - On a phone the trail is shorter: the corners are three small buttons.
- **What the engine must give:** which triangle made a pixel. The kernel doesn't store it. The mockup finds it by repeating the kernel's test, and that agrees with all 1,024 pixels. For the real page: the demo does the same in JavaScript, and a test compares the two.
- **Found on the way:** in this frame one corner of the cube lies above the picture's top edge, so its outline is cut. The demo's camera should step back a little.
- **Recommendation:** B. C can come later, as a lesson's comparison rather than a switch.
- **Decision:** B. (owner, 2026-12-17)

### U9. The chip view

- **Priority:** P0 · **Status:** Decided
- **Context:** This view answers **"Where is the work, and what holds it up?"** Until now it was four boxes of lanes and a thin memory strip, with nothing between them.
- **Options:**
  - **A. A floor plan,** like a photo of a chip: cores around the edge, memory in the middle or at the sides.
    - Pros: looks like a chip.
    - Cons: suggests a real chip's layout, which we don't simulate (P8); the eye has no direction to follow.
  - **B. A flow from top to bottom.** Threads waiting for a place, then the cores, then wires, then the memory channels.
    - Pros: one direction to read; the three places where work can wait are visible at once; the same drawing for all sizes.
    - Cons: looks like a diagram, not like a chip.
  - **C. Cores only,** with memory as a number in each core.
    - Pros: the largest lanes.
    - Cons: hides the reason why cores wait, which is the point of several lessons.
- **Details of B:**
  - **Threads waiting:** one square for each block of threads. A block turns from filled to empty when a core takes it.
  - **Cores:** every lane of every warp, and the instruction running now. Selecting a lane selects its thread, if lanes are large enough. Selecting a core shows its pixels; the arrow in its corner opens it.
  - **Wires:** every core reaches every channel. A wire lights up in the cycle a request or its answer uses it, white for the selected warp.
  - **Memory channels:** above, the requests waiting for the channel; below, a tube as long as the memory delay (24 cycles). A request moves one step per cycle, so waiting for a turn and waiting for memory look different.
  - **Playing fast:** above 6 cycles per screen frame nobody can follow a request, so wires and tubes show how busy they are instead.
  - **Big GPU:** 8 cores and 32 channels. The channels stand upright, and the wires are left out: 256 lines would be a gray patch.
- **What the engine must give:** for a frozen frame, when each request was sent and when its channel took it. In the mockup that is 8,148 requests for the Standard GPU, 8 bytes each, so 64 KB a frame.
- **What real data already shows:** in the Big GPU all cores read the same triangle at nearly the same time, so one channel is swamped while the others are idle (cycle 900). The owner likes it as a lesson (2026-12-17); see the note in [A3](#a3-mvp-scope-and-the-order-of-workloads-and-lessons).
- **Still to check:** the lanes change color on every screen frame while playing fast. Before v1.0.0 this must be tested against the limit for flashing lights, and softened if needed.
- **Recommendation:** B.
- **Decision:** B. (owner, 2026-12-17)

---

### U10. The core view

- **Priority:** P0 · **Status:** Decided
- **Context:** This is the deepest level: one core, its warps, their code and their numbers. It answers **"What does this warp do now, with which numbers, and if it waits, for what?"** The first mockup had a table of registers with a row for each register and a column for each lane. It showed 13 rows, and our kernels use 14 to 25 registers.
- **Options:**
  - **A. The big table:** all registers of a warp, in all lanes, scrolling.
    - Pros: everything in one place.
    - Cons: up to 200 numbers, 800 on the Big GPU, and no sign of which ones matter now; doesn't fit on a phone.
  - **B. The instruction as a sum in columns.** Above, the four warps; a lane is a column. Below it, in the same columns, the selected warp's instruction written like a sum: `r11`, `× r4`, `+ r12`, `= r12`, with each lane's own numbers. Under that, all registers of the selected thread only.
    - Pros: shows the main idea, one instruction and eight sets of numbers, without a word; at most 4 lines of 8 numbers; all registers fit, for one thread.
    - Cons: to compare a register that the instruction doesn't use across lanes, the learner must select lane after lane.
  - **C. A drawing of the core's parts:** fetch, decode, registers, arithmetic units, with the instruction passing through.
    - Pros: looks like the diagrams in textbooks.
    - Cons: we don't simulate those steps (C15, P8), so most of it would be decoration.
- **Details of B:**
  - **Why it waits,** in one line: "Waits for r14: on its way from memory", "Ready, but warp 1 has the turn", "Just branched, finding its next instruction".
  - **A number that isn't there yet** sits on the color of what it waits for: teal while it is computed, blue while it comes from memory. These are the colors of the lanes, so the reason for waiting can be seen on the number itself.
  - **Lanes that sit out** show a dot instead of numbers. A branch shows "yes" or "no" for each lane.
  - **The code** marks where each of the core's warps is, one narrow column for each warp. It scrolls only when the line would leave the panel.
  - **Two ways to move in time,** besides the player: "Next instruction" goes to the next time this warp runs; selecting a line of code goes to the next time this warp reaches it.
  - **Big GPU:** all 32 lanes are drawn, and numbers for the eight around the selected one.
  - **On a phone and in a middle-sized window,** code and numbers take turns. On a phone the registers do too.
- **Numbers without a type:** a register holds 32 bits and doesn't know whether they are a whole number or a fraction. The page goes by the instruction that wrote them. For a load it can only guess from the size. The assembler could do better by looking at how the number is used next; to be decided when it is written.
- **Checked:** the mockup's numbers are recorded from the test engine. A test takes the numbers shown for the inputs of thousands of instructions, computes them again, and gets the results shown.
- **Recommendation:** B.
- **Decision:** B. (owner, 2026-12-17)

### U11. The timeline

- **Priority:** P0 · **Status:** Decided
- **Context:** The timeline is in the player, so it is on screen at every level. It answers **"When did the GPU work, and what held it up the rest of the time?"** The first mockup stacked the shares of all warps. But a core runs one warp per cycle, so a core with four warps that worked in every cycle still looked three quarters dark.
- **Options:**
  - **A. The shares of all warps,** as in the first mockup.
    - Pros: shows everything.
    - Cons: the brightest possible row is one quarter bright; 13% of the cube frame looked bright although the cores worked in 52% of the cycles.
  - **B. What each core did.** One row for each core. It is bright where one of its warps runs. If none does, it has the color of the warp that is closest to running. Where one column stands for many cycles, the bright part grows from the bottom, so its height is how busy the core was.
    - Pros: bright means busy, as U6 promises; makes comparisons visible; a row for each core also fits the Big GPU.
    - Cons: hides what the other warps did; the close-up shows that.
  - **C. One curve** for the share of cores at work.
    - Pros: simple.
    - Cons: doesn't say what held the cores up, and can't be compared with the lanes.
- **Details of B:**
  - **One number for the whole picture:** "Cores work 52% of the time".
  - **The selected thread** has a white outline from its start to its result.
  - **"More" opens the close-up:** single cycles, with the selected core on top and its warps below. One look shows the core going on while its warps take turns.
  - Opening the close-up takes room from the stage. When too little is left for all registers, the core view leaves them out and says so.
- **What it shows already:** with four warps per core, the cores work in 52% of the cycles; with one, in 16%. That is lesson 3 in two numbers.
- **Recommendation:** B.
- **Decision:** B. (owner, 2026-12-17)

### U12. Lessons: steps, tasks, guesses and comparisons

- **Priority:** P0 · **Status:** Decided
- **Context:** The format is decided: lessons are JavaScript data, as in the Leibniz simulator (E19). Open is how they look and behave. Two principles are strict here: a lesson must not be finished by pressing Next (P6), and the learner holds the controls (P5).
- **Options for going on:**
  - **A. Next always works.** Tasks are suggestions.
    - Pros: nobody gets stuck.
    - Cons: fails P6; many will only read.
  - **B. Next waits until the task is done,** as in the Leibniz simulator.
    - Pros: every step is really done.
    - Cons: a learner who is stuck can only leave.
  - **C. Next waits, and "Show me" does the task for the learner,** on the same machine, in front of them.
    - Pros: nobody gets stuck, and everybody sees the thing happen.
    - Cons: one can press "Show me" every time. But that is still watching the machine, not skipping it.
- **The four kinds of steps:**

  | Kind | What it does | When it is done |
  |---|---|---|
  | **Task** | Asks for one thing on the stage or in the player | The page looks at the machine, not at which button was pressed, so every way to do it counts |
  | **Guess** | Asks what will happen, with two to four answers | Any guess counts. Then the learner runs it and sees |
  | **Comparison** | Two GPUs, the same work, the same cycle. Usually with a guess | When the slower one has finished |
  | **End** | What the learner found out, in three sentences | At once |

- **Details:**
  - **One card, always in this order:** lesson and progress, title, two or three sentences, and one colored box with what to do. When it is done, the same box turns gray, gets a check mark, and says what happened, with the real numbers.
  - **A guess comes before the run, and nothing gives the answer away.** Play and the timeline wait for the guess. The total isn't shown, and the timeline has marks for 1×, 2×, 3× and 4× instead of ending where the answer is. The learner's guess is a white mark, and stays there beside the result.
  - **A wrong guess isn't an error:** no red, no "wrong". "Your guess: about 4 times as many. It took 3.1 times as many." *(Changed by [U40](#u40-how-a-guess-turns-out).)*
  - **The controls stay free.** The learner may look anywhere and go on from there. "Start over" brings the step's beginning back. Only "what runs on which GPU" belongs to the lesson, and is grayed.
  - **The control to use has an orange outline,** if the step is about using it. When finding something is the task, nothing is marked.
  - **References can be read during a step.** A dot on the Lessons tab shows that it is waiting. Leaving keeps what was done.
- **This changes one earlier rule.** Views that a lesson hasn't introduced yet were to be left out (Part 2 of the UI design). But U5 says that nothing moves by itself, and a button that appears later moves its neighbors. So they are grayed instead, and say "Comes later in this lesson".
- **On a phone,** the card is longer than the dock. The bar with "Next" stays in place, and the result scrolls into view. The answers of a guess need a short scroll, or a tap on the dock's edge.
- **Tried out:** lesson 1 (five steps) and lesson 3 (six steps, with "Everyone wants the same" from [A3](#a3-mvp-scope-and-the-order-of-workloads-and-lessons) as its fifth) work in the mockup, with real data. Their words are drafts.
- **Recommendation:** C, with the details above.
- **Decision:** C, with the details above, including graying views that come later in a lesson. (owner, 2026-12-17)

### U13. The stages before the pixels: showing them, and how general to make it

- **Priority:** P2 · **Status:** Decided
- **Context:** Asked by the owner on 2026-12-18, after trying v0.0.2. A cube frame has three launches: corners (about 166 cycles on Standard), triangles (about 586) and pixels (about 10,916). Only the last changes the picture, so for the first 750 cycles a frozen frame shows nothing happening. Yet those stages are the heart of graphics on a GPU: every shader programmer writes a vertex shader and a pixel shader, and lesson 2, "Corners, triangles, pixels", needs something to point at. The owner's worry: a view made for triangles would be tied to 3D, and not serve other workloads.
- **Part 1: what to show**
  - **A. The stages on the picture itself, from memory.** Each corner appears as a dot in the cycle its thread stores its position. Each triangle's outline appears when its thread writes it; the ones facing away are faint and dashed, since their threads skip them. Then the pixels fill in inside the outlines, which stay thin and faint. Nothing changes while the GPU runs at full speed.
    - Pros: it is what the corner and triangle threads wrote, so nothing is invented (P8); it stays on the picture (P2); the trail's data is already read from the recording (`js/ui/frozen.js`).
    - Cons: the mapping from memory to drawing is the workload's; it needs a way to say it (Part 2).
  - **B. A view of its own,** with the cube in 3D and its corners turning.
    - Pros: looks good.
    - Cons: a new zoom level; much of it decoration (P9); it takes the eye away from the picture.
  - **C. Only clearer stages on the timeline.**
    - Pros: cheap, and fits every workload.
    - Cons: the picture still shows nothing.
  - **D. Leave it to the trail and lesson 2.**
    - Pros: no work.
    - Cons: the trail explains one pixel afterward, not a stage as it happens.
  - **Either way,** two things go with it. Selecting a stage's name on the timeline jumps to its start, since at 3,000 cycles a second the first two stages last a fifth of a second, and the page must not slow down by itself (P5). And References says that on a real GPU the step between the vertex and the pixel shaders is done by fixed hardware; our triangle and pixel kernels are a rasterizer in software (P8).
- **Part 2: how general**
  - **A. The cube only, in the page's code.**
    - Pros: the least work now, about a day.
    - Cons: the trail is already cube-only; a second cube-only piece makes the move to the neural network (v0.0.5) and to learners' own workloads (v1.1) larger, and the refactoring comes when the code is no longer fresh.
  - **B. Each workload describes its memory, as plain data, with a small fixed set of kinds.** A workload already says what it writes and where its output is. It would also say what its regions of memory hold, and how they look: for example "8 points, x and y at words 0 and 1 of every 8, from address 256", "12 triangles of 16 words from 512, their corners in the index list at 64, word 0 is 0 when they face away", "an image of 32 × 32 from 1024". The picture draws whatever regions there are, as far as they are written in this cycle. The same description names any address ("triangle 5, word 2"), so the trail can follow any workload's data through `writerOf` and `sourceOf`, and isn't cube-only any more.
    - Kinds now: points, triangles, image. Kinds later, when their workload comes: a matrix (weights, as a grid of colors) and a vector (biases) with the neural network in v0.0.5; a series over frames (the training loss), which counts frames, not cycles, and is computed from results afterward (app-architecture.md, section 3).
    - Pros: everything drawn is memory read one way, never a drawing made up by code (P8); one kind always looks the same, in every workload (P10); being data, it can cross to the Worker, be checked by tests, and later be written by a learner beside their own kernel, so "a 3D workload turns on corners and triangles" is a learner's workload saying it has them; `js/workloads/` stays free of the page (architecture.md, rule 2). About a day and a half now.
    - Cons: a little more work now; the kinds for the neural network are guesses until v0.0.5 tries them.
  - **C. A framework of plug-in views:** categories that register their own drawing code, for all 3D or all learning workloads, and for learners.
    - Pros: anything can be drawn.
    - Cons: designed from one example, it is likely to have the wrong shape; drawing code of its own can show what memory doesn't hold (P8) and look different in each workload (P10); code from learners would run on the page. Much more work.
- **Recommendation:** Part 1 A, with the timeline jump and the note in References. Part 2 B: the shape is general, but only the kinds the cube needs are built now, and each new kind comes with the workload that needs it, so it is tried on a real example first. In v0.0.3, before lesson 2 (v0.0.4), together with moving the trail onto the same description.
- **Decision:** Part 1 A, with the timeline jump and the note in References; Part 2 B, with only the kinds the cube needs (points, triangles, image) built now. In v0.0.3, with the trail moved onto the same description ([plan](mvp-plan.md)). (owner, 2026-12-18)

### U14. Choosing and changing the GPU: presets, and which knobs

- **Priority:** P1 · **Status:** Decided
- **Context:** v0.0.3 is to let learners choose and change the GPU. The top bar's button opens a dialog (UI design, Part 3); the mockup had "What runs" (the cube; the neural network grayed until v0.0.5) and "Which GPU" (Tiny, Standard, Big). D4 says the knobs are shown and changeable where a lesson allows. The views now fit all three presets, at all four sizes. Open: whether the dialog has knobs, and which.
- **Options:**
  - **A. Presets only,** and what runs. Knobs come with the lessons that change them (v0.0.4).
    - Pros: least to build and to check; every choice is one that is tested at every size.
    - Cons: a learner can't try "what if" on their own before the lessons come.
  - **B. Presets plus every knob** (cores, lanes, warps per core, blocks per core, memory channels, queue, memory delay, and the three instruction delays), under "More settings".
    - Pros: anything can be tried.
    - Cons: ten knobs are a lot for a school learner; many combinations the views were never tried with (8 warps of 32 lanes, a delay of 400); some are slow to freeze.
  - **C. Presets plus the knobs the lessons turn:** warps per core (1, 2, 4, 8), memory channels (1, 2, 4, 8, 32) and the memory delay (6, 24, 96 cycles), each a short list rather than a free number.
    - Pros: "what if" where it teaches something: warps hiding memory's delay (lesson 3), a swamped channel, a slow memory; few enough combinations to test them all at every size.
    - Cons: more than A; the other knobs stay hidden until a lesson needs them.
- **Either way:** the choice is kept in the address (`?gpu=standard&warps=1`), so a lesson or a link can name it, and the page opens with it. Changing the GPU while frozen freezes the same frame on the new GPU, so the two can be compared by eye; at full speed the cube turns on.
- **Recommendation:** C.
- **Decision:** C: the presets, plus warps per core (1, 2, 4, 8), memory channels (1, 2, 4, 8, 32) and the memory delay (6, 24, 96 cycles), kept in the address. (owner, 2026-12-18)

### U15. The kernels in plain words: where and how

- **Priority:** P1 · **Status:** Decided
- **Context:** E20 decided that the kernels stay in assembly, "heavily commented, each with a read-only pseudo-code view alongside". The plan's first idea was a switch in the core view's code panel. Today the panel shows each instruction's line of source with its comment.
- **Options:**
  - **A. A switch in the code panel: "Instructions" or "Plain words".** Each kernel gets 5 to 10 numbered sentences, written for learners, each covering a run of instructions: for the corners, "1. Which corner is mine? Read its x, y and z. 2. Turn it about the upright axis, by this picture's angle. …". The sentence the selected warp is in is marked, with where the other warps are, as for instructions; selecting a sentence goes to the next time the warp gets there. The sentences are in the language files, so they are translated like every other text; the source marks where each one begins (`;@ 2`), and a test checks that every instruction belongs to exactly one.
    - Pros: shows what the code is for, which instructions can't; one place, linked both ways; translated with the rest.
    - Cons: sentences to write and keep in step with the code, for each kernel (the test catches drift).
  - **B. Better comments beside the instructions,** as now.
    - Pros: nothing new to build.
    - Cons: one comment per instruction is too fine for an overview; comments in `.asm` files aren't translated.
  - **C. Pseudo-code made from the instructions** (`r12 = r10 × r3 + r12`).
    - Pros: automatic, always in step, nothing to translate.
    - Cons: says what the instruction says, with symbols; doesn't say what it is for.
- **Recommendation:** A. On a narrow stage it is one more state of the code pane. The same sentences can later be the steps that lessons 1 and 2 point at.
- **Decision:** A: a switch in the code panel between the instructions and 5 to 10 numbered sentences per kernel, in the language files, with a test that every instruction belongs to exactly one sentence. (owner, 2026-12-18)

### U16. The code panel: its switch, and what selecting a line does

- **Priority:** P1 · **Status:** Decided
- **Context:** The owner reviewed the code panel built in v0.0.3 (2026-12-18) and found:
  1. **The switch reads as a state or as a button.** It shows one word, the name of the *other* view ("Instructions" while plain words are shown). A learner can't tell whether it says what is shown or what pressing it does: a common pitfall.
  2. **One click does two things.** Selecting a line moves time to the next cycle in which the selected warp runs it, and the highlighted line then follows the warp, not the click. The learner can't predict what the click is for.
  3. Mouse first, then keys to match.
- **Also found in the review:**
  4. The panel is drawn on the canvas. It has no focus of its own, so the keyboard can't reach a line; screen readers get no text; it can't be scrolled by wheel or finger; its text can't be copied. And a canvas can't hold the code a learner will edit in v1.1 (R2).
  5. The selected warp's current line is a gray band, and each warp's place is a small square in its column. Both follow time. Nothing marks a line the learner chose.
- **Part 1: how it is built**
  - **A. HTML beside the canvas,** like the trail: a header and a list of lines (or sentences).
    - Pros: real focus, keys and screen-reader text; scrolls and copies like any text; the editor of v1.1 can take its place; no wrapping code to write.
    - Cons: the core view becomes canvas plus HTML, so the two must line up at every size (the trail already does this).
  - **B. Keep the canvas,** and fix the switch and the clicks.
    - Pros: least work now.
    - Cons: keeps the problems of point 4, and the editor of v1.1 must replace it anyway.
- **Part 2: the switch**
  - **A. A two-part switch with both names always shown,** "Instructions | Plain words", the shown one filled, as the pane buttons already are (`aria-pressed`). Pressing the other one switches. **Recommended.**
  - **B. Tabs** above the panel.
    - Cons: tabs already mean "a different panel" in the dock, while this is the same program in two forms (P10).
- **Part 3: what selecting a line does**
  - **A. Selecting a line only marks it.** It gets a white outline, as every selection does (U6), and keeps it while time moves. Moving in time is a separate, labeled act: the marked line shows two buttons, "◂ Earlier" and "Later ▸", meaning the previous or next cycle in which the selected warp runs it. The status line says which warp and which cycle. The current line keeps its gray band and the warps their squares, so "where the warp is" and "what I chose" never look alike. The same works for a sentence of plain words. **Recommended.**
    - Pros: one act per click, and each is named. A lesson can ask "select the line that waits for memory" without time moving. Going back is possible too.
    - Cons: two clicks to go somewhere, where there was one.
  - **B. A click moves time, and says so** ("Go to the next time warp 2 runs this", shown on hover).
    - Cons: no hover on a phone; still a surprise; no way to just point at a line.
  - **C. A double-click moves time.**
    - Cons: can't be discovered; awkward on touch.
- **Keys, to match Part 3 A:** with focus in the list, Up and Down move the mark, Home and End go to the first and last line, and Enter is "Later ▸" (Shift+Enter is "◂ Earlier"). The switch is two buttons, reached by Tab. This retires the stage's P key.
- **Recommendation:** A, A, A. In v0.0.3.
- **Decision:** A, A, A: the panel in HTML, a two-part switch with both names shown, and selecting a line only marks it, with "◂ Earlier" and "Later ▸" to move in time. In v0.0.3. (owner, 2026-12-19)

### U17. Keyboard and focus, across the whole page

- **Priority:** P1 · **Status:** Decided
- **Context:** The owner asked for keyboard and focus principles across all views and panels, including what happens when more than one part wants keys, and when one of them takes free text (the code editor of v1.1, answers in lessons). What exists now grew view by view:
  - Three canvases take keys: the stage, the timeline and the close-up. The stage's arrows mean something different at each level: pixels, cores, or warps and lanes.
  - The stage has letter keys, N and P, at the core level only, and the timeline has digits. None is shown anywhere but in the stage's description for screen readers.
  - At the core level the whole stage is one focus stop. The warps, the sum, the registers and the code are inside it, and the code can't be reached.
  - Escape only closes the menu.
- **Proposed principles:**
  - **K1. Keys go to the part that has focus.** No single key works everywhere. So two parts never compete for a key, and a text field (the editor, a lesson's answer) gets every key it understands.
  - **K2. One part, one focus stop, in reading order.** Tab goes through the top bar, the rail, the parts of the stage, the player (its buttons, the timeline, the close-up) and the dock. The parts of the stage are separate stops: the picture and the trail; the chip; in a core, the warps and the code. The registers only show, so they aren't a stop.
  - **K3. The same key does the same thing in every part.**
    - The arrows move the selection inside the part: a pixel, a core, a warp and lane, a line, a cycle.
    - Enter or Space does the part's main act: open, or go to.
    - Home and End go to the first and the last.
    - Escape leaves: it closes a dialog or the menu, or stops editing.
    - Letters are left for text, and for the few global keys of K5.
  - **K4. Editing is entered and left on purpose.** The editor (v1.1) is entered with Enter or a click, and then keeps every key, Tab too, for indenting. Escape gives focus back to the panel, and Tab moves on from there: the "Escape, then Tab" of code editors on the web.
  - **K5. Keys for the player, wherever focus is:** to be decided with the full list in v0.1.0 (options below). Until then, the player works through its own buttons and the timeline.
  - **K6. Focus never moves by itself** (U5). It moves only when a dialog or the menu opens, and comes back when it closes. Zooming with the rail keeps focus on the rail.
  - **K7. Focus can always be seen** (the orange ring), and every stop has a name for screen readers. The keys of a part are in its name, and in References under "Keys".
- **Options for K5, the player's keys:**
  - **A. None.** Everything goes through focus.
    - Pros: no conflicts at all.
    - Cons: to step a cycle while looking at the core, the learner first tabs to the timeline.
  - **B. A few unmodified keys,** except while typing in a text field: comma and period step a cycle, K plays or pauses (as in video players).
    - Pros: the most used acts are always at hand.
    - Cons: must be learned, and kept clear of letters a lesson may use.
  - **C. The same few with a modifier** (Alt+, and Alt+.).
    - Cons: browsers and screen readers claim many such combinations.
- **When:**
  - **A. The principles now (K1 to K4, K6, K7), and v0.0.3 follows them for what exists:**
    - the code panel of U16;
    - the core view split into the warps and the code as stops;
    - the letter keys N and P retired, since "Next instruction" and the switch become real buttons;
    - Escape as in K3.

    K5 and the full list of keys come in v0.1.0, the release for accessibility, once most features exist. **Recommended.**
  - **B. Only U16's mouse changes now;** all keyboard work moves to v0.1.0, and so does v0.0.3's "everything can be done by keyboard".
    - Pros: v0.0.3 is done sooner.
    - Cons: the keys built so far stay as they are, and keep growing view by view until then.
  - **C. Everything now,** K5 included.
    - Cons: keys for lessons, comparing and the neural network would be guessed before those exist.
- **Recommendation:** the principles K1 to K7 as above, A for when, and K5 decided in v0.1.0.
- **Decision:** The principles K1 to K7, applied in v0.0.3 to what exists (A); K5, the player's keys wherever focus is, and the full list of keys in v0.1.0. (owner, 2026-12-19)

### U18. Where the controls for a warp's instructions are

- **Priority:** P1 · **Status:** Decided
- **Question:** "Next instruction" looks like text and sits under the warps, but it also moves the line in the code panel beside it (found by the owner in lesson 1, step 4). Reading the code, one can't see what moves it. There is no "Previous instruction". Below 760 pixels, where the numbers and the code take turns, it is missing beside the code altogether.
- **Candidates:**
  - **A. One strip above both halves** of the core view: "Warp 3: Previous instruction, Next instruction", as real buttons. One control, above everything it changes, at the same place whichever half is shown, and it names the warp it follows. Costs the code panel about two lines of height.
  - **B. In the player,** beside "-1 cycle" and "+1 cycle", since it moves time. All time controls in one place; but it works only in a core, is far from what it changes, and the phone's player is full.
  - **C. In both halves:** one pair under the warps, another in the code panel. Always near; but two controls for one thing, and the code panel already has "Earlier" and "Later" for the marked line.
- **Recommendation:** A. The step of a phone is short ("Next"), in one row that stays in all three of its views.
- **Decision:** A. Built in v0.0.4; on a phone the button reads "Instruction", so that it isn't taken for the lesson card's "Next". (owner, 2026-12-20)

### U19. What amber means

- **Priority:** P1 · **Status:** Decided
- **Question:** amber marks five different things: the main button, what is chosen (level, tab, switch), what can be pressed, the moment now, and the keyboard focus. In a lesson, the outline around the control to use looks the same as the one around the chosen "Instructions" switch, and nearly the same as the focus ring (found by the owner in lesson 1, step 4).
- **Candidates:**
  - **A. Amber means "act here", and now.** What is chosen turns light gray and white. One button at a time is filled with amber: the next thing to press. In a step that is the control the step asks for, while "Full speed" goes gray; when the step is done, it is the card's "Next". Outside lessons it stays Freeze or Full speed. The thin focus ring and the orange line of the moment stay.
  - **B. Only the lesson's mark changes,** to another color or a label such as "Press here". The smallest change; but it adds one more mark, and the chosen things go on looking like things to press.
  - **C. Only the switches change** to gray. Solves this case; the level buttons and tabs still look like the lesson's mark.
- **Recommendation:** A. When the part to use isn't a button (the timeline), it keeps an outline, the only one then on the page besides the focus ring.
- **Decision:** A. (owner, 2026-12-20) Which button is filled once the picture is frozen was changed by U23.

U20 to U23 come from the [review of v0.0.4](ui-review-v0.0.4.md). The owner left them to the agent on 2026-12-22, so they are decided and built, but can be opened again when the owner has seen them.

### U20. One frame, and the same three places at every level

- **Priority:** P0 · **Status:** Decided
- **Question:** each level lays out the stage by a rule of its own, and "Who made this pixel?" is placed relative to the picture, so it wanders when the window changes. What does everything stand on?
- **Candidates:**
  - **A. A fixed frame.** The rail, the stage and the player are one framed part. In the stage, every level has a bar on top, a view, and a panel on the right edge if it needs one. Costs the laptop and the chip 44 px of height for the bar.
  - **B. Mend each level:** align the trail to the picture's top, center the chip. The smallest change; but four rules stay, and the next view brings a fifth.
  - **C. Panels that float** and can be moved, as in a drawing program. Flexible; but the learner has to tidy up, it doesn't work on a phone, and it breaks U5.
- **Recommendation:** A. The bar pays for its height: it takes the actions that had no place, such as opening a core.
- **Decision:** A, as principle P13. The dock goes below in narrow or upright windows; a phone on its side keeps it on the right. (agent, for the owner, 2026-12-22)

### U21. The palette: glass, seen from its edge

- **Priority:** P1 · **Status:** Decided
- **Question:** the page is dark but flat: neutral grays, close to each other. Which colors make it finer, without touching the colors that mean something?
- **Candidates:**
  - **A. Green-blue darks in steps of depth,** as the edge of a thick pane of glass. It fits the name, sits beside the machine's teal and blue, and sets off the page's amber.
  - **B. Navy with violet,** as many developer tools have. Modern, but seen everywhere, and close to "queue full" (`#9690fb`).
  - **C. Black with glowing colors.** Striking; but glow would stop meaning "at work", and thin lines tire the eyes.
- **Recommendation:** A.
- **Decision:** A. The states' colors stay as they were in U6. The only glow is the frame's edge while the GPU runs, and a slight one on running threads. An idle lane is a neutral gray, so that it isn't taken for a dim teal one. (agent, for the owner, 2026-12-22)

### U22. Type, sizes, and one look for each control

- **Priority:** P1 · **Status:** Decided
- **Question:** all controls look alike, whatever they do, and type and distances have no common measure.
- **Candidates:**
  - **A. A small set of our own:** a look for each kind of control, five sizes of type, multiples of 4 px. Titles are set wider with the width axis of the series' font.
  - **B. A second typeface** for titles. More character; but another font to load, and one that has all ten languages is hard to find.
  - **C. A ready-made component library.** Complete; but the page would look like many others, and it has no build step and no framework (D19).
- **Recommendation:** A. The font files with the width axis replace the ones without.
- **Decision:** A. The kinds are listed in [ui-design.md](../docs/ui-design.md#visual-language). (agent, for the owner, 2026-12-22)

### U23. The one filled button is the next step

- **Priority:** P1 · **Status:** Decided
- **Question:** U19 fills Freeze or Full speed with amber outside lessons. Once the picture is frozen, the loudest button then leads out of what the learner has just opened. And on the first screen, the first lesson's button is filled as well.
- **Candidates:**
  - **A. Freeze, then Play.** The filled button is always what leads on: stop it, then watch it slowly. "Full speed" becomes a button like the others.
  - **B. Leave it as in U19.** The fill stays on one button, which changes its name.
  - **C. Fill nothing once frozen.** Calm; but a learner who has just pressed Freeze gets no hint of what to do.
- **Recommendation:** A. The way into the lessons gets an amber edge and a light wash: to be found, but quieter than the machine's next step.
- **Decision:** A. In lessons nothing changes: the control the step asks for is filled, then the card's "Next". (agent, for the owner, 2026-12-22)

### U24. The small live picture: a button of the rail, or a part of its own?

- **Priority:** P1 · **Status:** Decided
- **Question:** the rail's second button is the live picture (U1, P2). Raised by the owner on 2026-12-22: among three icons, it doesn't look like a fourth choice of the same kind; and since it changes with what is selected, pressing "Chip" changes the look of "Picture". Both are so. That one press changes up to four things in the button: its pixels become dim or bright, a white mark appears, a mesh of dark lines appears, and since U4 was mended the time moves, so part of the picture is gone. Nothing says what any of it means. A row of live previews is common where every item is one (slides, windows, video calls); one among icons isn't.
- **What has to stay:** the picture is on screen at every level (P2), and lesson 1 uses it to show which pixels a core makes.
- **Candidates:**
  - **A. A window of its own at the foot of the rail,** as the map in a strategy game: always in the same corner, under a line, and not a button. The rail gets four buttons of one kind, with an icon for Picture. A line under the window says what it shows: "Live", "576 of 1,024 done", "Bright: made by core 2". On an upright phone it stands at the end of the row of buttons; on narrow rails and phones the line is left out.
    - Pros: each part does one thing; the window may change as much as it likes, since it is a display; it takes no room from the stage.
    - Cons: on the Picture level it repeats the stage; on narrow rails the buttons get lower, and on a phone held sideways they lose their names.
  - **B. A window over a corner of the stage.** Closest to the games. But it covers part of the drawing, and the chip and the core use all of theirs; it breaks P13.
  - **C. In the player, left of the timeline,** as the picture at that moment. The meaning is the clearest, since the picture is what the time makes. But the timeline loses a sixth of its width, and an upright phone has no room for it.
  - **D. It stays a button, but shows only the finished picture.** The smallest change. But the bright pixels of a core need another place, and one button still looks unlike the others.
- **With any of them:** the white mark is there at every level, not only inside the chip; and the mesh goes: it was never meant, the dimmed pixels overlap by a fraction of their width.
- **Tried:** A, on the running page, in six windows from 667 × 340 to 1366 × 650 ([rail.png](../experiments/ui-picture-window/rail.png), [sizes.png](../experiments/ui-picture-window/sizes.png)). It fits in all of them.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-22) Built in v0.0.4. When the rail gets lower, it gives up the line under the picture first, then size, then the names of the levels.

### U25. The shape of the picture: square, or as wide as a laptop's screen?

- **Priority:** P1 · **Status:** Decided
- **Context:** The owner's point (2026-12-22): on the laptop, the picture is a square with an amber edge in the middle of a black screen, and no real laptop shows that. The cause is not the drawing but the workload: the cube is drawn as 32 × 32 pixels, and one number, `width`, stands for both sides. The 3D laptop of v0.1.0 would inherit it.
- **Tried** in a throwaway copy (Standard GPU, one picture). All sizes below are 16:10 but the first, and the kernels gave the right color for every pixel. Pictures: [experiments/ui-screen-shape/laptops.png](../experiments/ui-screen-shape/laptops.png).

  | Size | Pixels | Cycles | Pixels on the cube | One pixel on the Picture level, at 1366 × 650 and 390 × 664 |
  |---|---|---|---|---|
  | 32 × 32 (now) | 1,024 | 11,762 | 455 | 10.8 and 4.0 px |
  | 40 × 25 | 1,000 | 11,505 | 277 | 13.3 and 3.9 px |
  | 48 × 30 | 1,440 | 16,390 | 399 | 11.1 and 3.2 px |
  | 64 × 40 | 2,560 | 26,969 | 713 | 8.3 and 2.4 px |

- **Options:**
  - **A. A window on a desktop.** The picture stays 32 × 32, and the laptop shows it in a program's window with a title bar.
    - Pros: only the laptop's drawing changes; a program's window can have any shape.
    - Cons: the picture gets smaller where it should come first (P2); the desktop around it is a picture that our GPU didn't make, which has to be said (P8); the Picture level still shows a square.
  - **B. The whole screen, 48 × 30.** The picture is 16:10 everywhere, and the laptop's lid is drawn to fit it.
    - Pros: the screen shows exactly what the GPU made, to its edges; the cube is about as large and as fine as now; the Picture level uses its wide stage better.
    - Cons: 39% more cycles for a picture; on an upright phone a pixel is a fifth smaller, so harder to hit; a block of 32 threads is no longer one row, so a core's bright rows in the small picture become shorter pieces.
  - **C. The whole screen, 40 × 25.** As B, for the same work as now.
    - Cons: the cube has 40% fewer pixels, and looks coarse; pieces of rows, as in B.
  - **D. The whole screen, 64 × 40.** As B, but finer. A block is half a row.
    - Cons: 2.3 times the cycles, so a slower page and a denser timeline; pixels are too small to select on a phone.
- **What B, C and D need:** a `height` beside `width`; the vertex kernel takes the center as two numbers, which is one more instruction (the pixel kernel stays as it is); the picture's views, the two pixels that the lessons choose, and the tests. The neural network's picture is 32 × 32 as well, and its kernel would need a start for each direction.
- **When:** before the neural network's page (v0.0.5) and the 3D laptop (v0.1.0), since both build on the shape.
- **Recommendation:** B.
- **Decision:** B. (owner, 2026-12-22) Built in v0.0.4, for the neural network's kernel too. The size is fixed: the page shows what happens inside a GPU, not what happens between it and a screen. And the page has to say so: the size belongs to the laptop's screen, not to the GPU (`js/workloads/screen.js`; the machine knows nothing of it). References has a part "The GPU and the screen", and lesson 1 says how many pixels a real screen has.

### U26. What does the screen show when a workload makes no picture?

- **Priority:** P1 · **Status:** Decided
- **Context:** Asked by the owner on 2026-12-22, together with U25: the neural network (v0.0.5) and learners' own workloads (v1.1) may work out numbers that are no picture. Is every workload tied to 48 × 30? And what do the laptop's screen and the Picture level show then?
- **What is so already:** the GPU isn't tied to any size. A launch may have any number of threads, and they may write anywhere in memory. Only a picture for the screen has a fixed size. Training the network has 64 and 114 threads and writes 114 weights. Its map of the plane is made by the GPU, one thread per point, but as one number per point, not as a color.
- **Options:**
  - **A. The screen shows only colors that a kernel wrote.** A workload that wants a picture has a kernel that writes 48 × 30 colors; the network's map kernel would write colors instead of numbers. Weights and the training loss are drawn beside the screen, never on it, as the page's drawings of memory (U13). A workload without a picture leaves the screen dark, with a line that says why, and the Picture level shows its numbers in memory instead.
    - Pros: one rule, and it is true (P8): what is on the screen, the GPU made; "Who made this pixel?" works for every picture.
    - Cons: a few more instructions in the map kernel; a learner has to write colors to see a picture.
  - **B. The page may turn numbers into colors on the screen,** and says so beside it.
    - Pros: no kernel has to deal with colors; the numbers stay as they are for the trail.
    - Cons: the screen then shows something the GPU didn't make, and the learner has to know which is which.
  - **C. No laptop and no Picture level for such workloads.** The page opens on the chip.
    - Pros: nothing to explain.
    - Cons: the page's fixed places are gone (P13), and with them the thing that everything leads back to (P2).
- **When:** before the neural network's page (v0.0.5).
- **Recommendation:** A.
- **Decision:** A, with a coloring kernel of its own. (owner, 2026-12-22) To be built with the neural network in v0.0.5.
  - **The network's kernels stay as they are.** The map kernel writes one number per point: above 0 for the second kind, below 0 for the first. A fourth, small kernel, one thread per pixel, reads that number and writes a color. So the network's program has nothing in it that isn't the network, and "Who made this pixel?" shows both steps: the thread that chose the color, and the one that worked out the answer. It costs one more short launch for each picture: 2,825 of the 59,950 cycles of a training step with its picture on Standard, less than 5% (built and measured on 2026-12-22, `kernels/mlp_color.asm`).
  - **What the colors mean:** a pixel's place is the input, a point of the plane. Its hue is the network's answer, one for each kind of point. Its brightness is how strongly the network leans that way, which is not a probability. Where the hues meet, the network is undecided: the decision boundary. Which hues is open; they must differ from the colors of the GPU's states and from amber, and be told apart with every kind of color blindness.
  - **The texts say that the coloring is our addition,** made so that the answers can be seen, and no part of a neural network (P8).

### U27. How the dock uses its width when it is below the machine

- **Priority:** P1 · **Status:** Decided
- **Context:** Raised by the owner on 2026-12-22. Texts in the dock are at most 68 characters wide and stand at its left edge. At the right of the machine that is good. Below it, the dock is wide and low: in a window of 1024 × 1100, a paragraph uses 545 of its 1,006 px, and the rest is empty, while what is there to read has to be scrolled in 244 px of height.
- **Tried** in a throwaway copy, in that window. Heights are of the whole text, in px; 244 are seen at once. Pictures: [experiments/ui-dock-width](../experiments/ui-dock-width/).

  | | Get started | Lessons | A step | References |
  |---|---|---|---|---|
  | Now | 446 | 327 | 295 | 3,200 |
  | A. In the middle | 446 | 327 | 295 | 3,200 |
  | B. As wide as the dock | 351 | 327 | 275 | 2,777 |
  | C. Two columns | 303 | 244, all of it | 244, all of it | 2,128 |

- **Options:**
  - **A. One column, in the middle.**
    - Pros: one rule of CSS; looks balanced.
    - Cons: the room stays empty, only on two sides; as much to scroll as now; the text stands on no edge (P13).
  - **B. One column, as wide as the dock.**
    - Pros: as simple.
    - Cons: lines of up to about 150 characters are hard to read; short texts still leave the right half empty; a lesson's time is far from its name.
  - **C. Two columns when the dock has room for them** (560 px or more), one otherwise. Get started: what it is, beside what to try. A step: what it explains, beside what to do. Lessons, words, topics and keys: two in a row, read from left to right, so nobody has to scroll back up for a second column.
    - Pros: uses the width that is there to save the height that isn't; lines stay short; a step's task is seen without scrolling. It depends on the dock's own width, so a dock at the right that was dragged wide gets it too.
    - Cons: parts of the texts need a box around them, so a little more HTML; in a very wide dock the two columns stop growing (1,120 px).
- **Recommendation:** C.
- **Decision:** C. (owner, 2026-12-22) Built in v0.0.4, from 540 px of room for the text on, so that every dock below the machine has it but a phone's. Together with it, a press on the edge of a dock at the right makes it wide enough for two columns, as far as the window has room, and another puts it back. Until then that edge could only be dragged or moved by keyboard, and WCAG 2.2 (2.5.7) asks for a way without dragging.

U28 to U31 are what the neural network's page (v0.0.5) needs. They were tried on 2026-12-22 in a throwaway copy of the page, with the real kernels: [experiments/ui-neural-network](../experiments/ui-neural-network/).

### U28. What the neural network does while it runs

- **Priority:** P1 · **Status:** Decided
- **Context:** The cube turns for as long as the page is open. What does the network do? A frame can be a step of training, a picture of the answers, or both. Both take 59,950 cycles on Standard, in four launches (errors, weights, answers, colors), and about 50 ms to simulate, so the page shows about 20 a second. The network begins with 32 of 64 points right, has 56 after 50 steps, 61 after 200 and all 64 after 300.
- **Options:**
  - **A. It learns while you watch.** Every frame is a step of training and its picture. After 400 steps, about 20 seconds, it begins again with the first weights. A lesson may open it trained and without training.
    - Pros: something happens on the screen from the first second, as with the cube; the learner can freeze any step; all four stages are there to go into.
    - Cons: four stages at once are more than the first look at a network needs, so lesson 4 has to leave training out.
  - **B. Two entries in the dialog:** "A trained network" and "A network that learns".
    - Pros: each is simpler; the first has only the answers and their colors.
    - Cons: the trained one is a picture that never changes, so running it shows nothing; two names to choose from before one knows the difference.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-22)

### U29. The colors of the two kinds of points

- **Priority:** P1 · **Status:** Decided
- **Context:** Left open by U26. The hue is the only thing that tells the kinds apart, since brightness says how sure the network is. So the two must differ in hue with every kind of color blindness. Measured as the distance of the hues (OKLab × 100), the smallest of normal sight and three simulated kinds of color blindness; and the distance to the nearest color of the GPU's states, in normal sight.
- **Options:**

  | | Apart | From the states | |
  |---|---|---|---|
  | **A. Pink and green** `#f57bec`, `#85c814` | 21 | 15, clear of all | Loud; nothing on the page looks like them |
  | **B. Orange and blue** `#f08a2c`, `#5b96fa` | about 27 | about 7 | Calmer, and known from other pages about neural networks; but the blue is close to "waiting for memory" and to violet, "queue full", and the orange to amber, "act here" |

- **Recommendation:** A, since a color on this page means one thing (P10), and the chip is one click from the picture. B is the nicer picture; the cube has a yellow and a blue face too, so it wouldn't be the first exception.
- **Decision:** A. (owner, 2026-12-22)

### U30. Where the network, its points and its error are drawn

- **Priority:** P1 · **Status:** Decided
- **Context:** U26 says that weights and the error are drawn beside the screen, never on it.
- **The network,** in the picture's panel, under the pixel and its answer, for the selected pixel:
  - **A. As circles and lines:** a circle is a neuron, brighter the larger its value; a line is a weight, thicker the larger it is, dashed below 0.
    - Pros: what everybody knows as a neural network; the selected pixel's numbers can be followed from the left to the right.
    - Cons: 96 lines in 250 px: single weights can't be read; the 18 biases aren't shown.
  - **B. As three grids,** a square for each weight.
    - Pros: all 114 numbers, in the order they have in memory; shows that a layer is a matrix.
    - Cons: says little to somebody who sees a network for the first time.
- **The 64 points** lie on the picture as small dots with a light ring, in the color they should get, as the cube's corners lie on its picture. So a dot on the wrong ground is a mistake one can see.
- **The error** over the steps is a curve in the player while the network runs, where the timeline is once it is frozen: that place is empty then. With it: the step, and how many points are right. The page works the error out from the weights that the GPU left in memory, and says so.
- **Recommendation:** A for the network, B later for a lesson on matrices; the points and the error as described.
- **Decision:** A, the points and the error as described, but with a richer picture of the network, while it learns and when it has learned: no grids and no plain numbers. The owner pointed to visualizers that draw weights as lines of different widths or colors. (owner, 2026-12-22) So:
  - **A line's width** is the size of its weight.
  - **A line's color** says where it pushes the selected pixel's answer: to the first kind's color or to the second's. It is gray if it carries nothing, and while the network runs, when no pixel is selected.
  - **A neuron is a small picture** of the whole plane, bright where the neuron's value is large. In the first layer these are straight edges, in the second they are combined, and at the right is the answer. While the network learns, one sees them take shape.

### U31. What lessons 4 and 5 ask

- **Priority:** P1 · **Status:** Decided
- **Context:** A3 names their subjects. All numbers are measured on Standard.
- **Lesson 4, "A neural network on a GPU"** (trained, without training: answers and colors):
  1. *Find:* a pixel where the network is undecided. The two colors are its answers; the dark seam between them is the decision boundary.
  2. *Find:* the thread that worked out that pixel's answer. The thread that colored it only made the answer visible.
  3. *Try:* go into the core, to a multiply and add. A neuron is a sum: each input times its weight. 96 of them make one answer.
  4. *Guess:* how many for the whole picture? 1,440 threads × 96 = 138,240, all with the same 114 weights.
  5. What you found out, and where this network is simpler than a real one.
- **Lesson 5, "Learning, one step"** (training):
  1. *Try:* let it run until 60 points are right. The error falls, step by step.
  2. *Try:* play the stage "Errors": one thread for each point, which finds how wrong the network is there.
  3. *Try:* play the stage "Weights": one thread for each weight, which moves it a little against the error.
  4. *Guess:* a step with 1 point takes 7,638 cycles to find its errors. And with 64? 9,247: 64 times the work in 1.2 times the time. That is why networks are trained in batches.
  5. What you found out: the same two stages, with billions of weights, train a language model.
- **Options:** **A.** As above. **B.** Leave out step 4 of lesson 4 or step 3 of lesson 5, for shorter lessons. **C.** Something else the owner wants to say.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-22)
- **As built:** the guess of lesson 5 compares a whole step, errors and weights, not the errors alone: 7,831 cycles with 1 point and 11,982 with 64. So the lesson says 1.5 times the time, not 1.2.

U32 to U36 are for v0.0.6. They answer the [review of the lessons](lesson-review-v0.0.5.md), after early testers found the learning curve not smooth. All numbers are measured on the real machine, and the screens are in [experiments/lessons-redesign](../experiments/lessons-redesign/).

### U32. The lessons as a whole

- **Priority:** P0 · **Status:** Decided
- **Context:** The review found gaps in the order of the ideas, not only in the words: nothing begins with a CPU, a thousand threads come before one, and cores, lanes and warps come nearly at once.
- **Options:**
  - **A. Polish.** The six lessons stay; better words, a sentence about CPUs, simpler steps.
    - Pros: little work; what testers know stays.
    - Cons: the order stays, and the order is the main fault.
  - **B. Build them anew around one question: "Why is a GPU so fast?"** Eight shorter lessons. The good steps move to where they are needed.
    - Pros: one idea for each lesson, and each ends with a question that the next one answers; begins with what the student knows; more to do.
    - Cons: most texts are new; progress kept from v0.0.5 doesn't carry over.
  - **C. A primer in front.** Two new lessons for beginners, then the six old ones.
    - Pros: nothing is lost for those who know more.
    - Cons: longer, and the cliffs in the old lessons stay behind it.
- **The eight lessons of B:**

  | # | Lesson | Steps | New idea | From |
  |---|---|---|---|---|
  | 0 | **One worker against a GPU** | Freeze, ask a pixel who made it, go back in time. Then a race: when the GPU is done, how far is one worker? *10 of 1,440 pixels* | A GPU is 88 times as fast, with the same clock. How? | 0, new |
  | 1 | **One worker** | A core you know: follow one thread to its pixel, in plain words. Which pixel is thread 452's? How long for all 1,440, one after the other? | Thread | new, 1 |
  | 2 | **Many at once** | Four such cores: guess. Eight lanes that share each instruction: guess, then watch it in the core. The thread next door | Core, lane, warp: 4 × 7.5 times | 1, new |
  | 3 | **Never wait** | Ask memory, and wait 25 cycles. Follow the request. Let another warp work. With one warp and with four: guess | Why several warps: 3 times more. 88 is explained | 3 |
  | 4 | **From corners to pixels** | Corners, triangles, pixels; the way back from a pixel; why so many threads make pixels | Stage | 2 |
  | 5 | **A neuron draws a line** | Set a neuron by hand. Find the pixel where it is undecided. No line gets all points: what do more neurons do? Watch the multiply and add | Neuron, weight, network | new, 4 |
  | 6 | **It teaches itself** | Let the GPU turn all 114 weights. How wrong is it, point by point? Which way does a weight move? One point or 64: guess | Error, training step, batch | 5 |
  | 7 | **Build your own GPU** | More memory channels: guess. Then a budget, and three goals to reach | Everything has its price | 3, new |

- **Rules for every step,** in addition to U12: one new word at most; no more than about 45 words before the task; each lesson has a guess in its first half; each end asks the question that the next lesson answers; something new on the stage is named before it is used.
- **Recommendation:** B. About 5 to 8 minutes for each lesson, and an hour in all, as now.
- **Decision:** B. (owner, 2026-12-22)
- **As built:** 38 steps. Lesson 0 has its guess in the fourth of five steps, since freezing, asking a pixel and going back in time come first; all other lessons have one, or something to turn, in their first half. The word "thread" is explained in lesson 0, where a pixel is asked who made it, and "core" in lesson 1.

### U33. How the lessons begin with what a student knows

- **Priority:** P0 · **Status:** Decided
- **Context:** The student knows one processor that does one thing after the other. The machine can be cut down to that: one core, one warp, one lane. It needs 1,456,352 cycles for the cube, and the Standard GPU 16,585. The 88 times are 4.0 (cores) × 7.5 (lanes) × 3.0 (warps).
- **Options:**
  - **A. The GPU cut down to one worker,** the same page, program and picture. The lessons build it up again, one part at a time, and keep the score.
    - Pros: everything is real (P8), and every part shows what it is worth; the core view with one lane looks like the CPU of a textbook, so the view is learned before it gets crowded.
    - Cons: it isn't a real CPU, which has caches, a faster clock and ways to work ahead. The lesson has to say so on the spot.
  - **B. A drawn CPU,** in a picture of its own.
    - Pros: can look like the student's textbook.
    - Cons: not simulated, so its speed would be made up; one more thing to learn.
  - **C. Words only:** "on a CPU, this would be a loop".
    - Pros: cheap.
    - Cons: nothing to see or to measure.
- **Recommendation:** A, and it is called "one worker", never "a CPU".
- **Decision:** A. (owner, 2026-12-22)
- **As built:** four cores are 3.98 times as fast, eight lanes 7.45 times, four warps 2.96 times. The lessons say the rounded numbers where one can see them, and lesson 3 multiplies the exact ones.

### U34. New words: one at a time, and at hand

- **Priority:** P1 · **Status:** Decided
- **Options:**
  - **A. A new word is bold where it is explained, and later it can be pressed for its meaning,** in the card. Each step names its new word in the lesson's data, and a test fails if a step has two, or uses one before its turn.
    - Pros: P7 is checked, not hoped for; help is where the question comes up.
    - Cons: words that can be pressed must not make the text restless, so only the first one in each step is marked, with a thin dotted line.
  - **B. A list of words at the end of each lesson.**
    - Pros: simple.
    - Cons: too late for the one who is stuck.
  - **C. As now:** in References.
- **Also:** the lessons open a program in plain words, and show instructions from lesson 3 on.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-22)
- **As built:** 13 words. The test also checks that the first use in a step is the one that can be pressed.

### U35. The neural network without knowing one

- **Priority:** P1 · **Status:** Decided
- **Context:** Lesson 4 takes for granted what a network is. One neuron makes one straight border, from two weights and a shift. The network's own kernels can run with such weights, so nothing has to be faked. No straight line gets more than 59 of the 64 points right.
- **Options:**
  - **A. The student is the teacher first.** Three knobs set one neuron, the GPU draws what it says, and the goal is 54 of 64. Then the GPU turns all 114 knobs by itself, and gets all 64.
    - Pros: a weight is something one has turned, and training is what one has just done by hand; a game with a score.
    - Cons: three sliders in a lesson's card are a new kind of control; each turn takes the simulated GPU about a tenth of a second.
  - **B. Drag the border on the picture.**
    - Pros: more direct.
    - Cons: hides the weights, which are the point; hard by keyboard and on a phone (P11).
  - **C. Watch only,** with a better explanation.
    - Pros: little work.
    - Cons: the student does nothing.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-22)
- **As built:** the knobs are called "Left to right", "Top to bottom" and "Shift", and are named weights only in the next step. The network needs 135 steps of training to get 60 points right, which is a guess in lesson 6.

### U36. Something to win: a GPU of one's own

- **Priority:** P1 · **Status:** Decided
- **Context:** After seven lessons, the student knows what each part is for. With made-up prices (a core 6 points, a lane 3, a lane's place for each warp 1, a memory channel 4) and 250 points, 152 designs were tried: 40 draw the cube in fewer than 30,000 cycles, 5 in fewer than 20,000, and 2 in fewer than 18,000.
- **Options:**
  - **A. A budget and three goals,** 30,000, 20,000 and 18,000 cycles. The first one finishes the lesson; the others are for those who want more. Each try runs beside the Standard GPU.
    - Pros: uses everything learned, and has no single way; money for memory channels is wasted, which one finds out by oneself.
    - Cons: the prices are ours, and the lesson has to say so; cores and lanes become settings.
  - **B. Free settings and one goal,** without prices.
    - Pros: simpler.
    - Cons: the largest GPU always wins, so there is nothing to think about.
  - **C. No such lesson.** "Everyone wants the same" stays at the end of lesson 3.
    - Pros: less to build.
    - Cons: the lessons end with watching.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-22)
- **As built:** 406 designs fit the budget, more than were tried for the proposal: 73 need fewer than 30,000 cycles, 7 fewer than 20,000, and 2 fewer than 18,000. The learner begins with the Standard GPU less three of its warps, at 49,082 cycles for 168 points. The Standard GPU itself costs 264, so it can't simply be bought.

U37 to U40 come from the owner's test of the new lessons (2026-12-22): the content is right, but the way through it isn't clear. The screens are in [experiments/ui-lesson-controls](../experiments/ui-lesson-controls/), made with the real page.

### U37. What starts over: a step, a lesson, or neither

- **Priority:** P0 · **Status:** Decided
- **Context:** "Start over" doesn't say what starts over. It means the step, and nothing starts the lesson over. A step that was done opens as done: to do it again, one goes there and then presses "Start over". Such a step also contradicts itself: its card says what happened, while the picture is back where the step begins.
- **Options:**
  - **A. A step always begins anew when it is opened,** by Back, by Next or by its number. That it was done is kept, with a check mark, and so Next stays open there. **"Repeat step"** is only for the step one is in, once it is done. **"Restart lesson"** goes to step 1 and forgets the lesson's check marks and guesses.
    - Pros: going back is replaying, with no second press; card and picture always agree; each button names what it is about.
    - Cons: the text of a step that was done can be read again only after doing it again, or with "Show me".
  - **B. A done step stays done,** as now, with the two buttons named as in A.
    - Pros: the results can be read again.
    - Cons: the second press stays, and so does the contradiction.
  - **C. Only "Restart lesson".** Going back makes the step undone, and Next waits again.
    - Pros: the simplest rule.
    - Cons: looking something up two steps back means doing both again.
- **Details of A:** a guess that is made again is asked anew, and the lesson's end counts the first one. The learner's own GPU (U36) and its best result stay until "Repeat step" or "Restart lesson".
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-22)
- **As built:** a neuron that was set well (U35) stays the one that later steps speak of, also when its step is opened again. While a step is repeated, nothing on the page tells its result or the earlier guess.

### U38. Where a lesson's buttons are

- **Priority:** P0 · **Status:** Decided
- **Context:** Next is pushed to the far edge, away from Back; in a wide dock they are 700 px apart. "Start over" and "Show me" stand side by side in the card, though one throws the attempt away and the other finishes it.
- **Options:**
  - **A. A place for each of three kinds.**
    1. *The lesson:* its name, "Restart lesson" and "Leave".
    2. *The way through it:* the numbers of the steps, and right beside them Back and Next, joined like "Previous instruction" and "Next instruction".
    3. *This step:* one button in the card, never two. "Show me" while there is something to do, "Repeat step" when it is done, and "Back to this step's picture" when the learner has wandered off.
    - A narrow dock has the lesson in a row above the steps, which scrolls away, while the steps stay. A wide dock has all in one row, beginning at the left, so that nothing drifts apart. On a phone, the lesson's row is just above the steps, a short scroll away.
    - Pros: where a button is says what it is about; wins a row in a wide dock.
    - Cons: in a dock of the usual width, Back is only an arrow; between a guess and its run, one can't change one's mind except by opening the step again.
  - **B. Back and Next at the bottom edge of the dock,** everything else as in A.
    - Pros: Next is where reading ends.
    - Cons: takes a second fixed row, which a phone and a low dock don't have.
  - **C. As now, with Next moved beside Back.**
    - Pros: little work.
    - Cons: "Start over" beside "Show me" stays, and "Restart lesson" has no place.
- **Also:** "Leave" goes to the list of lessons, not to Get started, as it does now.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-22)
- **Changed by [U69](#u69-where-one-is-in-a-lesson-and-where-next-is):** the steps' row is at the bottom now, and "Repeat step" beside "Done.".
- **As built:** where the card is longer than the dock, the lesson's row scrolls away whole, never by half. In a dock below the machine, the Tab key reaches the lesson's buttons before the steps in browsers that don't know `reading-flow` yet.

### U39. How the steps of a lesson are shown, under the dock's tabs

- **Priority:** P1 · **Status:** Decided
- **Context:** The chosen tab has a line under it, and 18 px below, the steps are lines too. In a wide dock, both are long, and two kinds of navigation look like one.
- **Options:**
  - **A. The steps are numbers in circles:** a check mark for done, light for the current one, an outline for those to come. Any step that was done can be pressed, and so can the next one.
    - Pros: no line but the tab's; "step 4 of 5" is seen, not read; the way back to the first step is one press.
    - Cons: a new kind of control.
  - **B. The lines stay, with more room above them.**
    - Pros: least change.
    - Cons: costs height where there is least of it, and they are still lines.
  - **C. The tabs change instead,** into a switch like "Instructions / Plain words".
    - Pros: the steps can stay as they are.
    - Cons: the tabs change on every page for the sake of one; the lines can't be pressed.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-22)

### U40. How a guess turns out

- **Priority:** P0 · **Status:** Decided
- **Context:** U12 decided that a wrong guess isn't shown as an error. As built, that hides whether it was right at all. Worse, the card has a check mark either way, since it only means that the step is done.
- **Options:**
  - **A. Say it first, then show it on the answers.** "Right!" with a check mark, or "Not this time" with a cross. Below, all answers stay where they were: the right one is light and has a check mark, the learner's says "your guess", and has a cross if it was wrong. Then the reason. No red and no green.
    - Pros: clear at once, and without color; nothing jumps between asking, running and the result; friendly.
    - Cons: the card is taller by the answers, so on a phone the reason needs a short scroll.
  - **B. Only the first line** of A.
    - Pros: short.
    - Cons: one has to remember what the other answers were.
  - **C. As A, with green and red.**
    - Pros: what every quiz does.
    - Cons: on this page, green means that a thread is running (one meaning for each color), and red makes a guess a mistake.
- **This changes U12,** which said: no "wrong". What stays is that any guess counts for going on.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-22)

### U41. What "Show me" promises

- **Priority:** P1 · **Status:** Decided
- **Context:** The owner took "Show me" to show where the control is (2026-12-22). It does the task instead. Of the 30 steps with something to do, 20 use one control, which is already marked in amber; in 14 of those it is Play, and there "Show me" is the same as pressing Play. In the other 10, the learner has to find or set something, and nothing is marked on purpose (U12).
- **Options:**
  - **A. Call it "Do it for me", and let the control that it uses light up for a moment.** What it does stays.
    - Pros: the name says what happens; one sees where it was done, and can do it oneself with "Repeat step"; still one button.
    - Cons: sounds more like giving up than "Show me" does.
  - **B. Two presses:** the first points at the control, the second does the task.
    - Pros: does what the owner expected; helps no more than is needed.
    - Cons: the first press repeats what amber says already, and in the steps where something has to be found, pointing at it is the answer; a button that does two things needs explaining.
  - **C. Two buttons,** "Where is it?" and "Do it for me".
    - Pros: both are clear.
    - Cons: two buttons in the card again (U38), and the first has nothing new to say in 20 steps.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-22)
- **As built:** where the learner has to find a pixel or a thread, or set something, no control lights up; what was found or set is marked on the stage or in the card, as always.

### U42. What "Do it for me" is for while something runs

- **Priority:** P1 · **Status:** Decided
- **Context:** In the first step of lesson 6, "Watch it learn", the GPU is already running and there is nothing to do. "Do it for me" jumps to training step 120, 15 before the goal, which is hard to notice (found by the owner, 2026-12-22). Measured on the page in all 30 steps: in the 14 that ask for Play, the button presses Play, and once it plays, the button is still there and does nothing at all. In the other 15, it does the task. Played at the step's own speed, each of the 14 is done after 1 to 13 seconds.
- **Options:**
  - **A. The button is there only while there is something to do.** Once it runs, by Play or by itself, the card has no button. If the learner pauses, or freezes the network, it comes back.
    - Pros: never a button without a meaning; what the step is about is watched, not skipped.
    - Cons: no way to skip a wait, 13 seconds at most, but the speed can be changed.
  - **B. While it runs, the button becomes "Skip ahead"** and goes to the moment when the step is done.
    - Pros: always useful; helps when a step is repeated.
    - Cons: another name to learn; offers to skip what the step is there to show.
  - **C. Only lesson 6 changes.**
    - Pros: least work.
    - Cons: the dead button in the 14 others stays.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-22)
- **As built:** also while a GPU of one's own draws the picture (U36). In steps where the learner has to find or do something while the GPU runs, such as freezing it or setting a neuron, the button stays, since it does something. "Watch it learn" no longer says "Your turn".

### U43. Links to a lesson or a cycle

- **Priority:** P0 · **Status:** Decided
- **Context:** A teacher wants to give a class a lesson, or one moment inside the GPU. Once v1.0.0 is out, a link's fields can never change their meaning (P12). What runs and on which GPU is in the address already, since v0.0.3: `?run=network&gpu=tiny&lanes=4`. The 8800 and AGT-30 simulators name a view in the part after `#`: `#view=screen`. A picture is found again by its number, since every run is the same (C13).
- **What a link can't promise:** if a kernel or the machine's timing changes in a later release, cycle 8,249 is another moment. The fields keep their meaning; what the GPU does then may not be the same.
- **Options for the form:**
  - **A. What runs after `?`, as now, and where one is after `#`, by name:** `?gpu=tiny#lesson=wait`, or `#view=core&picture=37&cycle=8249&thread=744`.
    - Pros: like the other simulators; one can read it, and write it by hand; going to another place needs no new loading; the addresses of today go on working.
    - Cons: long for a moment (about 60 characters).
  - **B. All of it after `?`.**
    - Pros: one place for everything.
    - Cons: unlike the other simulators; every change of place would load the page again.
  - **C. One short code,** such as `#m=3kf9a`.
    - Pros: short.
    - Cons: nobody can read or correct it, and its inside is a contract too.
- **Options for a lesson:**
  - **1. The lesson, by its name** (`wait`), not its number, so that lessons can be put in another order. It opens at its first step, or where the learner left off.
  - **2. A step too** (`wait.four`). Cons: it goes past the steps that Next waits for, and a step's text counts on what the ones before it explained. It can be added later, since adding a field breaks nothing.
- **Options for how one gets a link:**
  - **i. "Copy link" in the menu.** In a lesson it copies the lesson; with a frozen picture, this moment; otherwise what runs. The address bar stays as it is.
  - **ii. The address bar always follows.** Cons: it changes all the time while one drags along the timeline, and it is hard to tell what a copied address holds.
- **Recommendation:** A, 1 and i. The format goes into one module without a page, with tests that hold it, as in the other simulators.
- **Decision:** A, 1 and i. (owner, 2026-12-23)
- **As built** (2026-12-23): `js/ui/link.js` reads and writes the part after `#`, and `tests/ui/link.test.js` holds it. The fields are `lesson`; or `view`, `picture`, `cycle`, `stage` and `thread`. `stage` is there only for a thread that doesn't write the picture. The GPU doesn't run through the pictures before the one that a link names: it begins with it, and a test makes sure that every cycle is the same. The menu's item says what the link is to, and stays open to say that it is copied; if the browser doesn't let the page copy, the link goes into the address bar. The address keeps a link's place until the learner goes on from it.

### U44. Keys for the player, wherever the focus is

- **Priority:** P1 · **Status:** Decided
- **Context:** This is K5, left open in U17. To step a cycle while looking at a core, one must first tab to the timeline or its buttons. The accessibility guidelines (WCAG 2.2, 2.1.4, level A) allow a key without Ctrl or Alt only if it can be turned off or changed, or if it works only while its own part has the focus, since programs for speech control press such keys by accident.
- **Options:**
  - **A. None,** as now.
    - Pros: no conflicts, nothing to learn.
    - Cons: many presses of Tab for what is done most.
  - **B. Three keys everywhere on the page:** K plays or pauses, comma goes a cycle back, period a cycle on, as in video players.
    - Pros: always at hand, in a lesson's text too.
    - Cons: needs a switch in the menu to turn them off, and care with every text field to come (the editor of v1.1).
  - **C. The same three keys, while the focus is anywhere in the machine's frame:** the rail, the stage, the player. Not in the dock, the menu or a dialog.
    - Pros: no switch needed; the editor and the lessons can use every key; the player belongs to the stage, so its keys do too.
    - Cons: right after "Next" in a lesson the focus is in the dock, so one goes to the stage first, by a press on it or with Tab.
  - **D. The same with Alt.** Cons: browsers and screen readers use many of these themselves.
- **Recommendation:** C.
- **Decision:** C. (owner, 2026-12-23)
- **As built** (2026-12-23): `K`, `,` and `.` on the whole `.machine` frame. A key held with Ctrl, Alt or Cmd, or pressed in the list of speeds, is left alone. On a keyboard with other letters, the key in the place of K works. The buttons' tooltips name the keys, and References lists them.

### U45. Working without a network

- **Priority:** P1 · **Status:** Decided
- **Context:** v0.1.0 is done when "the page works without a network after the first visit". The whole page is about 0.8 MB, uncompressed. It needs a service worker: a small script that the browser keeps, and which answers for the site. None of the series' simulators has one. The risk is a page that stays old because the script gives out its own copy.
- **Options:**
  - **A. The network first for the page, its own copy first for the rest.** `index.html` comes from the network whenever there is one, and names its files with their version, so whoever is online always gets the newest release. Without a network, or if it takes more than a few seconds, the copy of the last visit opens.
    - Pros: never an old page while online; no message about updates; the Worker's files, which now need a trick after each release (app-architecture.md, section 5), are renewed the same way.
    - Cons: opening waits for one small file from the network, as now.
  - **B. Its own copy first for everything,** and "A new version is ready" when there is one.
    - Pros: opens at once.
    - Cons: the first visit after a release shows the old one; one more message, in ten languages.
- **With either:** all files are fetched at the first visit, so lessons that weren't opened work too; a list of the files is written by the tool that writes the versions, and tested; and `manifest.webmanifest` with icons, as in the 8800 and Leibniz simulators, so that the page can be installed.
- **Recommendation:** A, with the manifest.
- **Decision:** A, with the manifest. (owner, 2026-12-23)
- **As built** (2026-12-23): `sw.js`, with the version and the list of files that `pnpm stamp` writes into it; a test makes sure that every file is there. The page waits 3 seconds for the network before its copy opens. A file with another version in its name is never answered from the copy, and neither are the Worker's files, which have none, while the page is of another version. A new release's files are kept all together or not at all. `js/main.js` registers it on the real site only. `tools/try-offline.mjs` tries all this with a server that stops answering, is slow, or has a next release. The icons are drawn by `tools/icons.mjs`.

### U46. Lanes that flash while the GPU plays

- **Priority:** P0 · **Status:** Decided
- **Context:** v0.1.0 is done when nothing flashes faster than the accessibility limit, since flashing can set off seizures. The limit (WCAG 2.2, 2.3.1, level A): no more than three flashes in a second, unless what flashes at the same time is smaller than about 21,800 pixels in any field of 341 × 256. Measured on the page on 2026-12-22, for the cube, playing:

  | Window | View | 30 cycles/s | 300 | 3,000 |
  |---|---|---|---|---|
  | 1920 × 940 | Chip, Standard GPU | below | **9 a second** | **13.5 a second** |
  | 1920 × 940 | Core, Big GPU | **3.5 a second** | **5 a second** | 2 a second |
  | 1366 × 650 | Chip, Standard GPU | below | 1 a second | 0.5 a second |

  Everything else is below the limit: the core of the Standard GPU, the chip of the Big one, the Tiny GPU, the laptop, the pictures. Stepping and stopping aren't affected.
- **Options:**
  - **A. While it plays, a lane fades from one state to the next,** over about 0.2 seconds, instead of jumping. Tried in a throwaway copy on the Standard and Big GPUs: no case is over the limit, and where a lane changes faster than one can see, its color becomes a mixture that says how much it works. As soon as it stops, every lane has the exact color of its state.
    - Pros: calm at every speed; like the wires, which show how busy they are when it plays too fast.
    - Cons: at 30 cycles a second one no longer sees each single cycle of a lane; mixed colors aren't in the legend.
  - **B. Fade only at 300 cycles a second and faster.**
    - Pros: at 30, every cycle stays sharp.
    - Cons: the core of the Big GPU stays over the limit at 30.
  - **C. Smaller lanes in large windows.**
    - Pros: colors stay exact.
    - Cons: large windows no longer show more; the flashing is only less, and still tiring.
  - **D. A warning, and nothing else.**
    - Cons: doesn't meet the guideline, and the page is made for classrooms.
- **Recommendation:** A, only for the lanes, never for texts. The measurement becomes a tool, `tools/try-flashes.mjs`, so that later changes are checked too.
- **Decision:** A, only for the lanes. (owner, 2026-12-23)
- **As built** (2026-12-23): `js/ui/fade.js` mixes the numbers a lane is drawn with; the warps of the chip, the core and the comparison use it. `tools/try-flashes.mjs` measures it: with the cube at 1920 × 940, the worst was 13.5 large flashes a second and is now 1.5, which is the turning cube itself on the picture view, not the lanes.

### U47. A laptop that can be turned, and looks like one

- **Priority:** P1 · **Status:** Decided
- **Context:** The owner (2026-12-23): the laptop can't be turned or zoomed like the models of the 8800 and Leibniz simulators, and its drawing is too simple; low-poly is fine, but it should look like a laptop. Today's one (U2) has real 3D coordinates, but it is a few dozen flat faces on a 2D canvas, painted from the back to the front in an order that is right from one side only. The other two simulators use three.js with a model made in Blender (2.6 and 4.2 MB), lights and shadows.
- **Prototype:** [experiments/laptop-3d](../experiments/laptop-3d/), to be turned by hand; `laptops.png` compares. The laptop is made in code: rounded, chamfered aluminum, a full keyboard, speakers, a pad, a hinge, sockets, feet, a cube on the lid's back. About 22,000 triangles, made in 20 ms.
- **Options for the drawing:**
  - **A. Our own small renderer in WebGL,** without a library, for this one model.
    - Pros: 7 KB with the model, compressed; as smooth as three.js to look at; draws in 0.4 ms, and in 19 ms on a computer without a graphics chip; Chrome, Firefox and WebKit draw it the same; stays without dependencies (B5, D19); the way into the screen can still end on the picture view's own pixels.
    - Cons: about 250 lines of our own to maintain; no cast shadows, only a soft one under the laptop.
  - **B. three.js,** as in the other two simulators.
    - Pros: known from there, with its controls; cast shadows and richer reflections; ready for more 3D later.
    - Cons: 420 KB more, compressed, which doubles the page (now about 370 KB with its fonts), for one picture; 66 ms a drawing without a graphics chip; the first library, against B5.
  - **C. The 2D canvas, with a better model.**
    - Pros: works everywhere.
    - Cons: no depth, so the order of thousands of faces has to be worked out for every angle; no smooth light.
- **With A or B:**
  - **The chip moves** from the middle to the right palm rest, under a window, where laptops have a sticker, since a laptop needs its pad. It is a little smaller (88 instead of 104 units).
  - **By hand:** drag to turn, the wheel or a pinch to zoom, within limits. A press without dragging still goes into the screen or the chip. Three small buttons, −, + and "Reset view", for those who can't drag. Keys: arrows turn, + and − zoom, Home resets, Enter opens the picture as now. On a phone one finger turns it. This is an exception to "only the dock's edge and the timeline are dragged".
  - (Changed by U48.) **The names** ("Shows the picture", "Makes the picture") stand upright beside a thin line to their part, so that they can be read at every angle.
  - It never turns by itself, and leaving the laptop and coming back puts it as it was at first.
  - **Without WebGL** (rare) the page shows today's drawing.
- **Recommendation:** A, with all of the above.
- **Decision:** B, with all that comes with it. (owner, 2026-12-23) The simulators of the series may be combined one day, as in a computer museum for education. With the same 3D library everywhere, their models and renderers can then stand in one scene. So the laptop is an object of its own, which knows nothing of the page. This makes three.js the one exception to B5 and D19.
- **As built** (2026-12-23): three.js 0.186.1, as in the Leibniz simulator, with its OrbitControls. (0.188.0 since v1.1.0, which is newer than in the Leibniz and AGT-30 simulators: before models are put into one scene, all of them need the same version.) The page loads it after the rest. The model is one group without any knowledge of the page (`js/scene/laptop.js`); its sizes and the camera are plain numbers (`js/scene/pose.js`), so the ways into the screen and the chip still end on the flat views' own pixels. The shadow is drawn once, since neither the light nor the parts move. Without a graphics chip, or where a frame of a movement takes longer than 45 ms, the shadow and the fine pixels go. Two fingers, or the other mouse button, move the laptop, as in the series.

### U48. The laptop without names around it, and the GPU inside it

- **Priority:** P1 · **Status:** Decided
- **Context:** The owner's test of the 3D laptop (2026-12-23). The pad and the chip stood out of the case; a GPU is inside it. The names "Shows the picture" and "Makes the picture" didn't say what does it, were wrong for a network that trains, and moved around while the laptop was turned. And at every loading of the page a simpler laptop was there first, and then replaced.
- **Decision** (owner, 2026-12-23):
  - **The GPU lies inside the case,** under a transparent part of it. (An open hole was fine too, but not a chip above the case.)
  - **No names outside the laptop.** The screen needs none. The GPU is named on the chip itself.
  - **The pad lies lower than the case.**
- **As built:** The window is level with the case, with the board and the chip 4 to 7 units below it, and a little larger than before (100 instead of 88 units), so that there is room for the name. The name is "GPU", not "Glass GPU" or the logo: three letters can be read at a third of the size, and the logo's four squares would look like four more cores. The keys were too high as well and are level now. While three.js loads, the stage stays empty; the simpler drawing is only for browsers without WebGL.

### U49. One logo, and where it is used

- **Priority:** P1 · **Status:** Decided
- **Context:** The owner's test (2026-12-23). The top bar has four squares in an amber frame, the GPU in the laptop four squares and "GPU", and the laptop's lid a cube in three colors: three signs for one product. Two of them also say something else on this page: amber is "act here", and a blue square among green ones is a core that waits for memory. The owner asks for a logo in two versions, the icon alone and the icon with "Glass GPU", with lettering of its own, and for simple rules of use.
- **Candidates for the icon** (all in [experiments/logo](../experiments/logo/), `candidates.png`):
  - **A. Glass cube.** A cube of glass whose lit edges make a G. *For:* it joins the name (glass, G) with what the GPU here draws (the cube); a solid thing, like the sister simulators' logos; works in one color. *Against:* a G in a hexagon is a known idea among logos; the glass faces hardly show at 16 pixels, where only the G is left.
  - **B. Pane over a chip.** Where the glass lies, one sees the cores. *For:* says best what the simulator does. *Against:* many small parts, weak at 16 pixels; looks like the usual sign for "copy".
  - **C. G of lanes.** Bars side by side, one of another color: the thread one follows. *For:* the most its own, and about parallel work; flat and simple. *Against:* no glass in it; the G isn't seen at once, and the bars look like the timeline.
  - **D. Four cores, tidied.** Today's icon without the amber frame. *For:* the least change. *Against:* looks like other well-known signs of four squares, and like the chip's cores, which it isn't.
- **Candidates for the lettering:** **1.** drawn for us, as paths: "Glass" thin and clear, "GPU" solid. **2.** the page's font, light and heavy: less work, and less our own.
- **Recommendation:** A with lettering 1.
- **Decision** (owner, 2026-12-23): **icon B**, made simpler so that it holds when small, with **lettering 1**; and the proposed rules of use, with one more: **"Glass GPU" is never translated,** like "Windows", so that one drawing serves every language; a short explanation in the language may stand beside it.
- **As built:** Five simpler versions were compared at real sizes (`panes.png`). Chosen is the last: four cores in place of nine, all inside the glass; the chip only a corner behind it, with a gap between them. A second drawing for 24 pixels or less has every edge on a whole pixel at 16. With the four cores in the glass it looks less like the sign for "copy". A text search found no logo close to it; that is no search of trademarks. The rules are in [UI design, "The logo"](../docs/ui-design.md#the-logo).

### U50. The top bar, and what a link brings back

- **Priority:** P1 · **Status:** Decided
- **Context:** The owner's test (2026-12-24). The top bar had a "Preview" tag, the button for what runs on the right, and a menu at every width, with a made-up language in it. The sister simulators have what acts on the machine on the left, and Share, the language and About as buttons on the right. "Copy link" (U43) left out much of what one had set up.
- **Decision** (owner, 2026-12-24):
  - **No "Preview" tag:** v1.0.0 is close.
  - **What runs, and on which GPU, is on the left,** beside the name.
  - **The menu's items are buttons on a wide screen,** and fold into a menu on a narrow one.
  - **The language is a list to choose from,** with English alone until the others come.
  - **No made-up language** in the page.
  - **"Copy link" is named as in the 8800 simulator:** Share.
  - **A link brings back what one had set up,** such as the dock's size, and works for every GPU.
  - **Every link names what runs and the GPU,** also the ones the page begins with, in case these change (asked by the owner on the same day). A test holds what the names mean.
- **As built:** Share is a dialog with the choice of the 8800 simulator's: the moment, or only what runs. The review of U43's links found these missing: the view while the GPU runs, the dock's tab and size, the speed, the close-up, the program in plain words and its marked line, and what a narrow core view shows. They are new fields, only there when changed, so older links work as before. Length is no limit: a link names what to compute and holds no data. `tools/try-links.mjs` opens links from the smallest GPU to the largest: 27 to 118 characters, open in about 2 seconds or less. The language is not in a link, since it is the reader's. The longer words live on in the layout tools alone (`tools/long-words.mjs`), until the real languages do their work.

### U51. What the browser keeps

- **Priority:** P1 · **Status:** Decided
- **Context:** The owner's test (2026-12-24). After changing the dock's size, a refresh of the bare address gave it its first size again. The browser kept only the language and the lessons' progress.
- **Decision** (owner, 2026-12-24): the browser keeps the dock's size, and what else is needed after a look at every state.
- **As built:** The line is between how one likes the page and where one is.
  - **Kept as well:** the speed, the open close-up, and the program in plain words.
  - **Not kept:** the view, the frozen moment, the selected thread, the open tab, the lifted dock (it would cover the stage at the start), the pane of a narrow core view, and the way the laptop is turned.
  - **What runs, and on which GPU,** stays in the address alone. The bare address always begins with the same, as the first texts and lessons expect.
  - Links and lessons set the page up without changing what is kept. The form is a link's (`glass-gpu.page`: `#speed=300&dockwidth=620`), so one module reads and checks both. `tools/try-links.mjs` checks all of it.

### U52. The browser's Back and Forward

- **Priority:** P1 · **Status:** Decided
- **Context:** The owner switches often between the laptop, the picture, the chip and the core, and asks (2026-12-24) whether Back and Forward should go through these views, and only these. Today the page never adds to the browser's history, so Back leaves the app.
- **What others do:** People expect Back to bring what they saw as the page before, whatever the address says ([Baymard](https://baymard.com/blog/back-button-expectations)). A page adds an entry for a new place, and replaces the entry for a change of the same place ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/History_API/Working_with_the_History_API)). Chrome's Back button skips entries of a page that the reader hasn't touched ([Chromium](https://chromium.googlesource.com/chromium/src/+/127.0.6533.99/docs/history_manipulation_intervention.md)).
- **Options:**
  - **A. As now.** Pros: nothing to build. Cons: Back leaves the app, and a frozen moment is lost.
  - **B. The four views only.** Pros: each view fills the stage and looks like a page; easy to foresee. Cons: after many switches it takes many presses to leave the app.
  - **C. Also freezing, cycles, threads, the dock's tabs and the lessons' steps.** Pros: Back undoes everything. Cons: the history fills up with small steps, and the page has its own controls for all of them.
- **Decision** (owner, 2026-12-24): B, as recommended, with these rules:
  - Back and Forward do exactly what the view's own button does. So a frozen picture stays frozen on the way back to the laptop, and going to the chip or a core while the GPU runs freezes it, as now (U4).
  - Only a switch that the reader makes adds an entry. The same view again adds none, and a view that a lesson's step or the page itself opens replaces the entry.
  - The address names the view (`#view=chip`), so a refresh stays in it. It doesn't name the moment: a refresh in the chip or a core freezes the first picture again, and Share gives the link to the exact moment. The bare address still begins with the laptop (U51).
- **As built:** "Full speed" from inside the chip is the reader's switch too, since it leads to the laptop: otherwise Back would seem to do nothing after it. Back passes by an entry that would change nothing, or whose view a lesson hasn't come to yet; only at the first entry can a press be without effect. In a lesson the address doesn't name the view, since the steps choose it. `tools/try-links.mjs` checks all of it.

### U53. The dialog for what runs, with more than two workloads

- **Priority:** P2 · **Status:** Replaced by [U81](#u81-choosing-a-program-and-choosing-a-gpu) (2027-01-02), before it was built
- **Context:** Asked by the owner (2026-12-24). The dialog has two workloads as cards, then three GPUs, then five settings. It already scrolls at 1366 × 700 and on a phone. Measured with six cards: "Which GPU" moves from 177 to 310 pixels below the dialog's top on a laptop, and from 226 to 478 of the 638 that a phone shows.
- **Options:**
  - **A. More cards of the same kind.**
    - Pros: nothing to build.
    - Cons: the GPU moves out of sight; six texts look alike.
  - **B. A list to choose from,** as for the settings.
    - Pros: always one line.
    - Cons: hides what there is, and there is no room to say what each shows.
  - **C. Cards with a small picture,** three beside each other, two on a phone; the three GPUs in one row; the settings folded under "Change one thing", open if one is changed. A learner's own programs come after ours, under a heading of their own, with "New".
    - Pros: each workload is known by its picture; all choices in sight without scrolling; room for own programs.
    - Cons: the most to build; a small picture for each workload.
  - **D. Two dialogs,** one for what runs and one for the GPU.
    - Pros: each stays short.
    - Cons: a second button in the top bar, which has little room on a phone.
- **Recommendation:** C, with the third workload. Two cards are fine until then.
- **Decision:** C, with the third workload (v1.2). (owner, 2026-12-24) It stays in v1.2, though "Your own picture" ([C25](#c25-a-learners-own-programs-and-workloads-their-form-and-their-links)) comes in v1.1. (owner, 2026-12-31)

### U54. Finding the way back from a dock that covers the stage

- **Priority:** P1 · **Status:** Decided
- **Context:** The owner's test (2026-12-24). Where the dock is below the machine (windows under 900 px, or upright), a press on its edge lifts it over the stage and the player (U7), and only another press brings them back. Who did it by mistake may not find that out. A press on a view does bring them back on a phone; from 600 px on it doesn't: the button is marked, and nothing else happens. And the edge reacts to a press over its whole width, not only at its small bar, so a mistake is easy.
- **What others do:** A press on the bar of a sheet that comes from below, to open and to close it, is what people know ([Android](https://developer.android.com/reference/com/google/android/material/bottomsheet/BottomSheetDragHandleView), [Nielsen Norman Group](https://www.nngroup.com/articles/bottom-sheet/)). When such a sheet fills the screen, Material Design asks for a visible control that closes it ([sheets](https://material.io/components/sheets-bottom)).
- **Options:**
  - **A. A press on a view brings the stage back, at every size,** also on the view that is chosen already.
    - Pros: whoever looks for the machine presses there first; it is so on a phone already.
    - Cons: nothing says so.
  - **B. A visible button in the row of tabs while the dock is lifted,** at its right end: an arrow down, "Show the GPU".
    - Pros: the way back can be seen; the usual way for a panel that fills the screen.
    - Cons: one more button, for as long as the dock is lifted.
  - **C. A press lifts the dock only at the small bar,** and a little around it; dragging goes on working along the whole edge.
    - Pros: far fewer mistakes.
    - Cons: none known, if the bar stays large enough for a finger.
  - **D. Only a double press lifts it.**
    - Pros: as on a computer's split windows; hardly a mistake.
    - Cons: nobody finds it on a phone, and it isn't what a sheet's bar does there.
- **Recommendation:** A, B and C together: fewer mistakes, a way back that can be seen, and one that works by guessing.
- **Decision:** A, B and C. (owner, 2026-12-24)
- **As built:** On a phone the button says only "GPU", beside the arrow, and on a very small one it is the arrow alone. A press counts as on the bar up to 48 px from its middle, along the edge. At the right of the machine a dock never covers the stage, so it needs no such button. "Do it for me", and trying a GPU of one's own, bring the stage back too.

### U55. English that can be translated: texts that say what they are about

- **Priority:** P1 · **Status:** Decided
- **Context:** Raised by the owner (2026-12-24), before the translations. Some English texts are short and friendly, but don't say what they are about: "It teaches itself", "One worker", "Never wait". An English reader gets that from the page around them. A translator who works from the text alone can't, and a word-for-word translation can be meaningless. A reading of all 717 messages found that roughly 100 of them have this problem, in four kinds:
  - **An image in place of the thing:** "worker", in 17 messages. It means our GPU with one core, one lane and one warp.
  - **Titles without their subject:** "It teaches itself", "Never wait", "Somebody else can work", "A little better". A lesson's title is also read alone, in the list of lessons and in the Share dialog.
  - **Half questions and half answers:** "And the right one?", "About half as many". Many languages need the noun here, for its gender or its counting word.
  - **Labels with a loose word:** "What runs, and on which GPU", "Change one thing", "Or look around yourself".
- **Options:**
  - **A. Translate the texts as they are,** and let each translation find its own words.
    - Pros: no work on the English.
    - Cons: the same riddle is solved nine times, perhaps in nine ways; the English stays vague for the many who read it as a second language.
  - **B. Leave the English, and write notes for the translators:** what each short text means, and a list of terms.
    - Pros: the English keeps its tone; notes are needed anyway.
    - Cons: the English stays vague for its own readers.
  - **C. Make the English specific first, then write the notes and the list of terms, then translate.**
    - Pros: one repair serves all ten languages; the notes stay few.
    - Cons: some titles get longer or a little less playful; the layout and the lessons have to be tried again.
- **Recommendation:** C, with these rules for the English:
  1. A title, a label or a button can be understood alone. "It", "this one" and "the others" stand only where the same text names what they mean.
  2. The thing is called by its name. "The one worker" becomes "the simple processor", which readers know before the first lesson.
  3. A question and its answers are whole: "How many cycles does the GPU on the right need?", "About half as many cycles".
  4. One thing has one name everywhere.
  5. The tone stays friendly, and the texts stay short. A pronoun beside its noun is fine, and so are "Do it for me" and "Who made this pixel?".

  | Now | Proposed |
  |---|---|
  | One worker against a GPU | A simple processor against a GPU |
  | One worker | Inside a simple processor |
  | Many at once | Many threads at once |
  | Never wait | Keep the cores busy |
  | From corners to pixels | How a GPU draws a cube |
  | It teaches itself | A neural network learns |
  | What runs, and on which GPU | Choose a program and a GPU |
  | Change one thing | Change one setting |
  | Or look around yourself | Or explore the GPU on your own |
  | Four workers | Four cores instead of one |
  | Somebody else can work | Another warp can work |
  | The thread next door | The thread of the next pixel |
  | Where the crowd is | The stage with the most threads |
  | It begins with nothing | A network that knows nothing yet |
  | A little better | Every weight gets a little better |

  "A neuron draws a line" and "Build your own GPU" stay. So do the names of lessons and steps inside the code and in links.
- **Then the translations:** a page for translators holds the terms (thread, warp, lane, core, stage, weight and so on) with one agreed word per language, and a note for each text that is still short or has little room. They translate the meaning, not the words. Chinese comes first, as a trial that the owner reads; what it shows about the English is mended before the other eight languages begin.
- **Decision:** C: the English first, then the Chinese trial. (owner, 2026-12-24)
- **As built:** 203 messages have new words, more than the first count, because the sentences of the programs in plain words and the References had the same problem. Two more changes are not in the table: "First, the corners", "Second, the triangles" and "Third, the pixels" now count the stages, and "Its triangle" beside the picture is "The triangle". The main view was called "Stage" for screen readers, the word that the lessons use for a part of the work; it is "Main view" now.
- **The Chinese trial, as built:** `js/l10n/zh.js`, all messages, and [translating.md](../docs/translating.md) with the terms. A language's file is loaded only when it is used. The page's own punctuation between parts is a message too. The trial showed three more things in the English, now mended: "knobs" were sliders; "points" were both dots of the picture and the money of lesson 7, which is coins now; and on a phone a longer word for "warp" hid the warps' numbers, so it has a short form. The page doesn't pick the language of the browser yet; it will, as the other simulators do, once all ten are there.
- **The other eight, as built** (2026-12-24): German, Spanish, French, Italian, Brazilian Portuguese, Japanese, Korean and Traditional Chinese, each checked in 30 windows and with every lesson played. The page starts in the browser's language, as the other simulators do. What the languages showed about the page: the label of the queue on the chip had a fixed width; "Next instruction" needs a short name on a phone; the trail beside the picture and the row of views were too tight; Korean must not break inside a word.

### U56. What Get started says when there are more workloads

- **Priority:** P1 · **Status:** Decided
- **Context:** Raised by the owner (2026-12-24). Three things in Get started depend on what runs: the first paragraph, step 2 of "Or explore the GPU on your own", and the button that goes to the other workload. Each is written twice, for the cube and for the network, and chosen by "is it the network?". This doesn't carry over to R5's workloads:
  - Mandelbrot, Life and the galaxy would each need these texts, in ten languages.
  - A learner's own workload (C25) has none. Today it would be told that it draws the cube.
  - "Watch a neural network learn" and "Back to the turning cube" are a switch between two. With five there is no "other one".
  - The welcome of the page changes under the reader's eyes when something else runs, though what a GPU is stays the same.

  The name in the top bar has the same root: "Cube on the {gpu} GPU" and "Network on the {gpu} GPU" are whole messages for each workload.
- **Options:**
  - **A. Go on with a text for each workload,** and a general one for a learner's own.
    - Pros: nothing changes now; the first sentence is about what one sees.
    - Cons: every workload costs three texts more in ten languages, mostly saying the same; the switch still has to go.
  - **B. One text for all.** Get started says what a GPU does and how to look inside, whatever runs.
    - Pros: written once; always true.
    - Cons: nobody says what the picture shows, and why pink and green.
  - **C. One text for all, and beside it a part of its own for what runs.** The welcome, the way into the lessons and the four steps are general. Under them, "Running now" has the workload's name, one or two sentences about it, and the button "Choose another program", which opens the dialog of the top bar. The name and the sentences belong to the workload, like its kernels. A learner's own brings its own, in the learner's words; without any, the name stands alone.
    - Pros: the general part is written once and never changes; each new workload needs a name and one text; own workloads fit in without a special case; one way to choose, also with ten.
    - Cons: from the cube to the network it takes a press more than now.
- **Recommendation:** C, before the other eight translations, since it changes texts. The texts would be:
  - Welcome: "The chip in this laptop is a small GPU. It runs a program with many threads at once, and they make every pixel of the screen, again and again. You can stop it at any moment and look inside."
  - Step 2: "Select a pixel. Beside the picture you see who made that pixel: its thread, and the threads whose results it used."
  - Running now, for the cube: "Turning cube. The GPU turns the cube's 8 corners, finds its 12 triangles, and then colors each pixel." For the network: "Neural network. The GPU trains a small network to tell pink points from green ones. After every step it colors each pixel by the network's answer."
  - The top bar: "{program} on the {gpu} GPU", with the program's name from the workload.
- **Decision:** C. (owner, 2026-12-24)
- **As built:** A program has four texts: its name, a short name for the top bar, its card in the dialog, and what "Running now" says. The top bar says "Cube on the Standard GPU", and "Cube, Standard GPU" where that has no room, in every language and for every program.

### U57. One kind of list to choose from

- **Priority:** P2 · **Status:** Decided
- **Context:** The list of languages is drawn by the page (U50); the speeds and the settings in the GPU dialog were still the browser's own lists, which look and open differently on each system.
- **Options:** **A.** Leave them. **B.** The page's own list everywhere.
- **Recommendation:** B.
- **Decision:** B. (owner, 2026-12-24)
- **As built:** `js/ui/dropdown.js` draws all of them; how they behave is in [ui-design.md](../docs/ui-design.md). On a phone, a setting's name stands over its list: beside it, there was room for a word or two in a line, in every language.

### U58. The registers of a thread that sits out an instruction

- **Priority:** P1 · **Status:** Decided
- **Context:** Found while taking the pictures for the README (2026-12-25). When the threads of a warp part ways, some lanes sit out an instruction: they are gray, and the instruction's own numbers show a dot there, which is right. But the Registers box below shows 0 for every register of such a thread, and that is wrong: the machine still holds its numbers. For example, picture 33 of the cube on the Standard GPU, thread 598, cycle 6,114: `r1` holds 598 and `r3` 22.5, and the box shows 0 for both. The machine and its results are right; only this box is wrong (`paintRegisters` in `js/ui/core.js`).
- **Options:**
  - **A. Show the numbers the thread holds.**
    - Pros: true, and one sees that sitting out changes nothing in a thread. The box is the same in every cycle.
    - Cons: nothing in the box itself says that the thread sits out; its gray lane above does.
  - **B. Show dots,** as in the instruction's numbers.
    - Pros: no wrong number, the smallest change.
    - Cons: it hides numbers that are there, and the box empties and fills again while one steps through a branch.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-25)
- **As built:** `heldBy` in `js/ui/core.js`. A load or a result that is still on its way to such a thread has its color, as for any other thread; one that only the others of its warp wait for has none.

### U59. A number that is still on its way, in a cycle in which its warp runs

- **Priority:** P2 · **Status:** Decided
- **Context:** Found while building U58 (2026-12-25). In the Registers box, a number on its way from memory is on blue, and one that is being computed is on teal. But in a cycle in which the warp runs another instruction, all of the box's colors go, and the number looks as if it were there. One cycle later it is on blue again. For example, picture 0 of the cube on the Standard GPU, thread 488, cycle 6,001: `r10` is still on its way. In 300 cycles looked at, this was so in 86 of the 554 cycles in which a warp ran. The numbers are right; only the color is missing.
- **Options:**
  - **A. Keep the color until the number is there,** as for a thread that sits out (U58).
    - Pros: true in every cycle, and the box doesn't flicker while one steps.
    - Cons: none known. The instruction's own numbers stay as they are.
  - **B. Leave it.**
    - Pros: nothing changes before v0.1.0.
    - Cons: who steps through several loads in a row sees the color come and go.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-25)
- **As built:** also in `heldBy` (`js/ui/core.js`): only the registers that the running instruction uses are read as it reads them.

## R. Releases

### R1. How to slice the way to v1.0.0

- **Priority:** P0 · **Status:** Decided
- **Options:**
  - **A. By layer:** the whole engine, then the whole page, then all lessons.
    - Pros: each part is built once.
    - Cons: the owner sees a working page only near the end, when changes are expensive.
  - **B. The machine, then one story at a time:** the cube from picture to core, its lessons, then the neural network, then everything that makes it ready for everyone. Seven releases ([plan](mvp-plan.md)).
    - Pros: from the second release on there is something to try every time; the second workload uses what the first has settled.
    - Cons: parts of the page are touched again for the neural network.
  - **C. Every lesson a release,** with just enough engine and page for it.
    - Pros: something to teach with very early.
    - Cons: the machine would be built in pieces, and its timing would change under the lessons that measure it.
- **Recommendation:** B.
- **Decision:** B. (owner, 2026-12-17)

### R2. Can learners edit kernels in v1.0.0?

- **Priority:** P0 · **Status:** Decided
- **Context:** The architecture prepares for it (the assembler runs in the page, errors stop the run cleanly), but neither the scope (A3) nor the UI design has an editor. Learners can already change the machine: cores, lanes, warps, channels, latency.
- **Options:**
  - **A. Yes:** an editor with error messages, "run", and "back to the original".
    - Pros: the strongest way of "do, don't just watch"; a school using the 8800 simulator asked for an assembler.
    - Cons: a large part that isn't designed yet; no v1.0 lesson needs it; on a phone it is hard to make good.
  - **B. No, first thing in v1.1.** In v1.0.0 the code is for reading, with the explanation in plain words.
    - Pros: v1.0.0 stays within one to two weeks; the editor gets its own design.
    - Cons: the curious must wait.
- **Recommendation:** B.
- **Decision:** B. (owner, 2026-12-17)

### R3. Are pre-releases published?

- **Priority:** P1 · **Status:** Decided
- **Context:** The repository is public, and GitHub Pages is switched on but empty. So far everything has been tested only in Chrome on one computer.
- **Options:**
  - **A. Yes,** at the final address, from v0.0.2 on. The page says "Preview", and asks search engines not to list it.
    - Pros: the owner can try every release on real phones, tablets and in Safari; the way of publishing is tested long before v1.0.0.
    - Cons: somebody may find it early; links from previews may stop working.
  - **B. Only v1.0.0.**
    - Pros: a clean first impression.
    - Cons: phones are tested late, when changes are expensive.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-17)

### R4. What gives way if time runs short?

- **Priority:** P1 · **Status:** Decided
- **Context:** A3 says that lesson 3 (waiting for memory) can move to v1.x. Since then it has become the lesson that is furthest along: it works in the mockup, with real numbers.
- **Options:**
  - **A. As in A3:** lesson 3 moves.
    - Pros: nothing to change.
    - Cons: gives up the lesson that shows best why GPUs are built the way they are, and that costs the least to finish.
  - **B. The 3D laptop first, then lesson 5** (learning, one step). The flat laptop stays until the 3D one is ready.
    - Pros: gives up looks before content; v1.0.0 still has a graphics and an AI lesson, as A3 requires.
    - Cons: changes U2, which wanted the 3D laptop before v1.0.0; without lesson 5 the AI part shows a network working, but not learning.
- **Recommendation:** B, and only if needed. Nothing suggests so far that it will be.
- **Decision:** B, and only if needed. (owner, 2026-12-17)

### R5. The order of the releases after v1.0.0

- **Priority:** P1 · **Status:** Decided
- **Context:** Asked by the owner (2026-12-24). A3, R2 and E20 say what comes in v1.x, and the [plan](mvp-plan.md#after-v100) has an order without releases: the editor; Mandelbrot; N-body; the Game of Life; a C-like language. Own workloads have no place in it (C25).
- **Options:**
  - **A. The plan's order,** one release for each.
  - **B. What needs no new hardware first:**

    | Release | What is new |
    |---|---|
    | v1.1 | Edit the kernels of the cube and the network, and share them (C25, A) |
    | v1.2 | Mandelbrot and the Game of Life, with their lessons; the new dialog (U53) |
    | v1.3 | Own workloads (C25, B) |
    | v1.4 | N-body, with shared memory and barriers in the machine |
    | later | A small C-like language; the lesson on determinism |

    - Pros: Mandelbrot and Life run on the machine as it is; four workloads show what a notation for own ones must be able to say.
    - Cons: the physics example, the third big use of GPUs, comes later.
- **Recommendation:** B.
- **Decision:** B. (owner, 2026-12-24) Replaced by [R8](#r8-the-order-of-the-releases-after-v100-set-again).

### R6. When the README and the pictures for the public come

- **Priority:** P1 · **Status:** Decided, and built on 2026-12-25.
- **Context:** Asked by the owner (2026-12-24). The public release needs two things that the `8800-simulator` has: scripts that take screenshots and videos of its best moments, for the README and for posts; and a real README, with a similar structure and learning curve. The owner is fine with either release.
- **Options:**
  - **A. In v0.1.0.**
    - Pros: v1.0.0 stays what the [plan](mvp-plan.md) says, only corrections from the owner's review, and the README and the pictures are a part of what is reviewed. Taking pictures means looking closely at every view, which finds mistakes. The scripts can take every picture again for v1.0.0.
    - Cons: v0.1.0 comes later.
  - **B. In v1.0.0.**
    - Pros: the pictures are taken once, of the final page.
    - Cons: the last release has new work in it, which nobody has reviewed.
- **Recommendation:** A.
- **Decision:** A, with these three parts (owner, 2026-12-25):
  1. **Screenshots:** a script as in the `8800-simulator` (`tools/shots.mjs` there), for the README and a larger set for posts, in any of the ten languages, at the size of a desktop and of a phone.
  2. **Videos:** short clips in 1080p, drawn frame by frame. First choice of scenes: the laptop turning, the way from the screen into a core, the race against the simple processor, and the network learning. The method of the `8800-simulator` puts the page on a clock that the tool moves on. Our GPU runs in a Worker, which has a clock of its own.
  3. **The README,** in the order of the `8800-simulator`'s: the logo; one sentence; "Try it online"; a main picture; "What you can do", with six pictures; "Try it in a minute"; the guide; for developers; references. The "swarm of planets" goes, since N-body comes after v1.0.0 (R5). The preview warning stays until v1.0.0, but shorter.
- **As built:**
  - `tools/shots.mjs` takes 26 pictures in each language; seven of them, in [screenshots/](../screenshots/), are the README's. `tools/video.mjs` makes the four clips. Both say in [docs/development.md](../docs/development.md) how to use them, and both use the clock in `tools/film.mjs`.
  - The Worker needed no change. The tool counts the questions that the page asks it, and moves the clock on only when all are answered.
  - The place of a shot is a link as Share makes it, so the pictures try the links too. This found a fault: a link to the first lesson opened with a dark screen. It is corrected.
- **For v1.0.0 there remain,** besides the corrections: taking the pictures again, removing the word "preview" and the README's warning, and letting search engines find the page (`noindex` goes).

### R7. What v1.0.0 consists of

- **Priority:** P0 · **Status:** Decided
- **Context:** v0.1.0 has everything that was planned for the public release. R1 and R6 leave corrections, new pictures and the end of the "preview" for v1.0.0.
- **Decision:** (owner, 2026-12-25) No new features. Four things, in the [plan's steps](mvp-plan.md#v100-step-by-step):
  1. what early testers find in v0.1.0; the owner passes it on;
  2. a thorough review of the code and of the documents;
  3. what the public sees first: no "preview", a page that search engines find, with a title and a description for them, and a picture for links to the repository;
  4. tests by hand.

### R8. The order of the releases after v1.0.0, set again

- **Priority:** P0 · **Status:** Decided
- **Context:** With v1.0.0 out, the owner went through everything still to do. Two things changed since R5: a learner who may only change our kernels has no blank page, and writing one from nothing in assembly is hard for a high-school student.
- **Decision:** (owner, 2026-12-31) The order is in the [plan](mvp-plan.md#after-v100). Against R5:
  - v1.1 begins with what was put off from v1.0.0: `js/ui/page.js` divided, newer libraries and tools, links to a step (U73). It also gets "Your own picture" (C25).
  - v1.2 stays as it was, and isn't divided.
  - The C-like language comes in v1.3, before own workloads, and is a subset of CUDA C (E22).
  - Own workloads move to v1.4, together with a race detector and its lesson (C13), and the lesson on determinism.
  - N-body, with shared memory and barriers, moves to v1.5.
  - Checking the translations is no planned task: what is reported is corrected.

## F. Project operations

### F22. Content license, DCO/CLA, code of conduct

- **Priority:** P1 · **Status:** Decided
- **Decision:** Follow the series' conventions, as in `leibniz-stepped-reckoner` and `agt30-simulator` (owner, 2026-12-09): **Apache-2.0** for code (JavaScript, build configuration, HTML, CSS); **CC BY-SA 4.0** for content (docs, lessons, research notes, images); the [REUSE](https://reuse.software) specification with a `REUSE.toml` and `LICENSES/`, checked by `reuse lint` in CI; copyright as "2026 glass-gpu contributors". Like the rest of the series: no CLA, DCO or code of conduct for now.

### F23. Research ethics approval for classroom evaluation

- **Priority:** P2 · **Status:** Decided
- **Decision:** Out of scope (owner, 2026-12-09). Focus on product and tech only.

### F24. Repo layout and spec format

- **Priority:** P1 · **Status:** Decided
- **Options:**
  - **A. The series' layout and tooling** (`leibniz-stepped-reckoner`, `agt30-simulator`): `index.html`, `css/`, `js/` split by role, `tests/`, `tools/`, `docs/` (development, conventions, UI design, licensing), `design/` (notes per release, `decisions/`), `vendor/`; pnpm; JSDoc types checked by `tsc`; `node --test`; version stamps; CI runs the checks, then deploys `main` to Pages.
    - Pros: proven; no build step; the owner's habits and tools carry over.
    - Cons: none significant.
  - **B. A monorepo of packages** (engine, assembler, UI) with a bundler.
    - Pros: the engine could be published to npm as a library.
    - Cons: a build step; more structure than a project this size needs.
  - **C. A, with the engine as DOM-free modules** (`js/gpu/`) that run unchanged in the browser, in a Web Worker, in `node --test` and in a small command-line tool (`tools/glass.mjs`: assemble, run, dump a trace).
    - Pros: A's simplicity, plus a headless engine for tests and debugging.
    - Cons: a discipline to keep (no DOM imports in `js/gpu/`), checked by a test.
- **Spec format:** the ISA is defined **once**, as a JavaScript table (mnemonic, format, opcode, unit, latency, semantics function, message key for its description). The assembler, disassembler, the Core view's decode panel, the reference docs (`docs/isa.md`, generated or checked by a tool) and the instruction tests all come from it.
- **Recommendation:** C, with the ISA table as the single source of truth. Per-release notes as in the series (`design/v0.0.1-notes.md`, …); this tracker stays in `docs/` (moved to `design/` on 2026-12-13, with the other records of how decisions were made).
- **Decision:** C, with the ISA table as the single source of truth. Pre-compiled WebAssembly modules may be committed, as an accepted exception to "nothing to build", if D15 calls for them. (owner, 2026-12-12)

### F25. Where the GPU is described, and how

- **Priority:** P1 · **Status:** Decided
- **Context:** Found by the owner in the review of the README (2026-12-25). A newcomer learns what the page does, but not what the GPU is, in technical terms: the README only linked `docs/architecture.md` and `docs/isa.md` in a table of folders. `architecture.md` mixed the GPU with the code around it, and had one flat diagram. The README of `tiny-gpu` does this better: each part of the hardware is named and explained; diagrams of the GPU, a core and a thread share their colors; the instruction set is one table with every instruction's bits; and there are whole kernels to read.
- **Options** for what isn't about the GPU (modules, workloads, recording, the Worker, tests):
  - **A. Into `development.md`.**
    - Pros: one document fewer.
    - Cons: that one says how to work on the project, and would be twice as long; comments in the code point to these sections.
  - **B. A document of its own.**
    - Pros: each document has one purpose.
    - Cons: one more.
- **Recommendation:** B.
- **Decision:** a summary in the README, between "Try it in a minute" and "The guide", with links; a document for the GPU alone; the rest elsewhere; better diagrams that also show what can be set; and better descriptions of both, after `tiny-gpu`'s example (owner, 2026-12-25).
- **As built:** B, with the names [gpu-architecture.md](../docs/gpu-architecture.md) and [app-architecture.md](../docs/app-architecture.md). `tools/diagrams.mjs` draws five diagrams from the simulator's own tables, and `tests/docs.test.js` compares them, the settings and the kernels' cycles with the simulator. What was history in `isa.md` is now in [isa-rationale.md](isa-rationale.md), sections 8 and 9.

### U60. How the page tells full speed and Play apart

- **Priority:** P1 · **Status:** Decided
- **Context:** An early tester was really confused by full speed and Play (owner, 2026-12-25). The README explains them now, but who opens the page first hasn't read it. On the page, "Play" beside "Full speed" can look like the same thing at two speeds. In fact full speed makes new pictures, and Play goes through the frozen one again. The two buttons have no tooltip, and nothing says so once Play has been pressed.
- **Options:**
  - **A. Say it where it happens.** Both buttons get a tooltip, and while Play runs, the status line says that this picture is being drawn again, slowly.
    - Pros: small; the names stay as they are in the lessons and the README.
    - Cons: three new texts in ten more languages; there are no tooltips on a phone, only the status line.
  - **B. Other names,** such as "Replay" for Play.
    - Pros: the difference is in the button itself, on a phone too.
    - Cons: wrong in the lessons, where Play often shows something for the first time, such as the race; many lesson texts say "Press Play", in every language.
  - **C. The README only.**
    - Pros: nothing changes before v0.1.0.
    - Cons: doesn't reach those who only open the page.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-25)
- **As built:** "Full speed" says "Let the GPU run on, picture after picture", and "Play" says "Go through this picture slowly, cycle by cycle". The status line speaks only outside of the lessons: there, a step says what is to be seen, and it is often seen for the first time.

### U61. A picture of a real GPU

- **Priority:** P2 · **Status:** Decided
- **Context:** The owner asks whether Get started should show a real GPU (2026-12-25), and isn't sure: it may be a good first look, or say nothing new. What most people know is a graphics card, with its fans and its metal. That is the case, not the GPU. Few have seen the chip without its cover, where the same block repeats many times: its cores. Good photos of such chips are on Wikimedia Commons, by Fritzchens Fritz, under CC0, for example NVIDIA's TU104 from the GeForce RTX 2080.
- **Options:**
  - **A. A graphics card in Get started.**
    - Pros: something known to begin with.
    - Cons: shows nothing of what the page is about; pushes the first lesson's button down; competes with the laptop, which is the first look already.
  - **B. The open chip, in References,** beside "Where this GPU is simpler than a real one".
    - Pros: says something new, and the drawing of our own GPU is near it to compare; no room taken from the first screen.
    - Cons: seen by fewer people; about 150 KB more to load, though only when References is opened.
  - **C. None.**
    - Pros: nothing to do.
    - Cons: the page never shows what it is a model of.
- **Recommendation:** B.
- **Decision:** B. (owner, 2026-12-25)
- **As built:** `images/tu104.jpg`, 720 × 666, 168 KB, scaled down from Wikimedia Commons, with its author and CC0 in `REUSE.toml`, under the photo, in About and in the README. The caption doesn't say that the block one sees repeating is a core, as we wrote above: at this size one sees six large blocks, each with eight of the chip's 48 cores (the RTX 2080 uses 46), so it says that. The page asks for the photo only when References is opened. On the released site the browser then fetches it with all other files, in the background, for use without a network.

### U62. Why to learn this, in the Lessons tab

- **Priority:** P1 · **Status:** Decided
- **Context:** The README now says why it is worth knowing how a GPU works. The Lessons tab only says "Why is a GPU so fast? You find out by trying and guessing", and then lists the lessons. Who has the page open is about to choose whether to spend an hour on it.
- **Options:**
  - **A. Two or three sentences above the list:** a CPU does one thing after the other as fast as it can, a GPU does very many at once, and much of today's AI is trained and run on GPUs.
    - Pros: seen by everyone who opens the tab; the list is still in sight on a laptop and a phone.
    - Cons: three more lines above the first lesson.
  - **B. The README's three paragraphs.**
    - Pros: says it all.
    - Cons: a page of text before the first lesson, on a phone more than a screen.
  - **C. A, and under each lesson one line on what it is for,** as in the README's table.
    - Pros: helps to choose, above all for those who come back.
    - Cons: the list is twice as long; eight more texts in every language. The titles say most of it.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-25)
- **As built:** `lessons.why`, above the sentence that was there. On a laptop all eight lessons are still in sight.

### U63. What References holds, and how it looks

- **Priority:** P1 · **Status:** Decided
- **Context:** References is one long column of words and explanations, all in the same form (owner, 2026-12-25). It should show the diagram of the GPU, link to what the README links to (as B5 decided), perhaps show a short program, and be more pleasant to look at. A mock-up in the dock's usual width was made for this question.
- **What it holds,** in this order: the GPU as a drawing, with its parts; the words, as a table in groups (the work, the machine, the network); a program for the GPU; a real GPU, with "here" and "on a real GPU" side by side in a table, and the photo of U61; colors and shapes, as now; the explanations of the picture and the network, as questions that open; the keys, as a table with key caps; and links to read more.
- **Options for the diagram:**
  - **A. The picture from the documents.**
    - Pros: exists already, and is kept right by a test.
    - Cons: it is 1,000 points wide, and in a dock of 400 its words can't be read; it is in English only, and always shows Standard.
  - **B. Drawn by the page for the dock.** The same parts and the same colors, but fewer words, in the page's language, with the numbers of the GPU that runs now. The full diagram is a link away.
    - Pros: can be read; changes when one chooses another GPU.
    - Cons: a second drawing to look after; for the Big GPU the lanes have to be drawn as bars.
- **Options for finding one's way:**
  - **C. A row of links at the top,** one for each part.
    - Pros: shows what there is; everything stays on one page, for the browser's search too.
    - Cons: two or three rows on a phone.
  - **D. Tabs within the tab.**
    - Pros: short pages.
    - Cons: tabs in tabs; hides most of it.
- **The program:** adding two lists, from isa.md, beside the one-line loop that a CPU would run, with the cycles that both take. It shows in twelve lines what `%index` is for, and that there is no loop.
- **Recommendation:** all of the parts above, with B and C.
- **Decision:** as recommended. (owner, 2026-12-25)
- **As built:** `js/ui/refs.js` writes the tab. The drawing is HTML and CSS rather than SVG, so its words wrap and it is as wide as the dock, with at most four cores in a row. In it green is the warp that runs and blue is memory, as everywhere on the page, not the colors of the documents' diagrams, which stand for kinds of parts. The keys are read out of the messages there were, so no language had to write them anew. The long texts on where our GPU is simpler are behind "More about this" in the table. `tests/ui/refs.test.js` runs the program on all four GPUs and compares its cycles, and compares the links with the README's.

### U64. A program that is recognized as one

- **Priority:** P1 · **Status:** Decided
- **Context:** Early testers of v0.1.0 were confused by "Plain words" in the code panel (owner, 2026-12-31): why is an assembly program shown as a few bullet points? Lessons 1 and 2 open it that way (U34), so a learner meets the sentences before ever seeing an instruction. Looking at lesson 1, step 1, shows three causes:
  1. **Nothing connects the two forms.** The switch replaces one by the other, so the page never shows that a sentence stands for a run of instructions.
  2. **The list doesn't answer the button.** The step asks for "Next instruction". Its three presses go from `GET` to `DIV`, which all belong to sentence 1, so the bright sentence never moves. The step ends without any change in the list. Lesson 2, step 3, asks for the same three presses in the same program.
  3. **The card and the sentence don't match.** The card says that the program divided 744 by 48; the sentence only says "Find its x and y, at the middle of the pixel".
- **Options:**
  - **A. One list: the sentences are headings over their instructions, and can be folded.** The switch goes. Each sentence is a heading, with its instructions indented below it. A heading folds and unfolds its part, as in a code editor, and one button folds or unfolds all. A folded heading says which lines it hides ("15–35"), and is bright while the warp is in it.
    - Pros: a program at first sight, explained where the question comes up; "Next instruction" moves a line each time; the overview of U15 stays, as the folded list, and now it is clear what it is an overview of; all sentences are used as they are.
    - Cons: the open list is longer (52 lines and 7 headings for the pixels), so less of it is in sight; the keys and the words for screen readers need a new design, since a heading isn't a line that can be marked.
  - **B. Keep the switch, but begin with "Instructions",** in all lessons, and give "Plain words" a clearer name, such as "Summary".
    - Pros: least work; answers cause 2.
    - Cons: cause 1 stays, one press further away; a beginner first meets 52 lines of assembly with a few short comments, the cliff that the review of v0.0.5 found.
  - **C. Instructions only, and one line of explanation under them,** the sentence for the line that runs or is marked.
    - Pros: the simplest list; always in sight; little to build.
    - Cons: no overview of the program; the sentence is far from its instructions, and doesn't show where its part begins and ends.
- **With A, the lessons change too:**
  - Lesson 1, step 1, and lesson 2 open the list unfolded. The first card says how to read it: "In its program, each line is one instruction, and each heading says what the lines below it are for."
  - Lesson 1, step 2, plays 12 rounds of a loop that is longer than the panel, and the open list would jump up and down. It begins folded, now that the learner has seen what is under a heading, and its card says so.
  - The first sentence of the pixels' program is split where step 1 ends: "Which pixel is mine? Divide my number by the picture's width: x is what is left over, y is the result.", and "Move to the middle of the pixel."
  - Lesson 3, step 1, no longer says "From now on you see the program … as instructions".
- **Links** (P12): `code=plain` comes to mean "all folded", so links made with v0.1.0 still work. A marked sentence becomes the first line of its part.
- **Recommendation:** A.
- **Decision:** A, with one addition: each heading looks like a real comment (`; …`), in the font and color that code editors give comments, and folding looks as it does in VS Code. (owner, 2026-12-31) This replaces the switch of U15 and U16, and the last point of U34.
- **As built:**
  - **The margin is an editor's:** the warps' marks where breakpoints would be, then the number, then the arrow, then the code. A comment has `;` (`;;` since U66) at the head of each of its lines, and the instructions are indented under it along a thin line. A folded part is its comment with "⋯" after it, on a slightly lighter ground. Which lines it hides is in the tip of "⋯", as an editor has no such numbers in the text.
  - **The arrows are always there,** where VS Code by default shows them only under the pointer: a phone has none, and a beginner wouldn't look for them.
  - **The green** is that of VS Code's comments, `#6a9955`, made lighter (`#86ad73`) so that it reaches a contrast of 4.5 on the line that runs. It is far enough from the teal of a running warp. (The comments at the ends of lines had it too, until U66.) The instructions' columns line up as in the source.
  - **A step unfolds the part that it leads to** (owner, 2026-12-31). "Next instruction" goes from instruction to instruction, so with all parts folded the list could stay the same for 20 presses, the testers' confusion again. So "Next" and "Previous instruction" and a cycle on or back unfold the part in which the selected warp is then, as a debugger does. It stays open afterward, so that the lines above don't jump. Playing unfolds nothing, since the list would jump with every round of a loop, and a part folded by hand stays folded until the next step.
  - **Selecting a comment folds or unfolds it.** Only instructions can be marked; folding a part takes a mark in it away. The keys are those of a tree: Left folds, Right unfolds.
  - **Links:** which parts are folded is in a link only if all are. An old link's sentence counts from before the first comment of the pixels' program was split, and the page allows for that.
  - **On a phone,** lesson 1 now begins with the program, not with the numbers, since its card speaks of the program's lines.

### U65. Comments at the ends of lines that are cut off

- **Priority:** P1 · **Status:** Decided
- **Context:** Found by the owner (2026-12-31). The code panel is as wide as the window lets it be, 303 px on a laptop, and comments at the ends of its lines are cut off with "…". On a laptop 1,366 px wide that is 28 of the cube's 35 comments; on a phone, 6 of the 9 in the pixels' program. No instruction is cut. U64 made it worse: the comments are in the wider code font now, and the instructions are indented and stand in columns. The whole comment is in a tip under the pointer, which a phone doesn't have and nothing hints at. The numbers beside the program show it for the instruction that runs, and only for that one.
- **Options:**
  - **A. A comment that doesn't fit goes on lines of its own, above its instruction,** as programmers write a long one. One that fits stays at the end of its line.
    - Pros: everything can be read at once, at every size, with nothing to press; still looks like code.
    - Cons: a longer list: 13 lines more for the pixels' program on a laptop (16%), 12 for the triangles' (7%).
  - **B. An edge to drag, to make the panel wider.**
    - Pros: the reader decides; the dock has one already.
    - Cons: isn't enough. The longest comments need about 200 to 260 px more, nearly twice the panel, which on a laptop leaves too little for the numbers; on a phone there is nothing to widen. One more edge, and one more thing to keep and to put in links.
  - **C. The list scrolls sideways,** as a code editor does at first.
    - Pros: little to build.
    - Cons: the comments stay hidden until one scrolls, and then the start of the line is gone; awkward on a phone.
  - **D. Shorter comments in the kernels.**
    - Pros: nothing to build.
    - Cons: on a laptop about ten characters are left after an instruction, too few to explain anything.
- **Recommendation:** A. B can still come later, as a convenience.
- **Decision:** A. The comments in the kernels stay in English in every language, as is usual where programming is taught. (owner, 2026-12-31)
- **As built:** in the style sheet alone: a comment that doesn't fit wraps to above its instruction, so it follows the panel's width by itself. The band of the line that runs is on the instruction only; the outline of a marked line holds its comment too.

### U66. Two kinds of comments in a program

- **Priority:** P1 · **Status:** Decided
- **Context:** The program shows two kinds of comments (owner, 2026-12-31). A *section's* comment says what the lines under it are for, folds them away, and is in the reader's language. A *line's* comment belongs to one instruction, doesn't fold, and is in English. Both look the same, and since U65 both can stand on lines of their own. Lesson 1 says "each green comment says what the lines below it do", which is wrong for a green `; pixel x`.
- **Options:**
  - **A. The sign only:** `;;` for a section and `;` for a line, both green. Assembly and Lisp programmers use the number of semicolons in this way.
    - Pros: a convention of real code; no new color.
    - Cons: easy to overlook.
  - **B. The sign, and gray for a line's comment.** Sections stay green. Gray comments are as usual in editors as green ones.
    - Pros: told apart at a glance; what one reads first stands out, and the details step back; the lesson's "green comment" is right again; both colors are there already.
    - Cons: a line's comment is no longer in VS Code's green.
  - **C. The sign, sections in bold, a line's comment in italics,** all green.
    - Pros: all comments keep one color.
    - Cons: whole sentences in bold are heavy, and outweigh the instructions; italics of 12 px are harder to read.
- **Recommendation:** B.
- **Decision:** B. (owner, 2026-12-31)
- **As built:** the gray is that of remarks everywhere on the page, `#8fa2a6`, and one step lighter on the line that runs, for its contrast there.

### U67. What a lesson leaves behind

- **Priority:** P0 · **Status:** Decided
- **Context:** Found by the owner (2026-12-31). Whoever opens lesson 1 and leaves it finds "Cube on a simple processor" outside, with that GPU in the address, so a refresh doesn't help. The page had one state for what runs: each step replaced it and wrote it into the address, and leaving put nothing back. So one's own choice was lost too, such as the network on a changed Big GPU. The step's playing speed, folding and core pane stayed as well. And the dialog, whose button in the top bar is off in a lesson, could still be opened from Get started.
- **Decision** (owner, 2026-12-31): leaving a lesson changes nothing outside of it. The simple processor is then named in lessons only, and needs no place in the dialog.
- **As built:** The page keeps two choices: the reader's own, which the address always names, and what runs now, which in a lesson is the step's.
  - **Leaving** brings back the reader's program and GPU, the speed, the folding, the core pane, the close-up and the selected pixel. If the step ran just what the reader has, the stage stays as it is; if not, the reader's GPU begins again at full speed. A moment that was frozen before the lesson isn't brought back.
  - **A refresh in a lesson,** or a link to a moment that is followed there, also comes to the reader's own GPU.
  - **"A simple processor"** is a name for lessons only. Who sets 1 core, 1 lane and 1 warp in the dialog sees "Cube on the Standard GPU, changed". So do old links that a lesson left in the address.
  - **In a lesson** Get started's button for the dialog is off too.
  - `tools/try-links.mjs` goes into and out of all eight lessons from three setups.

### U68. Resetting the settings of a GPU

- **Priority:** P1 · **Status:** Decided
- **Context:** Asked by the owner (2026-12-31). When the title says "on the Standard GPU, changed", the dialog has no way to undo the changes at once. One can set each list back to the value marked "as on the Standard GPU", or choose another GPU and then the first again, which nobody would guess. Pressing the chosen GPU again does nothing.
- **Options:**
  - **A. A button in the settings' part, "Reset to Standard",** with the name of the chosen GPU. It is off when nothing differs. It sets the lists back; Run applies it, and Cancel doesn't.
    - Pros: says what it does, right where the changes are; also shows at a glance whether anything is changed; works with keys and on a phone.
    - Cons: one more button and one more text in ten languages.
  - **B. Pressing the chosen GPU's card again resets its settings.**
    - Pros: nothing to add.
    - Cons: nothing says so; a stray press loses one's settings; keys can't do it, since a chosen radio button can't be chosen again.
  - **C. A fourth card, "Your own",** which is chosen as soon as a setting is changed. Choosing Standard is then always the real one.
    - Pros: the cards always say exactly what runs.
    - Cons: a longer dialog; loses "Standard, but with one thing changed", which is what the settings are for.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-31)
- **As built:** beside the text over the settings, or under it on a phone. After a press the button is off, so the focus goes on to Run.

### U69. Where one is in a lesson, and where Next is

- **Priority:** P0 · **Status:** Decided
- **Context:** More than one early tester found the buttons in the Lessons tab unclear, above all with the dock below the machine (2026-12-31).
  - **Which lesson, which step?** In a wide dock the lesson's name stands in the middle of a row, between Next and "Restart lesson", and below 860 px it is only "Lesson 1". On a phone it is scrolled out of sight. A step that is done has a check mark in place of its number.
  - **Where is Next?** It is the button that is pressed most. In a wide dock it is in the middle of that row, about 350 px to the left of "Do it for me" and above it; beside the machine it is above the text, and "Do it for me" is below it.
  - **"Repeat step" comes where "Do it for me" was:** in the same corner of the card, 17 to 50 px away; on a phone the two overlap. A second press there, meant to go on, starts the step again.
- **In all options:** the lesson's name comes first, at the left. Numbers stay, and a done step has a small check mark at its circle. The step's title begins with its number.
- **Options:**
  - **A. Where one is at the top, the way on at the bottom.** The top row has the lesson's name, with "Restart lesson" and "Leave" at its right end. The row of the steps moves to the dock's bottom edge and stays there: the numbers at the left, Back and Next at the right, so Next is always in the dock's bottom right corner. "Repeat step" is a quiet button beside "Done.", at the top of the card. While a lesson is open, the tab says "Lesson 1", so that it is known also where the top row has scrolled away.
    - Pros: Next has one place in every step and at every size, where reading ends and near "Do it for me"; nothing takes the place of a button that was just pressed; usual for step-by-step guides; the row isn't a new one, so a phone loses no room for text, and the card of a done step is a row shorter.
    - Cons: beside a tall machine, Next is far below a short text; a wide dock has the lesson's name in a row of its own, so its text begins to scroll a little earlier.
  - **B. All in one row at the top,** in a better order: the name, the numbers, the two icons, and Next at the far right. "Repeat step" as in A.
    - Pros: least change; saves a row in a wide dock.
    - Cons: Next is still above the text, away from where reading ends; a wide row of ten things; "Restart lesson" and "Leave" have only icons; in a narrow dock nothing changes for Next.
  - **C. Next in the card,** in the corner where "Do it for me" was, with "Repeat step" at the left.
    - Pros: Next is where one has just pressed or read.
    - Cons: it moves with the length of the text, and can be out of sight in a low dock; a double press on "Do it for me" skips the result; no Next for steps that were done before.
- **This changes [U38](#u38-where-a-lessons-buttons-are).** Its option B, Next at the bottom, was turned down since it takes a second fixed row. In A the one fixed row moves, and none is added.
- **Recommendation:** A. On a lesson's last page, Next should then go on to the next lesson, instead of being off.
- **Decision:** A, with Next leading to the next lesson. The check mark needs another background than the light circle of the current step. (owner, 2026-12-31)
- **As built:**
  - The check mark stands on a small disc in a middle tone, with a gap around it, the same on light and dark circles.
  - In a dock under about 300 px, the numbers stand over Back and Next, which keep their corner. A scroll bar that comes doesn't move them.
  - Under 540 px, "Restart lesson" and "Leave" are icons with their names as tips, and a long lesson's name takes two lines.
  - The lesson's row scrolls away only where a dock has under 200 px for its text, as on a phone, or where the card is too long.
  - On a lesson's last page, the button that names the next lesson stays, but Next is the filled one.
  - `tools/try-lessons.mjs` fails if Next moves in any step, or if "Repeat step" comes where "Do it for me" was.

### U70. Pictures too long to be recorded whole

- **Priority:** P0 · **Status:** Decided
- **Context:** Found in the code review for v1.0.0. A recording is kept below 64 MB by dropping its beginning. The page didn't know: on a GPU with 1 core, 1 lane, 1 warp and 32 channels, a pixel written before the recording counted as not done even at the end (959 of 1,440), and Home showed an empty core. Of 288 small GPUs that the dialog can make, this happens on 12 with the cube and on 50 with the network.
- **Options:**
  - **A. The time begins with the recording, and the page says so.**
    - Pros: honest; little to change; no more memory.
    - Cons: what happened before can't be seen.
  - **B. Record everything,** whatever it takes.
    - Pros: nothing is missing.
    - Cons: hundreds of MB for one picture, on phones too.
  - **C. Take such GPUs out of the dialog.**
    - Pros: simple.
    - Cons: fewer things to try, and an address can still name them.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-31)
- **As built:** the last store to each address stays when its cycles are dropped. So every pixel, and the thread that made it, is right in every cycle. `tools/try-faults.mjs` tries it.

### U71. When a program stops with an error

- **Priority:** P0 · **Status:** Decided
- **Context:** Found in the code review for v1.0.0. The engine reports an error with its launch, thread, line and cycle, but the page never showed it: it ran the same failing picture again and again, and Freeze threw an exception. No program of ours fails, except on 3 of 288 small GPUs that the dialog can make: there the network took more than the 10 million cycles after which a launch is stopped.
- **Options:**
  - **A. Show every error on the page, and raise the limit,** so that every GPU in the dialog gets to the end.
    - Pros: nothing fails without a word; ready for learners' own programs in v1.1.
    - Cons: six new texts in ten languages; an endless loop takes twice as long to stop.
  - **B. Only raise the limit.**
    - Pros: a one-line change.
    - Cons: any other error still leaves the page repeating itself.
- **Recommendation:** A.
- **Decision:** A. (owner, 2026-12-31)
- **As built:** the page freezes the picture that failed, in its last cycle, with the thread selected. The limit is 20 million cycles; the slowest GPU needs 14.2 million. `tools/try-faults.mjs` tries a bad address, a jump past the end and an endless loop.

### U72. The lessons, as a teacher sees them

- **Priority:** P0 · **Status:** Decided
- **Context:** The owner asked for a review of the lessons as a teacher of computer architecture, or of an introduction to neural networks, would do it: are the order, the content and the controls right for a class, and for students on their own? Nothing new is to be taught. What the review found, the owner's own observations first:
  1. *Words:* many could be pressed for their meaning only after they had come up before: "cycle" in lesson 0's first result, explained two steps later. In tasks, results, questions and on last pages, none could.
  2. *Steps that don't follow from each other:* after the timeline came a race with a simple processor, without a word on why. This was so in most lessons.
  3. *Tasks that are hard to carry out:* "Drag along the timeline" began with its line at the very end, where it is hardly seen. "Go one pixel to the right" needs a press on a pixel that is 3 px wide on a phone. "Find a cycle in which all four cores run" didn't say how.
  4. *Hard ideas got one question or none:* why threads in lanes must go together, why more warps help, what one neuron can't do, what a network learns from.
  5. *Else:* the third slider of the neuron had no name, though every textbook has one, the bias. "Draw the cube" could be below the edge of a low dock.
- **Options for the questions:**
  - **A. A step of its own, "Check yourself", before the end of a lesson:** two or three questions, one at a time, each with the reason.
    - Pros: every idea of the lesson is there by then, so a question can ask about a new case; a class can stop there and discuss; the other steps stay short.
    - Cons: four more steps.
  - **B. A question after each step that explains something.**
    - Pros: right where the idea is.
    - Cons: the steps get longer; asked right after the text, it checks memory, not understanding.
  - **C. All questions in one test after lesson 7.**
    - Pros: the lessons stay as they are.
    - Cons: late, and easily left out.
- **Recommendation:** A, only in lessons 2, 3, 5 and 6, which have the hard ideas.
- **Decision:** A; what the review finds is to be fixed. No new content; more questions only for a few core ideas, and interesting ones where possible. (owner, 2026-12-31)
- **As built:**
  - 11 questions, about pizzas in an oven, eight different programs, or a friend's large GPU. Their facts are computed or measured, and tests check them against the machine.
  - Every step's text begins with why it comes now. The limit before a task went from 45 words to 50 for this. The lessons take 1 to 2 minutes more where there are questions.
  - A word can be pressed wherever it first comes up in a step, and its meaning opens under that paragraph. A test checks the marks in English, and that every language has the same ones.
  - The timeline's line has a handle while a step asks to drag it, and begins at 80% of the pixels. Arrows go from pixel to pixel, in lessons 1 and 5. In lesson 4, "Play" is the control to use, and the task says so.
  - The third slider is called the bias where the neuron is explained.

### U73. Opening any step of a lesson

- **Priority:** P1 · **Status:** Decided
- **Context:** Found in the teacher's review ([U72](#u72-the-lessons-as-a-teacher-sees-them)). In class, a teacher wants to show one step, such as lesson 3's four warps, or give a link to it. Now a step opens only after those before it are done, and a link leads to the lesson, not to the step ([U12](#u12-lessons-steps-tasks-guesses-and-comparisons), [U43](#u43-links-to-a-lesson-or-a-cycle)).
- **Options:**
  - **A. A link may name the step,** `#lesson=wait/4`, and it opens, without marking the ones before as done. The circles stay as they are.
    - Pros: a class starts where the teacher wants; who learns alone is still led step by step.
    - Cons: one more field in the public addresses.
  - **B. Every circle can be pressed from the start.**
    - Pros: simplest to find.
    - Cons: easy to skip what the next step builds on; against "a lesson can't be finished by pressing Next".
  - **C. Leave it.**
    - Pros: nothing to do; "Do it for me" gets to any step in under a minute.
    - Cons: a minute in front of a class is long.
- **Recommendation:** A.
- **Decision:** not needed for v1.0.0, so C there; then A, among the first things of v1.1 ([R8](#r8-the-order-of-the-releases-after-v100-set-again)). (owner, 2026-12-31)
- **As built** (2026-12-31, v1.1.0): `#lesson=wait/4` counts from 1, as the circles do. Share offers both: "This lesson", first and chosen as before, and "This step". The address keeps a step's link only while the learner is at that step. Since a link names a step by its number, `tests/ui/link.test.js` holds the steps' order: a new step goes to a lesson's end, or it is a decision to let old links open another one. `node tools/try-links.mjs steps` opens every step by its link in a fresh browser, does it, and goes on.

### U74. The textbook's names for what the lessons show

- **Priority:** P2 · **Status:** Decided
- **Context:** Found in the teacher's review ([U72](#u72-the-lessons-as-a-teacher-sees-them)). The lessons explain some ideas without the name that a course uses, so students may not see that it is the same thing: SIMT (threads in lanes that share an instruction), latency (how long the memory takes), gradient descent (moving each weight where the error gets smaller), mini-batch. It would be new content, though little, which U72 left out.
- **Options:**
  - **A. One line on a lesson's last page:** "In a textbook: SIMT, latency."
    - Pros: no step gets longer; a bridge to the course.
    - Cons: names without an explanation.
  - **B. In the words' meanings,** where they can be pressed.
    - Pros: beside the explanation.
    - Cons: only who presses sees it.
  - **C. Leave it** to the teacher.
    - Pros: plain words stay plain.
    - Cons: who learns alone doesn't get the names to search for.
- **Recommendation:** B, and References could list them later.
- **Decision:** B. (owner, 2026-12-31)
- **As built:** SIMT is in the meaning of "warp", latency in "memory channel", gradient descent in "training step", and mini-batch in "batch". References lists the same meanings, so the names are there too. Our network learns from all 64 points in each step, so its batch isn't a mini-batch, and the text says so. Languages with a word of their own give the English one beside it, where students will meet it.

### U75. How the page introduces itself to search engines

- **Priority:** P0 · **Status:** Decided
- **Context:** Step 4 of the [plan](mvp-plan.md#v100-step-by-step): the page loses "preview", and search engines may list it. Its title and description are what they show, and what a link to the page shows when it is shared.
- **Options for the title:**
  - **A.** "Glass GPU: a GPU simulator in your browser": says what it is.
  - **B.** "Glass GPU: learn how a GPU works, in your browser": says what it is for.
  - **C.** "Glass GPU: see inside a GPU, cycle by cycle": few would search for it.
- **Recommendation:** A, with a description that begins "Learn how a GPU works by looking inside one."
- **Decision:** A and B together, with the recommended description, and in step with the README's first paragraph and the repository's description. (owner, 2026-12-31)
- **As built:**
  - The title is "Glass GPU: a GPU simulator for learning, in your browser": short enough to be shown whole. How a GPU works is in the description, so the two don't repeat each other.
  - The README's first paragraph says the same in a few more words. The repository's description stays as it is: it begins with "GPU simulator in your browser", and adds the lessons and their topics, which the other two leave out.
  - All addresses of the page count as one for search engines, whatever language, GPU or lesson they name. What they list is in English.
  - A shared link shows `screenshots/social.jpg`, which `tools/shots.mjs --readme` takes with the README's pictures. The same picture is for the repository's links; the owner uploads it on GitHub.

### U76. The kernel editor

- **Priority:** P1 · **Status:** Decided 2026-12-31
- **Context:** The first large part of v1.1 ([R2](#r2-can-learners-edit-kernels-in-v100), [C25](#c25-a-learners-own-programs-and-workloads-their-form-and-their-links), [R8](#r8-the-order-of-the-releases-after-v100-set-again)): the learner changes a program of the cube or the network, runs it, and sees what comes of it. "Your own picture" and sharing in a link build on it.
- **Decided before:** one enters the editor with Enter or a click; it keeps every key, Tab too; Escape leaves ([U17](#u17-keyboard-and-focus-across-the-whole-page), K4). A program that fails while it runs already says where and why ([U71](#u71-when-a-program-stops-with-an-error)).
- **Measured:** the assembler needs 0.1 to 0.2 ms for our programs, so it can run at each key. The code panel is 304 pixels wide on a laptop: about 35 characters beside the line numbers. A tenth of our lines are longer than 55.
- **Mockups:** [experiments/ui-editor](../experiments/ui-editor/): `over-the-stage.png` (1A), `in-place.png` (1B), `phone.png` (1A). The picture in the first is what the GPU draws with the changed program.
- **1. Where it is:**
  - **A. Over the stage.** "Edit" in the code panel opens it in place of the core view. The program is at the left; at the right are the picture that it draws, its cycles beside the original's, and what the instruction at the cursor does. The dock stays, so References can be read. On a phone the program has the whole stage, and the small picture stays above it.
    - Pros: whole lines with their comments; what one writes and what comes of it are side by side.
    - Cons: warps and registers are out of sight until one closes it.
  - **B. In place, in the code panel.**
    - Pros: nothing else moves; the warps and registers stay.
    - Cons: too narrow for the comments; and what stays in sight belongs to the program before the change.
  - **C. A tab in the dock.**
    - Pros: open beside every view.
    - Cons: it covers the lessons and References; narrow too; a second place where the program is shown.
- **2. What it is made of:**
  - **A. The browser's own text field,** with colors and marks drawn behind it.
    - Pros: undo, copying, screen readers and a phone's keyboard work by themselves; no library.
    - Cons: no completion, no folding while one edits.
  - **B. CodeMirror 6.**
    - Pros: a full editor, also on phones.
    - Cons: a second library, against [B5](#b5-build-from-scratch-or-depend-on-tiny-gpu--tiny-gpu-compiler), of several packages, for programs of 40 to 170 lines.
- **3. When a change runs:**
  - **A. With "Run"** (or Ctrl+Enter, ⌘+Enter). Mistakes are marked while one types, and Run is gray while there are any.
    - Pros: the learner decides, and can think about what will happen first.
    - Cons: one press for each try.
  - **B. By itself,** as soon as the program has no mistakes.
    - Pros: the picture answers at once.
    - Cons: half-finished programs run too, also ones that never end; the picture flickers while one thinks.
- **4. Our comments over the parts,** which are in the reader's language (U15, U64):
  - **A. They are in the text, as `;;` lines,** and belong to the learner from then on. In the code panel, each `;;` begins a part that can be folded, also in a program of the learner's own.
    - Pros: one edits what one saw; own programs get parts too.
    - Cons: a changed program stays in the language in which it was changed.
  - **B. They are left out,** and only the English comments at the ends of lines stay.
    - Pros: simplest.
    - Cons: the explanation goes just when one needs it.
- **5. How long a change lasts:**
  - **A. The browser keeps it** until "Back to the original". The top bar says "changed", as for a GPU. Lessons always run the original programs, and leave the learner's as they were (U67).
    - Pros: nothing is lost by a refresh.
    - Cons: one may come back to a strange picture; so "changed" must be easy to see.
  - **B. Until the page is closed.**
    - Pros: a refresh always repairs everything.
    - Cons: work is lost by accident.
- **With all of them:** it edits the program that the code panel shows; another one is reached by its stage, as now. Run draws the same picture again and keeps the editor open; Close leads to the core view, with the same thread selected. A mistake is marked in its line and told in words, in all ten languages; the assembler has 15 kinds of them, and 2 warnings.
- **Not in v1.1:** completion, breakpoints, more than one version of a program, and saving to a file.
- **Recommendation:** A in all five.
- **Decision:** (owner, 2026-12-31)
  - **1: none of the three, but a fifth view, "Program",** beside Laptop, Picture, Chip and Core. In A the editor lies over the core view, and one wonders where that has gone. A core runs the instructions of a program, so Program lies below Core as Core lies below Chip, and a view of its own has room for what the editor will get later.
  - **2 to 5: A.**
  - **Also for editors outside the page,** by the simplest means: a button that copies the program out, and one that pastes a program in.
- **What follows from it:**
  - The core view stays as it is, with its code panel, which follows the warps. "Edit" there opens the Program view with the same program, at the same line.
  - Going to Program doesn't freeze the GPU, as going to the chip or a core does (U4): a program isn't a moment. The bar chooses among the programs of what runs.
  - "Close" goes: the rail leads to the other views, and Back leads back.
  - In a lesson the view is gray, since lessons run the original programs.
  - A line has the number of its instruction, the same as in the core view and in the message when a program stops with an error. Comments have none.
- **As built** (2026-12-31, [ui-design.md](../docs/ui-design.md#the-program-view)), where the decision left it open:
  - Run runs all programs of the workload that were changed, not only the one that is shown. A mistake in another one is named, and pressing it goes there.
  - The cube goes on with the same picture. The network learns from the beginning, since each of its pictures depends on every step before.
  - A changed program is stopped after 50 times the cycles that the original takes. Without that, one that never ends runs to the machine's own limit of 20 million cycles, up to a minute on the Big GPU.
  - A link to a moment runs the originals, since the moment is one of theirs. So a frozen picture of a changed program can't be shared until links carry programs, which is the last step of v1.1.0.
  - "Original" also runs at once.

### U77. The core's instructions and the program's text

- **Priority:** P1 · **Status:** Decided (2026-12-31)
- **Decision:** A in all three, and the core view's two faults are mended: labels are shown, and "line" no longer means an instruction.
- **As built:** `js/ui/ink.js` has the colors for both views. A label stands over its instruction, in the same item of the list, so that arrow keys and screen readers still go from instruction to instruction. A line that becomes several instructions, such as `LI` with a large number, already says "Line 6 · instructions 0 to 1".
- **Context:** The owner's review of the Program view (2026-12-31): the code panel in the core view and the editor look too much alike, though one is only read and stepped through and the other is written in. The editor has no line between numbers and text. Its numbers are those of the instructions, so a comment or a label has none and can't be named, and in v1.3 a line of CUDA C ([E22](#e22-the-c-like-language-a-subset-of-a-real-one)) will be several instructions. And should the parts of an instruction have colors, as in other editors?
- **Also found:**
  - The core view never shows labels. `BNZ r6, next_triangle` jumps to a name that is nowhere to be seen.
  - Its title is "Program: raster", which now sounds like the other view.
  - "Line 13" there, and in the message when a program stops, means instruction 13.
  - The editor has a gray band that follows the selected thread. That belongs to stepping, not to writing.
- **Mockups:** [experiments/ui-editor](../experiments/ui-editor/): `core.png` and `program.png` (A in all three), `colors.png` (3A, 3B, 3C), `c-later.png` (what 2A becomes in v1.3).
- **The thought behind it:** the core view has the *instructions*, which the GPU runs, and the Program view has the *text*, which a person writes. With assembly they are nearly the same, with C they are not.
- **1. How the two differ:**
  - **A. By what each one is.** The core's list lies on the panel's own ground, like the trail, with the warps' marks and folding. Its button says "Edit" in words, so one sees that it can't be edited there; its title is the program's name alone. The editor lies in the dark well and has what editors have: a margin of its own ground with a line beside it, a band on the line of the cursor, and Run. The band that follows the thread goes. Stepping stays in the core view alone.
    - Pros: each looks like what it does; nothing has to be explained.
    - Cons: "Fold all" becomes an icon with a tooltip, to make room for the word "Edit".
  - **B. A, and the words "Read only"** in the core's panel.
    - Pros: can't be misunderstood.
    - Cons: it says what one can't do; no room for it in a panel 304 pixels wide.
  - **C. Another ground for the editor,** such as light paper.
    - Pros: the strongest difference.
    - Cons: the only bright part of a dark page; every color is needed a second time.
- **2. The numbers:**
  - **A. The editor numbers the lines of its text,** from 1, all of them. The core view numbers instructions, from 0, as now. The panel beside the editor joins the two: "Line 23 · instruction 13". The page says "line" only for the text and "instruction" only for the machine, also in messages: "The GPU stopped at instruction 13 (line 23)". Labels appear in the core's list too, without a number.
    - Pros: every line has a name; as in every editor, so line 23 is line 23 in VS Code too; stays right for C, where the panel says "Line 5 · instructions 4 to 9".
    - Cons: the same instruction has two numbers in two views.
  - **B. Two columns in the editor,** lines and instructions.
    - Pros: both at once.
    - Cons: two rows of numbers side by side are easily mixed up, and take room on a phone; for C the second would be ranges.
  - **C. As it is.**
    - Pros: one number in both views.
    - Cons: comments and labels can't be named; it can't work for C.
- **3. Colors inside a line:**
  - **A. Quiet, and the same in both views.** The instruction is white and bold, registers are light gray, numbers are sand (`#dcc49a`), and names are pale lilac (`#c6bcec`): labels, `c[width]`, `%index`. Comments stay green.
    - Pros: the parts can be told apart at a glance; the same program looks the same in both places (P10); no color that already means something. The new ones have a contrast of at least 6.8 on every ground.
    - Cons: less colorful than other editors.
  - **B. A color for each kind,** as in many editors: blue, light blue, orange, teal.
    - Pros: familiar.
    - Cons: on our page blue is waiting for memory, teal is running and orange is "act here". In the core view, these colors stand right beside the warps' marks.
  - **C. Only weight and brightness.**
    - Pros: calmest.
    - Cons: numbers and names hardly stand out.
- **For v1.3, with C:** a kernel is written in one language, and the editor shows that one. The core view always shows instructions, and over each group the line of C from which it was made, where the comments are now. "Edit" leads to that line. The assembler already keeps the line of each instruction; the compiler will give the same table. Nothing of this has to be built now, but 2A leaves room for it.
- **Not proposed:** a "go to line" command. Programs have 40 to 170 lines, and pressing a mistake goes to it.
- **Recommendation:** A in all three.

### U78. "Your own picture"

- **Priority:** P1 · **Status:** Decided (2027-01-02)
- **Decision:** 1B, 2A and 3A, as recommended.
- **Changed by [U80](#u80-whose-program-it-is-and-what-it-is-called) and [U81](#u81-choosing-a-program-and-choosing-a-gpu)** before any release: there is no "Your own picture" any more. Ripples, A ball and Cylinder are programs of their own, and whoever changes one gets a copy. The kernel, its arguments and its limit are as decided here.
- **As first built:**
  - The example is part of what runs, so the address names it beside the workload: `?run=own&example=ripples`.
  - The numbers in the examples were chosen so that each line is one instruction (0.125 in place of 0.1). "Ripples" has 36 instructions now and "A ball" 41, in place of the 41 and 43 below.
  - A changed program is stopped after 50 times the cycles of its original (U76). For an example that would be 63,000 cycles, too few for a Mandelbrot set, say; so it is never stopped before a million.
- **Context:** The third part of v1.1 ([C25](#c25-a-learners-own-programs-and-workloads-their-form-and-their-links), [R8](#r8-the-order-of-the-releases-after-v100-set-again)): a ready-made workload with one kernel, one thread per pixel, and a number that changes with time. The learner writes only the kernel, beginning with a short one that works.
- **What is clear already:** the picture has the laptop's 48 × 30 pixels. The kernel is called `picture`, and is given `width`, `height`, `image` and `time`. It writes one number per pixel, `0xRRGGBB`, as our kernels do. It is changed in the Program view, stays in the browser, and is stopped if it never ends, all as with the others (U76). Every other view works with it. In an address it is `?run=own`.
- **Mockups:** [experiments/own-picture](../experiments/own-picture/): `examples.png`, `program.png`, `dialog.png`, `dialog-phone.png`. The three kernels are real, and ran on the engine:

| Example | Instructions | Cycles: Tiny, Standard, Big | What one can learn from it |
|---|---|---|---|
| Colors that slide | 21 | 15,121 · 1,260 · 212 | Whole numbers only. Each color has its own lines, so changing one number changes one thing |
| Ripples | 41 | 29,161 · 2,460 · 412 | A distance, a sine, numbers with a point |
| A ball | 43 | 22,332 · 1,995 · 316 | A branch: threads of one warp go different ways |

- **1. What it begins with:**
  - **A. One example, "Colors that slide".**
    - Pros: shortest; nothing to choose.
    - Cons: from there to a shape or a wave is a long way in assembly.
  - **B. It begins with "Colors that slide", and the other two are in the list at the top,** where the other workloads have their kernels. This one has a single kernel, so the list would be of no use otherwise. Choosing an example puts its text in place of what is there, as Paste does: it can be undone, and doesn't run by itself.
    - Pros: a ladder from easy to harder; no new control; "Original" brings back the example one began with.
    - Cons: three kernels whose comments have to be in ten languages.
  - **C. An empty program,** with only what every kernel needs.
    - Pros: all one's own.
    - Cons: a black picture and a blank page.
- **2. The number for the time:**
  - **A. `time` is the picture's number:** 0, 1, 2 and so on.
    - Pros: exact; the easiest to use with whole numbers; picture 33 in a link is always the same picture.
    - Cons: for a sine it must be converted and made smaller first (two instructions more).
  - **B. `time` in seconds,** a number with a point, as in Shadertoy.
    - Pros: known to who has written shaders.
    - Cons: not true seconds, since the GPU draws as fast as the computer lets it; whole-number kernels have to convert it.
  - **C. Both.**
    - Pros: whatever fits.
    - Cons: two names for one thing.
- **3. Where it is found:**
  - **A. As the third card in "Choose a program and a GPU".** Run then opens the Program view, since writing is what one came for.
    - Pros: where the other two are; it fits, on a phone too, and v1.2 makes that dialog new anyway ([U53](#u53-the-dialog-for-what-runs-with-more-than-two-workloads)).
    - Cons: one has to open the dialog to find it.
  - **B. A, and a line in "Get started":** "Or write a program of your own", which leads there directly.
    - Pros: found by who doesn't open the dialog.
    - Cons: one more thing on a page that is to lead to the first lesson.
  - **C. In the Program view only,** as one more entry in its list.
    - Pros: beside the editor.
    - Cons: that list has the programs of what runs now; this would change what runs.
- **Not proposed now:** reading the picture before (the Game of Life does that in v1.2), more than one kernel, or data of one's own (v1.4).
- **Recommendation:** 1B, 2A, 3A.

---

### U79. A kernel in a link

- **Priority:** P1 · **Status:** Decided (2027-01-02), built
- **Decision:** 2A: both choices in Share have the program in them. (owner, 2027-01-02) The first choice below became part of [U80](#u80-whose-program-it-is-and-what-it-is-called): 1A there, a program from a link is a guest.
- **As built:**
  - `zip` holds the program's name too: `{"name": "…", "kernels": {"picture": {"asm": "…"}}}`. What it was made from is `run`, before the `#`.
  - A changed "Ripples" adds about 900 characters to a link.
  - A link may add 100,000 characters at most, and what comes out of them may have a million bytes. A program that is larger isn't put into the link, and Share says to use Copy.
  - Nothing is mended: if any part can't be read, or is of a kernel or a language that this version doesn't have, the built-in program runs, and the page says why that may be.
  - Share also says so if there are changes that haven't run yet, since they aren't in the link.
  - Signs that can't be seen, or that turn the writing around, become spaces, so that no line of a program looks like another one.
  - The page has a Content Security Policy now: it loads only from its own site, and no script that stands in a text can run, even if the page ever wrote one as HTML by mistake. `try-editor.mjs hostile` tries such links.
- **Context:** The last part of v1.1 ([C25](#c25-a-learners-own-programs-and-workloads-their-form-and-their-links), [R8](#r8-the-order-of-the-releases-after-v100-set-again)). A link names what runs, the GPU and the moment, but not a program that the learner changed. So a link to a moment runs the originals today, and a teacher can't hand out a program.
- **Decided before:** the program is in the link itself, after `#`, deflated and in URL-safe base64. No server keeps anything. The link says from the start which language a program is in.
- **What is clear already:**
  - The field is `zip`, and holds each changed program with its language: `{"picture": {"asm": "…"}}`. In v1.3 the C-like language gets another word there. A program that wasn't changed is not in it, and a link without `zip` stays as it is.
  - The whole text is in it, with its comments, since they explain it. What runs is shared; what was typed since, and not run, isn't.
  - A frozen moment of a changed program can be shared too, now that the program comes with it.
  - A program from a stranger can do nothing but calculate inside the simulated GPU. It is shown as text, is stopped if it never ends, and one that is damaged, too long or in an unknown language isn't run: the page says so and runs the original.
  - The address bar keeps such a link as long as it is true. Otherwise the page doesn't write programs into the address; Share does.
- **Measured** (`shots.mjs`), the characters that the programs add to a link:

| Programs | Characters |
|---|---|
| Colors that slide | 607 |
| Ripples; A ball | 852; 856 |
| The cube's pixels | 1,212 |
| All three of the cube | 4,003 |
| All four of the network | 4,376 |

- **Mockups:** [experiments/share-kernel](../experiments/share-kernel/): `reader.png` and `reader-phone.png` (1A), `share.png` (2A).
- **1. What becomes of the reader's own programs, when the link brings others:**
  - **A. The link's program is a guest.** It runs, and the Program view shows it with "From a link. Your own is kept." and "Back to mine". The button at the top says "(from a link)". Once the reader changes it and presses Run, it is theirs and takes the place of what they had. Who has written nothing sees no "Back to mine".
    - Pros: opening a link never costs anybody their work; one sees whose program it is.
    - Cons: one more state of the page; a line in the panel.
  - **B. It takes the place of the reader's own,** as Paste does, and can be undone.
    - Pros: simplest.
    - Cons: undo ends with the page. After a refresh, a click on a link has cost the work.
  - **C. The page asks first,** if the reader has something of their own.
    - Pros: nothing is lost by surprise.
    - Cons: a question before one has seen anything; "no" leaves a link that shows something else than its sender saw.
- **2. What Share offers after a change:**
  - **A. The same two choices as now, and the program is in both.** Each says "with your program", and under the link stands why it is long.
    - Pros: the link opens what the sender sees; nothing more to choose.
    - Cons: for a link to the original, one presses "Original" first.
  - **B. A box to tick, "With my program",** ticked at first.
    - Pros: both links are at hand.
    - Cons: one more choice; without the program, a frozen moment is another one than the sender sees.
- **Recommendation:** A in both.

### U80. Whose program it is, and what it is called

- **Priority:** P1 · **Status:** Decided (2027-01-02)
- **Decision:** (owner, 2027-01-02)
  - 1A: built in, yours, from a link. 2A: a name by itself, to be changed at any time. 3A: the bare address always opens the built-in cube.
  - **4B:** a program from a link opens frozen at its first picture, and runs when the reader presses "Full speed".
  - **Other examples:** "Colors that slide", "Ripples" and "A ball" are too much alike, all three flat. "Ripples" and "A ball" stay, and a cylinder in space takes the place of the first.
- **About the cylinder:** the one in the mockups here is flat, with a shade that looks round. The example is a new kernel, [cylinder.asm](../experiments/program-picker/cylinder.asm), which really computes in space: one ray for each pixel meets the round side, a flat end, or nothing. 82 instructions; 32,545 to 34,230 cycles on Tiny, 3,552 to 3,833 on Standard, 640 to 699 on Big. It shows what the cube shows, a body that turns, by another way: rays in place of triangles.
- **As built:**
  - A program from a link stays in the dialog, under "From a link, not kept", as long as the page is open, also while another one runs. So a press on another tile doesn't lose it.
  - "Keep it as mine" is in the Program view's panel, and in Get started under "Running now". It keeps the sender's name, with a number if the reader has one of that name.
  - The copy is made at the first change, before Run. Who goes back to the old text has no program of their own again, unless they gave it a name.
  - In the panel, Rename and Delete are a pencil and a bin with tips, not words as in the mockup: with a long name there is no room. In a narrow view the pencil is in the bar, and its dialog has Delete too.
  - Each program has an entry of its own in the browser's storage, so two tabs can't overwrite each other's.
  - The address of a program of one's own holds a random name for it (`mine=`), not the name that one gave it. In another browser it opens the built-in program, and the page says why.
  - The trail follows what a thread really read, once a kernel was changed. Before, a pixel of any changed cube was said to come from the triangle that the original would have drawn there.
- **Context:** The owner opened the page at another address and took a cube that they had changed there for a fault of the server. "(changed)" was on the button, and didn't say enough. They ask (2027-01-02): can a changed program have a name; how does one tell a changed cube of one's own from one in a link; what is a cube called that has become a cylinder, or a neural network; and how do the default programs, the examples, changed programs, programs of one's own and shared ones fit together?
- **What is wrong today:**
  - One thing has several names: the default program, an example, "Your own picture", "changed". The examples stand under "Your own picture", though they are ours.
  - There is room for one changed version of each. Whoever changes "Ripples" and then "A ball" loses the first, once the page is closed.
  - The bare address opens the changed cube, so the page seems broken to somebody who has forgotten the change.
  - "Program" means both the whole (the cube) and one of its parts (the one for the pixels).
  - **The page says what isn't so** about a program that has become something else. Tried with one for the pixels that never reads a triangle: the trail still names a triangle and three corners that the pixel was made from, and "Running now" still describes the cube.
- **What can be changed, and what can't:** the kernels can be rewritten entirely. What the CPU does is fixed until v1.4: the data, the launches, how many threads each has, and its arguments. Memory lasts from picture to picture (65,536 words), so the cube's pixel kernel could even train a small network. It would still be launched after 8 threads for corners and 12 for triangles. So where a program comes from goes on being worth saying, whatever it has become.
- **Mockups:** [experiments/program-names](../experiments/program-names/): `dialog.png`, `dialog-phone.png`, `yours.png`, `link.png`. The cylinder in them is the cube with its pixel kernel rewritten, and it runs.
- **1. Which kinds of programs there are:**
  - **A. Three, by whose they are: built in, yours, from a link.**
    - **Built in:** Turning cube, Neural network, Colors that slide, Ripples, A ball. They never change. The cube is the one that the page begins with, and is no other kind for that. "Your own picture" goes away as a name.
    - **Yours:** at the first change to any other program, the page makes a copy, and that is what one changes. Nothing else is ever overwritten. One can have several; each has a name, and can be renamed and deleted. There are no versions.
    - **From a link:** somebody else's. It is shown and run, and not kept. "Keep it as mine", or a change to it, makes it one of yours.
    - How much was changed makes no difference: a number or everything. No line can be drawn there, so the page draws none, and nobody has to be kept from deleting everything. An empty program is a mistake that can't be run.
    - Each says what it was made from: "Yours, made from Turning cube".
    - Pros: one rule; no work is lost by choosing something else or by opening a link; each name says what one sees.
    - Cons: a list to look after; the dialog gets longer.
  - **B. One changed version of each built-in program,** as today, with a name.
    - Pros: less to build, and no list.
    - Cons: a second idea takes the place of the first, and a link's program that of one's own; the rules for that are what makes it hard to follow.
- **2. How it gets its name:**
  - **A. By itself, "Ripples 2",** and one can rename it at any time.
    - Pros: nothing stands between a change and its picture.
    - Cons: some will stay "Ripples 2".
  - **B. The page asks, at the first Run.**
    - Pros: each has a name that means something.
    - Cons: a question at the very moment when one wants to see the picture, and before one knows what it will become.
- **3. What the bare address opens:**
  - **A. Always the built-in cube.** One's own are in the dialog. While one of them runs, the address says so, and a refresh keeps it.
    - Pros: the page never looks broken because of something from last week; this is what [U51](#u51-what-the-browser-keeps) says of everything else.
    - Cons: one more press to go on with one's own.
  - **B. What ran last,** as today.
- **4. Pictures that flash.** Nobody has checked a learner's program, or a stranger's. At 20 pictures a second it can flash the screen 10 times a second, and more than 3 can be dangerous for people with photosensitive epilepsy ([U46](#u46-lanes-that-flash-while-the-gpu-plays) keeps our own below that).
  - **A. The page measures it.** When a program that isn't built in flashes more than 3 times a second, the page freezes it and says why. One can still go through its pictures.
    - Pros: programs that don't flash aren't touched.
    - Cons: something to build and to try; some flashes come before they are noticed.
  - **B. A program from a link doesn't run by itself:** it opens frozen at its first picture, and runs when one presses "Full speed".
    - Pros: simple; one can read before one runs.
    - Cons: each link needs a press, also the harmless ones; it doesn't protect from what comes after.
- **What follows from 1A, if it is chosen:**
  - **Names:** "Cylinder (yours) on the Standard GPU", "Cylinder (from a link) on the Standard GPU". The page writes what is in brackets, so a link can't pass its program off as built in, whatever name it gives.
  - **Words:** a program is what one chooses. Its parts are kernels, as in CUDA, and as v1.3 will call them.
  - "Running now", the trail and the comparison of cycles say only what is true of the program that runs. The trail names a triangle only if the thread really read it.
  - A link says the name, what it was made from, and the kernels. It doesn't say who sent it.
  - Choosing an example in the Program view no longer takes the place of one's text (U78, 1B), since the text stays in a program of its own.
- **Can a shared program do harm?** Not outside the simulator:
  - It is never run as JavaScript. The assembler turns it into numbers, and a simulated machine with 32 registers and 65,536 words of memory carries them out, in a Worker. No instruction reaches a file, the network, the page or the browser's storage.
  - One that never ends is stopped.
  - The danger of such links in general is text that the page takes for HTML. Tried (2027-01-02) with a program whose comments and labels, and whose mistakes, hold scripts and images with scripts: in all five views and in Share, nothing ran and nothing was loaded.
  - To be added with the links: the same attempts as a test that stays, with the program's name too; limits for the size of a link and for what it unpacks to; and a rule in the page (a Content Security Policy) by which the browser itself refuses scripts and addresses that aren't ours, if we ever overlook something.
  - What remains: words. A comment or a name can say anything, as in an e-mail. It is never a link that can be pressed.
- **Recommendation:** A in all four.

### U81. Choosing a program, and choosing a GPU

- **Priority:** P1 · **Status:** Decided (2027-01-02)
- **Decision:** 1A and 2A: two dialogs with a button each, and a picture for every program, one's own too. (owner, 2027-01-02)
  - Each built-in program names the picture that stands for it: the first one isn't always the best.
  - One's own shows the last picture that it drew, or a plain icon if it hasn't drawn any.
  - The owner would also accept a plain list for one's own, if pictures don't suit them. That is the way out for v1.4, where a program may only compute.
- **As built:** The pictures aren't files. The GPU draws them in the page, one after the other, when the dialog opens for the first time; until then there is an icon. A press on a tile runs it at once, so the dialog has no Run and no Cancel.
- **Replaces:** It takes the place of [U53](#u53-the-dialog-for-what-runs-with-more-than-two-workloads), which was meant for v1.2.
- **Context:** The owner (2027-01-02): "Choose a program and a GPU" is too complex. There will be more examples, and more than two or three programs of one's own ([U80](#u80-whose-program-it-is-and-what-it-is-called)). Should it be split? Should only the cube and the network be cards, and the rest be in lists?
- **What is wrong with it:**
  - It asks two questions that have nothing to do with each other. Who wants another GPU scrolls past the programs, and the other way round.
  - The more programs there are, the further down the GPU is. With two programs it already scrolls on a laptop.
  - Names and words have to tell apart what one would know by its picture at once.
  - A program needs two presses, a card and Run, though there is nothing else to set.
- **Mockups:** [experiments/program-picker](../experiments/program-picker/): `pictures.png`, `pictures-many.png`, `pictures-phone.png` (2A), `lists.png` (2B), `gpu.png`, `gpu-phone.png` (1A). Every small picture is what the engine draws.
- **1. One dialog or two:**
  - **A. Two, with a button each in the top bar:** "Turning cube" and "Standard GPU".
    - Pros: each asks one thing; the bar says both, and a press on one changes that one. The dialog for the GPU no longer scrolls on a laptop.
    - Cons: two buttons need more room. On a phone they say "Turning cube" and "Standard"; a long name is cut off with "…".
  - **B. One, with two tabs.**
    - Pros: one button, as now.
    - Cons: one more press to the second tab, and one doesn't see that it is there.
- **2. How the programs are shown:**
  - **A. A picture for each,** with its name, in two groups: "Built in" and "Yours". On a phone they are rows, with the picture at the left. A press runs the program at once, without Run.
    - Pros: "Ripples 2" and "Ripples 3" are told apart without opening them; everything is in sight; it works the same for five programs and for thirty, which scroll; one press.
    - Cons: a picture of each of one's own has to be kept (1,440 pixels).
  - **B. Two cards, and two lists,** "Other examples" and "Yours".
    - Pros: as small with a hundred programs as with five.
    - Cons: what is in a list isn't seen, and the examples are there to be discovered; a list has names only; two cards and two lists beside each other each show something, and it isn't clear which of them will run.
- **What follows from A in both:**
  - The one that runs has a yellow edge. One's own come with the last changed first.
  - A program from a link isn't among them until it is kept, except while it runs: then it stands first, under "From a link".
  - Renaming and deleting stay in the Program view, where one sees what one deletes.
  - For the GPU, "Run" and "Cancel" stay, since one may change several things before it runs. The three GPUs are in one row, with their numbers under each other.
  - In the Program view, the list at the top has only the kernels of the cube and of the network. With one kernel there is no list, since there is one place to choose a program.
  - v1.2 brings two more programs, and needs no new dialog for them.
- **Recommendation:** A in both.

### U82. A color that is made too bright

- **Priority:** P2 · **Status:** Decided (2027-01-02), built
- **Context:** The owner made the red of the cylinder's ends twice as strong, which is probably the first change that many will try. The ends then changed between orange and green as they turned: red grew above 255 and lost its highest bit to the part of the number beside it. It looked like a mistake in the lighting.
- **Options:** A: a remark in the kernel that says what the largest number is. B: every kernel that makes a color cuts it off at 255, as a real GPU's hardware does for a graphics shader, and as a compute kernel has to do for itself. In the examples only, or also in the cube and the network, whose pictures then take longer, so that a link to a moment from v1.0.0 shows another one.
- **Decision:** B, in all of them: there are few users yet, and so few links. (owner, 2027-01-02)
- **As built:**
  - Three or four lines in Ripples, A ball, the cube's `triangle` and the network's `mlp_color`. The pictures are the same.
  - The cube takes 10 cycles more on the Standard GPU, 16,595 instead of 16,585 for its first picture, all of them before the pixels' stage.
  - Cylinder has a new part that makes the color for both kinds of surface, and each has its red, green and blue as numbers from 0.0 to 1.0. It has 93 instructions instead of 82.
  - A number above 1.0 still changes the hue with the brightness, since one color stops growing before the others. On a real GPU it is the same.
  - A test makes a color too bright in each of these kernels.

## Carried over from project direction §13

### D1. Engine language

- **Priority:** P0 · **Status:** Decided
- **Context:** The direction doc framed it as Rust → WASM or TypeScript; there are more candidates. The hard requirement (D6): a static site on GitHub Pages.
- **Options:**
  - **A. Plain JavaScript** (ES modules, JSDoc types checked by `tsc`, no build step), as in the series.
    - Pros: nothing to build or deploy; same code in the browser, Worker, tests and CLI; easy debugging in browser devtools; modern JITs handle typed-array loops well.
    - Cons: perhaps 2–5× slower than WebAssembly for the hot loop.
  - **B. TypeScript, compiled** (`tsc` or esbuild; built in CI).
    - Pros: type syntax in the code.
    - Cons: a build step for little gain over JSDoc with `checkJs`.
  - **C. Rust → WebAssembly** (`wasm-bindgen`), with a JavaScript UI.
    - Pros: speed and memory control; a native command-line build for free.
    - Cons: a toolchain and CI build; the `.wasm` must be built or committed; every trace query crosses the JavaScript–WebAssembly boundary; harder to debug and to contribute to.
  - **D. C or C++ → WebAssembly** (Emscripten).
    - Pros: speed.
    - Cons: C's drawbacks, plus a heavier toolchain and weaker safety.
  - **E. Zig → WebAssembly.**
    - Pros: small, fast output; a simple toolchain.
    - Cons: a niche language; few contributors.
  - **F. AssemblyScript** (TypeScript-like syntax compiled to WebAssembly).
    - Pros: familiar syntax; WebAssembly speed.
    - Cons: a small, slowing ecosystem; its own quirks.
  - **G. Simulating on WebGPU compute shaders.**
    - Pros: massive parallel speed.
    - Cons: cycle-level, event-recording, deterministic simulation is a poor fit for GPU compute; hard to debug; not available everywhere.
- **Recommendation:** A. Keep the engine's state in typed arrays behind a small interface, so that the hot loop could move to WebAssembly (option C) later if the D15 spike misses its targets.
- **Decision:** A, with the engine's state in typed arrays behind a small interface, so that the hot loop can move to WebAssembly if D15 calls for it. (owner, 2026-12-12)

### D2. Kernel language for learners

- **Priority:** P1 · **Status:** Decided
- **Decision:** Settled with E20: assembly in v1.0, a small C-like language in v1.x. (owner, 2026-12-12) It is a subset of CUDA C, in v1.3 ([E22](#e22-the-c-like-language-a-subset-of-a-real-one)).

### D3. Instruction encoding

- **Priority:** P0 · **Status:** Decided
- **Context:** The direction doc proposed a two-word `EXT` instruction to fit new operations into tiny-gpu's full 4-bit opcode space. Without compatibility (B6), the format is free.
- **Options:**
  - **A. tiny-gpu's 16-bit format plus a two-word `EXT`** (the direction doc).
    - Pros: compatible (no longer a goal).
    - Cons: 8-bit immediates and branch targets; 16 opcodes; variable length.
  - **B. A fresh 16-bit format.**
    - Pros: compact; a short hex string per instruction.
    - Cons: still too small for int and float operations, 16-bit immediates and 32 registers.
  - **C. Fixed 32-bit instructions.** Sketch: R-type `op(6) rd(5) rs(5) rt(5) ru(5) fn(6)` (`ru` for `SEL` and multiply-add); I-type `op(6) rd(5) rs(5) imm(16)`; branch `op(6) rs(5) –(5) target(16)`.
    - Pros: one fetch per instruction; 16-bit immediates; up to 64 opcodes plus function codes; few, regular formats for the decode panel to draw; close to real ISAs.
    - Cons: 8 hex digits per instruction in the binary view.
  - **D. Variable length (16 or 32 bits).**
    - Pros: compact common instructions.
    - Cons: fetch and PC logic get harder to explain and to draw.
- **Registers:** 32 per thread (5-bit fields), with the assembler reporting how many a kernel uses. The views show only the used ones, and a later lesson can link register count to how many warps fit on a core (occupancy). Special registers (thread index, block index, block size, lane, warp, core, clock) are read with a `MOV`-style instruction and have neutral names.
- **Recommendation:** C, with 32 registers.
- **Decision:** C, with 32 registers. (owner, 2026-12-12)

### D4. Warp width and default machine size

- **Priority:** P1 · **Status:** Decided
- **Options:**
  - **A. Tiny, fixed** (2 cores × 4 lanes, one warp per core).
    - Pros: every register fits on screen.
    - Cons: no latency hiding; workloads are slow to simulate and to watch.
  - **B. Standard, fixed** (4 cores × 8 lanes, up to 4 warps per core).
    - Pros: big enough for every lesson, small enough to show lane by lane.
    - Cons: no "what if it were bigger?" experiments.
  - **C. Realistic** (warps of 32 lanes).
    - Pros: matches NVIDIA's warp width.
    - Cons: too much to show per lane.
  - **D. Presets plus knobs:** Tiny (2 × 4, 1 warp), Standard (4 × 8, 4 warps per core, the default), Big (8 cores × 32 lanes, for fast showcase runs and "real warps are 32 wide"); the knobs (cores, lanes, warps per core, memory channels, memory latency, scheduler) are shown and changeable where a lesson allows.
    - Pros: lessons can set exactly the machine they need; the before/after comparisons the direction doc wanted from "classic mode" come from presets.
    - Cons: more configurations to test (the test suite runs the workloads on each preset).
- **Proposed memory defaults:** 4 channels, a latency of about 24 cycles, round-robin arbitration; tuned once the timeline makes it visible.
- **Recommendation:** D.
- **Decision:** D. (owner, 2026-12-12)

### D5. Lesson-series branding

- **Priority:** P2 · **Status:** Decided
- **Decision:** Out of scope (owner, 2026-12-09).

### D6. Hosting

- **Priority:** P2 · **Status:** Decided
- **Decision:** **GitHub Pages first** (owner, 2026-12-09). Baseline: whatever the tech stack, the result must be a static site that GitHub Pages can serve, either with no build step (the series' convention, plain JavaScript) or with a build in CI. A build step is acceptable if plain JavaScript can't meet the needs (see D1).

---

## Doc fixes

### X1. Fix §5.4 "for > 11×11" threshold

- **Priority:** P1 · **Status:** Decided
- **Context:** An 11×11 board needs 2 × 121 + 18 = 260 bytes, which doesn't fit in 256.
- **Decision:** Fixed (§5.4 now reads "for > 10×10"). At the owner's option (2026-12-09), `project_direction.md` is **frozen** as the research baseline: a banner says so, it is no longer kept in sync, and later documents win where they differ.

### X2. Game of Life board-edge handling

- **Priority:** P2 (Life is planned for v1.x, A3) · **Status:** Decided
- **Context:** A finite Life board must decide what lies beyond its edges. The 256-byte limit that made this hard is gone with C8.
- **The standard approaches:**
  - **A. Dead border:** cells outside the board are always dead.
    - Pros: the most intuitive; what most textbook exercises use.
    - Cons: edge threads need bounds checks (branches or `SEL`s); patterns die or freeze at the edges.
  - **B. Wrap-around (torus):** the left edge joins the right, the top joins the bottom, as in many classic Life programs and Golly's bounded grids.
    - Pros: no edges at all; gliders fly forever. With a power-of-two width, wrapping is a bitwise AND (`(x + dx) & (W − 1)`): no branches, no division.
    - Cons: board sizes limited to powers of two (16, 32, 64), which suits our framebuffers anyway.
  - **C. Halo (ghost) cells:** the board is stored with a one-cell border kept dead (or copied from the opposite edge for a torus), so every thread reads its 8 neighbors without checks.
    - Pros: the standard technique in GPU stencil codes; a good honesty callout.
    - Cons: extra memory and indexing; the border must be maintained.
- **Recommendation:** B, with a callout introducing C as the standard GPU technique.
- **Decision:** B, with a callout introducing C as the standard GPU technique. (owner, 2026-12-12)
