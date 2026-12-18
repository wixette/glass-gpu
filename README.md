# glass-gpu
See inside a GPU: from a spinning cube, a learning neural network or a swarm of planets down to every thread and every clock cycle.

The design is done, and the machine itself runs and is tested (v0.0.1). The page comes next, so there is nothing to look at in the browser yet. The [plan](design/mvp-plan.md) says what comes when, and [docs/development.md](docs/development.md) how to try it.

## What is where

| Folder | What it holds |
|---|---|
| [js/](js/), [kernels/](kernels/) | The simulator: the GPU in `js/gpu/`, what runs it in `js/run/`, the two demos in `js/workloads/`, and their programs for the GPU in `kernels/` |
| [tests/](tests/), [tools/](tools/) | The checks |
| [docs/](docs/) | What is true now, kept up to date: the [instruction set](docs/isa.md), the [engine's architecture](docs/architecture.md), the [UI design](docs/ui-design.md) and [how to develop](docs/development.md) |
| [design/](design/) | How we got there: the [questions and decisions](design/open_questions.md), the [thinking behind the instruction set](design/isa-rationale.md), and the first [research report](design/project_direction.md), now frozen; and the [plan to v1.0.0](design/mvp-plan.md) |
| [experiments/](experiments/) | Throwaway code that tested a design decision. Not the simulator |

## License

Code is under [Apache-2.0](LICENSES/Apache-2.0.txt), and everything else (documents, lessons, images) under [CC BY-SA 4.0](LICENSES/CC-BY-SA-4.0.txt). [REUSE.toml](REUSE.toml) has the details.
