// engine.c behind the same interface as engine.js. One instance per configuration.
export async function createWasmEngine(bytes, cfg) {
  const { instance: { exports: x } } = await WebAssembly.instantiate(bytes), B = x.memory.buffer, ints = (at, n) => new Int32Array(B, at, n);
  x.configure(cfg.cores, cfg.lanes, cfg.warps, cfg.blocks, cfg.channels, cfg.latency, cfg.alu, cfg.sfu, cfg.occupy);
  const mem = ints(x.memory_at(), 65536), bank = ints(x.bank_at(), 64), program = ints(x.program_at(), 4096 * 8), totals = ints(x.totals_at(), 16 + cfg.cores * 8);
  const why = new Uint8Array(B, x.why_at(), (1 << 20) * cfg.cores), depth = new Uint8Array(B, x.depth_at(), (1 << 20) * cfg.channels); let loaded = null;
  return {
    mem, totals, why, depth, cfg, get cycle() { return x.cycles(); },
    begin(p, args, threads, blocksize) { if (p !== loaded) { program.set(p); loaded = p; } bank.fill(0); bank.set(args); x.begin(p.length / 8, threads, blocksize); },
    run(limit) { const r = x.run(limit); if (r < 0) throw new Error(`fault ${x.fault_at()}`); return r; },
  };
}
