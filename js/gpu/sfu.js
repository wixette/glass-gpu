// SIN and COS, step by step as docs/isa.md, section 5 defines them. JavaScript's own
// Math.sin may differ from browser to browser in the last bit; this never does.
import { floatOf } from "./bits.js";

const f = Math.fround;
const INV = floatOf(0x3f22f983); // 2/π
const P1 = floatOf(0x3fc90000), P2 = floatOf(0x39fda000), P3 = floatOf(0x33a22169); // π/2 in three pieces
const S1 = floatOf(0xbe2aaaa2), S2 = floatOf(0x3c088390), S3 = floatOf(0xb94c9e50);
const C1 = floatOf(0x3d2aaaa5), C2 = floatOf(0xbab60630), C3 = floatOf(0x37ccfb99);

/** @param {number} x a float32 @param {0 | 1} turn quarter turns ahead: 0 for the sine, 1 for the cosine */
function trig(x, turn) {
  if (!(x <= 8192 && x >= -8192)) return NaN;
  const k = Math.floor(f(f(x * INV) + 0.5));
  const r = f(f(f(x - f(k * P1)) - f(k * P2)) - f(k * P3));
  const z = f(r * r);
  const n = (k + turn) & 3;
  const v = n & 1
    ? f(f(1 - f(0.5 * z)) + f(f(f(f(f(C3 * z) + C2) * z) + C1) * f(z * z)))
    : f(r + f(f(r * z) * f(f(f(f(S3 * z) + S2) * z) + S1)));
  return n & 2 ? -v : v;
}

/** @param {number} x */
export const sine = (x) => trig(x, 0);
/** @param {number} x */
export const cosine = (x) => trig(x, 1);
