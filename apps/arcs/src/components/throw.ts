import type { Die } from "../dice.ts";
import { DICE } from "../game.ts";

/** A die on the table. One without a face hasn't been rolled. */
export type Laid = Pick<Die, "kind"> & Partial<Die>;

/** In seconds: how long a die is in motion, when it bounces, as parts of that, and how far apart the dice leave the table. */
export const THROW = 1.4;
export const BOUNCES = [0.62, 0.82, 0.94];
export const APART = 0.045;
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
  for (float i = 0.0; i < 3.0; i++) {
    float a = 6.28 * hash(vec2(i + 1.7, 3.1));
    vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * p * vec2(0.8, 4.5) * (1.0 + 0.25 * i) + 7.0 * i;
    vec2 f = fract(q);
    float h = hash(floor(q) + i);
    float line = smoothstep(0.08, 0.01, abs(f.y - 0.5 - (h - 0.5) * 0.5 * (f.x - 0.5)));
    s += line * step(0.86, h) * h * smoothstep(0.0, 0.3, f.x) * smoothstep(1.0, 0.6, f.x);
  }
  return min(s, 1.0);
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
  n = normalize(n + 0.35 * (slope.x * right + slope.y * up));
  float scuff = smoothstep(0.35, 0.8, 0.65 * noise(w * 2.3 + 40.0) + 0.35 * noise(w * 9.0));
  float scratch = scratches(w);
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
  paint = mix(paint, vec3(0.9, 0.87, 0.82), (0.07 * scuff + 0.16 * scratch) * (1.0 - m));
  float gloss = (1.0 - 0.75 * m) * (1.0 - 0.6 * scuff);
  vec3 rgb = paint * (0.38 + 0.2 * m + 0.78 * lit) * (1.0 - 0.3 * shade) + gloss * (0.3 * pow(shine, 50.0) + 0.1 * pow(shine, 8.0) + 0.05 * window + 0.12 * rim);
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
/** The turns about x and y that bring each face to the front, upright. */
const FRONT = [
  [0, 0],
  [0, -90],
  [90, 0],
  [-90, 0],
  [0, 90],
  [0, 180],
];
const TILT = times(about("x", 14), about("y", 12));

/** A number from -1 to 1 that's always the same for `i` and `k`. */
const vary = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7 + 74.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};

/** How high a die is `u` of the way through its throw: up off the table, down, and two bounces. */
function height(u: number) {
  const [a, b, c] = BOUNCES;
  const hop = (from: number, to: number, peak: number) => peak * 4 * ((u - from) / (to - from)) * ((to - u) / (to - from));
  return u < a ? hop(0, a, 1.3) : u < b ? hop(a, b, 0.22) : u < c ? hop(b, c, 0.05) : 0;
}

const blank = (kind: Die["kind"], face: number) => !Object.values(DICE[kind][face]).some(Boolean);

type Body = {
  kind: Die["kind"];
  seed: number;
  face: number;
  place: HTMLElement | null;
  x: number;
  y: number;
  width: number;
  opacity: number;
  /** Its last throw. */ thrown?: { at: number; from: number; pace: number };
  rolled: boolean;
};

/** A canvas in `host` with dice on it. `lay` puts `dice` at the centers of `places`, descendants of `host`: new dice fade in, missing ones fade out, and the rest slide over. `toss` seconds later it throws the fresh ones. They take `pace` times as long to land. */
export function diceTable(host: HTMLElement, still: boolean) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { premultipliedAlpha: true });
  if (!gl) return { lay: () => {}, clear: () => {} };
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

  let bodies: Body[] = [];
  let made = 0;
  let frame = 0;
  let last = 0;
  const textures: WebGLTexture[] = [];
  const draw = () => {
    const now = performance.now() / 1000;
    const ease = still ? 1 : 1 - Math.exp(-10 * (now - last));
    last = now;
    const box = canvas.getBoundingClientRect();
    const scale = devicePixelRatio;
    const [w, h] = [Math.round(box.width * scale), Math.round(box.height * scale)];
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.view, w, h);
    let moving = false;
    const placed = bodies.map((b) => {
      const t = b.thrown ? Math.min(1, Math.max(0, (now - b.thrown.at) / (THROW * b.thrown.pace))) : 1;
      const target = !b.place ? 0 : b.rolled && t === 1 && blank(b.kind, b.face) ? 0.7 : 1;
      b.opacity += (target - b.opacity) * ease;
      if (b.place) {
        const { left, top, width, height } = b.place.getBoundingClientRect();
        const [x, y] = [left - box.left + width / 2, top - box.top + height / 2];
        const by = Number.isNaN(b.x) ? 1 : ease;
        if (by === 1) [b.x, b.y, b.width] = [x, y, width];
        b.x += (x - b.x) * by;
        b.y += (y - b.y) * by;
        b.width += (width - b.width) * by;
        moving ||= Math.abs(x - b.x) + Math.abs(y - b.y) + Math.abs(width - b.width) > 0.2;
      }
      moving ||= t < 1 || Math.abs(target - b.opacity) > 0.01;
      const i = b.seed;
      const lift = height(t);
      // whole turns at first, so it leaves the table from how it lay
      const rest = Math.max(0, 1 - t / BOUNCES[2]) ** 1.5;
      const way = (k: number) => (vary(i, k) < 0 ? -360 : 360);
      const [from, to] = [FRONT[b.thrown?.from ?? b.face], FRONT[b.face]];
      const turn = [
        TILT,
        about("x", 2 * way(3) * rest),
        about("y", way(4) * rest),
        about("z", way(5) * rest + 14 * vary(i, 6)),
        about("x", to[0] + (from[0] - to[0]) * rest),
        about("y", to[1] + (from[1] - to[1]) * rest),
      ].reduce(times);
      const drift = Math.sin(Math.PI * Math.min(1, t / BOUNCES[2]));
      const x = b.x + b.width * (0.06 * vary(i, 7) + 0.5 * vary(i, 1) * drift);
      const y = b.y + b.width * (0.08 * vary(i, 8) + 0.3 * vary(i, 2) * drift);
      // half a die's side, in pixels
      const size = (b.width / 2) * 0.86 * (1 + lift * 0.9);
      return { kind: KINDS.indexOf(b.kind), x, y, up: b.width * lift * 1.3, size, lift, seed: i, fade: b.opacity, turn };
    });
    // the highest over the rest
    placed.sort((a, b) => a.lift - b.lift);
    for (const shadow of [true, false])
      for (const d of placed) {
        gl.uniform1i(u.shadow, +shadow);
        gl.uniform2f(u.center, (d.x + (shadow ? d.size * (0.12 + d.lift * 0.4) : 0)) * scale, (d.y + (shadow ? d.size * 0.3 : -d.up)) * scale);
        gl.uniform1f(u.size, d.size * scale);
        gl.uniform1f(u.lift, d.lift);
        gl.uniform1f(u.fade, d.fade);
        gl.uniform1f(u.seed, d.seed);
        gl.uniformMatrix3fv(u.turn, true, d.turn);
        gl.bindTexture(gl.TEXTURE_2D, textures[d.kind]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    bodies = bodies.filter((b) => b.place || b.opacity > 0.01);
    frame = moving ? requestAnimationFrame(draw) : 0;
  };
  const wake = () => {
    if (frame || !textures.length) return;
    last = performance.now() / 1000;
    draw();
  };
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
        textures.push(texture);
      }
      wake();
    },
    () => {},
  );
  const resized = new ResizeObserver(wake);
  resized.observe(host);

  const lay = (dice: Laid[], places: HTMLElement[], toss = 0, pace = 1) => {
    const now = performance.now() / 1000;
    const free = bodies.filter((b) => b.place);
    for (const b of free) b.place = null;
    const take = (match: (b: Body) => boolean) => {
      const i = free.findIndex(match);
      return i < 0 ? undefined : free.splice(i, 1)[0];
    };
    // a reroll's kept dice first, so each stays the die that shows its face
    const order = dice.map((die, i) => ({ die, i })).sort((a, b) => +!!a.die.fresh - +!!b.die.fresh);
    let thrown = 0;
    for (const { die, i } of order) {
      let b = (die.face !== undefined && !die.fresh && take((b) => b.kind === die.kind && b.face === die.face)) || take((b) => b.kind === die.kind);
      if (!b) {
        const seed = ++made;
        const faces = [0, 1, 2, 3, 4, 5].filter((f) => !blank(die.kind, f));
        b = { kind: die.kind, seed, face: die.fresh ? faces[seed % faces.length] : (die.face ?? faces[seed % faces.length]), place: null, x: NaN, y: NaN, width: 0, opacity: 0, rolled: false };
        bodies.push(b);
      }
      b.place = places[i];
      b.rolled = die.face !== undefined;
      b.thrown = die.fresh && !still ? { at: now + toss + thrown++ * APART * pace, from: b.face, pace } : undefined;
      b.face = die.face ?? b.face;
    }
    wake();
  };
  return {
    lay,
    clear: () => {
      stopped = true;
      cancelAnimationFrame(frame);
      resized.disconnect();
      canvas.remove();
      // browsers keep only so many contexts
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
