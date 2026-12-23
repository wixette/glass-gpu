# glass-gpu

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/logo-text.svg" />
  <img src="images/logo-text-one-color.svg" alt="Glass GPU" height="72" />
</picture>

See inside a GPU: from a spinning cube, a learning neural network or a swarm of planets down to every thread and every clock cycle.

> [!WARNING]
> **An early preview, not finished.** Glass GPU is built in the open, one pre-release at a time (v0.0.x). Until v1.0.0, anything may change without notice: the instruction set, the kernels, the page, its links and the lessons. Please don't build on it yet. The latest preview runs at https://wixette.github.io/glass-gpu/.

The design is done, and the machine runs and is tested. In the browser, the cube turns and can be frozen, and every pixel leads back to the threads that made it (v0.0.2). Inside, the chip and each core can be followed cycle by cycle (v0.0.3). Lessons ask you to find, try and guess things on it (v0.0.4). A small neural network learns while you watch, and two lessons go inside it (v0.0.5). The lessons now begin with what a student knows, one worker that does one thing after the other, and end with a GPU of your own (v0.0.6). Next come more languages and what else makes it ready for everyone. The [plan](design/mvp-plan.md) says what comes when, and [docs/development.md](docs/development.md) how to try it.

## What is where

| Folder | What it holds |
|---|---|
| [index.html](index.html), [js/](js/), [kernels/](kernels/), [css/](css/) | The simulator: the GPU in `js/gpu/`, what runs it in `js/run/`, the two demos in `js/workloads/`, and their programs for the GPU in `kernels/`; the page in `js/ui/`, its texts in `js/l10n/` |
| [vendor/](vendor/) | three.js, the font and the icons, copied from npm |
| [tests/](tests/), [tools/](tools/) | The checks, and the tools that keep the page's files right |
| [docs/](docs/) | What is true now, kept up to date: the [instruction set](docs/isa.md), the [engine's architecture](docs/architecture.md), the [UI design](docs/ui-design.md) and [how to develop](docs/development.md) |
| [design/](design/) | How we got there: the [questions and decisions](design/open_questions.md), the [thinking behind the instruction set](design/isa-rationale.md), and the first [research report](design/project_direction.md), now frozen; and the [plan to v1.0.0](design/mvp-plan.md) |
| [experiments/](experiments/) | Throwaway code that tested a design decision. Not the simulator |

## License

Code is under [Apache-2.0](LICENSES/Apache-2.0.txt), and everything else (documents, lessons, images) under [CC BY-SA 4.0](LICENSES/CC-BY-SA-4.0.txt). [REUSE.toml](REUSE.toml) has the details.
