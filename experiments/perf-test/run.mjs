// Times the engines. `node experiments/perf-test/run.mjs [node] [slow] [safari] [chrome] [firefox]`, all by default.
// node: here. slow: Node on the Mac's efficiency cores. safari: the system's jsc shell, Safari's
// JavaScript engine without Safari. chrome, firefox: headless, a fresh profile, in a Web Worker.
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KERNELS } from './workloads.js';
const here = fileURLToPath(new URL('.', import.meta.url)), folder = join(here, '..'), self = fileURLToPath(import.meta.url), args = process.argv.slice(2);
const WASM = { wasm: 'engine.wasm', 'wasm-simd': 'engine-simd.wasm' };
async function inNode() {
  const { bench } = await import('./bench.js');
  return bench({ sources: Object.fromEntries(KERNELS.map((n) => [n, readFileSync(join(folder, `isa-check/kernels/${n}.asm`), 'utf8')])), wasm: Object.fromEntries(Object.entries(WASM).map(([k, v]) => [k, readFileSync(join(here, v))])), now: () => performance.now() });
}
if (args[0] === '--child') { console.log(JSON.stringify(await inNode())); process.exit(0); }
const run = (cmd, a) => { const r = spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 1e8 }); if (r.status !== 0) throw new Error(`${cmd}: ${r.stderr || r.stdout || r.error}`); return JSON.parse(r.stdout.trim().split('\n').pop()); };
function safari() {
  const dir = mkdtempSync(join(tmpdir(), 'perf-')), file = join(dir, 'run.mjs');
  writeFileSync(file, `import { bench } from ${JSON.stringify(join(here, 'bench.js'))};
const K = ${JSON.stringify(KERNELS)}, W = ${JSON.stringify(WASM)}; try {
const r = await bench({ sources: Object.fromEntries(K.map((n) => [n, readFile(${JSON.stringify(folder)} + '/isa-check/kernels/' + n + '.asm')])), wasm: Object.fromEntries(Object.entries(W).map(([k, v]) => [k, readFile(${JSON.stringify(here)} + v, 'binary')])), now: () => preciseTime() * 1000 });
print(JSON.stringify(r)); } catch (e) { print('"' + String(e) + '"'); quit(1); }`);
  try { return run('/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc', ['-m', file]); } finally { rmSync(dir, { recursive: true, force: true }); }
}
const WORKER = `import { bench } from '/perf-test/bench.js'; const K = ${JSON.stringify(KERNELS)}, W = ${JSON.stringify(WASM)};
const all = async (o) => Object.fromEntries(await Promise.all(o)); let body;
try { body = await bench({ now: () => performance.now(), sources: await all(K.map(async (n) => [n, await (await fetch('/isa-check/kernels/' + n + '.asm')).text()])), wasm: await all(Object.entries(W).map(async ([k, v]) => [k, await (await fetch('/perf-test/' + v)).arrayBuffer()])) }); } catch (e) { body = { error: String(e) + e.stack }; }
await fetch('/done', { method: 'POST', body: JSON.stringify({ agent: navigator.userAgent, body }) });`;
function browser(command, flags) {
  return new Promise((resolve, reject) => {
    const profile = mkdtempSync(join(tmpdir(), 'perf-')); let child;
    const finish = (fn, v) => { clearTimeout(timer); child.kill(); server.close(); server.closeAllConnections(); setTimeout(() => { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); fn(v); }, 500); };
    const timer = setTimeout(() => finish(reject, new Error('timeout')), 280e3);
    const server = createServer((q, r) => {
      if (q.url === '/done') { let s = ''; q.on('data', (c) => (s += c)); q.on('end', () => { r.end(); const d = JSON.parse(s); d.body.error ? finish(reject, new Error(d.body.error)) : finish(resolve, d.body); }); return; }
      const type = (t) => r.setHeader('content-type', t);
      if (q.url === '/') { type('text/html'); r.end(`<!doctype html><script type="module">new Worker('/worker.js', { type: 'module' });</script>`); return; }
      if (q.url === '/worker.js') { type('text/javascript'); r.end(WORKER); return; }
      const path = join(folder, q.url); try { const b = readFileSync(path.startsWith(folder) ? path : ''); type(/\.m?js$/.test(path) ? 'text/javascript' : path.endsWith('.wasm') ? 'application/wasm' : 'text/plain'); r.end(b); } catch { r.statusCode = 404; r.end(); }
    }).listen(0, '127.0.0.1', () => { child = spawn(command, [...flags(profile), `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' }); child.on('error', (e) => finish(reject, e)); });
  });
}
const WHERE = {
  node: () => run(process.execPath, [self, '--child']), slow: () => run('/usr/sbin/taskpolicy', ['-b', process.execPath, self, '--child']), safari,
  chrome: () => browser(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', (p) => ['--headless=new', `--user-data-dir=${p}`, '--no-first-run', '--no-default-browser-check']),
  firefox: () => browser(process.env.FIREFOX ?? '/Applications/Firefox.app/Contents/MacOS/firefox', (p) => ['--headless', '--no-remote', '--profile', p]),
};
const out = {}; for (const n of args.length ? args : Object.keys(WHERE)) {
  try { out[n] = await WHERE[n](); } catch (e) { console.log(`${n}: ${e.message}`); continue; }
  console.log(`\n${n}`); console.table(out[n].map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'number' ? +v.toPrecision(3) : v]))));
}
writeFileSync(join(here, 'results.json'), JSON.stringify(out, (k, v) => (typeof v === 'number' ? +v.toPrecision(4) : v), 1) + '\n');
