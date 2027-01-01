import { mulberry32 } from "kit/rng.ts";

/** Where a piece sits and its heading, in degrees clockwise from the right. */
export type Pose = [x: number, y: number, angle: number];
/** A ship as the arrangement sees it: its icon, and whether a count sits over it. */
type Ship = { icon: string; k?: number };
type Circle = [x: number, y: number, r: number];
/** A fleet's block: its middle, its heading, how many ships abreast and how close together. */
export type Fleet = { x: number; y: number; angle: number; wide: number; tight: number };

/** Degrees as radians. */
export const rad = (d: number) => (d * Math.PI) / 180;
/** The steepest a fleet heads, so its ships read. */
const STEEP = 35;
/** How many times it starts over, and how many moves it tries each time. */
const [STARTS, STEPS] = [2, 1500];
/** A score that's crowded enough to start over, if it's also half again worse than the last. */
const CROWDED = 400;
/** A ship's length and beam, with its art. */
const [LENGTH, BEAM] = [40, 19];
/** A system's angles and radii, and how far a rift reaches in from each side, every 10 out from the center. */
export type Area = { a0: number; a1: number; r0: number; r1: number; rifts?: (number[] | null)[] };
/** How far a rift reaches in at `r` out. */
export const reach = (rift: number[] | null | undefined, r: number) => rift?.[Math.min(rift.length - 1, Math.max(0, Math.round(r / 10)))] ?? 0;
/** How far a fleet sits from its planet's middle before it's far. */
const ORBIT = 75;
/** Imperial ships are longer. */
const LONG = 1.17;

/** The circles that cover a piece. */
const cover = ({ icon, k }: Ship, [x, y, angle]: Pose): Circle[] => {
  if (icon === "blight") return [[x, y, 16]];
  if (icon === "flagship")
    return [
      [x, y - 7, 15],
      [x, y + 7, 15],
    ];
  const long = icon === "imperial" ? LONG : 1;
  const [c, s] = [Math.cos(rad(angle)) * 11.5 * long, Math.sin(rad(angle)) * 11.5 * long];
  const hull: Circle[] = [
    [x - c, y - s, 8.5 * long],
    [x, y, 8.5 * long],
    [x + c, y + s, 8.5 * long],
  ];
  if (k !== undefined) hull.push([x + c, y + s - 10, 7]);
  return hull;
};

/** Slots for `ships` heading along x, `wide` abreast, around their middle: the Flagship leads, and every other rank sits half a ship over. */
const block = (ships: Ship[], wide: number, tight: number) => {
  const flagship = ships[0].icon === "flagship";
  const rest = flagship ? ships.slice(1) : ships;
  const round = rest[0]?.icon === "blight";
  const long = rest[0]?.icon === "imperial" ? LONG : 1;
  const [along, across] = round ? [33, 33] : [40 * long * tight, (rest.some((s) => s.k !== undefined) ? 30 : 21) * long * tight];
  const out: number[][] = flagship ? [[38, 0]] : [];
  for (let i = 0; i < rest.length; i++) {
    const [rank, file] = [Math.floor(i / wide), i % wide];
    const abreast = Math.min(wide, rest.length - rank * wide);
    out.push([-rank * along - (round ? 0 : (file % 2) * 8), (file - (abreast - 1) / 2) * across + (abreast === wide && wide > 1 ? ((rank % 2) * across) / 2 : 0)]);
  }
  const [xs, ys] = [0, 1].map((j) => out.map((p) => p[j]));
  const [mx, my] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  return { slots: out.map(([x, y]) => [x - mx, y - my]), half: [Math.max(...xs) - mx, Math.max(...ys) - my] };
};

/** Pieces this far apart, by their first circles, never touch. */
const FAR = 75;
/** How far two pieces' circles run into each other, squared and summed, with `room` between them. */
const clash = (a: Circle[], b: Circle[], room: number) => {
  if (Math.abs(a[0][0] - b[0][0]) > FAR || Math.abs(a[0][1] - b[0][1]) > FAR) return 0;
  let t = 0;
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < b.length; j++) {
      const dx = a[i][0] - b[j][0];
      const dy = a[i][1] - b[j][1];
      const reach = a[i][2] + b[j][2] + room;
      const d = dx * dx + dy * dy;
      if (d < reach * reach) t += (reach - Math.sqrt(d)) ** 2;
    }
  return t;
};

/**
 * Arranges a crowded system: each fleet is a block that faces its biggest rival, and moves as one to
 * the spot that scores best. Crowding costs most: ships over each other, a token, a building, the
 * border or another fleet's block. Then come facing away and sitting far from `near`. Last, each ship
 * settles off its neighbors. A gate's blocks bend along its ring. A token starts at the first of its
 * `near` and may take another. With `before`, fleets stay near where they were unless that's too crowded.
 */
export function arrange({
  area,
  gate,
  fixed,
  fleets,
  tokens,
  near,
  seed,
  before: { fleets: before, score: was } = { fleets: [], score: 0 },
}: {
  /** All the way round, it has no sides. */
  area: Area;
  gate: boolean;
  /** Boxes to keep clear. */
  fixed: number[][];
  fleets: Ship[][];
  tokens: { wide: boolean; near: number[][] }[];
  near: number[];
  seed: number;
  /** Each fleet's block the last time, to stay near, and how that scored. */
  before?: { fleets: (Fleet | undefined)[]; score: number };
}) {
  const rng = mulberry32(seed + 1);
  const [t0, t1] = [rad(area.a0), rad(area.a1)];
  const round = area.a1 - area.a0 >= 360;
  const count = fleets.length + tokens.length;
  const isFleet = (k: number) => k < fleets.length;
  const [c0, s0, c1, s1] = [Math.cos(t0), Math.sin(t0), Math.cos(t1), Math.sin(t1)];
  const over = (v: number) => (v > 0 ? v * v : 0);
  const outside = ([x, y, r]: Circle) => {
    const d = Math.sqrt(x * x + y * y);
    const ends = over(area.r0 + 3 + r - d) + over(d + r + 3 - area.r1);
    return round ? ends : ends + over(r + 5 + reach(area.rifts?.[0], d) - (y * c0 - x * s0)) + over(r + 5 + reach(area.rifts?.[1], d) - (x * s1 - y * c1));
  };
  const covering = ([x, y, r]: Circle) => {
    let t = 0;
    for (let i = 0; i < fixed.length; i++) {
      const box = fixed[i];
      const dx = Math.max(box[0] - x, 0, x - box[2]);
      const dy = Math.max(box[1] - y, 0, y - box[3]);
      if (dx < r + 2 && dy < r + 2) t += over(r + 2 - Math.sqrt(dx * dx + dy * dy));
    }
    return t;
  };
  const blocks = new Map<number, ReturnType<typeof block>>();
  const shape = (i: number, { wide, tight }: Fleet) => {
    const key = i * 1000 + wide * 10 + tight;
    let b = blocks.get(key);
    if (!b) blocks.set(key, (b = block(fleets[i], wide, tight)));
    return b;
  };
  const poses = (f: Fleet, i: number): Pose[] => {
    const [c, s] = [Math.cos(rad(f.angle)), Math.sin(rad(f.angle))];
    const [r, a] = [Math.hypot(f.x, f.y), Math.atan2(f.y, f.x)];
    const [ux, uy] = [f.x / r, f.y / r];
    return shape(i, f).slots.map(([x, y]) => {
      const [dx, dy] = [c * x - s * y, s * x + c * y];
      if (!gate) return [f.x + dx, f.y + dy, f.angle];
      const [out, along] = [r + dx * ux + dy * uy, a + (dy * ux - dx * uy) / r];
      return [out * Math.cos(along), out * Math.sin(along), f.angle];
    });
  };
  /** How far `ships` sit inside another fleet's block. */
  const within = (f: Fleet, i: number, ships: Pose[]) => {
    if (fleets[i].length < 2) return 0;
    const [c, s] = [Math.cos(rad(f.angle)), Math.sin(rad(f.angle))];
    const [hx, hy] = shape(i, f).half;
    const [r, a] = [Math.hypot(f.x, f.y), Math.atan2(f.y, f.x)];
    const [ux, uy] = [f.x / r, f.y / r];
    const far = 2 * ((hx + 18) ** 2 + (hy + 9) ** 2);
    let t = 0;
    for (const [x, y] of ships) {
      let [dx, dy] = [x - f.x, y - f.y];
      if (dx * dx + dy * dy > far) continue;
      if (gate) {
        const turn = Math.atan2(y, x) - a;
        const [out, along] = [Math.hypot(x, y) - r, (turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI))) * r];
        [dx, dy] = [out * ux - along * uy, out * uy + along * ux];
      }
      const v = Math.min(hx + 18 - Math.abs(c * dx + s * dy), hy + 9 - Math.abs(c * dy - s * dx));
      if (v > 0) t += v * v;
    }
    return t;
  };
  const tokenCover = ([x, y]: number[], i: number): Circle[] =>
    tokens[i].wide
      ? [
          [x - 11, y, 15],
          [x + 11, y, 15],
        ]
      : [[x, y, 15.5]];

  /** `size` is how far its first circles sit from its middle, at most. */
  type Piece = { fleet?: Fleet; at: number[]; size: number; poses: Pose[]; covers: Circle[][] };
  const fleetPiece = (f: Fleet, i: number): Piece => {
    const p = poses(f, i);
    const covers = p.map((q, j) => cover(fleets[i][j], q));
    let size = 0;
    for (const [[x, y]] of covers) size = Math.max(size, Math.abs(x - f.x), Math.abs(y - f.y));
    return { fleet: f, at: [f.x, f.y], size, poses: p, covers };
  };
  const tokenPiece = (at: number[], i: number): Piece => ({ at, size: 11, poses: [], covers: [tokenCover(at, i)] });
  // as square as it goes, but never more than 4 abreast, as `Fleets` draws a fleet alone
  let staying = false;
  const usual = fleets.map((f) => (f.length < 3 ? f.length : Math.min(4, Math.ceil(f.length / 2), Math.ceil(Math.sqrt(f.length)) + 1)));
  const alone = (p: Piece, k: number) => {
    let t = 0;
    for (let j = 0; j < p.covers.length; j++) {
      for (const o of p.covers[j]) t += (isFleet(k) ? 3 : 8) * outside(o) + 8 * covering(o);
      for (let i = j + 1; i < p.covers.length; i++) t += clash(p.covers[j], p.covers[i], 0);
    }
    if (!isFleet(k)) return t + 5 * Math.min(...tokens[k - fleets.length].near.map(([x, y]) => Math.hypot(p.at[0] - x, p.at[1] - y)));
    const f = p.fleet!;
    const root = Math.sqrt(fleets[k].length);
    const last = staying && before[k];
    if (last) t += 0.6 * Math.hypot(f.x - last.x, f.y - last.y) + 20 * Number(Math.cos(rad(f.angle)) * Math.cos(rad(last.angle)) < 0);
    return t + root * ((gate ? 0.35 : 2.5) * Math.max(0, Math.hypot(f.x - near[0], f.y - near[1]) - (gate ? 0 : ORBIT)) + 12 * Math.abs(f.wide - usual[k]) + 150 * (1 - f.tight));
  };
  const pair = (a: Piece, k: number, b: Piece, o: number) => {
    const rivals = isFleet(k) && isFleet(o);
    let t = 0;
    if (Math.abs(a.at[0] - b.at[0]) < a.size + b.size + FAR && Math.abs(a.at[1] - b.at[1]) < a.size + b.size + FAR) for (const c of a.covers) for (const d of b.covers) t += clash(c, d, rivals ? 9 : 3);
    return rivals ? 2 * t + within(a.fleet!, k, b.poses) + within(b.fleet!, o, a.poses) : 6 * t;
  };
  const biggest = fleets.map((_, i) => fleets.reduce((b, f, k) => (k !== i && (b < 0 || f.length > fleets[b].length) ? k : b), -1));
  const facing = (pieces: Piece[]) =>
    fleets.reduce((t, f, i) => {
      const at = pieces[biggest[i]]?.at ?? pieces[fleets.length]?.at;
      if (!at) return t;
      const { x, y, angle } = pieces[i].fleet!;
      return t + 40 * Math.sqrt(f.length) * (1 - Math.cos(rad(angle) - Math.atan2(at[1] - y, at[0] - x)));
    }, 0);
  /** What the pieces that aren't in `moved` cost. */
  const total = (costs: number[][], moved: number[] = []) => {
    let t = 0;
    for (let k = 0; k < count; k++) if (!moved.includes(k)) for (let o = k; o < count; o++) if (!moved.includes(o)) t += costs[k][o];
    return t;
  };

  const middle = (t0 + t1) / 2;
  let best: Piece[] = [];
  let least = Infinity;
  // from the last arrangement first, then afresh
  for (let start = before.some(Boolean) ? -1 : 0; start < STARTS; start++) {
    staying = start < 0;
    if (start === 0 && least < Math.max(CROWDED, 1.5 * was)) break;
    if (start === 0) least = Infinity;
    const warmth = staying ? 0.15 : 1;
    let pieces = [
      ...fleets.map((_, i) => {
        // along the system from its middle, the other way round on every other start
        const o = (i - (fleets.length - 1) / 2) * (start % 2 ? -45 : 45);
        const last = staying && before[i];
        if (last) return fleetPiece({ ...last, wide: Math.min(last.wide, fleets[i].length) }, i);
        return fleetPiece({ x: near[0] - Math.sin(middle) * o, y: near[1] + Math.cos(middle) * o, angle: i % 2 ? 180 : 0, wide: usual[i], tight: 1 }, i);
      }),
      ...tokens.map((t, i) => tokenPiece(t.near[0], i)),
    ];
    const costs = pieces.map((a, k) => pieces.map((b, o) => (k === o ? alone(a, k) : pair(a, k, b, o))));
    let cost = total(costs) + facing(pieces);
    for (let i = 0; i < STEPS; i++) {
      const heat = warmth * (1 - i / STEPS) ** 2;
      const step = () => (rng() - 0.5) * (6 + 80 * heat);
      const k = Math.floor(rng() * count);
      const next = pieces.slice();
      const moved = [k];
      if (!isFleet(k)) {
        const { near } = tokens[k - fleets.length];
        const from = rng() < 0.1 ? near[Math.floor(rng() * near.length)] : pieces[k].at;
        next[k] = tokenPiece([from[0] + step(), from[1] + step()], k - fleets.length);
      } else {
        const f = { ...pieces[k].fleet! };
        const kind = rng();
        if (kind < 0.55) ((f.x += step()), (f.y += step()));
        else if (kind < 0.7) {
          const level = f.angle > 90 ? 180 : 0;
          f.angle = level + Math.max(-STEEP, Math.min(STEEP, f.angle - level + (rng() - 0.5) * (10 + 50 * heat)));
        } else if (kind < 0.77) f.angle = 180 - f.angle;
        else if (kind < 0.87) f.wide = Math.max(1, Math.min(fleets[k].length, f.wide + (rng() < 0.5 ? 1 : -1)));
        else if (kind < 0.93) f.tight = [1, 0.9, 0.8][Math.floor(rng() * 3)];
        else if (fleets.length > 1) {
          const o = (k + 1 + Math.floor(rng() * (fleets.length - 1))) % fleets.length;
          const other = pieces[o].fleet!;
          moved.push(o);
          next[o] = fleetPiece({ ...other, x: f.x, y: f.y }, o);
          ((f.x = other.x), (f.y = other.y));
        }
        next[k] = fleetPiece(f, k);
      }
      // costs only add up, so a move that's already too much stops there
      let c = total(costs, moved) + facing(next);
      let most: number | undefined;
      const tooMuch = () => c > cost - 1e-6 && c > (most ??= cost - Math.log(rng()) * (1 + 150 * heat));
      const after: [number, number, number][] = [];
      let no = tooMuch();
      for (let j = 0; j < moved.length && !no; j++)
        for (let o = 0; o < count && !no; o++) {
          const m = moved[j];
          if (j && o === moved[0]) continue;
          const v = m === o ? alone(next[m], m) : pair(next[m], m, next[o], o);
          after.push([m, o, v]);
          c += v;
          no = tooMuch();
        }
      if (no) continue;
      for (const [m, o, v] of after) costs[m][o] = costs[o][m] = v;
      [pieces, cost] = [next, c];
      if (cost < least) [best, least] = [pieces, cost];
    }
  }

  const ships = best.slice(0, fleets.length);
  const marks = best.slice(fleets.length);
  const homes = ships.map((p) => p.poses.map(([x, y, a]): Pose => [x, y, a + (rng() - 0.5) * 5]));
  for (let round = 0; round < 40; round++)
    for (const [i, { poses, covers }] of ships.entries())
      for (const [j, p] of poses.entries()) {
        const cost = (q: Pose, c: Circle[], most = Infinity) => {
          const [x, y, a] = homes[i][j];
          let t = 0.15 * ((q[0] - x) ** 2 + (q[1] - y) ** 2) + 0.08 * (q[2] - a) ** 2;
          for (const o of c) t += 3 * outside(o) + 8 * covering(o);
          for (let u = 0; u < ships.length && t < most; u++) for (let v = 0; v < ships[u].covers.length; v++) if (u !== i || v !== j) t += (u === i ? 1 : 2) * clash(c, ships[u].covers[v], u === i ? 1 : 4);
          for (const m of marks) t += 6 * clash(c, m.covers[0], 2);
          return t;
        };
        const q: Pose = [p[0] + (rng() - 0.5) * 8, p[1] + (rng() - 0.5) * 8, p[2] + (rng() - 0.5) * 10];
        const c = cover(fleets[i][j], q);
        const now = cost(p, covers[j]);
        if (cost(q, c, now) < now) [poses[j], covers[j]] = [q, c];
      }
  return {
    score: least,
    fleets: ships.map(({ fleet, poses }, i) => ({ ...fleet!, half: shape(i, fleet!).half.map((v, j) => v + [LENGTH, BEAM][j] / 2), poses })),
    tokens: marks.map((p) => p.at),
  };
}
