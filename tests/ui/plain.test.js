// The kernels in plain words (U15): every instruction of the kernels belongs to
// exactly one sentence, and every sentence is in the English file.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { assemble } from "../../js/gpu/asm.js";
import en from "../../js/l10n/en.js";
import { sentencesOf } from "../../js/ui/plain.js";
import { RUNS, fileOf } from "../../js/run/gpu.js";

test("every instruction of the kernels is in exactly one sentence, and every sentence has words", () => {
  for (const name of Object.keys(RUNS).flatMap((r) => RUNS[/** @type {import("../../js/run/gpu.js").Runs} */ (r)].workload.kernels.map((k) => fileOf(/** @type {any} */ (r), k)))) {
    const source = readFileSync(new URL(`../../kernels/${name}.asm`, import.meta.url), "utf8"), p = assemble(source, name);
    const { of, count, errors } = sentencesOf(source, p.lines);
    assert.deepEqual(errors, [], name);
    assert.ok(count >= 4 && count <= 10, `${name} has ${count} sentences`);
    assert.ok([...of].every((n) => n >= 1 && n <= count));
    for (let n = 1; n <= count; n++) assert.ok(`plain.${name}.${n}` in en, `plain.${name}.${n}`);
    assert.ok(!(`plain.${name}.${count + 1}` in en), `no sentence ${count + 1} for ${name}`);
  }
});

test("marks out of order, sentences without instructions and instructions before the first are found", () => {
  const p = assemble("ADD r1, r1, r1\n;@ 1\nADD r1, r1, r1\n;@ 3\n;@ 4\nEXIT", "x");
  assert.deepEqual(sentencesOf("ADD r1, r1, r1\n;@ 1\nADD r1, r1, r1\n;@ 3\n;@ 4\nEXIT", p.lines).errors, [
    "line 4: sentence 3 where 2 was expected", "instruction 0 comes before the first sentence", "sentence 2 has no instruction", "sentence 3 has no instruction",
  ]);
});
