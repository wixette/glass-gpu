# The GPU

**What Glass GPU's processor is made of, and what it does in every cycle.** It is a design of our own: small enough to be understood as a whole, and built on the ideas that real GPUs share. Everything here is simulated, cycle by cycle, in one file, [js/gpu/machine.js](../js/gpu/machine.js).

What each instruction does is in [isa.md](isa.md). How the web page around the GPU is built is in [app-architecture.md](app-architecture.md).

1. [At a glance](#1-at-a-glance)
2. [The parts](#2-the-parts)
3. [Inside a core](#3-inside-a-core)
4. [One instruction in one lane](#4-one-instruction-in-one-lane)
5. [The way to memory](#5-the-way-to-memory)
6. [Time](#6-time)
7. [Settings](#7-settings)
8. [Where it is simpler than a real GPU](#8-where-it-is-simpler-than-a-real-gpu)

## 1. At a glance

| | |
|---|---|
| Kind | A programmable GPU of the SIMT kind: many threads run one program, and groups of them share each instruction |
| Threads | Grouped into **warps** of 1 to 32. Each thread has its own registers and its own PC |
| Cores | 1 to 8. Each holds 1 to 8 warps and issues at most one instruction per cycle, for a whole warp |
| Instructions | [37, of 32 bits each](isa.md) |
| Registers | 32 of 32 bits per thread, for integers and floats alike |
| Numbers | 32-bit integers, and IEEE 754 floats in single precision |
| Global memory | 65,536 words of 32 bits, behind 1 to 32 channels |
| Constant bank | 64 words: the launch's arguments, read-only |
| Program memory | Up to 4,096 instructions |
| Branches | Threads of a warp may part. The lowest PC goes first, until they meet again |
| Memory requests | The lanes of a warp share a request for each line of 8 words. Up to 16 wait per core and channel, or 32 where a warp has 32 lanes |
| Caches, shared memory, barriers, graphics circuits | None |
| Repeatable | The same launch takes the same number of cycles every time, and every thread does the same in each of them |

## 2. The parts

![The GPU: the CPU's side launches kernels; the dispatcher gives blocks of threads to four cores with a scheduler, four warps of eight threads and queues; every core reaches each of four memory channels, which lead to global memory. A table lists the settings of the three presets.](images/gpu.svg)

**The CPU's side** isn't a part of the GPU. It writes data into global memory and then **launches** a kernel, which is a program for the GPU. A launch names the kernel, its arguments, the number of threads, and how many of them form a block. Launches run one after another, each to its end. Launching and writing take no cycles.

**The dispatcher** cuts the threads into **blocks** and gives them to the cores. In each cycle it gives at most one block, to a core that has room for all of it, cores taking turns. If the launch names no block size, a block is as large as a core can hold. The next block comes when a core has finished one.

**Program memory** holds the kernel, and **the constant bank** its arguments. All cores read them at no cost in time.

**The cores** do the work. They know nothing of each other, and meet only at the memory channels.

**The memory channels** are the only way to **global memory**. Each takes one request per cycle, from any core. What is written there stays from one launch to the next, so this is how kernels hand on their results: the cube's corners to its triangles, and the triangles to the pixels.

The screen isn't a part of the GPU either. A picture is a list of numbers in global memory, one color for each pixel.

## 3. Inside a core

![A core: the scheduler takes one of four warps, finds its lowest PC, fetches and decodes the instruction once, and sends it to eight lanes, each with registers, an ALU, a special unit and an address adder. An active mask says which lanes take part. Loads and stores go through the coalescer into one queue for each channel.](images/core.svg)

A block's threads are cut into **warps**, one thread for each lane. A core has places for several warps, and that is the trick that makes a GPU fast: while one warp waits for memory, the core works for another.

In every cycle, a core does this:

1. **The scheduler** asks its warps in turn, beginning after the one that ran last, and takes the first that can run. A warp can run if all registers that its next instruction reads or writes are there and, for a load or store, if the queues have room for all its requests.
2. **The lowest PC** among the warp's threads names the instruction. If all threads are at the same place, that is simply the next one.
3. **Fetch and decode** happen once for the whole warp.
4. **The active mask** has one bit for each lane: 1 if the thread's own PC is the one just issued. Lanes with a 0 sit out, and nothing in them changes. [How threads part and meet again](isa.md#4-how-a-warp-runs-and-when-its-threads-part) needs nothing more than that.
5. **The lanes** carry the instruction out, each with its own thread's numbers.

| Part | How many | What it does |
|---|---|---|
| Warp places | 1 to 8 per core | Hold a warp's PCs, and which of its registers are still on their way |
| Registers | 32 per thread | Each lane has a set for every warp place. They are set to 0 when a warp comes in |
| ALU | 1 per lane | Integer and float arithmetic, comparisons, choosing |
| Special unit | 1 per lane | `DIV`, `REM`, `RCP`, `RSQRT`, `SIN`, `COS` |
| Address | 1 per lane | Works out where a load or store goes |
| Coalescer | 1 per core | Turns the lanes' addresses into as few requests as possible |
| Queues | 1 per channel, in each core | Hold requests until their channel takes them |

**The core keeps track of registers, not of instructions.** A warp may go on while an earlier result is still being computed or loaded. It waits only when an instruction needs that register, or wants to write it. It then waits as a whole, even if only some of its threads need it.

**All units are pipelined:** a new instruction can begin in every cycle, however long the ones before it take.

When a warp's threads have all ended and its last requests are done, its place is free. When all warps of a block have left, the core can take the next block.

## 4. One instruction in one lane

![One lane: the instruction word names registers a, b and c. They go to the ALU or the special unit, or a and a 16-bit number make an address. The result goes into register rd. Beside it: a thread takes part if its PC is the warp's lowest; then its PC becomes the branch's target, or PC + 1, or none after EXIT.](images/lane.svg)

A lane is a simple processor without a front: it is told what to do, and does it with its own thread's registers. The fields of the instruction word name the registers. The two formats are in [isa.md](isa.md#2-instruction-formats).

Each thread moves its own PC. That is why the threads of a warp can take different ways, and also why it costs time: the warp needs a cycle for each instruction of each way, and lanes are idle meanwhile.

## 5. The way to memory

1. **Coalescing.** A load or store makes one request for each **line** of 8 words that the warp's lanes touch. If all lanes read the same word, or 8 words side by side in a line, that is one request. If they read 8 scattered words, it is 8.
2. **Queues.** Line *n* belongs to channel *n* mod the number of channels. Each request waits in its core's queue for that channel. If one of the queues hasn't enough room for the warp's requests, the warp waits, and makes none of them.
3. **The channel** takes one request per cycle, cores taking turns. In this moment memory is read or changed.
4. **The answer** comes 24 cycles later. A load's numbers go into the registers, and the warp can use them in the same cycle. For a store, the warp only learns that it is done.

**Order.** A thread's requests to one address go through the same queue and channel, so they stay in order: a load sees the thread's own earlier store. Between threads, no order is promised within a launch. After a launch, all stores are done.

## 6. Time

### What happens in a cycle, in this order

1. **Blocks:** the dispatcher gives at most one block to a core.
2. **Memory answers:** requests whose time is over are done, and loads fill their registers.
3. **Memory accepts:** each channel takes one waiting request.
4. **Cores issue:** each core issues one instruction of one warp that can run, or notes why it can't.

### How long things take

![A chart of cycles: most results can be used 4 cycles after the instruction was issued, those of the special unit after 16, a warp goes on 2 cycles after a branch, and a load with nobody before it is there after 25.](images/time.svg)

| What | Cycles |
|---|---|
| Most results can be used | 4 after issue |
| `DIV`, `REM`, `RCP`, `RSQRT`, `SIN`, `COS` | 16 after issue |
| A warp's next instruction | 1 after issue; 2 after a branch, or after an `EXIT` that leaves some of its threads running |
| A request is taken by its channel | 1 after issue at the earliest; later if others wait before it |
| Memory delay | 24 after the channel took the request |
| Requests a channel takes | 1 per cycle |

### What a warp does in a cycle

In every cycle, each warp is in one of these states. They are the colors of the simulator's timeline.

| State | Meaning |
|---|---|
| Running | Its instruction was issued |
| Ready, not its turn | It could run, but another warp had the turn |
| Waiting for memory | A register it needs is still being loaded, or its threads have ended and their last stores aren't done |
| Waiting for a result | A register it needs is still being computed |
| Queue full | There is no room for its memory requests |
| After a branch | The one cycle after a branch. The timeline shows it as waiting for a result |
| No threads | There is no warp in this place |

### The same every time

A launch begins with empty cores and queues, and with every turn back at the first core and warp. Nothing in the GPU is left to chance. So the number of cycles depends only on the kernel, its arguments, the memory and the settings, and one can go back to any cycle and find everything as it was.

## 7. Settings

The same kernels run on every size of this GPU, with the same results, bit for bit. Only the time differs.

| Setting | Tiny | Standard | Big | Can be |
|---|---|---|---|---|
| Cores | 2 | 4 | 8 | 1 to 8 |
| Lanes: threads in a warp | 4 | 8 | 32 | 1 to 32 |
| Warps in a core | 1 | 4 | 4 | 1 to 8 |
| Memory channels | 4 | 4 | 32 | 1 to 32 |
| Memory delay, in cycles | 24 | 24 | 24 | 1 to 400 |
| *Threads it holds at once* | 8 | 128 | 1,024 | up to 2,048 |
| *One picture of the cube, in cycles* | about 173,000 | about 15,400 | about 3,500 | |

The page offers these five settings, with the values that are most useful to compare. The others are the same on all three: the 4, 16 and 2 cycles above, and one block at a time in a core. A queue has room for 16 requests, or for as many as a warp has lanes if that is more: a smaller one could never take a warp whose lanes all go to one channel.

With one core, one lane and one warp, this GPU is a **simple processor** that does one thing after another. The lessons begin there. With the same clock, it takes 1,456,352 cycles for a picture that Standard draws in 16,585.

## 8. Where it is simpler than a real GPU

| Here | On a real GPU |
|---|---|
| No caches: every load goes to memory | Several levels of caches, which catch most requests |
| Memory answers after 24 cycles | Hundreds of cycles, hidden by many more warps |
| No shared memory and no barriers: threads can't talk to each other within a launch | Both. They have their [place in the instruction set](isa.md#9-reserved-for-later), for later |
| Fetching and decoding take no time | A pipeline of many steps, with a cache for instructions |
| One instruction per core and cycle, of any kind | Often several, for units of different kinds and widths |
| Lowest PC first | The compiler marks where threads meet again |
| Triangles become pixels in a kernel, like everything else | Circuits built only for that |
| Launches run one after another, and starting them is free | Many run at once, and starting one takes time |
| No chance in it | The order changes from run to run |

What instructions do differently is in [isa.md](isa.md#10-what-real-gpus-do-differently). Why things are as they are is in the [questions and decisions](../design/open_questions.md), sections C and D.
