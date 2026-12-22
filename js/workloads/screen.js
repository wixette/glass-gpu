// The laptop's screen. Its size belongs to the screen, not to the GPU: the machine
// (js/gpu/) knows nothing of pictures, and a kernel is told the width as it is told any
// other number. Every workload that draws makes one picture of this size (U25).

/**
 * 16:10, as many laptops are; pixels large enough to select one, even on a phone; and few
 * enough that a picture's threads can be followed.
 */
export const SCREEN = { width: 48, height: 30 };
