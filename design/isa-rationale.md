# Why the instruction set is the way it is

The discussion behind question C16 in [open_questions.md](open_questions.md): what makes a good instruction set for an educational GPU, what tiny-gpu did, what production GPUs do, and which of them to take as our reference. **Status: accepted by the owner, 2026-12-12** (section 7). The ISA itself is specified separately.

Only design patterns are compared here, from published documents. No encoding, text or code is taken from any of them. Apple publishes no ISA documentation, so everything about Apple's GPUs comes from reverse engineering, whose authors say it is likely to contain mistakes.

## 1. What tiny-gpu's principles were

tiny-gpu's README states these:

- **Show the general principles**, not the details of graphics hardware.
- **Cut most of the complexity** of a production card, and keep the elements all modern accelerators share.
- **Just enough instructions** for its two example kernels, matrix addition and matrix multiplication.
- **Simplicity and understandability** decide the control flow (six steps, one instruction at a time).

Its instruction set shows three more, which the README doesn't name:

- **A kernel is written for one thread.** The parallelism isn't in the instructions. Three read-only registers tell each thread who it is.
- **Load/store.** Only `LDR` and `STR` touch memory; arithmetic works on registers.
- **One small, regular format:** 16 bits, 4-bit fields.

**Should we follow them?** Mostly. The three design patterns and the first two goals are right for us. Two things are not:

- *Just enough for two kernels* is too little. The same rule applied to our workloads gives a larger set: the cube and the MLP need floats, special functions, a select and kernel arguments. tiny-gpu itself lists divergence, barriers, shared memory and warp scheduling as left out, and those are the subjects of our lessons.
- *A separate flags register* (`CMP`, then `BRnzp`) is hidden state. C11 already replaced it.

## 2. What production GPUs share

The vendors agree on far more than they differ. A 2026 preprint that compares NVIDIA, AMD, Intel and Apple [1] lists ten elements found in all four. In our terms:

| Shared by all | In Glass GPU |
|---|---|
| Threads run in lockstep groups | Warps (C10) |
| Some threads of a group can be switched off | Active threads (C9) |
| Registers per thread are traded against resident groups | Register count per kernel (D3) |
| Fast memory shared by a block, managed by the program | Shared memory (C8) |
| All state of waiting groups stays on the chip, so switching is free | Warp scheduling (C15) |
| A hierarchy of memories | Registers, shared, global; no caches in v1 |
| Barriers within a block | `BAR` (C10) |
| Registers that tell a thread who it is | Special registers (D3) |
| Memory operations that finish later | Channels and latency (C15) |
| Atomic operations | Later (C13) |

The vendor documents show three more in common: multiply-add as a single instruction, approximate special functions in hardware, and 16-bit floats inside 32-bit registers.

So whichever vendor we refer to, the base is the same.

## 3. Where they differ

| | NVIDIA [2, 3, 4] | AMD, RDNA 3 [5] | Apple, G13 (M1) [6] |
|---|---|---|---|
| **What an instruction works on** | One thread's registers. Since Turing, a second set of instructions for values the whole warp shares | Two kinds, always explicit: scalar (one value per wave) and vector (one per thread) | One thread's registers, plus read-only uniform registers |
| **Divergence** | A PC per thread since Volta; the compiler marks where threads rejoin (`BSSY`, `BSYNC`) | One PC per wave and an execution mask that the program writes | One PC per group and a mask stack, driven by `if`, `else`, `while` and `pop` instructions |
| **Result of a compare** | Predicate registers, which can guard almost any instruction; some compares write an ordinary register | A mask with one bit per thread | Goes straight into a select or an `if` |
| **Waiting for slow instructions** | Control bits written by the compiler inside each instruction | Explicit wait instructions (`S_WAITCNT`) | An explicit `wait` |
| **Instruction size** | 128 bits since Volta | 32 or 64 bits, plus an optional 32-bit constant | 2 to 12 bytes |
| **Kernel arguments and constants** | A constant bank, `c[bank][offset]` | Preloaded scalar registers, and scalar loads | Uniform registers |
| **16-bit floats** | Packed pairs | Packed pairs | Either half of a register |
| **Published** | The list of instructions and PTX, a virtual ISA; not the encoding | The complete manual | Nothing |

In one line each: **NVIDIA** hides the group and lets you think as one thread. **AMD** shows the group and makes the program manage it. **Apple** is in between: one thread's view, with structured control flow built into the instructions.

## 4. Which one to follow

- **A. NVIDIA's patterns.**
  - Pros: a kernel reads as one thread's program, the easiest start for our audience. It fits what is already decided: a PC per thread (C9), a constant bank (C7), special registers (D3), a separate special-function unit (C14) and packed 16-bit floats (C7). Most courses, books and papers use this model, so what learners pick up carries over.
  - Cons: the real encoding isn't published, so we can say "like NVIDIA's" only about patterns. Values shared by a whole warp are computed once per thread, unless we add uniform instructions later.
- **B. AMD's patterns.**
  - Pros: the best documented, and the most open about how a GPU works: masks and waits are in plain sight.
  - Cons: two register files and mask bookkeeping in every kernel, which is hard for high-school readers; it contradicts C9.
- **C. Apple's patterns.**
  - Pros: control flow reads like source code; compact.
  - Cons: no official documents, so we'd be teaching from guesses; its mask stack contradicts C9.
- **D. No vendor: only the shared elements,** as the preprint proposes.
  - Pros: tied to nobody.
  - Cons: where vendors differ, it hides the mechanism. Divergence, for one, disappears behind `if` and `else`, and that is what we want to show.

**Recommendation: A**, with the shared elements of section 2 as the base. NVIDIA's model is the reference for patterns only: our names, encoding and numbers are our own.

### Where we deliberately differ from NVIDIA

Each of these gets an honesty callout.

| Pattern | NVIDIA | Glass GPU | Why |
|---|---|---|---|
| Compare results | Predicate registers | Ordinary registers, 0 or 1 (C11) | One register file to look at |
| Rejoining after a branch | Marked by the compiler | Automatic, lowest PC first (C9) | Nothing to place by hand; easy to see |
| Waiting for results | Control bits from the compiler | The hardware tracks registers (C15) | Kernels are written by hand |
| Multiply-add | Fused, rounded once | Rounded twice (C14) | Exact and identical in every browser |
| Instruction size | 128 bits | 32 bits (D3) | Readable |

## 5. Principles

1. **One thread's program.** A kernel reads as the work of a single thread. Warps and lanes are the machine's business.
2. **Every instruction earns its place.** It's in the set because a shipped workload or lesson uses it.
3. **The shape of a real GPU, smaller.** Each concept has a counterpart in real GPUs, and each deviation is listed and explained on screen.
4. **No hidden state.** Whatever decides the next step can be seen: registers, PCs, memory, queues. No flags.
5. **Regular.** One instruction size, few formats, one way to do each thing. Conveniences are pseudo-instructions, and the assembler shows what they expand to.
6. **What, not when.** Latency, warp width and core count aren't part of the ISA, so one kernel runs unchanged on every preset and its results can be compared.
7. **Room reserved.** Each feature we can foresee has its place in the encoding now, marked as reserved. Codes are never reused.
8. **Fully defined.** Every instruction has one result for every input, including division by zero, overflow and NaN.

When principles clash, the earlier one wins.

## 6. What that gives

A sketch to test the principles, kept as it was. The specification is [docs/isa.md](../docs/isa.md), with 37 instructions. About 40 instructions for v1.0:

| Group | v1.0 | Reserved for later |
|---|---|---|
| Control | `BRA`, `BZ`, `BNZ`, `EXIT`, `NOP` | `BAR` (lesson 7), `CALL`, `RET`, `YIELD` |
| Moves and constants | `LUI`, `ORI`, `SEL`, `LDC`, `S2R` (reads a special register) | |
| Integer | `ADD`, `ADDI`, `SUB`, `MUL`, `DIV`, `REM`, `AND`, `OR`, `XOR`, `SHL`, `SHR`, `SRA`, `SLT`, `SEQ` | Unsigned variants, 8-bit dot product |
| Float | `FADD`, `FSUB`, `FMUL`, `FMAD`, `FMIN`, `FMAX`, `FSLT`, `FSLE`, `FSEQ` | Packed fp16 and bf16 versions of these |
| Conversion | `F2I`, `I2F` | To and from fp16, bf16 |
| Special functions | `RCP`, `SQRT`, `RSQRT`, `SIN`, `COS` | `EXP2`, `LOG2` (in C14's list, but no v1.0 workload uses them) |
| Memory | `LD`, `ST` | Shared-memory load and store (lesson 7), atomics |
| Across a warp | | Shuffle, vote |
| Matrix unit | | Multiply-accumulate on small tiles |

**Does it fit?** Instructions that work only on registers share one opcode per group and are told apart by the 6-bit function code, 64 to a group. Only instructions with a 16-bit immediate, and branches, need an opcode of their own: about 10 of the 64. So every reserved feature fits in D3's 32-bit format, including both 16-bit float formats.

## 7. Decisions

Taken by the owner on 2026-12-12:

1. The reference pattern is A, NVIDIA's, for patterns only.
2. The eight principles are accepted as written.
3. The deliberate differences in section 4 stand. Compares write to ordinary registers (C11), not predicate registers: the difference is worth keeping for its clear benefit to learners.

## Sources

Read on 2026-12-12.

1. O. Abraham, O. Okoli, "Toward a Universal GPU Instruction Set Architecture: A Cross-Vendor Analysis", arXiv:2603.28793, 2026. A preprint, not yet peer-reviewed as far as we know. The list in section 2 is the authors'. Section 3 doesn't rely on it: it was written from the documents below. <https://arxiv.org/abs/2603.28793>
2. NVIDIA, *CUDA Binary Utilities*, "Instruction Set Reference". <https://docs.nvidia.com/cuda/cuda-binary-utilities/index.html>
3. NVIDIA, *Parallel Thread Execution ISA*: §3.2 on independent thread scheduling; the `.f16x2` and `.bf16x2` types. <https://docs.nvidia.com/cuda/parallel-thread-execution/index.html>
4. Z. Jia et al., "Dissecting the NVIDIA Volta GPU Architecture via Microbenchmarking", 2018, chapter 2: the 128-bit instruction and its control bits. <https://arxiv.org/abs/1804.06826>
5. AMD, *"RDNA3" Instruction Set Architecture Reference Guide*, 2023: the execute mask, scalar and vector instructions, encodings, `S_WAITCNT`. <https://docs.amd.com/v/u/en-US/rdna3-shader-instruction-set-architecture-feb-2023_0>
6. dougallj (the applegpu project), *Apple G13 GPU Architecture Reference*, reverse-engineered. <https://dougallj.github.io/applegpu/docs.html>
7. A. Majmudar, *tiny-gpu*, README. <https://github.com/adam-maj/tiny-gpu>
8. C. Collange, "Stack-less SIMT reconvergence at low cost", 2011: lowest-PC-first scheduling, and function calls. <https://hal.science/hal-00622654>
9. A. ElTantawy, T. Aamodt, "MIMD Synchronization on SIMT Architectures", MICRO 2016: spin locks and barriers in diverged code. <https://people.ece.ubc.ca/aamodt/papers/eltantawy.micro2016.pdf>
