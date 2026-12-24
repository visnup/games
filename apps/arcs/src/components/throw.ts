import type { Die } from "../dice.ts";
import { DICE } from "../game.ts";

/** In seconds: how long a die tumbles, when it bounces, and how far apart the dice leave the hand. */
export const THROW = 1;
export const BOUNCES = [0.42, 0.7, 0.88];
export const APART = 0.045;
/** How long a blank takes to dim once it lands. */
const DIM = 0.3;
const KINDS = Object.keys(DICE) as Die["kind"][];

const VERTEX = `#version 300 es
in vec2 corner;
uniform vec2 center, view;
uniform float size;
out vec2 at;
void main() {
  at = corner * 2.6;
  vec2 p = (center + vec2(at.x, -at.y) * size) / view * 2.0 - 1.0;
  gl_Position = vec4(p.x, -p.y, 0.0, 1.0);
}`;

// A die is a rounded cube from -1 to 1, found by marching along each pixel's ray. The symbols' edges tilt its surface, which carves them in.
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at;
uniform mat3 turn;
uniform float size, lift, fade, seed;
uniform bool shadow;
uniform sampler2D faces;
out vec4 color;

const float ROUND = 0.26;

// each face's cell in the texture, 3 by 3
vec2 cell(vec3 n) {
  if (n.z > 0.5) return vec2(1, 0);
  if (n.x > 0.5) return vec2(0, 1);
  if (n.y > 0.5) return vec2(1, 1);
  if (n.y < -0.5) return vec2(1, 2);
  if (n.x < -0.5) return vec2(0, 2);
  return vec2(2, 1);
}
// how much of a symbol is at p on a face, from 0 to 1
float ink(vec2 c, vec2 p, vec3 base) {
  p = clamp(p * 0.5 + 0.5, 0.01, 0.99);
  vec3 t = texture(faces, (c + vec2(p.x, 1.0 - p.y)) / 3.0).rgb;
  return clamp(dot(t - base, vec3(1) - base) / dot(vec3(1) - base, vec3(1) - base), 0.0, 1.0);
}

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
// thin scratches, each layer its own way across the face
float scratches(vec2 p) {
  float s = 0.0;
  for (float i = 0.0; i < 5.0; i++) {
    float a = 6.28 * hash(vec2(i + 1.7, 3.1));
    vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * p * vec2(0.8, 4.5) * (1.0 + 0.25 * i) + 7.0 * i;
    vec2 f = fract(q);
    float h = hash(floor(q) + i);
    float line = smoothstep(0.08, 0.01, abs(f.y - 0.5 - (h - 0.5) * 0.5 * (f.x - 0.5)));
    s += line * step(0.8, h) * h * smoothstep(0.0, 0.3, f.x) * smoothstep(1.0, 0.6, f.x);
  }
  return min(s, 1.0);
}
// the worn surface's height: dents and grain, cut by scratches
float worn(vec2 p) {
  return 0.035 * noise(p * 3.0) + 0.008 * noise(p * 12.0) + 0.002 * noise(p * 23.0) - 0.01 * scratches(p);
}

void main() {
  if (shadow) {
    float soft = 0.5 + lift * 0.6;
    vec2 q = abs(at) - 0.75;
    float d = length(max(q, 0.0));
    color = vec4(0, 0, 0, 0.6 / (1.0 + lift * 2.0) * (1.0 - smoothstep(0.0, soft, d)) * fade);
    return;
  }
  vec3 eye = vec3(0, 0, 9);
  vec3 from = eye * turn;
  vec3 ray = normalize(vec3(at, 0) - eye) * turn;
  float t = 6.0, near = 1e3;
  vec3 p = from;
  for (int i = 0; i < 48; i++) {
    vec3 x = from + ray * t;
    float d = length(max(abs(x) - (1.0 - ROUND), 0.0)) - ROUND;
    if (d < near) { near = d; p = x; }
    if (d < 0.001 || t > 12.0) break;
    t += d;
  }
  // a near miss is an edge's soft pixel
  float cover = 1.0 - clamp((near - 0.004) * size, 0.0, 1.0);
  if (cover <= 0.0) discard;

  vec3 n = normalize(sign(p) * max(abs(p) - (1.0 - ROUND), 0.0));
  vec3 a = abs(p);
  vec3 face = a.z >= a.x && a.z >= a.y ? vec3(0, 0, sign(p.z)) : a.x >= a.y ? vec3(sign(p.x), 0, 0) : vec3(0, sign(p.y), 0);
  vec3 up = abs(face.y) > 0.5 ? vec3(0, 0, -face.y) : vec3(0, 1, 0);
  vec3 right = cross(up, face);
  vec2 uv = vec2(dot(p, right), dot(p, up));
  vec2 c = cell(face);
  vec3 base = texture(faces, vec2(0.95, 0.05)).rgb;

  vec3 light = normalize(vec3(-0.45, 0.85, 1.1)) * turn;
  float e = 0.035;
  float m = ink(c, uv, base);
  vec2 slope = vec2(ink(c, uv + vec2(e, 0), base) - ink(c, uv - vec2(e, 0), base), ink(c, uv + vec2(0, e), base) - ink(c, uv - vec2(0, e), base));
  // each face of each die has its own wear
  vec2 w = uv + 13.0 * seed + 5.0 * c;
  const float g = 0.02;
  float flatness = worn(w);
  vec2 rough = vec2(worn(w + vec2(g, 0)), worn(w + vec2(0, g))) - flatness;
  n = normalize(n + 0.35 * (slope.x * right + slope.y * up) - rough.x / g * right - rough.y / g * up);
  float scuff = smoothstep(0.45, 0.8, noise(w * 2.3 + 40.0));
  float scratch = scratches(w);
  // paint rubs off along the edges, where two sides meet
  float edge = a.x + a.y + a.z - max(a.x, max(a.y, a.z)) - min(a.x, min(a.y, a.z));
  float chipped = smoothstep(0.8, 0.97, edge + 0.16 * (noise(w * 7.0) - 0.5));
  // the rim nearest the light shades the floor of the carving
  vec2 toward = normalize(vec2(dot(light, right), dot(light, up)) + 1e-4);
  float shade = m * (1.0 - ink(c, uv + toward * 0.07, base));

  vec3 look = -ray;
  float lit = max(dot(n, light), 0.0);
  float shine = max(dot(n, normalize(light + look)), 0.0);
  float rim = pow(1.0 - max(dot(n, look), 0.0), 3.0);
  // a soft window reflected in the plastic
  vec3 back = turn * reflect(ray, n);
  float window = smoothstep(0.25, 0.75, back.y) * smoothstep(1.0, 0.2, abs(back.x + 0.2));
  vec3 paint = mix(base * 1.05, vec3(0.97, 0.95, 0.9), m);
  paint = mix(paint, paint * 0.72, 0.5 * scuff * (1.0 - 0.5 * m));
  paint = mix(paint, mix(base, vec3(0.92, 0.88, 0.82), 0.45), clamp(0.55 * scratch * (1.0 - 0.7 * m) + 0.5 * chipped, 0.0, 1.0));
  float gloss = (1.0 - 0.75 * m) * (1.0 - 0.6 * scuff) * (1.0 - 0.6 * chipped);
  vec3 rgb = paint * (0.38 + 0.2 * m + 0.78 * lit) * (1.0 - 0.3 * shade) + gloss * (0.4 * pow(shine, 45.0) + 0.16 * pow(shine, 8.0) + 0.08 * window + 0.15 * rim);
  color = vec4(min(rgb, 1.0), 1.0) * cover * fade;
}`;

let textures: Promise<HTMLImageElement[]> | undefined;
/** Loads the dice's textures, once. */
export const loadDice = () =>
  (textures ??= Promise.all(
    KINDS.map(async (kind) => {
      const image = new Image();
      image.src = `/dice/${kind}.webp`;
      await image.decode();
      return image;
    }),
  ));

type Matrix = number[];
const times = (a: Matrix, b: Matrix): Matrix => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));
const about = (axis: "x" | "y" | "z", degrees: number): Matrix => {
  const [c, s] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  return { x: [1, 0, 0, 0, c, -s, 0, s, c], y: [c, 0, s, 0, 1, 0, -s, 0, c], z: [c, -s, 0, s, c, 0, 0, 0, 1] }[axis];
};
/** The turn that brings each face to the front, upright. */
const FRONT: Matrix[] = [about("x", 0), about("y", -90), about("x", 90), about("x", -90), about("y", 90), about("y", 180)];
const TILT = times(about("x", 14), about("y", 12));

/** A number from -1 to 1 that's always the same for `i` and `k`. */
const vary = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7 + 74.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};

/** How high a die is `u` of the way through its throw, from 1 in the hand to 0 on the table. */
function height(u: number) {
  const [a, b, c] = BOUNCES;
  if (u < a) return 1 - (u / a) ** 2;
  const hop = (from: number, to: number, peak: number) => peak * 4 * ((u - from) / (to - from)) * ((to - u) / (to - from));
  return u < b ? hop(a, b, 0.26) : u < c ? hop(b, c, 0.07) : 0;
}

/** Draws `dice` on a canvas in `host`, tumbling to the centers of `places`, its descendants. `still` skips the throw. Returns a function that stops and clears it. */
export function throwDice(host: HTMLElement, places: HTMLElement[], dice: Die[], still: boolean) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { premultipliedAlpha: true });
  if (!gl) return () => {};
  host.append(canvas);
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const u = { center: at("center"), view: at("view"), size: at("size"), turn: at("turn"), lift: at("lift"), fade: at("fade"), seed: at("seed"), shadow: at("shadow") };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const started = performance.now();
  const landed = THROW + (dice.length - 1) * APART;
  let frame = 0;
  let ready = false;
  const draw = () => {
    const now = still ? landed + DIM : (performance.now() - started) / 1000;
    const box = canvas.getBoundingClientRect();
    const scale = devicePixelRatio;
    const [w, h] = [Math.round(box.width * scale), Math.round(box.height * scale)];
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.view, w, h);
    const placed = dice.map((die, i) => {
      const { left, top, width, height: tall } = places[i].getBoundingClientRect();
      const t = die.fresh ? Math.min(1, Math.max(0, (now - i * APART) / THROW)) : 1;
      const away = Math.max(0, 1 - t / BOUNCES[2]);
      const lift = height(t);
      const rest = away ** 2.2;
      const blank = !Object.values(DICE[die.kind][die.face]).some(Boolean);
      const spin = [about("x", (540 + 300 * vary(i, 3)) * rest), about("y", 720 * vary(i, 4) * rest), about("z", 360 * vary(i, 5) * rest + 14 * vary(i, 6))].reduce(times);
      return {
        kind: KINDS.indexOf(die.kind),
        x: (left - box.left + width / 2 + width * (0.06 * vary(i, 7) + 2.2 * vary(i, 1) * rest)) * scale,
        y: (top - box.top + tall / 2 + width * (0.08 * vary(i, 8) + (3.4 + 0.8 * vary(i, 2)) * rest)) * scale,
        // half a die's side, in pixels
        size: (width / 2) * 0.86 * (1 + lift * 1.1) * scale,
        lift,
        seed: i + 1,
        fade: blank ? 1 - 0.6 * Math.min(1, Math.max(0, (now - i * APART - THROW) / DIM)) : 1,
        turn: times(times(TILT, spin), FRONT[die.face]),
      };
    });
    for (const shadow of [true, false])
      for (const d of placed) {
        gl.uniform1i(u.shadow, +shadow);
        gl.uniform2f(u.center, d.x + (shadow ? d.size * (0.12 + d.lift * 0.5) : 0), d.y + (shadow ? d.size * (0.3 + d.lift * 0.9) : 0));
        gl.uniform1f(u.size, d.size);
        gl.uniform1f(u.lift, d.lift);
        gl.uniform1f(u.fade, d.fade);
        gl.uniform1f(u.seed, d.seed);
        gl.uniformMatrix3fv(u.turn, true, d.turn);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, loaded[d.kind]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    if (now < landed + DIM) frame = requestAnimationFrame(draw);
  };
  const loaded: WebGLTexture[] = [];
  let stopped = false;
  void loadDice().then(
    (images) => {
      if (stopped) return;
      for (const image of images) {
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        loaded.push(texture);
      }
      ready = true;
      draw();
    },
    () => {},
  );
  const resized = new ResizeObserver(() => {
    if (!ready) return;
    cancelAnimationFrame(frame);
    draw();
  });
  resized.observe(host);
  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
    resized.disconnect();
    canvas.remove();
    // browsers keep only so many contexts
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
}
