# Coalescing

**Question:** should a warp's lanes share memory requests, and how (C21 in [open_questions.md](../../design/open_questions.md))?

`engine.js` is the performance test's engine with one change: a load or store makes one request per group of lanes, grouped by `cfg.merge`: `'none'` (each lane alone, as before), `'word'` (lanes reading the same word), or a line size in words. Its queue size is `cfg.qcap`.

```
node experiments/coalescing/workloads.mjs   # cube, training and MLP picture on each preset; checks 'none' equals the old engine
node experiments/coalescing/patterns.mjs    # neighbouring, scattered and strided words
```

In the tables, a cell reads *cycles (issued / waiting for memory / queue full, in % of core cycles)*. The results are in C21.
