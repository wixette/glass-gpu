# Glass GPU: Open Questions

This is the tracker for the questions we must settle before (and during) Phase 0 planning and design. It complements [project_direction.md](project_direction.md); §13 of that doc ("Open decisions") is folded in here as items D1–D6, so this file is the single place to track decision status.

| | |
|---|---|
| **Started** | 2026-12-09 |
| **Branch** | `dev-v0.0.1` |

## How to use this doc

- Each question has a stable ID (e.g. `C9`). Reference it in commits, PRs and issues.
- Update the **Status** in both the summary table and the detail entry when it changes.
- When a question is decided, fill in **Decision** with the outcome, the date and a link to the PR, issue or design doc that records it. Don't delete decided items; they are the project's decision log.
- New questions get the next free ID in their section.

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
| **P0** | Blocks Phase 0 planning; settle first |
| **P1** | Must be settled within Phase 0 (before the spec is published) |
| **P2** | Can wait until the phase that needs it |

---

## Summary

| ID | Question | Area | Priority | Status |
|---|---|---|---|---|
| A1 | Who builds this, and on what timeline? | Scope | P0 | Decided |
| A2 | Which audience comes first? Is there a pilot partner? | Scope | P0 | Decided |
| A3 | Is classic-mode Game of Life the right first demo? | Scope | P0 | Discussing |
| A4 | What does success look like at 6 and 12 months? | Scope | P0 | Decided |
| B5 | Fallback if tiny-gpu-compiler collaboration doesn't happen | Dependencies | P0 | Discussing |
| B6 | What exactly does "bit-compatible with tiny-gpu" mean? | Dependencies | P1 | Open |
| C7 | Loading 16-bit constants in wide-data mode | Machine | P1 | Open |
| C8 | Program-memory size and branch-target range | Machine | P1 | Open |
| C9 | Divergence mechanics: explicit vs assembler-derived reconvergence | Machine | P1 | Open |
| C10 | Block vs warp vs core lanes; barriers under divergence | Machine | P1 | Open |
| C11 | Signedness of compare, branch, divide, CONST, shifts | Machine | P1 | Open |
| C12 | The host program model | Machine | P1 | Open |
| C13 | Data races and fast/cycle equivalence | Machine | P1 | Open |
| C14 | Fixed-point numerics validation (MLP training, N-body) | Machine | P1 | Open |
| D15 | Does fast mode report cycle counts? Engine performance target | Engine | P1 | Open |
| D16 | Trace storage: record everything vs snapshot and replay | Engine | P1 | Open |
| D17 | Depth of click-to-trace provenance | Engine | P1 | Open |
| D18 | Independent reference implementation | Engine | P2 | Open |
| E19 | Lesson authoring format | Lessons | P1 | Open |
| E20 | Who writes the workload kernels, and in what language? | Lessons | P1 | Open |
| E21 | Teaching purpose of the real-GPU panel | Lessons | P2 | Open |
| F22 | Content license, DCO/CLA, code of conduct | Operations | P1 | Decided |
| F23 | Research ethics approval for classroom evaluation | Operations | P2 | Decided |
| F24 | Repo layout and spec format | Operations | P1 | Open |
| D1 | Engine language: Rust → WASM or TypeScript | Direction §13 | P0 | Open |
| D2 | Kernel language for learners | Direction §13 | P1 | Open |
| D3 | EXT encoding | Direction §13 | P1 | Open |
| D4 | Warp width and default machine size (extended mode) | Direction §13 | P1 | Open |
| D5 | Lesson-series branding | Direction §13 | P2 | Decided |
| D6 | Hosting: GitHub Pages or custom domain | Direction §13 | P2 | Decided |
| X1 | Fix §5.4 "for > 11×11" threshold | Doc fixes | P1 | Decided |
| X2 | Specify Game of Life board-edge handling | Doc fixes | P1 | Open |

**Suggested order:** settle A1–A4 first; send the outreach for B5 this week; then hold one working session on C7–C14 with the C14 numerics prototype running in parallel. D1 mostly follows from A1, D15 and D16.

---

## A. Scope and people

### A1. Who builds this, and on what timeline?

- **Priority:** P0 · **Status:** Decided
- **Context:** The roadmap (§11) has phases but no dates or headcount. "One person on weekends" vs "a small team" changes the engine-language choice (D1), how big the MVP can be, and whether Phase 1's scope (three views, click-to-trace, time travel) is realistic.
- **To decide:** contributors and their time commitment; target dates for Phase 0 and Phase 1 exits.
- **Decision:** The owner (GitHub user `wixette`) builds it with an AI coding agent (Claude Code). Glass GPU joins the owner's series of simulators that trace how today's computers and AI came about (`8800-simulator`, `leibniz-stepped-reckoner`, `agt30-simulator`). Unlike the others, it simulates a core technology of computer science, not a specific real machine or chip. Timeline: 2–3 days for requirements, tech and UI design; 1–2 weeks to the MVP, which is the first public release, **v1.0.0**; then 1–2 weeks to a mature educational app. Pre-releases are `v0.x.y`, each developed on a `dev-v0.x.y` branch. (owner, 2026-12-09)

### A2. Which audience comes first? Is there a pilot partner?

- **Priority:** P0 · **Status:** Decided
- **Context:** Secondary-school students and undergraduate CS/EE students need different lessons; one reads assembly and the other mostly won't. Phase 1's exit criterion ("a teacher can run a 20-minute lesson") needs a specific teacher and class in mind.
- **To decide:** primary persona for Phase 1; whether a pilot partner exists or finding one is a Phase 0 task.
- **Decision:** **P0:** students in the last 1–2 years of high school at schools with a strong STEM or computing program (the `8800-simulator` is used by such a school, which asked for an assembler and disassembler), and undergraduates in their first 1–2 years who are learning computer architecture. **P1:** general-audience readers interested in how AI works and how it came to be. No pilot partner for now. (owner, 2026-12-09)

### A3. Is classic-mode Game of Life the right first demo?

- **Priority:** P0 · **Status:** Discussing
- **Context:** Classic-first is the right engineering order, but pillar 1 is workload-first, and a 10×10 Life board is the least striking item in the suite. If the MVP is a public launch rather than a pilot tool, Mandelbrot in wide mode may be the better opener.
- **To decide:** whether the MVP is a pilot tool or a public launch, and which workload leads.
- **Decision:** **Partly decided (owner, 2026-12-09):** the MVP is the minimal *public launch*, not a pilot tool, and includes at least one 3D-graphics example and one AI example. The shaded cube leads, since it is the most visible and attractive and closest to the GPU's original job. **Still open:** the full order of the workloads and lessons (proposal below).

### A4. What does success look like at 6 and 12 months?

- **Priority:** P0 · **Status:** Decided
- **Context:** Classroom adoption, community growth, a SIGCSE/ITiCSE paper and upstream collaboration each push priorities differently.
- **To decide:** one or two primary success measures.
- **Decision:** Out of scope for this repo (owner, 2026-12-09). Marketing and long-term objectives are handled elsewhere; the project focuses on product and tech: a unique, valuable GPU visualizer.

---

## B. External dependencies

### B5. Fallback if tiny-gpu-compiler collaboration doesn't happen

- **Priority:** P0 · **Status:** Discussing
- **Context:** EXT encodings (D3), shared-memory semantics and the kernel-language plan (D2, E20) all depend on that collaboration.
- **To decide:** send outreach to the tiny-gpu and tiny-gpu-compiler maintainers now; set a fallback date after which we proceed independently while staying binary-compatible where possible.
- **Decision:** **Owner's preference (2026-12-09):** if the core features are easy to build from scratch, depend on neither tiny-gpu nor tiny-gpu-compiler, and don't reach out to similar projects (fewer dependencies, fewer conversations with possible future competitors). **Still open:** confirm that building from scratch is easy (assessment below).

### B6. What exactly does "bit-compatible with tiny-gpu" mean?

- **Priority:** P1 · **Status:** Open
- **Context:** Binary-compatible only, or cycle-exact too? When the README and the RTL disagree, which is the reference? Under the clean-room rule (§10), may we run their RTL simulation as a black-box oracle for differential testing?
- **To decide:** the compatibility level; the source of truth; whether black-box RTL testing is allowed.
- **Decision:** —

---

## C. Machine specification

### C7. Loading 16-bit constants in wide-data mode

- **Priority:** P1 · **Status:** Open
- **Context:** `CONST` has an 8-bit immediate. In wide-data mode even Q8.8 `1.0` (`0x0100`) can't be loaded in one instruction.
- **Options:** `CONST` + `SHL` + `OR` sequence; a `CONSTHI` EXT function; a two-word `CONST`.
- **Decision:** —

### C8. Program-memory size and branch-target range

- **Priority:** P1 · **Status:** Open
- **Context:** `BRnzp` targets are 8 bits, which caps programs at 256 instructions. MLP backprop or tiled N-body may not fit.
- **To decide:** whether wide addressing also covers program memory and branch targets, and how branches encode wider targets.
- **Decision:** —

### C9. Divergence mechanics

- **Priority:** P1 · **Status:** Open
- **Context:** §6.2 names "active mask + reconvergence stack" but defines no instructions. Explicit reconvergence needs an opcode (only `1101` or an EXT function is free); assembler-derived reconvergence (immediate post-dominator) needs control-flow analysis in the front end. Either choice shapes the ISA, the assembler and the lessons.
- **Options:** explicit `SYNC`/`JOIN`-style instruction; assembler-computed reconvergence points stored as metadata; hybrid.
- **Decision:** —

### C10. Block vs warp vs core lanes; barriers under divergence

- **Priority:** P1 · **Status:** Open
- **Context:** In classic mode a block runs in lockstep on one core, so block = warp. With the Warps extension, the active mask must become per-warp, and barrier semantics under divergence must be defined. D4 depends on this model.
- **To decide:** the execution hierarchy and terminology; barrier semantics.
- **Decision:** —

### C11. Signedness

- **Priority:** P1 · **Status:** Open
- **Context:** tiny-gpu treats data as unsigned 8-bit; wide mode uses signed fixed point.
- **To decide:** behavior of `CMP`/`BRnzp`, `DIV` and `CONST` sign-extension in each mode; whether a logical `SHR` is needed alongside the arithmetic one; whether a fixed-point divide is needed.
- **Decision:** —

### C12. The host program model

- **Priority:** P1 · **Status:** Open
- **Context:** Nothing defines who fills memory (sin/cos and rsqrt lookup tables, datasets), launches the cube's three kernels per frame, or drives the MLP training loop.
- **Options:** JavaScript host API; a small host script language; a fixed per-workload driver.
- **Also decide:** whether host time and transfers appear on the timeline.
- **Decision:** —

### C13. Data races and fast/cycle equivalence

- **Priority:** P1 · **Status:** Open
- **Context:** Bit-identical fast and cycle outputs (§6.6) only hold if kernels have no cross-block races.
- **Options:** declare races undefined; detect and report them; prevent them by construction.
- **Decision:** —

### C14. Fixed-point numerics validation

- **Priority:** P1 · **Status:** Open
- **Context:** Before locking the ISA, prototype in numpy: does a 2-8-8-2 MLP actually train in Q8.8 without gradients underflowing? Does N-body stay stable in Q4.12 with a ±8 range? Cheap to check, and the result may change §6.4.
- **To decide:** run the prototype; adjust formats or `FRAC` choices if needed.
- **Decision:** —

---

## D. Engine and trace

### D15. Does fast mode report cycle counts? Engine performance target

- **Priority:** P1 · **Status:** Open
- **Context:** The experiments (batch 1 vs 64, tiling on/off) are about comparing cycles. If fast mode can't produce them, every experiment needs cycle mode at full size.
- **To decide:** fast-mode cycle reporting (exact, estimated or none); a concrete target such as "cycle mode ≥ N million cycles/s in the browser."
- **Decision:** —

### D16. Trace storage

- **Priority:** P1 · **Status:** Open
- **Context:** One 32×32 frame is roughly 10⁵ cycles and possibly millions of events. This matters more for D1 than raw speed does.
- **Options:** record everything; snapshots plus re-simulation on demand; record only for a selected window.
- **Decision:** —

### D17. Depth of click-to-trace provenance

- **Priority:** P1 · **Status:** Open
- **Context:** Clicking a cube pixel could stop at the raster thread that wrote it, or follow the data back through the triangle and vertex kernels. The first is "last writer" tracking; the second is full data-lineage tracking through memory and is far more work.
- **To decide:** provenance depth for Phase 1 and for Phase 3.
- **Decision:** —

### D18. Independent reference implementation

- **Priority:** P2 · **Status:** Open
- **Context:** §8 mentions differential tests against a reference interpreter.
- **To decide:** whether it is a second, independent implementation (e.g. Python), its scope (functional only?) and who maintains it.
- **Decision:** —

---

## E. Lessons and content

### E19. Lesson authoring format

- **Priority:** P1 · **Status:** Open
- **Context:** A lesson needs steps, which panels to show, prediction prompts and expected results, and must be written in both English and Chinese from day one. This format is the main design artifact for pillar 4.
- **Options:** declarative (e.g. MDX plus a step schema); code; hybrid.
- **Decision:** —

### E20. Who writes the workload kernels, and in what language?

- **Priority:** P1 · **Status:** Open
- **Context:** Hand-written assembly for MLP backprop is a lot of work. This raises the priority of D2 and ties it to B5.
- **Decision:** —

### E21. Teaching purpose of the real-GPU panel

- **Priority:** P2 (Phase 5) · **Status:** Open
- **Context:** A WGSL f32 version won't match 16-bit fixed-point output, and its timing isn't comparable either.
- **To decide:** what learners should take away from it, or whether to drop it.
- **Decision:** —

---

## F. Project operations

### F22. Content license, DCO/CLA, code of conduct

- **Priority:** P1 · **Status:** Decided
- **Context:** Code is planned as Apache-2.0. Lessons and teacher guides may suit CC BY 4.0 better.
- **To decide:** content license; DCO vs CLA; code of conduct.
- **Decision:** Follow the series' conventions, as in `leibniz-stepped-reckoner` and `agt30-simulator` (owner, 2026-12-09): **Apache-2.0** for code (JavaScript, build configuration, HTML, CSS); **CC BY-SA 4.0** for content (docs, lessons, research notes, images); the [REUSE](https://reuse.software) specification with a `REUSE.toml` and `LICENSES/`, checked by `reuse lint` in CI; copyright as "2026 glass-gpu contributors". Like the rest of the series: no CLA, DCO or code of conduct for now.

### F23. Research ethics approval for classroom evaluation

- **Priority:** P2 (start before Phase 4) · **Status:** Decided
- **Context:** A pre/post quiz with minors, published at SIGCSE, usually needs ethics approval through the pilot institution's review board. That can take months.
- **Decision:** Out of scope (owner, 2026-12-09). Focus on product and tech only.

### F24. Repo layout and spec format

- **Priority:** P1 · **Status:** Open
- **Context:** Should the ISA be a machine-readable table that generates the assembler, docs and tests? Where do conformance kernels live, and in what format?
- **Decision:** —

---

## Carried over from project direction §13

### D1. Engine language: Rust → WASM or TypeScript

- **Priority:** P0 · **Status:** Open
- **Context:** Mostly follows from A1 (team), D15 (performance target) and D16 (trace storage).
- **Decision:** —

### D2. Kernel language for learners

- **Priority:** P1 · **Status:** Open
- **Context:** Assembly only at first, or a small C-like language (own, or via tiny-gpu-compiler) from Phase 2. Related: B5, E20.
- **Decision:** —

### D3. EXT encoding

- **Priority:** P1 · **Status:** Open
- **Context:** Confirm the two-word `EXT` scheme (§6.3) and agree encodings with tiny-gpu-compiler if collaborating. Related: B5, C7, C9.
- **Decision:** —

### D4. Warp width and default machine size (extended mode)

- **Priority:** P1 · **Status:** Open
- **Context:** e.g. 4 cores × 8 lanes. Depends on C10.
- **Decision:** —

### D5. Lesson-series branding

- **Priority:** P2 · **Status:** Decided
- **Context:** Whether the lesson pack gets its own name, separate from the simulator.
- **Decision:** Out of scope (owner, 2026-12-09).

### D6. Hosting

- **Priority:** P2 · **Status:** Decided
- **Context:** GitHub Pages or a custom domain. Tied to the name check in §10.
- **Decision:** **GitHub Pages first** (owner, 2026-12-09). Baseline: whatever the tech stack, the result must be a static site that GitHub Pages can serve, either with no build step (the series' convention, plain JavaScript) or with a build in CI. A build step is acceptable if plain JavaScript can't meet the needs (see D1).

---

## Doc fixes

### X1. Fix §5.4 "for > 11×11" threshold

- **Priority:** P1 · **Status:** Decided
- **Context:** An 11×11 board needs 2 × 121 + 18 = 260 bytes, which doesn't fit in 256. The threshold should read "> 10×10".
- **Decision:** Fixed (§5.4 now reads "for > 10×10"). At the owner's option (2026-12-09), `project_direction.md` is **frozen** as the research baseline: a banner says so, it is no longer kept in sync, and later documents win where they differ.

### X2. Specify Game of Life board-edge handling

- **Priority:** P1 · **Status:** Open
- **Context:** The 10×10 classic kernel is branch-free, but board edges still need handling: padded buffers (12×12) don't fit in 256 bytes, and toroidal wrap-around costs `DIV`/`MUL`. §5.3 should state the choice.
- **Decision:** —
