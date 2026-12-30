// The kernels in plain words (U15): each kernel has a few sentences, in the language files as
// `plain.<kernel>.<n>`, which the page shows as comments over its parts (U64). The source marks where each begins, with a
// comment line `;@ n`; every instruction belongs to the last sentence marked before it.

/**
 * Which sentence each instruction belongs to, from 1, and what is wrong with the marks.
 * @param {string} source @param {ArrayLike<number>} lines  each instruction's line of source, from 1
 */
export function sentencesOf(source, lines) {
  const marks = source.split(/\r?\n/).map((s) => /^\s*;@\s*(\d+)\s*$/.exec(s)?.[1]);
  /** @type {string[]} */ const errors = [];
  let expected = 1;
  marks.forEach((m, i) => {
    if (m === undefined) return;
    if (Number(m) !== expected) errors.push(`line ${i + 1}: sentence ${m} where ${expected} was expected`);
    expected = Number(m) + 1;
  });
  const count = expected - 1, of = new Int8Array(lines.length), used = new Set();
  let at = 0, line = 0;
  Array.from(lines).forEach((l, pc) => {
    for (; line < l; line++) if (marks[line] !== undefined) at = Number(marks[line]);
    if (!at) errors.push(`instruction ${pc} comes before the first sentence`);
    of[pc] = at;
    used.add(at);
  });
  for (let n = 1; n <= count; n++) if (!used.has(n)) errors.push(`sentence ${n} has no instruction`);
  return { of, count, errors };
}
