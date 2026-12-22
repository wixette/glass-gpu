# The Glass GPU instruction set

**Version 1, 2026-12-13.** It turns the decisions in [open_questions.md](../design/open_questions.md) and the principles in [isa-rationale.md](../design/isa-rationale.md) into a specification. The instruction table is also in the code ([js/gpu/isa.js](../js/gpu/isa.js)), and a test checks that the tables here say the same.

This document says **what** each instruction does, never how long it takes. Timing belongs to the machine's configuration, so a kernel gives the same results on every preset.

## 1. What a thread sees

A **kernel** is a program written for one **thread**. A launch runs it in many threads at once, numbered from 0.

| State | Size | Notes |
|---|---|---|
| Registers `r0` to `r31` | 32 bits each, private to the thread | `r0` always reads as 0, and writes to it are ignored. The others start at 0 |
| PC | 16 bits, one per thread | The number of the next instruction, from 0. It counts instructions, not bytes |
| Global memory | 65,536 words | Read and written by every thread; kept between launches |
| Constant bank | 64 words, 0 to 63 | The launch's arguments; read-only. One bank per launch, shared by all threads |
| Program | Up to 4,096 instructions, so PCs 0 to 4,095 | Not readable by the kernel. 16 bits leave room for 65,536 |

- **A register is 32 bits, without a type.** The instruction decides whether they are an integer or a float: `ADD` adds integers, `FADD` adds floats.
- **Integers** are 32-bit two's complement. Results that don't fit wrap around.
- **Floats** are IEEE 754 single precision, rounded to the nearest, ties to even. Very small (subnormal) numbers are kept. Every NaN that an instruction computes has the bits `0x7fc00000`.
- **Memory is addressed in words.** Address 5 is the sixth word. There are no bytes and no alignment.
- **Order.** A thread's own loads and stores take effect in its program's order: a load sees the thread's own earlier store to that address. When a thread sees another thread's store is not specified within a launch; after the launch, all are done.

### Who am I?

`GET` reads these:

| No. | Name | Value |
|---|---|---|
| 0 | `%index` | The thread's number in the launch, from 0 |
| 1 | `%thread` | Its number within its block |
| 2 | `%block` | Its block's number. `%index` = `%block` × `%blocksize` + `%thread` |
| 3 | `%blocksize` | Threads per block, as launched. The last block may have fewer |
| 4 | `%lane` | Its lane |
| 5 | `%warp` | Its warp's number within the block |
| 6 | `%core` | The core it runs on |
| 7 | `%clock` | Cycles since the launch started |

The last four depend on the machine. They are for looking at it, for example to color each pixel by the core that drew it. A kernel that uses them for anything else gives different results on different presets.

## 2. Instruction formats

Every instruction is 32 bits, in one of two formats. The first bit tells which.

```
bit     31    26 25  21 20  16 15  11 10   6 5     0
R       | 0 group |  rd  |  ra  |  rb  |  rc  |  fn   |     registers only
I       | 1 op    |  rd  |  ra  |       imm16         |     with a 16-bit number
```

- **R:** the opcode has two parts. The group, at one end, says what kind of work it is; `fn`, at the other end, says which instruction of the group. Together they name the instruction.
- **I:** the 6-bit `op` alone names the instruction.
- Splitting the opcode keeps `rd` and `ra` in the same place in both formats. MIPS does it the same way. NVIDIA doesn't: since Volta its opcode is in one piece, at the low end of a 128-bit word.
- Unused fields must be 0. The word `0x00000000` is never an instruction, so running into empty memory is caught.
- In the tables, *code* is `group.fn` for R and `op` for I, in decimal.

Two examples:

| Instruction | Word | Fields |
|---|---|---|
| `FMAD r12, r10, r3, r12` | `0x098a1b03` | group 2, rd 12, ra 10, rb 3, rc 12, fn 3 |
| `ADDI r6, r6, -1` | `0x80c6ffff` | op 32, rd 6, ra 6, imm −1 |

## 3. The instructions

37 instructions. Four more codes are reserved in their groups (section 9).

### Integers (group 1)

| Instruction | Code | Result |
|---|---|---|
| `ADD rd, ra, rb` | 1.0 | a + b |
| `SUB rd, ra, rb` | 1.1 | a − b |
| `MUL rd, ra, rb` | 1.2 | a × b, lowest 32 bits |
| `DIV rd, ra, rb` | 1.3 | a ÷ b, rounded toward 0. If b is 0: −1 |
| `REM rd, ra, rb` | 1.4 | The remainder of `DIV`, with a's sign. If b is 0: a |
| `AND rd, ra, rb` | 1.5 | Bitwise and |
| `OR rd, ra, rb` | 1.6 | Bitwise or |
| `SHL rd, ra, rb` | 1.8 | a shifted left by b |
| `SHR rd, ra, rb` | 1.9 | a shifted right by b, filled with 0 |
| `SLT rd, ra, rb` | 1.11 | 1 if a < b (signed), else 0 |
| `SEQ rd, ra, rb` | 1.12 | 1 if a = b, else 0 |

Shifts use the lowest 5 bits of b. −2³¹ ÷ −1 wraps to −2³¹, with remainder 0.

### Floats (group 2)

| Instruction | Code | Result |
|---|---|---|
| `FADD rd, ra, rb` | 2.0 | a + b |
| `FSUB rd, ra, rb` | 2.1 | a − b |
| `FMUL rd, ra, rb` | 2.2 | a × b |
| `FMAD rd, ra, rb, rc` | 2.3 | a × b, rounded, then + c, rounded again |
| `FMIN rd, ra, rb` | 2.4 | The smaller |
| `FMAX rd, ra, rb` | 2.5 | The larger |
| `FSLT rd, ra, rb` | 2.6 | Integer 1 if a < b, else 0 |
| `FSLE rd, ra, rb` | 2.7 | Integer 1 if a ≤ b, else 0 |

- If one input of `FMIN` or `FMAX` is NaN, the result is the other one. −0 counts as smaller than +0.
- Comparisons with NaN give 0. −0 equals +0.
- `r0` is also the float 0.0, so `FMAX rd, ra, r0` is ReLU.

### Conversions (group 3)

| Instruction | Code | Result |
|---|---|---|
| `I2F rd, ra` | 3.0 | The float nearest to the integer a |
| `F2I rd, ra` | 3.1 | The float a, cut toward 0. Out of range: the nearest integer there is. NaN: 0 |

### Special functions (group 4)

| Instruction | Code | Result |
|---|---|---|
| `RCP rd, ra` | 4.0 | 1 ÷ a |
| `RSQRT rd, ra` | 4.2 | 1 ÷ √a |
| `SIN rd, ra` | 4.3 | The sine of a, in radians |
| `COS rd, ra` | 4.4 | The cosine of a, in radians |

`RCP` and `RSQRT` are computed in double precision and then rounded. `RCP` of ±0 is ±∞; `RSQRT` of a negative number is NaN. For √a, take the `RCP` of the `RSQRT`. `SIN` and `COS` are in section 5. There is no float division: use `RCP` and `FMUL`, as GPUs do.

### Choosing and asking (group 5)

| Instruction | Code | Result |
|---|---|---|
| `SEL rd, ra, rb, rc` | 5.0 | b if a isn't 0, else c |
| `GET rd, %name` | 5.1 | A value from the table in section 1. The instruction's `ra` field holds its number, 0 to 7; no register is read |

### Ending (group 6)

| Instruction | Code | Result |
|---|---|---|
| `EXIT` | 6.0 | The thread is done |

### With a 16-bit number

| Instruction | Code | Result |
|---|---|---|
| `ADDI rd, ra, imm` | 32 | a + imm; imm is signed, −32,768 to 32,767 |
| `LUI rd, imm` | 33 | imm in the upper 16 bits, 0 in the lower |
| `ORI rd, ra, imm` | 34 | a, or'ed with imm in the lower 16 bits |
| `LD rd, [ra+imm]` | 40 | The word of global memory at a + imm; imm is signed |
| `ST rd, [ra+imm]` | 41 | Stores rd at a + imm. Here `rd` is read, not written |
| `LDC rd, c[imm]` | 42 | Word imm of the constant bank, 0 to 63 |
| `BRA label` | 48 | Go to the label |
| `BZ ra, label` | 49 | Go to the label if all bits of a are 0 |
| `BNZ ra, label` | 50 | Go to the label if any bit of a isn't 0 |

**Labels** exist only in the source. The assembler replaces each with the PC of the instruction after it, and that number is the `imm16` field: the target itself, not a distance from the branch, and not a place in memory where the target is kept.

`BZ` and `BNZ` look at bits, so the float −0 isn't zero for them; compare floats with `FSLT` or `FSLE` first.

## 4. How a warp runs, and when its threads part

Each core has one scheduler, which issues at most one instruction per cycle:

1. It picks a warp that is ready.
2. It finds the **lowest PC** among the warp's threads that can run. That is the warp's next instruction.
3. The instruction is fetched from program memory and decoded, **once** for the whole warp.
4. It goes to all lanes, together with the **active mask**, one bit per lane: 1 if that thread's own PC is the PC just issued. Lanes with a 1 carry it out and move their own PC. Lanes with a 0 do nothing, and their registers and PC stay as they are.

A thread *can run* unless it has finished or is waiting at a barrier. Waiting for memory is different: it makes the whole warp not ready. So the order of a warp's instructions never depends on how slow memory is. The warp waits even if only some of its threads loaded the register, for example the threads of one side of an `if`, as on NVIDIA's GPUs.

The mask is not stored anywhere and no instruction sets it. It follows from the PCs, at every step. That is the whole mechanism for divergence.

**Example.** Threads 0 and 1 take the `if`, threads 2 and 3 the `else` (four lanes, to keep it short):

```
0        GET   r1, %index
1        LI    r2, 2
2        SLT   r2, r1, r2         ; is my number below 2?
3        BZ    r2, else
4        ADDI  r3, r1, 10         ; threads 0 and 1
5        BRA   join
6  else: ADDI  r3, r1, 20         ; threads 2 and 3
7  join: ADD   r3, r3, r3         ; everyone
8        EXIT
```

| Step | PCs of threads 0–3 | Lowest | Active mask | |
|---|---|---|---|---|
| 4 | 3 3 3 3 | 3 | 1 1 1 1 | The branch. Each thread sets its own PC |
| 5 | 4 4 6 6 | 4 | 1 1 0 0 | The `if` part; 2 and 3 wait |
| 6 | 5 5 6 6 | 5 | 1 1 0 0 | 0 and 1 jump to the join |
| 7 | 7 7 6 6 | 6 | 0 0 1 1 | The `else` part; 0 and 1 wait |
| 8 | 7 7 7 7 | 7 | 1 1 1 1 | Together again |

The warp needs steps for both parts, and half its lanes are idle meanwhile: that is the cost of divergence. Loops work the same way. A thread that leaves the loop has a higher PC, so it waits until the last one is out. Branches inside branches need nothing extra.

Different warps never wait for each other because of a branch.

Code should be laid out in reading order, with the place where the ways meet after both of them. For kernels without data races (C13), results don't depend on it, only the cycle count does. That holds for any order of the code, so the C-like language of v1.x only needs to keep the code in its source order to stay fast.

## 5. SIN and COS

Every browser must give the same bits, and JavaScript's own `Math.sin` doesn't promise that. So these steps are the definition. Each operation is rounded to single precision.

1. If x is NaN or |x| > 8192, the result is NaN. Keep angles small; the host can wrap them.
2. k = ⌊x × I + 0.5⌋, the number of quarter turns.
3. r = ((x − k × P₁) − k × P₂) − k × P₃, the angle that is left, within about ±π/4. z = r × r.
4. n = k for `SIN` and k + 1 for `COS`, modulo 4.
5. If n is even: v = r + (r × z) × ((S₃ × z + S₂) × z + S₁).
   If n is odd: v = (1 − 0.5 × z) + ((C₃ × z + C₂) × z + C₁) × (z × z).
6. The result is v if n is 0 or 1, and −v if it is 2 or 3.

| Constant | Bits | | Constant | Bits |
|---|---|---|---|---|
| I (2/π) | `0x3f22f983` | | S₁ | `0xbe2aaaa2` |
| P₁ | `0x3fc90000` | | S₂ | `0x3c088390` |
| P₂ | `0x39fda000` | | S₃ | `0xb94c9e50` |
| P₃ | `0x33a22169` | | C₁ | `0x3d2aaaa5` |
| | | | C₂ | `0xbab60630` |
| | | | C₃ | `0x37ccfb99` |

P₁ + P₂ + P₃ is π/2 in three pieces, so that little is lost for large angles. S and C are our own least-squares fit. `SIN` and `COS` are approximations: the last bit may differ from the exactly rounded value (`SIN` of 1.0 is `0x3f576aa5`; exactly rounded it would end in 4). The largest error measured was 9.2 × 10⁻⁸ for |x| ≤ 10, and 9.1 × 10⁻⁸ in samples over the whole range.

## 6. Assembly language

```
; Fill the image with a gradient: one thread per pixel.
.args width, image
        GET   r1, %index
        LDC   r2, c[width]
        REM   r3, r1, r2          ; x
        LDC   r4, c[image]
        ADD   r4, r4, r1
        ST    r3, [r4+0]
        EXIT
```

- One instruction per line. `;` starts a comment. `name:` is a label.
- `.args a, b` names the first words of the constant bank, in order. `c[width]` is then the same as `c[0]`.
- `.equ name, number` names a number.
- Numbers are decimal or `0x` hexadecimal. One with a `.` or an exponent is a float: `1` is the integer, `1.0` the float.

**Pseudo-instructions** are shorthand. The assembler writes real instructions for them, and always shows which.

| Write | Get |
|---|---|
| `NOP` | `ADDI r0, r0, 0` |
| `MOV rd, ra` | `ADDI rd, ra, 0` |
| `LI rd, 5` | `ADDI rd, r0, 5`, for −32,768 to 32,767 |
| `LI rd, 0.5` | `LUI rd, 0x3f00`, when the lower 16 bits are 0, as for many common floats |
| `LI rd, 0.8` | `LUI rd, 0x3f4c` and `ORI rd, rd, 0xcccd`, for everything else |

The assembler warns about a write to `r0`. It also warns about a register that may be read before anything is written to it (C22).

## 7. Does the set fit our kernels?

All kernels of the MVP were written in this assembly and run as real 32-bit words by a throwaway prototype, [experiments/isa-check](../experiments/isa-check/). Every result was compared with plain JavaScript doing the same arithmetic: 36 frames of the cube, the 1,024 points of the MLP's map, and the weights after each of 200 training steps. All were identical, bit for bit.

| Kernel | Threads | Instructions in the kernel | Run per thread, on average | Thread-instructions |
|---|---|---|---|---|
| Vertex transform | 8 | 44 | 44 | 352 |
| Triangle setup | 12 | 152 | 101 | 1,212 |
| Raster, 32×32 | 1,024 | 52 | 177 | 181,241 |
| MLP inference, 32×32 | 1,024 | 97 | 356 | 364,544 |
| MLP gradient, 64 samples | 64 | 91 | 1,719 | 110,016 |
| MLP update | 114 | 26 | 467 | 53,238 |

The prototype drew 32 × 32 pixels. The page's pictures are 48 × 30 ([U25](../design/open_questions.md#u25-the-shape-of-the-picture-square-or-as-wide-as-a-laptops-screen)): 1,440 threads for the pixels. Since then, the vertex and the MLP inference kernels are told where the picture's middle or first point is in each direction, which takes one more instruction each. The network's map is made visible by a kernel of its own, `mlp_color`: 38 instructions, one thread per pixel ([U26](../design/open_questions.md#u26-what-does-the-screen-show-when-a-workload-makes-no-picture)).

What this showed:

- **32 registers are right.** The largest kernel uses 25, so 16 would not have been enough.
- **Less work than D15 assumed.** A cube frame takes about 180,000 thread-instructions, and 200 training steps about 33 million, not 100 million.
- **Training needs neither shared memory nor atomics** in v1.0, as A3 hoped: one launch computes each sample's errors, and a second has one thread per parameter add up its gradient.
- **Nine of the draft's 41 instructions were used by no kernel.** Five stayed, because anyone changing a kernel would expect them: `SUB`, `SHR`, `SLT`, `FMIN`, `BRA`. Four became reserved codes (C19).
- **No integer multiply-add, and no shift or multiply by a constant.** They would save a few instructions at the start of a kernel and none in the inner loops, so they haven't earned a place.

## 8. When something goes wrong

An error stops the launch and shows the thread, the PC and the instruction. It never passes silently.

| Error | When |
|---|---|
| Illegal instruction | An unknown code, or an unused field that isn't 0 |
| Address out of range | `LD` or `ST` outside global memory, or `LDC` outside the bank |
| PC out of program | A thread runs past the last instruction |
| Barrier mismatch | From v1.x: the threads of a block wait at different `BAR`s, or some have finished (K1) |

The engine also stops a launch that exceeds a cycle limit. That's the engine's rule, not the instruction set's.

## 9. Reserved for later

Codes are set aside now, and using one is an illegal instruction until it is defined. A code is never given a second meaning.

| Codes | For |
|---|---|
| 1.7, 1.10 | `XOR`, `SRA` (shift right, keeping the sign) |
| 2.8 | `FSEQ` (floats equal) |
| 4.1 | `SQRT` |
| Group 4, fn 5 and 6 | `EXP2`, `LOG2` |
| Group 6, from fn 1 | `BAR`, `RET`, `YIELD` |
| Group 7 | Two fp16 values per register |
| Group 8 | Two bf16 values per register |
| Group 9 | Atomic operations |
| Group 10 | Between the threads of a warp: shuffle, vote |
| Group 11 | 8-bit integer dot products |
| Group 12 | Matrix unit |
| Op 43 and 44 | Load and store in shared memory |
| Op 51 | `CALL` |

That leaves 19 groups and 20 codes of the I format free.

## 10. What real GPUs do differently

Each of these gets a callout where a learner meets it. The larger differences are in [isa-rationale.md](../design/isa-rationale.md), section 4.

- Registers start with leftover values, not 0.
- NVIDIA's GPUs have no register like `%index`, only the block's and the thread's number. A CUDA kernel computes its number in the launch, usually in its first line: `blockIdx.x * blockDim.x + threadIdx.x`. In our terms, `%block` × `%blocksize` + `%thread`. OpenCL has a function for it.
- NVIDIA's compiler marks where threads meet again after a branch. Ours meet by themselves, lowest PC first.
- A grid can have two or three dimensions. Ours has one, and a kernel computes x and y itself.
- Integer division is usually a short program, not one instruction.
- Multiply-add rounds once, not twice.
- AMD's sine takes turns instead of radians.
- A bad address may go unnoticed, or stop the program without saying where.

## 11. Details filled in by this document

Earlier decisions left these open.

- **Two formats instead of three.** D3 sketched a separate branch format. Putting the tested register in the `ra` field makes branches ordinary I instructions.
- **Names.** Operands are `ra`, `rb`, `rc` (D3 had `rs`, `rt`, `ru`). `GET` replaces `S2R`, which is NVIDIA's name.
- **`NOP` is a pseudo-instruction,** since `ADDI r0, r0, 0` does the same.
- **Registers start at 0,** so that a forgotten initialization gives the same result every time (see C22).
- **`SIN` and `COS` take radians,** as in textbooks, and give NaN beyond 8192 rather than a wrong number.
