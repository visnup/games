import { mulberry32 } from "kit/rng.ts";

type Pt = [number, number];

const [W, H] = [90, 126];
const [CX, CY] = [W / 2, H / 2];
const INKS = ["#de35a2", "#eb801d", "#b9b4cc"]; // the box's pink, orange and silver
const TAU = 2 * Math.PI;

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

const path = (p: Pt[], close = true) => `<path d="M${p.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L")}${close ? "Z" : ""}"/>`;
const loop = (steps: number, at: (t: number) => Pt) => Array.from({ length: steps }, (_, i) => at((i / steps) * TAU));
const g = (stroke: string, body: string, width = 0.8) => `<g stroke="${stroke}" stroke-width="${width}">${body}</g>`;

/**
 * A guilloche band around the card: `passes` waves of `waves` crests, laid along a rounded
 * rectangle by arc length, so the crests stay evenly spaced through the corners.
 */
function border(random: () => number, ink: string) {
  const inset = 5;
  const base = loop(720, (t) => {
    const [c, s] = [Math.cos(t), Math.sin(t)];
    // |x|³ + |y|³ = 1, stretched to the card
    return [CX + (CX - inset) * Math.sign(c) * Math.abs(c) ** (1 / 3), CY + (CY - inset) * Math.sign(s) * Math.abs(s) ** (1 / 3)];
  });
  const along = [0];
  for (let i = 1; i <= base.length; i++) along.push(along[i - 1] + Math.hypot(base[i % base.length][0] - base[i - 1][0], base[i % base.length][1] - base[i - 1][1]));
  const length = along[base.length];
  const passes = 3 + Math.floor(random() * 4);
  const waves = 30 + 2 * Math.floor(random() * 10);
  const [pitch, amp] = [1.2 + random() * 0.8, 0.8 + random() * 1.2];
  const stagger = [1, 2 / 3, 1 / 2, 1 / 3][Math.floor(random() * 4)];
  return g(
    ink,
    Array.from({ length: passes }, (_, k) =>
      path(
        base.map(([x, y], i) => {
          const [nx, ny] = [base[(i + 1) % base.length], base[(i + base.length - 1) % base.length]];
          const [dx, dy] = [nx[0] - ny[0], nx[1] - ny[1]];
          const n = Math.hypot(dx, dy);
          const d = 1 + amp + k * pitch + amp * Math.cos((along[i] / length) * waves * TAU + k * stagger * Math.PI);
          // inward is the tangent turned a quarter clockwise
          return [x - (dy / n) * d, y + (dx / n) * d];
        }),
      ),
    ).join(""),
  );
}

/** The designs, each drawn from the seed: what's on a back besides the ink it's drawn in. */
const DESIGNS: ((random: () => number, ink: string[]) => string)[] = [
  // rose-engine rosette: closed curves r = R + A·cos(nθ), each pass turned from the one inside it so they braid
  (random, [a, b]) => {
    const lobes = 6 + Math.floor(random() * 9);
    const passes = 5 + Math.floor(random() * 4);
    const pitch = 22 / passes;
    const amp = pitch * (0.5 + random() * 0.6);
    const stagger = [1, 2 / 3, 1 / 2, 1 / 3][Math.floor(random() * 4)];
    const turn = random() * TAU;
    const rosette = Array.from({ length: passes }, (_, k) =>
      path(
        loop(lobes * 20, (t) => {
          const r = 4 + amp + k * pitch + amp * Math.cos(lobes * (t - turn) - k * stagger * Math.PI);
          return [CX + r * Math.cos(t), CY + r * Math.sin(t)];
        }),
      ),
    ).join("");
    return border(random, b) + g(a, rosette);
  },
  // quarter-arc truchet, chosen in one quadrant and mirrored out, so it's symmetric
  (random, [a]) => {
    const u = [7.5, 9, 10.5][Math.floor(random() * 3)];
    const [cols, rows] = [Math.floor((W - 8) / u), Math.floor((H - 8) / u)];
    const [x0, y0] = [(W - cols * u) / 2, (H - rows * u) / 2];
    const bias = 0.35 + random() * 0.3;
    const quadrant = Array.from({ length: Math.ceil(rows / 2) }, () => Array.from({ length: Math.ceil(cols / 2) }, () => random() > bias));
    // a reflection flips the arc's handedness, and two put it back
    const flipped = (r: number, c: number) => (quadrant[Math.min(r, rows - 1 - r)][Math.min(c, cols - 1 - c)] !== r >= rows / 2) !== c >= cols / 2;
    const arc = (x: number, y: number, from: number) =>
      path(
        Array.from({ length: 9 }, (_, i): Pt => [x + (u / 2) * Math.cos(from + (i / 8) * (TAU / 4)), y + (u / 2) * Math.sin(from + (i / 8) * (TAU / 4))]),
        false,
      );
    let arcs = "";
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const [x, y] = [x0 + c * u, y0 + r * u];
        arcs += flipped(r, c) ? arc(x, y, 0) + arc(x + u, y + u, TAU / 2) : arc(x + u, y, TAU / 4) + arc(x, y + u, (3 * TAU) / 4);
      }
    return g(a, arcs, u / 5.5);
  },
  // a hypotrochoid star crossed by nested lemniscates, like a hilt's crossguard
  (random, [a, b, c]) => {
    const q = [7, 9, 11, 13][Math.floor(random() * 4)];
    const p = 2 + Math.floor(random() * 3);
    const [R, r, d] = [26, (26 * p) / q, 12 + random() * 10];
    const star = path(loop(q * 120, (t) => [CX + (R - r) * Math.cos(p * t) + d * Math.cos(((R - r) / r) * p * t), CY + (R - r) * Math.sin(p * t) - d * Math.sin(((R - r) / r) * p * t)]));
    const guards = 3 + Math.floor(random() * 3);
    const guard = Array.from({ length: guards }, (_, k) =>
      path(
        loop(240, (t) => {
          const size = 34 - (k * 16) / guards;
          const s = 1 + Math.sin(t) ** 2;
          return [CX + (size * Math.cos(t)) / s, CY + (size * Math.sin(t) * Math.cos(t)) / s];
        }),
      ),
    ).join("");
    return border(random, c) + g(b, guard) + g(a, star);
  },
  // two families of rings, whose crossings draw moiré lenses
  (random, [a, b, c]) => {
    const apart = 8 + random() * 14;
    const lean = (random() - 0.5) * 0.8;
    const spacing = 3 + random() * 1.5;
    const rings = (x: number, y: number, ink: string) => g(ink, Array.from({ length: 24 }, (_, k) => `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${(spacing * (k + 1)).toFixed(2)}"/>`).join(""), 0.7);
    const [dx, dy] = [Math.sin(lean) * apart, Math.cos(lean) * apart];
    return `<clipPath id="c"><rect x="5" y="5" width="${W - 10}" height="${H - 10}" rx="4"/></clipPath><g clip-path="url(#c)">${rings(CX - dx, CY - dy, a)}${rings(CX + dx, CY + dy, b)}</g>${g(c, `<rect x="5" y="5" width="${W - 10}" height="${H - 10}" rx="4"/>`)}`;
  },
  // rose curves r = cos(kθ) on a staggered lattice, inside the guilloche band
  (random, [a, b]) => {
    const step = 13 + random() * 5;
    const petals = [2, 3, 4][Math.floor(random() * 3)];
    const size = step * (0.38 + random() * 0.12);
    let roses = "";
    for (let r = -4; r <= 4; r++)
      for (let c = -3; c <= 3; c++) {
        const [x, y] = [CX + (c + (r % 2 ? 0.5 : 0)) * step, CY + r * step];
        if (Math.abs(x - CX) > 30 - size || Math.abs(y - CY) > 50 - size) continue;
        // an odd k draws k petals in half a turn, an even k 2k in a whole one
        roses += path(loop(160, (t) => [x + size * Math.cos(petals * t) * Math.cos(t), y + size * Math.cos(petals * t) * Math.sin(t)]));
      }
    return border(random, b) + g(a, roses);
  },
];

const backs = new Map<string, string>();

/**
 * A card back for `table`'s game `seed` as a CSS background: the table's name picks the design,
 * and the seed draws its proportions and inks, so a table keeps its look and every game varies it.
 */
export function back(table: string, seed: number) {
  const key = `${table} ${seed}`;
  let css = backs.get(key);
  if (!css) {
    const random = mulberry32(hash(table) ^ seed);
    const design = DESIGNS[hash(table) % DESIGNS.length];
    const shift = Math.floor(random() * 3);
    const inks = INKS.map((_, i) => INKS[(i + shift) % 3]);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#141014"/><g fill="none" stroke-linecap="round">${design(random, inks)}</g></svg>`;
    backs.set(key, (css = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`));
  }
  return css;
}
