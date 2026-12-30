import { rad } from "./arrange.ts";
import type { Die } from "../dice.ts";
import { DICE } from "../game.ts";

/** A die on the table. One without a face hasn't been rolled. */
export type Laid = Pick<Die, "kind"> & Partial<Die>;

/** In seconds: how long a die is in motion, when it bounces, as parts of that, and how far apart the dice leave the table. */
export const THROW = 0.93;
const BOUNCES = [0.62, 0.82, 0.94];
export const APART = 0.03;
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

// A die is a rounded cube from -1 to 1, found by marching along each pixel's ray. It's drawn flat: an ink outline, one tone a face, and dry paint.
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at;
uniform mat3 turn;
uniform float size, lift, fade, seed;
uniform bool shadow;
uniform sampler2D faces;
out vec4 color;

const float ROUND = 0.26, LINE = 0.075;
const vec3 INK = vec3(0.07, 0.05, 0.12), CREAM = vec3(0.97, 0.94, 0.87);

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
void main() {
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
  // the outline is the near misses, and a pen's width wavers
  float px = 1.0 / size;
  float waver = 0.035 * (noise(at * 3.0 + seed * 7.0) - 0.5);
  float cover = 1.0 - smoothstep(-px, px, near - LINE - waver);
  if (cover <= 0.0) discard;
  if (shadow) {
    color = vec4(0, 0, 0, 0.45 / (1.0 + lift) * cover * fade);
    return;
  }

  vec3 a = abs(p);
  // outside the conditional: Edge 159 can drop WebGL compiling sign() inside one, github.com/Batushn/airmode/pull/1
  vec3 s = sign(p);
  vec3 face = a.z >= a.x && a.z >= a.y ? vec3(0, 0, s.z) : a.x >= a.y ? vec3(s.x, 0, 0) : vec3(0, s.y, 0);
  vec3 up = abs(face.y) > 0.5 ? vec3(0, 0, -face.y) : vec3(0, 1, 0);
  vec3 right = cross(up, face);
  vec2 uv = vec2(dot(p, right), dot(p, up));
  vec2 c = cell(face);
  vec3 base = texture(faces, vec2(0.95, 0.05)).rgb;

  float front = dot(face, vec3(0, 0, 1) * turn);
  float lit = dot(face, normalize(vec3(0.1, 0.9, 0.7)) * turn);
  float tone = front > 0.7 ? 1.0 : lit > 0.62 ? 1.25 : lit > 0.3 ? 0.74 : 0.5;
  // a side seen edge-on would show its symbols as specks
  float m = smoothstep(0.35, 0.65, ink(c, uv, base)) * smoothstep(0.1, 0.3, front);
  float largest = max(a.x, max(a.y, a.z));
  float second = a.x + a.y + a.z - largest - min(a.x, min(a.y, a.z));
  float edge = 1.0 - smoothstep(0.03, 0.03 + 2.0 * px, largest - second + 0.6 * waver);
  // where the paint missed the paper, its own way on each face of each die
  float dry = smoothstep(0.72, 0.9, 0.6 * noise(uv * 5.0 + seed * 11.0 + 3.0 * c) + 0.4 * noise(uv * 22.0 + seed));

  vec3 rgb = mix(base * tone, mix(base, CREAM, 0.35), front > 0.7 ? 0.45 * dry : 0.0);
  rgb = mix(rgb, CREAM * min(1.0, 0.6 + 0.4 * tone), m);
  rgb = mix(rgb, INK, max(edge, smoothstep(0.0, 1.5 * px, near - 0.004)));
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
  const [c, s] = [Math.cos(rad(degrees)), Math.sin(rad(degrees))];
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

/** Where each face is in its die's texture, as `cell` has them in the shader: a column and a row of three. */
const CELLS = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, 2],
  [0, 2],
  [2, 1],
];
/** One face of a die, flat, as CSS. */
export const flat = (kind: Die["kind"], face: number) => ({ backgroundImage: `url(/dice/${kind}.webp)`, backgroundSize: "300%", backgroundPosition: CELLS[face].map((k) => `${k * 50}%`).join(" ") });

type Lay = [dice: Laid[], places: HTMLElement[], toss?: number, pace?: number];

/** How die `seed` is turned `t` of the way through its throw, from face `from` to `to`: degrees about each axis, the last first. */
function turns(seed: number, from: number, to: number, t: number): ["x" | "y" | "z", number][] {
  // whole turns at first, so it leaves the table from how it lay
  const rest = Math.max(0, 1 - t / BOUNCES[2]) ** 1.5;
  const way = (k: number) => (vary(seed, k) < 0 ? -360 : 360);
  const [a, b] = [FRONT[from], FRONT[to]];
  return [
    ["x", 2 * way(3) * rest],
    ["y", way(4) * rest],
    ["z", way(5) * rest + 14 * vary(seed, 6)],
    ["x", b[0] + (a[0] - b[0]) * rest],
    ["y", b[1] + (a[1] - b[1]) * rest],
  ];
}

/** `FRONT` and `turns` have y up. CSS has it down, which flips the turns about x and z. */
const css = (turns: ["x" | "y" | "z", number][]) => turns.map(([axis, d]) => `rotate${axis.toUpperCase()}(${axis === "y" ? d : -d}deg)`).join(" ");
const INK = "rgb(18 13 31)";
/** A cube of `kind`'s faces, around a core of ink that shows at its round corners. It's hidden until its picture loads. */
function cube(kind: Die["kind"]) {
  const body = document.createElement("span");
  Object.assign(body.style, { position: "absolute", inset: "7%", transformStyle: "preserve-3d", visibility: "hidden" });
  const sides = FRONT.map(([x, y]) => {
    const out = css([
      ["y", -y],
      ["x", -x],
    ]);
    const [core, side] = [document.createElement("span"), document.createElement("canvas")];
    Object.assign(core.style, { position: "absolute", inset: "3%", borderRadius: "12%", background: INK, transform: `${out} translateZ(calc(var(--die) * 0.4))` });
    Object.assign(side.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      borderRadius: "18%",
      border: `calc(var(--die) * 0.03) solid ${INK}`,
      backfaceVisibility: "hidden",
      transform: `${out} translateZ(calc(var(--die) * 0.43))`,
    });
    body.append(core, side);
    return side;
  });
  void loadDice().then(
    (images) => {
      const image = images[KINDS.indexOf(kind)];
      const size = image.width / 3;
      sides.forEach((side, face) => {
        side.width = side.height = size;
        const [x, y] = CELLS[face];
        // the border covers the picture's edge
        side.getContext("2d")!.drawImage(image, (x + 0.035) * size, (y + 0.035) * size, 0.93 * size, 0.93 * size, 0, 0, size, size);
      });
      body.style.visibility = "";
    },
    () => {},
  );
  return { body, sides };
}

/** Dice without WebGL: cubes in CSS, thrown the same way. */
function cssDice(still: boolean) {
  let shown: { place: HTMLElement; body: HTMLElement; face: number }[] = [];
  const clear = () => shown.forEach(({ body }) => body.remove());
  return {
    lay: (...[dice, places, toss = 0, pace = 1]: Lay) => {
      const before = new Map(shown.map((s) => [s.place, s.face]));
      clear();
      shown = dice.map(({ kind, face, fresh }, i) => {
        const place = places[i];
        const lying = [0, 1, 2, 3, 4, 5].filter((f) => !blank(kind, f));
        const from = before.get(place) ?? lying[(i + 1) % lying.length];
        const to = face ?? from;
        const { body, sides } = cube(kind);
        const at = (t: number) => {
          const turned = turns(i + 1, from, to, t);
          return { turn: turned.map(([axis, d]) => about(axis, d)).reduce(times), transform: `perspective(calc(var(--die) * 4)) translateY(calc(var(--die) * ${-1.3 * height(t)})) ${css(turned)}` };
        };
        // the shader's tones
        const tone = (turn: Matrix, f: number) => {
          const [x, y] = FRONT[f];
          const [, up, front] = times(turn, times(about("y", -y), about("x", -x))).filter((_, k) => k % 3 === 2);
          return `brightness(${front > 0.7 ? 1 : 0.9 * up + 0.7 * front > 0.7 ? 1.25 : 0.65})`;
        };
        const end = at(1);
        body.style.transform = end.transform;
        sides.forEach((side, f) => (side.style.filter = tone(end.turn, f)));
        Object.assign(place.style, { position: "relative", opacity: face !== undefined && blank(kind, face) ? "0.7" : "1" });
        place.append(body);
        if (fresh && !still) {
          const timing: KeyframeAnimationOptions = { delay: (toss + i * APART * pace) * 1000, duration: THROW * pace * 1000, fill: "backwards" };
          const poses = Array.from({ length: 41 }, (_, k) => at(k / 40));
          body.animate(
            poses.map(({ transform }) => ({ transform })),
            timing,
          );
          sides.forEach((side, f) =>
            side.animate(
              poses.map(({ turn }) => ({ filter: tone(turn, f) })),
              timing,
            ),
          );
          place.animate({ opacity: [1, 1] }, timing);
        }
        return { place, body, face: to };
      });
    },
    clear,
  };
}

/** When this browser last dropped a WebGL context, in `localStorage`. The dice stay in CSS for a week after. */
const DROPPED = "webglDropped";
const WEEK = 7 * 864e5;

/** Dice in `host`: drawn with WebGL, or in CSS where there's none, for a week once the browser drops it, or if `plain`. */
export function diceTable(host: HTMLElement, still: boolean, plain = false) {
  let laid: { at: number; args: Lay } | undefined;
  const drop = (why: string) => {
    const [dice, places, toss = 0, pace = 1]: Lay = laid?.args ?? [[], []];
    const since = laid ? (performance.now() - laid.at) / 1000 : 0;
    const when = !dice.some((d) => d.fresh) ? "before a throw" : since < toss + THROW * pace ? "during a throw" : "after a throw";
    // to the Errors tab
    reportError(new Error(`The dice lost WebGL ${when}: ${why}`));
    localStorage.setItem(DROPPED, String(Date.now()));
    table.clear();
    table = cssDice(still);
    // a throw under way carries on from where it was
    table.lay(dice, places, toss - since, pace);
  };
  let table = (!plain && Date.now() - Number(localStorage.getItem(DROPPED)) > WEEK && cubes(host, still, drop)) || cssDice(still);
  return {
    lay: (...args: Lay) => {
      laid = { at: performance.now(), args };
      table.lay(...args);
    },
    clear: () => table.clear(),
  };
}

/** A canvas in `host` with dice on it, or null without WebGL2. Calls `onDrop` if the browser drops the canvas's context: Chrome then draws it as a white box. `lay` puts `dice` at the centers of `places`, descendants of `host`: new dice fade in, missing ones fade out, and the rest slide over. `toss` seconds later it throws the fresh ones. They take `pace` times as long to land. */
function cubes(host: HTMLElement, still: boolean, onDrop: (why: string) => void) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { premultipliedAlpha: true });
  if (!gl) return null;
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
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  host.append(canvas);
  // a dropped context can't say
  const chip = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
  // Chrome never gives a reason. In the first few frames, it's likely the shader.
  canvas.addEventListener("webglcontextlost", () => !stopped && onDrop(`after ${frames} frames, on ${chip}`));
  const at = (name: string) => gl.getUniformLocation(program, name);
  const u = { center: at("center"), view: at("view"), size: at("size"), turn: at("turn"), lift: at("lift"), fade: at("fade"), seed: at("seed"), shadow: at("shadow") };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let stopped = false;
  let bodies: Body[] = [];
  let made = 0;
  let frame = 0;
  let frames = 0;
  let last = 0;
  const textures: WebGLTexture[] = [];
  const draw = () => {
    frames++;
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
      const turn = turns(i, b.thrown?.from ?? b.face, b.face, t)
        .map(([axis, d]) => about(axis, d))
        .reduce(times);
      const x = b.x + b.width * 0.06 * vary(i, 7);
      const y = b.y + b.width * 0.08 * vary(i, 8);
      // half a die's side, in pixels
      const size = (b.width / 2) * 0.86;
      return { kind: KINDS.indexOf(b.kind), x, y, up: b.width * lift * 1.3, size, lift, seed: i, fade: b.opacity, turn };
    });
    // the highest over the rest
    placed.sort((a, b) => a.lift - b.lift);
    for (const shadow of [true, false])
      for (const d of placed) {
        gl.uniform1i(u.shadow, +shadow);
        gl.uniform2f(u.center, (d.x + (shadow ? d.size * (0.1 + d.lift * 0.4) : 0)) * scale, (d.y + (shadow ? d.size * 0.16 : -d.up)) * scale);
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

  const lay = (...[dice, places, toss = 0, pace = 1]: Lay) => {
    const now = performance.now() / 1000;
    const free = bodies.filter((b) => b.place);
    for (const b of free) b.place = null;
    const take = (match: (b: Body) => boolean) => {
      const i = free.findIndex(match);
      return i < 0 ? undefined : free.splice(i, 1)[0];
    };
    // a reroll's kept dice first, so each stays the die that shows its face
    const order = dice.map((die, i) => ({ die, i })).sort((a, b) => +!!a.die.fresh - +!!b.die.fresh);
    const left = Math.min(...places.filter((_, i) => dice[i].fresh).map((p) => p.offsetLeft));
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
      // left to right, so dice in two rows rise together
      b.thrown = die.fresh && !still ? { at: now + toss + ((places[i].offsetLeft - left) / (1.4 * places[i].offsetWidth)) * APART * pace, from: b.face, pace } : undefined;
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
