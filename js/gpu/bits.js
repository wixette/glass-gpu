// A register holds 32 bits without a type. These turn a float into its bits and back.

const ints = new Int32Array(1);
const floats = new Float32Array(ints.buffer);

/** The one NaN that instructions compute (docs/isa.md, section 1). */
export const NAN_BITS = 0x7fc00000;

/** The bits of x, rounded to single precision. @param {number} x */
export function bitsOf(x) {
  if (Number.isNaN(x)) return NAN_BITS;
  floats[0] = x;
  return ints[0];
}

/** The float that these 32 bits stand for. @param {number} bits */
export function floatOf(bits) {
  ints[0] = bits;
  return floats[0];
}

/** 32 bits as the text 0x…, for messages and listings. @param {number} bits */
export const hex = (bits) => `0x${(bits >>> 0).toString(16).padStart(8, "0")}`;
