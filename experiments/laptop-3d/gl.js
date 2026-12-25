// Our own renderer: WebGL 2, no library. Three programs: the laptop, the picture on its
// screen, and the shadow under it.
import { BODY, EYE, SCREEN, cameraOf, onLid } from "./model.js";

const PLACE = `uniform vec3 target, right, up, to; uniform vec4 view; uniform vec2 room; // view: scale, cx, cy
vec4 place(vec3 p) { vec3 q = p - target; float d = dot(q, to), w = 1.0 - d / ${EYE.toFixed(1)}; vec2 s = 2.0 * view.x / room * vec2(dot(q, right), dot(q, up)); return vec4((2.0 * view.y / room.x - 1.0) * w + s.x, (1.0 - 2.0 * view.z / room.y) * w + s.y, -d / 1000.0, w); }`;
const TONE = `vec3 tone(vec3 c) { return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }`;
const PROGRAMS = {
  body: [`#version 300 es
${PLACE}
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 c; layout(location=3) in vec3 m;
out vec3 P, N, C, M; void main() { P = p; N = n; C = c; M = m; gl_Position = place(p); }`, `#version 300 es
precision highp float; in vec3 P, N, C, M; out vec4 o; uniform vec3 eye, glow, screen, chip; ${TONE}
// what a face reflects: a dim room with a large lamp at the upper left, a strip at the right and one behind
vec3 roomLight(vec3 d, float blur) {
  vec3 c = mix(vec3(0.02, 0.03, 0.034), vec3(0.11, 0.135, 0.145), smoothstep(-0.4, 1.0, d.y));
  float s = 0.05 + blur * 0.5;
  c += vec3(1.5, 1.45, 1.35) * smoothstep(0.86 - s, 0.86 + s * 0.35, dot(d, normalize(vec3(-0.45, 0.75, 0.5))));
  c += vec3(0.6, 0.72, 0.8) * smoothstep(0.93 - s, 0.93 + s * 0.4, dot(d, normalize(vec3(0.85, 0.35, 0.2))));
  c += vec3(0.5, 0.6, 0.66) * smoothstep(0.9 - s, 0.9 + s * 0.4, dot(d, normalize(vec3(0.1, 0.5, -0.9))));
  return c;
}
void main() {
  vec3 n = normalize(N), v = normalize(eye - P);
  float gloss = M.x, edge = pow(1.0 - max(dot(n, v), 0.0), 5.0);
  // the lamp hangs near, so the light falls off across the deck
  vec3 lamp = vec3(-260.0, 520.0, 330.0) - P; float near = 500.0 * 500.0 / dot(lamp, lamp);
  vec3 light = mix(vec3(0.07, 0.095, 0.105), vec3(0.24, 0.28, 0.30), n.y * 0.5 + 0.5) + vec3(1.0, 0.95, 0.88) * max(dot(n, normalize(lamp)), 0.0) * near * 0.85 + vec3(0.16, 0.24, 0.28) * max(dot(n, normalize(vec3(0.3, 0.25, -1.0))), 0.0);
  // the screen and the chip shine on what is near them
  vec3 s = screen - P; light += glow * max(dot(n, normalize(s)), 0.0) * smoothstep(420.0, 60.0, length(s)) * 1.6;
  light += vec3(0.2, 0.9, 0.65) * chip.z * smoothstep(100.0, 30.0, length(P.xz - chip.xy)) * step(0.0, P.y) * 0.5;
  vec3 c = C * light * M.z + roomLight(reflect(-v, n), 1.0 - gloss) * mix(0.03, 0.4, edge) * (0.25 + gloss) * M.z;
  o = vec4(tone(mix(c, C, M.y)), 1.0);
}`],
  screen: [`#version 300 es
${PLACE}
layout(location=0) in vec3 p; layout(location=1) in vec2 t; out vec2 T; void main() { T = t; gl_Position = place(p); }`, `#version 300 es
precision highp float; in vec2 T; out vec4 o; uniform sampler2D picture; uniform vec2 size;
// each pixel with thin lines around it, smooth at every size and angle
void main() {
  vec2 q = T * size, w = fwidth(q), f = abs(fract(q) - 0.5); vec3 c = texelFetch(picture, ivec2(clamp(q, vec2(0.0), size - 1.0)), 0).rgb;
  vec2 line = smoothstep(vec2(0.5) - w * 1.2, vec2(0.5) - w * 0.2, f); float k = max(line.x, line.y) * smoothstep(0.3, 0.12, max(w.x, w.y));
  o = vec4(mix(c, vec3(0.031, 0.063, 0.071), k * 0.8), 1.0);
}`],
  floor: [`#version 300 es
${PLACE}
layout(location=0) in vec2 p; out vec2 P; void main() { P = p; gl_Position = place(vec3(p.x, ${(-BODY.thick - 2.4).toFixed(1)}, p.y)); }`, `#version 300 es
precision highp float; in vec2 P; out vec4 o;
float away(vec2 p, vec2 half_, float r) { vec2 d = abs(p) - half_ + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
void main() { float d = away(P - vec2(10.0, ${(BODY.deep / 2).toFixed(1)}), vec2(${BODY.half.toFixed(1)}, ${(BODY.deep / 2).toFixed(1)}), 16.0);
  float near = smoothstep(14.0, -6.0, d) * 0.75, far = smoothstep(130.0, -40.0, d); float pool = smoothstep(430.0, 60.0, length(P - vec2(-20.0, 150.0))), shade = max(near, far * far * 0.7);
  vec3 c = vec3(0.115, 0.165, 0.178) * pool * pool * (1.0 - shade); o = vec4(c, max(shade * pool, pool * pool * 0.6)); }`],
};

export function createRenderer(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return null;
  const make = ([vs, fs]) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.linkProgram(p);
    return { p, u: new Proxy({}, { get: (t, k) => t[k] ??= gl.getUniformLocation(p, k) }) };
  };
  const programs = Object.fromEntries(Object.entries(PROGRAMS).map(([k, v]) => [k, make(v)]));
  const mesh = (sizes) => {
    const vao = gl.createVertexArray(), b = gl.createBuffer(), stride = sizes.reduce((x, y) => x + y, 0); let count = 0;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    sizes.reduce((from, n, i) => (gl.enableVertexAttribArray(i), gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, from * 4), from + n), 0);
    return { set(data) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); count = data.length / stride; }, draw() { gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, count); }, get count() { return count; } };
  };
  const body = mesh([3, 3, 3, 3]), cores = mesh([3, 3, 3, 3]), screen = mesh([3, 2]), floor = mesh([2]);
  const w = SCREEN.wide / 2, y0 = SCREEN.bottom, y1 = y0 + SCREEN.tall, q = [[-w, y0, 0, 1], [w, y0, 1, 1], [w, y1, 1, 0], [-w, y0, 0, 1], [w, y1, 1, 0], [-w, y1, 0, 0]];
  screen.set(new Float32Array(q.flatMap(([x, y, a, b]) => [...onLid(x, y, 1), a, b])));
  floor.set(new Float32Array([[-460, -290], [420, -290], [420, 590], [-460, -290], [420, 590], [-460, 590]].flat()));
  const texture = gl.createTexture(); let size = [1, 1], glow = [0, 0, 0];
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return {
    gl, setBody: body.set, setCores: cores.set, get triangles() { return (body.count + cores.count) / 3; },
    /** @param {Uint8Array} rgba */
    setPicture(rgba, width, height) {
      size = [width, height];
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      glow = [0, 1, 2].map((c) => { let s = 0; for (let i = c; i < rgba.length; i += 4) s += (rgba[i] / 255) ** 2.2; return s / (rgba.length / 4); });
    },
    draw(pose, W, H, busy, chip) {
      const dpr = Math.min(devicePixelRatio || 1, 2), cam = cameraOf(pose);
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const use = ({ p, u }) => { gl.useProgram(p); gl.uniform3fv(u.target, pose.target); gl.uniform3fv(u.right, cam.right); gl.uniform3fv(u.up, cam.up); gl.uniform3fv(u.to, cam.to); gl.uniform4f(u.view, pose.scale, pose.cx, pose.cy, 0); gl.uniform2f(u.room, W, H); return u; };
      if (pose.pitch > 0) { use(programs.floor); gl.enable(gl.BLEND); gl.depthMask(false); floor.draw(); gl.depthMask(true); gl.disable(gl.BLEND); }
      const u = use(programs.body); gl.uniform3fv(u.eye, cam.eye); gl.uniform3fv(u.glow, glow); gl.uniform3fv(u.screen, onLid(0, 130, 2)); gl.uniform3f(u.chip, chip.x, chip.z, busy);
      body.draw(); cores.draw();
      const s = use(programs.screen); gl.uniform2fv(s.size, size); screen.draw();
    },
  };
}
