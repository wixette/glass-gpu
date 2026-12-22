// The picture on the screen: the cube, as the simulated GPU draws it.
import { cube, cubeReference } from "../../js/workloads/cube.js";
export function referenceCube(frame) {
  const { width, height } = cube.defaults, rgba = new Uint8Array(width * height * 4);
  cubeReference(frame, cube.defaults).forEach((c, i) => rgba.set([c >> 16, (c >> 8) & 255, c & 255, 255], i * 4));
  return { width, height, rgba };
}
