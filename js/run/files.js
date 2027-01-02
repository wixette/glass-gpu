// The files the Worker loads, relative to this folder. tests/run/worker.test.js computes
// the list again from their imports, so it can't fall behind.
export const WORKER_FILES = [
  "./worker.js",
  "./session.js",
  "../gpu/bits.js",
  "../gpu/config.js",
  "../gpu/isa.js",
  "../gpu/machine.js",
  "../gpu/semantics.js",
  "../gpu/sfu.js",
  "../gpu/trace.js",
  "../workloads/cube.js",
  "../workloads/mlp.js",
  "../workloads/picture.js",
  "../workloads/screen.js",
];
