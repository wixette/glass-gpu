# The D15 performance test

**Question:** is plain JavaScript fast enough for one cycle-accurate engine, or do we need WebAssembly? (D15, K5)

**Answer:** plain JavaScript is fast enough. On the Standard preset it draws a cube frame in about 10 ms (target: 100 ms) and runs 200 training steps in about 1.4 s (target: 10 s). WebAssembly is about twice as fast, and we don't need it.

Measured on 2026-12-13, on an Apple M1 Max.

## What was measured

The same engine twice, in JavaScript (`engine.js`) and in C compiled to WebAssembly (`engine.c`). Both simulate every cycle: warps issue in order (C15), loads queue for memory channels, and the always-on counters of D16 are kept. They run the six kernels of [isa-check](../isa-check/).

Before any timing, `check.mjs` compares them. On all three presets, their results equal the ISA prototype's, and both engines agree on every core's state and every queue's depth in every cycle.

## Results

Standard preset (4 cores × 8 lanes, 4 warps per core), in milliseconds:

| | Cube frame, JavaScript | WebAssembly | 200 training steps, JavaScript | WebAssembly |
|---|---|---|---|---|
| **Target** | **100** | | **10,000** | |
| Chrome | 11 | 4.6 | 1,380 | 540 |
| Firefox | 10 | 4 | 1,360 | 550 |
| Safari's engine | 8.7 | 5.0 | 1,110 | 620 |
| Node, efficiency cores | 49 | 20 | 6,720 | 2,720 |

The frame time is the median of 60 frames. Firefox rounds its clock to 1 ms.

Other presets, JavaScript in Chrome:

| | Cube frame | 200 training steps |
|---|---|---|
| Tiny | 13 ms | 2,590 ms |
| Big | 16 ms | 1,370 ms |

- **WebAssembly with SIMD** (four lanes at once) gains at most another 10%, and is sometimes slower in Safari's engine. Scheduling, memory queues and scattered register access take the time, not the arithmetic.
- **The first frame** takes 13 to 35 ms, before the browser has optimized the code.
- **The debugger's needs (D16) are cheap** on Standard: a snapshot takes 0.03 ms and 0.3 MB, and recording every event of a frame adds about 7% and 1 MB. On Tiny, recording adds about 60%.

## What this doesn't show

- **No mid-range laptop was measured**, though D15's targets are for one. The efficiency cores stand in for it: they were about 5 times slower than the M1 Max's fast cores. We expect a mid-range laptop to be faster than that, but it needs a real test. Even there, Standard meets both targets. Two cases miss: 200 training steps on Tiny take 14 s, and frames on Big sometimes exceed 100 ms, as does the first frame on every preset.
- **Drawing the UI isn't included**, so the target of stepping at 60 frames per second is only half checked. The engine runs about 2.4 million cycles per second, so a single step costs it nothing noticeable.
- **Safari itself wasn't run**, only its JavaScript engine (`jsc`).
- **Barriers and shared memory** (v1.x) aren't in this engine.

## Also found: Big is starved for memory

Cycles for one cube frame:

| Memory channels | 4 | 8 | 16 | 32 |
|---|---|---|---|---|
| Standard | 22,244 | 17,040 | 15,687 | |
| Big | 22,914 | 17,678 | 15,585 | 9,484 |

With the default of 4 channels, Big has 8 times Standard's lanes and is no faster: its cores have nothing to issue in 87% of the cycles, because they wait for memory. This is C20 in [open_questions.md](../../design/open_questions.md).

## Running it

```
node experiments/perf-test/check.mjs        # the engines agree
node experiments/perf-test/run.mjs          # all timings, about 3 minutes; writes results.json
node experiments/perf-test/run.mjs chrome   # or: node, slow, safari, firefox
```

`slow` and `safari` need a Mac. `build.sh` rebuilds the `.wasm` files and needs LLVM with `wasm-ld`. Like isa-check, this is a throwaway test; `js/gpu/` will be written new, and `engine.js` shows that the approach works.
