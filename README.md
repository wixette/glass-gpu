<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/logo-text.svg">
    <img src="images/logo-text-one-color.svg" alt="Glass GPU" height="84">
  </picture>
</p>

# Glass GPU

[![Tests](https://github.com/wixette/glass-gpu/actions/workflows/test.yml/badge.svg)](https://github.com/wixette/glass-gpu/actions/workflows/test.yml)

See inside a GPU, in your browser: from a cube that turns on a laptop's
screen, or a neural network that learns, down to every thread and every
clock cycle.

**[▶ Try it online](https://wixette.github.io/glass-gpu/)** -
nothing to install, on a desktop or a phone, in ten languages.

![The simulator: a laptop in 3D with a cube turning on its screen and the GPU's four cores at work under a window in its palm rest; beside it, Get started](./screenshots/page.jpg)

> [!NOTE]
> **This is a preview.** Until v1.0.0, anything may still change: the
> lessons, the links, and the instruction set.

## What you can do

<table>
<tr>
<td width="50%"><b>Start at a laptop</b><br>Turn it, then go in: through the screen to the picture, or down onto the chip.<br><img src="./screenshots/laptop.jpg" alt="The laptop in 3D: a gold and purple cube on its screen, and the chip with four lit cores in its palm rest"></td>
<td width="50%"><b>Stop time, and ask any pixel who made it</b><br>Its thread, the triangle it saw, and that triangle's three corners.<br><img src="./screenshots/picture.jpg" alt="The frozen picture of the cube with one pixel selected; beside it the threads that made the pixel, its triangle and the three corners"></td>
</tr>
<tr>
<td><b>Watch the chip at work</b><br>Every core, every thread, and the way to memory, one cycle at a time.<br><img src="./screenshots/chip.jpg" alt="The chip: four cores with 32 threads each, some running and some waiting, and requests on their way to four memory channels"></td>
<td><b>Follow a thread's numbers</b><br>Eight threads run the same instruction, each with numbers of its own.<br><img src="./screenshots/core.jpg" alt="A core: four warps of eight threads, the multiply-and-add that one of them runs with its numbers, the registers of thread 598, and the program"></td>
</tr>
<tr>
<td><b>See a neural network learn</b><br>The same GPU trains it, step by step, and paints what it knows.<br><img src="./screenshots/network.jpg" alt="The neural network after 321 steps of training: the picture divided into pink and green, the network drawn beside it, and the curve of its falling error"></td>
<td><b>Find out why a GPU is so fast</b><br>Eight lessons in which you guess, try and measure.<br><img src="./screenshots/lesson.jpg" alt="The first lesson: a GPU has drawn the whole cube while a simple processor with the same clock has made 10 of 1,440 pixels"></td>
</tr>
</table>

## Try it in a minute

1. Open the simulator, [online](https://wixette.github.io/glass-gpu/)
   or [on your own computer](#run-it-locally).
2. Press **Freeze**. The cube stops, and the timeline shows what each
   core did to draw this one picture, in about 15,000 cycles.
3. Open **Picture**, and select a pixel of the cube. Beside it you see
   which threads made it.
4. Press **Watch this thread**. You are inside the core, in the cycle in
   which the thread writes its color. **Previous instruction** shows how it
   got there.

Then open **Lessons**. The first one takes five minutes and is a race: a
GPU against a simple processor with the same clock.

## The GPU inside

Glass GPU simulates a small GPU of its own design, cycle by cycle: many
threads run one program, and groups of them share each instruction, as on
real GPUs. You can change its size, and the same programs still give the
same results.

![The GPU: the CPU's side launches kernels; the dispatcher gives blocks of threads to four cores, each with a scheduler, four warps of eight threads and queues of requests; every core reaches each of four memory channels, which lead to global memory. A table lists the settings of the three presets.](./docs/images/gpu.svg)

| | |
|---|---|
| **Cores** | 1 to 8. Each issues one instruction per cycle, for a whole warp |
| **Warps** | 1 to 8 in each core, of 1 to 32 threads: up to 2,048 threads at once |
| **Instructions** | 37, of 32 bits, for integers, floats, memory and branches |
| **Registers** | 32 of 32 bits for each thread |
| **Memory** | 65,536 words of 32 bits, behind 1 to 32 channels, with requests that wait and are shared by the threads of a warp |
| **Branches** | Threads of a warp may go different ways, and meet again |
| **Time** | Most results after 4 cycles, hard ones after 16, and memory after 24 or more |

Its programs are written in assembly. This one adds two lists of numbers.
Every thread runs it, and `%index` tells each one which number is its own:

```asm
.args a, b, sum
        GET   r1, %index          ; which number is mine?
        LDC   r2, c[a]
        ADD   r2, r2, r1
        LD    r2, [r2+0]          ; A's number
        LDC   r3, c[b]
        ADD   r3, r3, r1
        LD    r3, [r3+0]          ; B's number
        FADD  r2, r2, r3
        LDC   r4, c[sum]
        ADD   r4, r4, r1
        ST    r2, [r4+0]
        EXIT
```

For 256 numbers, that takes 183 cycles on the Standard GPU, and 19,968
with a single thread at a time.

- **[The GPU](docs/gpu-architecture.md):** its parts, the inside of a core,
  the way to memory, and what happens in every cycle, with diagrams.
- **[The instruction set](docs/isa.md):** every instruction down to its
  bits, how threads part and meet again, and kernels to read.

## The guide

Everything in more detail, for when you want it:
[the four views](#the-four-views) ·
[time](#going-through-time) ·
[what runs](#what-runs-and-on-which-gpu) ·
[the lessons](#the-lessons) ·
[links](#share-a-moment) ·
[how real it is](#how-real-is-it) ·
[for developers](#for-developers).

### The four views

The buttons **Laptop**, **Picture**, **Chip** and **Core** go from the
outside to the inside. The browser's Back and Forward go through them too.

| View | What it shows |
|---|---|
| **Laptop** | The GPU's own picture on the screen, and its cores under a window in the palm rest. Drag to turn it, use the wheel or two fingers to zoom. Select the screen or the chip to go there |
| **Picture** | All 48 × 30 pixels. Select one to see its thread, and the threads whose results it used |
| **Chip** | All cores, with a small square for each thread, and the requests on their way to memory and back. Select a core to see which pixels it makes |
| **Core** | The threads of one core, the instruction that runs now with its numbers, the registers of the selected thread, and the program, as instructions or in plain words |

A thread's color says what it does in this cycle:

| Color | The thread |
|---|---|
| Bright green | runs an instruction |
| Dark green | waits for a result that is still being computed |
| Blue | waits for memory |
| Outlined | could go on, but it isn't its turn |

### Going through time

At **full speed**, the GPU draws one picture after the other. **Freeze**
stops at the one on the screen, with everything that happened in it: every
instruction of every thread. Then you can go through it as you like.

- **Play** goes on slowly, at 30, 300 or 3,000 cycles a second.
- **−1** and **+1** go a single cycle back and forward.
- Drag along the **timeline** to go anywhere. It has a row for each core.
- **Close-up** shows the single cycles of one core.

All of it works with the keyboard as well; the keys are listed under
**References**.

### What runs, and on which GPU

The button beside the name opens the choice.

**The turning cube** is drawn by three small programs, called kernels: one
finds where the cube's 8 corners are, one makes its 12 triangles ready,
and one colors the 1,440 pixels, with a thread for each.

**The neural network** learns to tell pink points from green ones. In each
step, one kernel finds its errors, one moves its 114 weights a little,
one asks the network about every pixel, and one turns the answers into
colors. The machine is the same, and so are its instructions. Only the
programs differ.

| GPU | Cores | Threads side by side in a core | Memory channels |
|---|---|---|---|
| **Tiny** | 2 | 4 | 4 |
| **Standard** | 4 | 8 | 4 |
| **Big** | 8 | 32 | 32 |

You can also change the parts one by one, and see what each is good for.

### The lessons

They begin with what you may know already, a processor that does one thing
after the other, and need no knowledge of GPUs. In most steps you guess
first, then the GPU shows how it is.

| Lesson | Minutes |
|---|---|
| 0. A simple processor against a GPU | 5 |
| 1. Inside a simple processor | 6 |
| 2. Many threads at once | 7 |
| 3. Keep the cores busy | 8 |
| 4. How a GPU draws a cube | 7 |
| 5. A neuron draws a line | 8 |
| 6. A neural network learns | 8 |
| 7. Build your own GPU | 10 |

The page keeps your place in your own browser, and sends nothing about you
anywhere.

### Share a moment

**Share** makes a link to the open lesson, or to the very moment that is
frozen: the picture, the cycle, the view and the thread. For example,
[thread 598 while it finds out whether its pixel lies in a triangle](https://wixette.github.io/glass-gpu/?run=cube&gpu=standard#view=core&picture=33&cycle=6583&thread=598).
Since the simulated GPU does the same thing every time, whoever opens the
link sees exactly what you see.

After the first visit, the page also works without a network, and it can
be installed like an app.

### How real is it?

Nothing on the page is a film. A GPU with 37 instructions is simulated
cycle by cycle, it runs the programs you see, and every color and number
comes out of it.

It is a small GPU, made to be understood, and not a copy of a real one.
It works on the same ideas: many threads that share one instruction, cores
that go on with other threads while some wait for memory, and memory
channels that everyone shares. It is simpler where the details would hide
these ideas. It has no caches, for example, no circuits built only for
drawing triangles, and its memory answers sooner. **References**, beside
the lessons, says where it differs and what a real GPU does, and so does
[the description of the GPU](docs/gpu-architecture.md#8-where-it-is-simpler-than-a-real-gpu).

## For developers

### Run it locally

Serve the folder over HTTP and open it. With no web server installed,
Python has one built in:

```
python3 -m http.server 8000
```

Then open <http://localhost:8000/>. There is nothing to build: the page is
plain JavaScript modules, which the browser loads as they are.

### What is where

| Folder | What it holds |
|---|---|
| [js/](js/), [kernels/](kernels/), [css/](css/) | The simulator: the GPU in `js/gpu/`, what runs it in `js/run/`, the cube and the network in `js/workloads/` with their programs in `kernels/`, the laptop in `js/scene/`, the lessons in `js/teach/`, the page in `js/ui/`, and its texts in `js/l10n/` |
| [vendor/](vendor/) | three.js, the font and the icons, copied from npm |
| [tests/](tests/), [tools/](tools/) | The checks, and the tools, which also take the [pictures](screenshots/) on this page |
| [docs/](docs/) | What is true now: the [GPU](docs/gpu-architecture.md), its [instruction set](docs/isa.md), [how the app is built](docs/app-architecture.md), the [UI design](docs/ui-design.md), [translating](docs/translating.md) and [how to develop](docs/development.md) |
| [design/](design/) | How we got there: the [questions and decisions](design/open_questions.md), the [thinking behind the instruction set](design/isa-rationale.md), and the [plan to v1.0.0](design/mvp-plan.md) |
| [experiments/](experiments/) | Throwaway code that tested a design decision. Not the simulator |

[CHANGELOG.md](CHANGELOG.md) says what is new in each version.

## References

Real GPUs, and other ways to look inside one:

- [GPU Glossary](https://modal.com/gpu-glossary) - short explanations of the words, from cores to CUDA
- [NVIDIA's PTX instruction set](https://docs.nvidia.com/cuda/parallel-thread-execution/index.html) - what programs for real GPUs are translated into
- [AMD's RDNA3 instruction set](https://docs.amd.com/v/u/en-US/rdna3-shader-instruction-set-architecture-feb-2023_0) - the instructions of a real GPU, as its maker describes them
- [Accel-Sim](https://accel-sim.github.io) - a simulator of NVIDIA's GPUs, for research
- [tiny-gpu](https://github.com/adam-maj/tiny-gpu) - a minimal GPU as a hardware design, to learn from
- [GPU Puzzles](https://github.com/srush/GPU-Puzzles) - small exercises in thinking with many threads
- [LLM Visualization](https://bbycroft.net/llm) - a walk through a large language model, in 3D

## License

Code is under [Apache-2.0](LICENSES/Apache-2.0.txt), and everything else
(documents, lessons, images) under
[CC BY-SA 4.0](LICENSES/CC-BY-SA-4.0.txt). [REUSE.toml](REUSE.toml) has the
details.

The laptop is drawn with [three.js](https://threejs.org) (MIT). The font is
[Roboto Flex](https://github.com/googlefonts/roboto-flex) (OFL 1.1), and the
icons are Google's
[Material Symbols](https://github.com/google/material-design-icons)
(Apache-2.0).
