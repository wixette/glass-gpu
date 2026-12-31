// What the Program view says of each instruction (U76).
import assert from "node:assert/strict";
import { test } from "node:test";
import { INSTRUCTIONS } from "../../js/gpu/isa.js";
import { NAMES, helpOf } from "../../js/ui/help.js";
import { check, nameIn } from "../../js/ui/source.js";
import { KERNELS, SOURCES } from "../kernels.js";

test("each instruction, and what else can be written, is explained", () => {
  assert.ok(NAMES.length > INSTRUCTIONS.length);
  for (const name of [...NAMES, "label"]) {
    const help = helpOf(name);
    assert.ok(help?.says && help.syntax, name);
    assert.ok(name === "label" || help.syntax.startsWith(name), help.syntax);
  }
  assert.equal(helpOf("MOVE"), null);
});

test("every line of the kernels with an instruction has its help", () => {
  for (const [kernel, { args }] of Object.entries(KERNELS)) {
    const source = SOURCES[kernel], rows = source.split("\n"), { lines, errors } = check(source, kernel, args);
    assert.deepEqual(errors, []);
    for (const l of lines) assert.ok(helpOf(nameIn(rows[l - 1])), rows[l - 1]);
  }
});
