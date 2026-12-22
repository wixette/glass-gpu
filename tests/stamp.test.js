// The version stamps (tools/stamp.mjs): every page names its files, and maps its
// modules, with package.json's version, and every name it maps leads to a file.

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { WORKER_FILES } from "../js/run/files.js";
import { moduleFiles, PAGES, siteFiles, stamp, stampCss, stampWorker, stylesheets } from "../tools/stamp.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const VERSION = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;

/**
 * @param {string} page
 * @returns {Record<string, string>}
 */
function importMap(page) {
  const m = readFileSync(join(ROOT, page), "utf8").match(/<script type="importmap">([\s\S]*?)<\/script>/);
  assert.ok(m, `${page} has no import map`);
  return JSON.parse(m[1]).imports;
}

/**
 * The bare names (not relative paths) the pages' scripts import.
 * @returns {Set<string>}
 */
function bareImports() {
  /** @param {string} dir @returns {string[]} */
  const walk = (dir) =>
    readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(`${dir}/${e.name}`) : e.name.endsWith(".js") ? [`${dir}/${e.name}`] : [],
    );
  const names = new Set();
  for (const file of walk("js")) {
    const src = readFileSync(join(ROOT, file), "utf8");
    for (const m of src.matchAll(/^(?:import|export)\b[^"\n]*?(?:\bfrom\s*|^import\s*)"([^".][^"]*)"/gm)) names.add(m[1]);
  }
  return names;
}

describe("version stamps", () => {
  it("every page with an import map is one tools/stamp.mjs stamps", () => {
    const found = readdirSync(ROOT).filter((f) => f.endsWith(".html") && readFileSync(join(ROOT, f), "utf8").includes('<script type="importmap">'));
    assert.deepEqual([...found].sort(), [...PAGES].sort());
  });

  for (const page of PAGES) {
    it(`${page} carries version ${VERSION} (run pnpm stamp if not)`, () => {
      const html = readFileSync(join(ROOT, page), "utf8");
      assert.equal(html, stamp(html, page, VERSION, moduleFiles()));
      assert.match(html, /<script type="module" src="[^"]+\.js\?v=/);
    });

    it(`${page}: every name in its import map leads to a file`, () => {
      for (const target of Object.values(importMap(page))) {
        const file = join(ROOT, dirname(page), target.replace(/\?v=.*$/, ""));
        assert.ok(existsSync(file), `${target} does not exist`);
      }
    });

    it(`${page}: every bare name the scripts import is in its import map`, () => {
      const map = importMap(page);
      for (const name of bareImports()) assert.ok(name in map, `"${name}" is not in the import map`);
    });
  }

  for (const sheet of stylesheets()) {
    it(`${sheet} carries version ${VERSION} in its url()s (run pnpm stamp if not)`, () => {
      const css = readFileSync(join(ROOT, sheet), "utf8");
      assert.equal(css, stampCss(css, VERSION));
    });
  }

  it(`the service worker carries version ${VERSION} and keeps every file of the site (run pnpm stamp if not)`, () => {
    const js = readFileSync(join(ROOT, "sw.js"), "utf8"), files = siteFiles();
    assert.equal(js, stampWorker(js, VERSION, files));
    for (const f of files) assert.ok(existsSync(join(ROOT, f)), `${f} does not exist`);
    // one of each kind, and all that the Worker loads
    for (const f of ["./", "css/style.css", "images/favicon.svg", "manifest.webmanifest", "images/icon-192.png", "kernels/raster.asm", "package.json", ...WORKER_FILES.map((w) => join("js/run", w).split("\\").join("/"))]) assert.ok(files.includes(f), `${f} is not kept`);
    assert.equal(files.filter((f) => f.endsWith(".woff2")).length, 6);
  });

  it("stamping a stylesheet stamps local url()s only, once", () => {
    const css = 'src: url(../vendor/f.woff2) format("woff2"), url("a.png?v=1"); background: url(https://x.org/y.png), url(#m);';
    const once = stampCss(css, "9.9.9");
    assert.equal(once, 'src: url(../vendor/f.woff2?v=9.9.9) format("woff2"), url("a.png?v=9.9.9"); background: url(https://x.org/y.png), url(#m);');
    assert.equal(stampCss(once, "9.9.9"), once);
  });

  it("stamping a stamped page changes nothing", () => {
    const html = readFileSync(join(ROOT, "index.html"), "utf8");
    const once = stamp(html, "index.html", "9.9.9", moduleFiles());
    assert.equal(stamp(once, "index.html", "9.9.9", moduleFiles()), once);
    assert.ok(once.includes('href="css/style.css?v=9.9.9"'));
    assert.ok(!once.includes("?v=" + VERSION + '"') || VERSION === "9.9.9");
  });
});
