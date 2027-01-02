// The page without a network (U45, docs/app-architecture.md, section 5). The browser keeps this
// script after the first visit, and asks it for every file of the site.
//
// - The page itself comes from the network whenever there is one, so whoever is online always
//   has the newest release. Without a network, or if it takes too long, its copy opens.
// - Its other files come from the copy, if they are of the same version. A release's names are
//   new (tools/stamp.mjs), so they are never mixed up with an older copy.
// - A new release changes this script, so the browser takes the new one and all its files in
//   the background, and then lets go of the old ones.
//
// js/main.js registers it on the real site only: while one works on the page, a copy would
// only be in the way. tools/try-offline.mjs tries it.

// pnpm stamp writes these two (tools/stamp.mjs).
const VERSION = "1.1.0";
const FILES = [
  "./",
  "css/fonts.css",
  "css/style.css",
  "images/apple-touch-icon.png",
  "images/favicon.svg",
  "images/icon-192.png",
  "images/icon-512.png",
  "images/icon-maskable-512.png",
  "images/logo-text.svg",
  "images/logo.svg",
  "images/tu104.jpg",
  "js/early.js",
  "js/gpu/asm.js",
  "js/gpu/bits.js",
  "js/gpu/config.js",
  "js/gpu/isa.js",
  "js/gpu/machine.js",
  "js/gpu/semantics.js",
  "js/gpu/sfu.js",
  "js/gpu/trace.js",
  "js/l10n/de.js",
  "js/l10n/en.js",
  "js/l10n/es.js",
  "js/l10n/fr.js",
  "js/l10n/it.js",
  "js/l10n/ja.js",
  "js/l10n/ko.js",
  "js/l10n/l10n.js",
  "js/l10n/pt-BR.js",
  "js/l10n/zh-TW.js",
  "js/l10n/zh.js",
  "js/main.js",
  "js/run/client.js",
  "js/run/files.js",
  "js/run/gpu.js",
  "js/run/session.js",
  "js/run/worker.js",
  "js/scene/laptop.js",
  "js/scene/logo.js",
  "js/scene/pose.js",
  "js/scene/stage.js",
  "js/teach/lessons.js",
  "js/teach/player.js",
  "js/ui/carried.js",
  "js/ui/chip.js",
  "js/ui/code.js",
  "js/ui/compare.js",
  "js/ui/core.js",
  "js/ui/dropdown.js",
  "js/ui/editor.js",
  "js/ui/fade.js",
  "js/ui/frozen.js",
  "js/ui/help.js",
  "js/ui/ink.js",
  "js/ui/laptop.js",
  "js/ui/lessons.js",
  "js/ui/link.js",
  "js/ui/mine.js",
  "js/ui/network.js",
  "js/ui/page.js",
  "js/ui/page/controls.js",
  "js/ui/page/dialogs.js",
  "js/ui/page/dock.js",
  "js/ui/page/dom.js",
  "js/ui/page/edge.js",
  "js/ui/page/editor.js",
  "js/ui/page/lesson.js",
  "js/ui/page/panel.js",
  "js/ui/page/place.js",
  "js/ui/page/program.js",
  "js/ui/page/run.js",
  "js/ui/page/select.js",
  "js/ui/page/state.js",
  "js/ui/page/texts.js",
  "js/ui/page/time.js",
  "js/ui/page/view.js",
  "js/ui/paint.js",
  "js/ui/plain.js",
  "js/ui/refs.js",
  "js/ui/source.js",
  "js/ui/spoken.js",
  "js/ui/theme.js",
  "js/ui/views.js",
  "js/workloads/cube.js",
  "js/workloads/mlp.js",
  "js/workloads/picture.js",
  "js/workloads/regions.js",
  "js/workloads/screen.js",
  "kernels/ball.asm",
  "kernels/cylinder.asm",
  "kernels/mlp_color.asm",
  "kernels/mlp_gradient.asm",
  "kernels/mlp_infer.asm",
  "kernels/mlp_update.asm",
  "kernels/raster.asm",
  "kernels/ripples.asm",
  "kernels/triangle.asm",
  "kernels/vertex.asm",
  "manifest.webmanifest",
  "package.json",
  "vendor/material-symbols/icons.js",
  "vendor/roboto-flex/files/roboto-flex-cyrillic-ext-wdth-normal.woff2",
  "vendor/roboto-flex/files/roboto-flex-cyrillic-wdth-normal.woff2",
  "vendor/roboto-flex/files/roboto-flex-greek-wdth-normal.woff2",
  "vendor/roboto-flex/files/roboto-flex-latin-ext-wdth-normal.woff2",
  "vendor/roboto-flex/files/roboto-flex-latin-wdth-normal.woff2",
  "vendor/roboto-flex/files/roboto-flex-vietnamese-wdth-normal.woff2",
  "vendor/three/build/three.core.js",
  "vendor/three/build/three.module.js",
  "vendor/three/examples/jsm/controls/OrbitControls.js",
];

/** This script, as what it is: the type check knows only pages. */
const worker = /** @type {any} */ (self);
const HOME = new URL("./", self.location.href).href;
// other simulators of the series are on the same site, with copies of their own
const OURS = "glass-gpu ", CACHE = OURS + VERSION;
/** How long the page may take to come from the network, in ms, before its copy opens. */
const PATIENCE = 3000;
const KEPT = new Set(FILES.map((f) => new URL(f, HOME).href));

/** Is this the page of our own version? @param {string} html */
const isOurs = (html) => html.includes(`js/main.js?v=${VERSION}"`);
/** @param {string} url  without what is after ? */
const copyOf = async (url) => (await caches.open(CACHE)).match(url);

/**
 * The page that was opened last came from the network, and is of another version: the files that
 * have no version in their names, which are the Worker's, must then come from there too.
 * The browser may stop this script between two of them, so the cache keeps it as well.
 * @type {boolean | null}  null: this script has just been started again
 */
let other = null;
const MARK = `${HOME}?other-version`;
const isOther = async () => (other ??= !!(await copyOf(MARK)));
/** @param {boolean} is */
async function opened(is) {
  other = is;
  try {
    const cache = await caches.open(CACHE);
    await (is ? cache.put(MARK, new Response("")) : cache.delete(MARK));
  } catch { /* no room: it is known for as long as this script runs */ }
}

self.addEventListener("install", (/** @type {any} */ e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // all of them, or none: if one fails, the browser tries again at a later visit
    await Promise.all([...KEPT].map(async (url) => {
      const r = await fetch(`${url}?v=${VERSION}`, url === HOME ? { cache: "no-cache" } : {});
      if (!r.ok || (url === HOME && !isOurs(await r.clone().text()))) throw new Error(`${url} isn't there in version ${VERSION}`);
      await cache.put(url, r);
    }));
    await worker.skipWaiting();
  })());
});

self.addEventListener("activate", (/** @type {any} */ e) => {
  e.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith(OURS) && name !== CACHE) await caches.delete(name);
    await worker.clients.claim();
  })());
});

/** @param {Request} request */
async function page(request) {
  // GitHub lets a browser keep the page for ten minutes. Always asking whether it is still the
  // newest costs little, and an old page never meets the files of a release that came since.
  const network = fetch(request.url, { cache: "no-cache" }).then(async (r) => {
    if (!r.ok) throw new Error(`${r.status}`);
    return { r, ours: isOurs(await r.clone().text()) };
  });
  try {
    const { r, ours } = await Promise.race([network, new Promise((_, late) => setTimeout(late, PATIENCE))]);
    await opened(!ours);
    return r;
  } catch {
    const copy = await copyOf(HOME);
    if (!copy) return fetch(request);
    network.catch(() => {});
    await opened(false);
    return copy;
  }
}

self.addEventListener("fetch", (/** @type {any} */ e) => {
  const { request } = e, { origin, pathname, searchParams } = new URL(request.url), url = origin + pathname, v = searchParams.get("v");
  if (request.method !== "GET") return;
  if (request.mode === "navigate") {
    if (url === HOME || url === `${HOME}index.html`) e.respondWith(page(request));
  } else if (KEPT.has(url) && (!v || v === VERSION)) {
    e.respondWith((async () => (!v && await isOther() ? undefined : copyOf(url)))().then((copy) => copy ?? fetch(request)));
  }
});
