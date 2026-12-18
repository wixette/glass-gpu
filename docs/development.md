# Development

There is nothing to build: everything is plain JavaScript modules. For the checks you need Node.js 24 (22 or later works) and pnpm.

```
pnpm install
pnpm check:refs   # no local paths or broken links
pnpm typecheck    # the JSDoc types, checked strictly (tsconfig.json); nothing is compiled
pnpm test         # everything in tests/
```

GitHub runs them on every push, together with the license check (`reuse lint`).

## Trying the machine

Until there is a page, a few lines in Node.js show what it can do. Save them as a `.mjs` file in the repository's root:

```js
import { PRESETS } from "./js/gpu/config.js";
import { createTrace } from "./js/gpu/trace.js";
import { finish, openSession } from "./js/run/session.js";
import { CUBE, cube } from "./js/workloads/cube.js";
import { KERNELS } from "./tests/kernels.js";

const session = openSession({ config: PRESETS.standard, workload: cube, programs: KERNELS });
const { cycles, output, recording } = finish(session.freeze(0));
console.log(`${cycles} cycles`);
for (let y = 0; y < 32; y++) console.log([...output.slice(y * 32, y * 32 + 32)].map((c) => (c === 0x101820 ? "  " : "##")).join(""));

const trace = createTrace(session.config, recording);
console.log(trace.writerOf(CUBE.image + 16 * 32 + 16)); // who drew the pixel in the middle?
```

## Versions and branches

The version is in `package.json`. Each release is developed on a branch `dev-vX.Y.Z` and merged into `main` by a pull request. [CHANGELOG.md](../CHANGELOG.md) lists what changed, and the [plan](../design/mvp-plan.md) what is to come.
