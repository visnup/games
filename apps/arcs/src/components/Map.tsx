import { arrange, type Area, rad, reach } from "./arrange.ts";
import { Fragment, useContext, useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from "react";
import { Campaign, GOLEMS, TWISTED } from "../campaign.ts";
import type { Game } from "../game.ts";
import { adjacency, cluster, isGate, name, SLOTS, symbol, SYSTEMS, TYPE, VOID, RESOURCES } from "../map.ts";
import { capitalize, outfitted, place } from "../describe.ts";
import { changes, fleetIn, slotAt } from "./changes.ts";
import type { Fleet, Move } from "./moving.ts";
import { PlanetImage } from "./Planet";
import { Colors, seatName, shape, tint } from "./seats";
import { useStored } from "./stored.ts";
import { Building, cardImage, CourtName, FIELDS, Icon, Pieces, Resource, RESOURCE_COLORS, STAR } from "./Resource";

/** Who controls `s`: the Empire wherever it has fresh ships, else the player with the most. */
const controller = (game: Game, s: number) => (game instanceof Campaign && game.fresh[s][game.E] ? game.E : game.controller(s));

/** The radii of the center's hole, the gates' ring and the planets' ring. */
const [HOLE, GATES, RIM] = [64, 168, 312];
/** A rift: dark, with pale torn edges. */
const RIFT = { fill: "var(--void)", stroke: "url(#rift)", strokeOpacity: 0.55, strokeWidth: 1.2, strokeLinejoin: "round", className: "pointer-events-none" } as const;
/** How far out planets run past the rim, to the map pane's edges at any zoom it fits. */
const FAR = 3 * RIM;
/** A crack between touching systems that aren't adjacent. */
const CRACK = 9;
/** The map's width and height, at one size everywhere: `Canvas` pans and zooms it. */
export const MAP_SIZE = 2 * (RIM + 4);
/** A building's size in pixels, as on a player board: 26 by 24 in its 224-wide view, 240px across. */
const CITY = [26, 24].map((v) => (v * 240) / 224);

/**
 * Each planet's building slots and resource symbol on the printed map, by system: degrees clockwise
 * from its cluster's gate, and distance from the map's center in arcs-ttpg's units. The slots are
 * `map.json`'s snap points, and the symbols are measured off `map.jpg`.
 */
const PRINTED: Record<number, { slots: [number, number][]; icon: [number, number] }> = {
  1: {
    slots: [
      [-27.9, 15.9],
      [-18, 16.5],
    ],
    icon: [-26.6, 18],
  },
  2: { slots: [[3.8, 15.9]], icon: [3.2, 18.2] },
  3: {
    slots: [
      [22.3, 20.2],
      [30.7, 20.1],
    ],
    icon: [27, 22.4],
  },
  5: { slots: [[-15.7, 19.9]], icon: [-15.5, 22.3] },
  6: { slots: [[0.6, 24.4]], icon: [-0.2, 27.2] },
  7: {
    slots: [
      [14.4, 19.4],
      [17.9, 21.8],
    ],
    icon: [14.8, 23.4],
  },
  9: { slots: [[-18.5, 21.6]], icon: [-17.8, 24.4] },
  10: { slots: [[-1.5, 15.5]], icon: [-1.8, 18.7] },
  11: {
    slots: [
      [11.1, 21],
      [18.8, 20.7],
    ],
    icon: [15.7, 23.9],
  },
  13: {
    slots: [
      [-33, 16.5],
      [-27.2, 14.2],
    ],
    icon: [-19, 16.8],
  },
  14: {
    slots: [
      [-3.9, 17.4],
      [4.7, 16.2],
    ],
    icon: [3.9, 18.6],
  },
  15: { slots: [[27, 17.6]], icon: [29.1, 20.2] },
  17: { slots: [[-13.7, 26]], icon: [-13.9, 28.6] },
  18: { slots: [[1.6, 19.1]], icon: [1.5, 21.8] },
  19: {
    slots: [
      [12.9, 25.6],
      [16.7, 23.3],
    ],
    icon: [15.9, 27],
  },
  21: { slots: [[-17.3, 19.2]], icon: [-17.2, 21.8] },
  22: {
    slots: [
      [-3.8, 24.5],
      [2.5, 23.4],
    ],
    icon: [-1.3, 26.4],
  },
  23: { slots: [[17.4, 19.9]], icon: [15.9, 21.8] },
};
/** A planet's vignette: how much of its color, from its middle out. */
const VIGNETTE = [
  [0, 46],
  [0.25, 30],
  [0.5, 12],
  [1, 6],
] as const;
/** Where a planet's vignette ends, from its middle, and its last stretch, fading into the void: how far along, and how opaque. */
const MURK = 640;
const FADE = [
  [0.65, 0.6],
  [0.83, 0.18],
  [1, 0],
] as const;
/** Pixels to the printed map's unit, within a planet, so its slots and symbol keep their arrangement without overlapping. */
const UNIT = 11;
/** Each cluster's gate on the printed map, in degrees clockwise from the top. */
const PRINTED_GATES = [10.8, 74.6, 122.5, 191.1, 254.3, 301.6];
/**
 * How far out a planet sits on the printed map, from the gates' ring (11.1 units) to the map's edge:
 * an ellipse 30 units across and 21 up from the center.
 */
const outward = (c: number, a: number, r: number) => {
  const t = rad(PRINTED_GATES[c] + a);
  return (r - 11.1) / (1 / Math.hypot(Math.sin(t) / 30, Math.cos(t) / 21) - 11.1);
};
/** Pixels to pull a planet in toward the gates: 2.3, 5.2 and 6.1 sit too far out. */
const INWARD: Record<number, number> = { 7: 24, 18: 24, 21: 24 };
/** A planet's middle on the printed map: the mean angle from its gate and distance of its slots and symbol. */
const middle = (s: number) => {
  const all = [...PRINTED[s].slots, PRINTED[s].icon];
  return [0, 1].map((j) => all.reduce((t, p) => t + p[j], 0) / all.length);
};
/** How far each planet's middle sits from the printed planet before it to the one after it, clockwise. */
const BETWEEN: Record<number, number> = (() => {
  const angles = Object.keys(PRINTED)
    .map(Number)
    .map((s) => [s, PRINTED_GATES[cluster(s)] + middle(s)[0]])
    .sort((a, b) => a[1] - b[1]);
  return Object.fromEntries(
    angles.map(([s, t], i) => {
      const prev = angles.at(i - 1)![1] - (i ? 0 : 360);
      const next = angles[(i + 1) % angles.length][1] + (i + 1 < angles.length ? 0 : 360);
      return [s, (t - prev) / (next - prev)];
    }),
  );
})();

/** A number in [0, 1) that `x` always gives. */
export const noise = (x: number) => (((Math.sin(x) * 43758.5453) % 1) + 1) % 1;

/** Waves along `t`, a turn for each of `waves`' counts: each wave's strength falls with its count, and `seed` sets their phases. */
const waves = (seed: number, counts: number[], t: number) => counts.reduce((sum, k, i) => sum + Math.sin(2 * Math.PI * (k * t + ((Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453) % 1))) / Math.sqrt(k), 0);
/**
 * The center's hole is torn, as on the printed map: its edge wobbles out and in, and slides along
 * itself further than a wave is long, so it overhangs.
 */
const TORN = { out: 5.5, along: 6, counts: [6, 13, 19, 31, 47] };
const ringAt = (r: number, a: number) => {
  const t = (((((a + 90) % 360) + 360) % 360) / 360) as number;
  // a hand-drawn wobble
  if (r !== HOLE) return [0, 1].map((j) => (r + 1.2 * waves(r, [9, 19, 37], t)) * (j ? Math.sin : Math.cos)(rad(a)));
  const th = rad(a + (TORN.along * waves(r + 1, TORN.counts, t) * 180) / Math.PI / r);
  const rr = r + TORN.out * waves(r, TORN.counts, t);
  return [rr * Math.cos(th), rr * Math.sin(th)];
};
/** Points along ring `r` from `a0` to `a1` degrees, either way round. */
const ring = (r: number, a0: number, a1: number) => {
  const n = Math.max(2, Math.ceil((Math.abs(a1 - a0) * Math.PI * r) / 180 / 2.5));
  return Array.from({ length: n + 1 }, (_, i) =>
    ringAt(r, a0 + ((a1 - a0) * i) / n)
      .map((v) => +v.toFixed(1))
      .join(","),
  );
};
/** The point halfway along a line through `pts`. */
const halfway = (pts: number[][]) => {
  const lengths = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  let left = lengths.reduce((a, b) => a + b, 0) / 2;
  for (const [i, d] of lengths.entries()) {
    if (left <= d) return [0, 1].map((j) => pts[i][j] + ((pts[i + 1][j] - pts[i][j]) * left) / d);
    left -= d;
  }
  return pts.at(-1)!;
};
/**
 * Points along the border at `a` degrees from ring `from` to ring `to`: a hand-drawn wobble, or for a
 * crack `jag`ged, and `shift` sideways by `u` of the way out. Both systems beside it draw the same points.
 */
const radial = (a: number, from: number, to: number, jag = 1, shift: (u: number) => number = () => 0, slide: (u: number) => number = () => 0) => {
  const [r0, r1] = [Math.min(from, to), Math.max(from, to)];
  const [p, q] = [ringAt(r0, a), ringAt(r1, a)];
  const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
  const len = Math.hypot(dx, dy);
  const n = Math.ceil(len / 2.5);
  const seed = Math.round(a * 10) + r0;
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    const fade = Math.sin(Math.PI * u);
    const side = jag * fade * waves(seed, [2, 5, 9], (u * len) / 150) + shift(u);
    const along = (jag / 2) * fade * waves(seed + 1, [3, 7], (u * len) / 150) + slide(u);
    return [p[0] + dx * u + (-dy / len) * side + (dx / len) * along, p[1] + dy * u + (dx / len) * side + (dy / len) * along].map((v) => +v.toFixed(1)).join(",");
  });
  return from < to ? pts : pts.reverse();
};

/**
 * Where each system sits: each cluster in play is a slice of the ring, clockwise from the top. Its
 * gate is the slice's inner part, around the center, and its planets split the outer part in three.
 */
const layout = remember((clusters: number[]) => {
  const step = 360 / clusters.length;
  const point = (r: number, a: number) => polarAt(r, a).map((v) => +v.toFixed(2));
  /** The system's angles and radii: from a0 to a1 degrees, from r0 to r1. */
  const span = (s: number) => {
    const k = s % 4;
    const a = -90 - step / 2 + clusters.indexOf(cluster(s)) * step;
    return k ? { a0: a + ((k - 1) * step) / 3, a1: a + (k * step) / 3, r0: GATES, r1: RIM } : { a0: a, a1: a + step, r0: HOLE, r1: GATES };
  };
  /** The system's outline, along the wavy edges it shares with its neighbors. */
  const wedge = (s: number, out?: number) => {
    const { a0, a1, r0 } = span(s);
    const r1 = out ?? span(s).r1;
    return `M${[...ring(r1, a0, a1), ...radial(a1, r1, r0), ...ring(r0, a1, a0), ...radial(a0, r0, r1)].join("L")}Z`;
  };
  /** The system's outline but for the map's rim, which has no border: a planet's sides run on out to `out`. */
  const sides = (s: number, out = RIM) => {
    const { a0, a1, r0, r1 } = span(s);
    return r1 === RIM ? `M${[...radial(a1, out, r0), ...ring(r0, a1, a0), ...radial(a0, r0, out)].join("L")}` : wedge(s);
  };
  /** The system's inner edge, toward the center: a planet's border with its gate, or a gate's with the center's hole. */
  const inner = (s: number) => {
    const { a0, a1, r0 } = span(s);
    return `M${ring(r0, a0, a1).join("L")}`;
  };
  /** A point along the middle of the system, `f` of the way out from its inner edge. */
  const at = (s: number, f: number) => {
    const { a0, a1, r0, r1 } = span(s);
    return point(r0 + f * (r1 - r0), (a0 + a1) / 2);
  };
  /**
   * A planet's slots and symbol as printed, around their middle at `UNIT` pixels to a unit. The middle
   * keeps its place between its neighbors (`BETWEEN`) and its share of the way out (`outward`). The
   * symbol moves off any slot it would cover, and the whole group shifts to stay inside the wedge.
   * Ships go 45% of the way from the gates' ring out to the planet's middle, as in arcs-ttpg's setup.
   */
  const printed = (s: number) => {
    const { slots, icon } = PRINTED[s];
    const [ac, rc] = middle(s);
    const { a0, a1 } = span(s);
    const am = a0 + BETWEEN[s] * (a1 - a0);
    // each point's offset from the middle, tangential (clockwise) and radial, in pixels
    const local = [...slots, icon].map(([a, r]) => [r * Math.sin(rad(a - ac)) * UNIT, (r * Math.cos(rad(a - ac)) - rc) * UNIT]);
    const clear = (CITY[0] + 22) / 2 + 4;
    for (const [t, u] of local.slice(0, slots.length)) {
      const [it, iu] = local[slots.length];
      const d = Math.hypot(it - t, iu - u);
      if (d < clear) local[slots.length] = [t + ((it - t) * clear) / d, u + ((iu - u) * clear) / d];
    }
    // half a piece's diagonal, since pieces don't turn with the wedge
    const half = (i: number) => (i < slots.length ? Math.hypot(...CITY) / 2 : 22 * Math.SQRT1_2) + CRACK / 2;
    const rm = Math.min(
      Math.max(GATES + outward(cluster(s), ac, rc) * (RIM - GATES) - (INWARD[s] ?? 0), GATES + Math.max(...local.map(([, u], i) => half(i) - u))),
      RIM - Math.max(...local.map(([, u], i) => half(i) + u)),
    );
    // keep the group inside the wedge's sides
    const lo = Math.max(...local.map(([t, u], i) => (-t + half(i)) / (rm + u)));
    const hi = Math.max(...local.map(([t, u], i) => (t + half(i)) / (rm + u)));
    const a = Math.min(Math.max(rad(am), rad(a0) + lo), rad(a1) - hi);
    const [ux, uy, tx, ty] = [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a)];
    const at = local.map(([t, u]) => [ux * (rm + u) + tx * t, uy * (rm + u) + ty * t]);
    // a row of ships is about 52 by 24
    const room = (r: number) => Math.min(...at.flatMap(([px, py]) => [-20, 0, 20].map((dx) => Math.hypot(ux * r + dx - px, uy * r - py))));
    // 45% of the way out, or else the same on the far side of the planet and onward to the rim
    const tries = [0.45, 1.55, 1.8, 2.1].map((f) => Math.min(GATES + f * (rm - GATES), RIM - 20));
    const r = tries.find((r) => room(r) >= 30) ?? tries.reduce((a, b) => (room(b) > room(a) ? b : a));
    return { slots: at.slice(0, slots.length), icon: at[slots.length], ships: [ux * r, uy * r], middle: [0, 1].map((j) => at.slice(0, slots.length).reduce((t, p) => t + p[j], 0) / slots.length) };
  };
  /** The scattered stars of a gate, or of a planet the Void covers, each `[x, y, size]`, clear of the inner edge. The Void has more of them, past the rim. */
  const stars = (s: number) => {
    const { a0, a1, r0, r1 } = span(s);
    return Array.from({ length: isGate(s) ? 10 : 18 }, (_, i) => {
      const [u, v, w] = [1, 2, 3].map((k) => noise(s * 37.1 + i * 59.9 + k * 17.3));
      return [...point(i < 10 ? r0 + 22 + v * (r1 - r0 - 32) : r1 + v * 0.6 * RIM, a0 + (0.06 + 0.88 * u) * (a1 - a0)), 3 + 4 * w];
    });
  };
  /** A gate's nebula, along its outer edge as on the printed map: blots of paint for `Wash`. */
  const clouds = (s: number) => {
    const { a0, a1 } = span(s);
    return Array.from({ length: 15 }, (_, i): [number, number, number, string, number] => {
      const [u, v, w] = [1, 2, 3].map((k) => noise(s * 23.9 + i * 71.3 + k * 19.7));
      const [x, y] = point(GATES + 4 - v * 24, a0 + ((i + u) / 15) * (a1 - a0));
      return [x, y, 14 + w * 20, PIGMENTS[i % PIGMENTS.length], 0.22];
    });
  };
  /** A planet's smudges, as on the printed map: blots along its sides and at its inner end, each `[x, y, r]`. */
  const smudges = (s: number) => {
    const { a0, a1 } = span(s);
    return Array.from({ length: 9 }, (_, i) => {
      const [u, v, w] = [1, 2, 3].map((k) => noise(s * 91.7 + i * 47.3 + k * 13.1));
      // the first at the inner end, then along alternate sides
      const r = i ? GATES + 40 + v * (2 * RIM - GATES) : GATES + 10;
      const f = i ? (i % 2 ? 0.08 : 0.92) + (u - 0.5) * 0.1 : u;
      return [...point(r, a0 + f * (a1 - a0)), 40 + w * 45];
    });
  };
  /** A rift along the border at `a` degrees from `r0` to `r1`: its two sides tear apart differently, widest in the middle, `ends` as wide at its ends, `grow` wider toward `r1`, and each side's width varying by `tear`. */
  const rift = (a: number, r0: number, r1: number, jag: number, ends: number, tear = 0.5, grow = 0, mid: (u: number) => number = () => 0) => {
    // each side tears on its own, around a centerline that only wanders a little
    const half = (k: number, u: number) => (CRACK / 2) * (ends + Math.sin(Math.PI * u) + grow * u) * (1 + tear * waves(a * 10 + k, [3, 7], u));
    // and torn like the center's hole, at its scale: wobbling out and in, and sliding along so it overhangs, as far as the rift is wide
    const torn = (u: number) => (u * (r1 - r0)) / (2 * Math.PI * HOLE);
    const side = (k: number, sign: number) => (u: number) =>
      mid(u) + sign * half(k, u) * (1 + 0.5 * waves(a * 10 + k + 200, TORN.counts, torn(u))) + 0.8 * jag * Math.sin(Math.PI * u) * waves(a * 10 + k + 100, [3, 7, 13, 23], (u * (r1 - r0)) / 150);
    const slide = (k: number) => (u: number) => TORN.along * Math.min(1, half(k, u) / TORN.out) * waves(a * 10 + k + 300, TORN.counts, torn(u));
    return `M${[...radial(a, r0, r1, jag / 3, side(7, -1), slide(7)), ...radial(a, r1, r0, jag / 3, side(9, 1), slide(9))].join("L")}Z`;
  };
  /** How far sideways the border at `a` degrees from ring `r0` to `r1` has wandered where it's `r` out. */
  const wander = (a: number, r0: number, r1: number, r: number) => {
    const [x, y] = radial(a, r0, r1)
      .map((p) => p.split(",").map(Number))
      .reduce((best, p) => (Math.abs(Math.hypot(p[0], p[1]) - r) < Math.abs(Math.hypot(best[0], best[1]) - r) ? p : best));
    return y * Math.cos(rad(a)) - x * Math.sin(rad(a));
  };
  /** A small rift where a planet and the next cluster's gate meet, its two tips on the borders it splits. */
  const nick = (a: number) => {
    const [from, to] = [wander(a, HOLE, GATES, GATES - 32), wander(a, GATES, FAR, GATES + 32)];
    return rift(a, GATES - 32, GATES + 32, 0.3, 0.05, 0.12, 0, (u) => from + (to - from) * u);
  };
  /** The rift between two clusters' planets. It reaches into their gates, so they don't seem to touch at a corner. */
  const cleft = (a: number) => {
    const r0 = GATES - 14;
    const from = wander(a, HOLE, GATES, r0);
    return rift(a, r0, FAR, 10, 0.3, 0.5, 6, (u) => from * Math.max(0, 1 - 10 * u));
  };
  /** How far the rift along the border at `a` degrees reaches into the systems before and after it, every 10 out from the center. */
  const reaches = (path: string, a: number) => {
    const [c, n] = [Math.cos(rad(a)), Math.sin(rad(a))];
    const out = [0, 1].map(() => Array.from({ length: (2 * RIM) / 10 }, () => 0));
    for (const p of path.slice(1, -1).split("L")) {
      const [x, y] = p.split(",").map(Number);
      const off = y * c - x * n;
      const at = Math.round(Math.hypot(x, y) / 10);
      const side = out[off < 0 ? 0 : 1];
      for (let i = at - 1; i <= at + 1; i++) if (i in side) side[i] = Math.max(side[i], Math.abs(off));
    }
    return out.map((side) => side.map(Math.round));
  };
  return {
    span,
    reaches: remember(reaches),
    wedge: remember(wedge),
    sides: remember(sides),
    smudges: remember(smudges),
    clouds: remember(clouds),
    stars: remember(stars),
    inner: remember(inner),
    at,
    printed: remember(printed),
    cleft: remember(cleft),
    nick: remember(nick),
    crack: remember((a: number, r0: number, r1: number) => rift(a, r0, r1, 4, 0.3)),
  };
});

/** Planet `s`'s ID symbol on a pale tab, as printed: on the gates' ring at angle `a`, turned to point out. */
function IdTab({ s, a }: { s: number; a: number }) {
  const [x, y] = ringAt(GATES, a);
  return (
    <g transform={`translate(${x} ${y}) rotate(${a + 90})`} className="pointer-events-none">
      <title>{`Planet ID ${["", "arrow", "crescent", "hex"][s % 4]}`}</title>
      <path d="M-8,3V-7L0,-13L8,-7V3Z" fill="#d8ccb8" opacity={0.75} />
      <Icon name={symbol(s)} color="#1c1a28" field="#1c1a28" x={-5.5} y={-9.5} width={11} height={11} />
    </g>
  );
}

/** `f`, remembering its answers by its arguments. The map draws the same borders, rifts and packings on every render. */
function remember<A extends unknown[], R>(f: (...args: A) => R) {
  const seen = new globalThis.Map<string, R>();
  return (...args: A) => {
    const key = JSON.stringify(args);
    let r = seen.get(key);
    if (r === undefined) {
      if (seen.size > 5000) seen.clear();
      seen.set(key, (r = f(...args)));
    }
    return r;
  };
}

/** Ships by seat, each packed apart so its color reads on its own, the smallest fleet first. */
const bySeat = (ships: Swimmer[]) => (Object.values(Object.groupBy(ships, (f) => f.seat)) as Swimmer[][]).toSorted((a, b) => a.length - b.length);

/** Each system's last arrangement, by the map it's on, for its next to stay near. */
const arranged = new globalThis.Map<string, { key: string; seats: number[]; result: ReturnType<typeof arrange> }>();
/** `arrange`, starting from how the system's `seats` last sat. */
const rearrange = (id: string, seats: number[], crowd: Parameters<typeof arrange>[0]) => {
  const key = JSON.stringify([seats, crowd]);
  const last = arranged.get(id);
  if (last?.key === key) return last.result;
  const before = last && { fleets: seats.map((seat) => last.result.fleets[last.seats.indexOf(seat)]), score: last.result.score };
  const result = arrange({ ...crowd, before });
  arranged.set(id, { key, seats, result });
  return result;
};

/** A planet's number, from the game's seed and its system. */
const look = (seed: number, s: number) => (Math.imul(Math.imul(seed, 2654435761) ^ s, 2246822519) >>> 16) % 10007;

/** Where a planet's art sits: off its slots' middle, nearer or farther from the center and a little to one side, by system. */
function orbit(s: number, [x, y]: number[]) {
  const [u, v] = [1, 2].map((k) => noise(s * 12.9898 + k * 78.233));
  const d = Math.hypot(x, y);
  const [out, side] = [(u - 0.5) * 70, (v - 0.5) * 36];
  return { cx: x + (x / d) * out - (y / d) * side, cy: y + (y / d) * out + (x / d) * side };
}

/** `t` of `a` and the rest `b`, both as #rrggbb. */
export const mix = (a: string, b: string, t: number) =>
  `#${[1, 3, 5]
    .map((i) =>
      Math.round(parseInt(a.slice(i, i + 2), 16) * t + parseInt(b.slice(i, i + 2), 16) * (1 - t))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

const washes = new globalThis.Map<string, { href: string; x: number; y: number; w: number; h: number }>();

/** A nebula's paints. */
export const PIGMENTS = ["#a99fd0", "#5f78d0", "#c070b0", "#0c0a1c", "#62b0c0"];

/** A wash's filter, as wet paint dries: ragged washes, pigment pooled at each one's edge, some of it rinsed away, and the rest settled into the paper's grain. `k` scales all but the grain. */
const watercolor = (k: number) => `
  <feTurbulence type="fractalNoise" baseFrequency="${0.007 / k}" numOctaves="6" seed="3" result="warp"/>
  <feDisplacementMap in="SourceGraphic" in2="warp" scale="${260 * k}" xChannelSelector="R" yChannelSelector="G"/>
  <feGaussianBlur stdDeviation="${1.2 * k}" result="torn"/>
  <feGaussianBlur in="torn" stdDeviation="${22 * k}" result="soft"/>
  <feComposite in="torn" in2="soft" operator="arithmetic" k2="1.5" k3="-0.8" result="pooled"/>
  <feTurbulence type="fractalNoise" baseFrequency="${0.006 / k}" numOctaves="3" seed="8"/>
  <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3.5 0 0 0 -1.3" result="rinse"/>
  <feComposite in="pooled" in2="rinse" operator="in" result="rinsed"/>
  <feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="3" seed="7"/>
  <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.2 0 0 0 0.25" result="grain"/>
  <feComposite in="rinsed" in2="grain" operator="in"/>`;

/** Blots as a watercolor wash, clipped to `clip` and scaled by `k`: painted once into a cached image, since the filter is too slow to run on every repaint. Each blot is `[x, y, r, fill, opacity]`. */
export function Wash({ id, clip, blots, k }: { id: string; clip: string; blots: [number, number, number, string, number][]; k: number }) {
  let wash = washes.get(id);
  if (!wash) {
    const m = 50;
    const x = Math.min(...blots.map(([bx, , r]) => bx - r)) - m;
    const y = Math.min(...blots.map(([, by, r]) => by - r)) - m;
    const w = Math.max(...blots.map(([bx, , r]) => bx + r)) + m - x;
    const h = Math.max(...blots.map(([, by, r]) => by + r)) + m - y;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${Math.round(w)}" height="${Math.round(h)}"><defs><clipPath id="c"><path d="${clip}"/></clipPath><filter id="f" filterUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}">${watercolor(k)}</filter></defs><g clip-path="url(#c)"><g filter="url(#f)">${blots.map(([bx, by, r, fill, o]) => `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" opacity="${o}"/>`).join("")}</g></g></svg>`;
    wash = { href: `data:image/svg+xml,${encodeURIComponent(svg)}`, x, y, w, h };
    washes.set(id, wash);
  }
  return <image href={wash.href} x={wash.x} y={wash.y} width={wash.w} height={wash.h} className="pointer-events-none" />;
}

/** `color` out from the map's center, gone by `r`. */
const Fading = ({ id, r, color }: { id: string; r: number; color: string }) => (
  <radialGradient id={id} gradientUnits="userSpaceOnUse" cx={0} cy={0} r={r}>
    <stop offset={(1.2 * RIM) / r} style={{ stopColor: color }} />
    <stop offset={1} style={{ stopColor: color }} stopOpacity={0} />
  </radialGradient>
);

/** The map: systems as slices of a ring, buildings and ships by seat. `lit` systems glow, and clicking one picks it. `all` draws the out-of-play systems too. */
export function Map({
  game,
  lit,
  picked,
  onPick,
  all,
  counts = false,
  planets = true,
  seed = 0,
  boxes = false,
  arrows,
  seat = -1,
  who = seatName(game),
  flight = null,
  step = null,
}: {
  game: Game;
  lit: Set<number>;
  picked: (number | null)[];
  onPick: (s: number) => void;
  all: boolean;
  counts?: boolean;
  planets?: boolean;
  /** Gives each game its own planets. */
  seed?: number;
  /** Outlines each fleet's block, and dots the spot its system's fleets would rather be near. */
  boxes?: boolean;
  /** Arrows to draw in place of a move's, from and to. */
  arrows?: number[][];
  /** The seat watching, who sees what only they know: the Portal they hid. */
  seat?: number;
  /** A seat's name, for the map's titles. */
  who?: (s: number) => string;
  /** Ships to fly to their new system, before the game moves them. */
  flight?: Flight | null;
  /** The pick that just showed, unless its ships flew: what it repacks glides. */
  step?: { pace: number } | null;
}) {
  const [flying, setFlying] = useState<Flying | null>(null);
  const inAir = flight && flying?.flight === flight ? flying : null;
  // while ships fly, both systems are packed as they will be, so everything in them moves at once
  const packing = inAir ? landed(game, inAir.flight) : game;
  const counted = (s: number) => swimmers(packing, s, counts);
  const [shifting, setShifting] = useState<Shift | null>(null);
  const shift = !inAir && shifting?.step === step ? shifting : null;
  const aloft = (sys: number) => ((inAir ? sys === inAir.flight.from || sys === inAir.flight.to : shift?.systems.includes(sys)) ? "hidden" : undefined);
  const covered = game.feature?.covered ?? [];
  /** The system drawn at `s`: the Void at each planet it covers. */
  const drawn = (s: number) => (covered.includes(s) ? VOID : s);
  // the borders as printed, under the Void's markers
  const borders = covered.length ? adjacency(game.setup.blocked) : game.adj;
  /** Where system `s` is on the map, seen from `other`: the Void at a planet it covers there. */
  const facing = (s: number, other: number) => (covered.length && s === VOID ? (covered.find((c) => borders[c].includes(other)) ?? covered[0]) : s);
  const out = (s: number) => game.blocked[s] && !covered.includes(s) && !(game instanceof Campaign && game.passages.includes(s));
  const clusters = [0, 1, 2, 3, 4, 5].filter((c) => all || !game.setup.blocked.includes(c));
  const { span, wedge, sides, smudges, clouds, stars, inner, at, printed, cleft, nick, crack, reaches } = layout(clusters);
  /** Each building's center: its printed slot, apart from its neighbor, or for a gate a row across the middle. Builds past the slots go beside the last. */
  const spots = (s: number, n: number) => {
    const step = CITY[0] + 2;
    if (!PRINTED[s]) {
      const [x, y] = at(s, 0.3);
      return Array.from({ length: n }, (_, i) => [x + (i - (n - 1) / 2) * step, y - CITY[1] / 2]);
    }
    const out = printed(s).slots.slice();
    while (out.length < n) out.push([out.at(-1)![0] + step, out.at(-1)![1]]);
    return out;
  };
  /** Where a gate's number sits: halfway along its stretch of the torn edge of the center's hole. */
  const tab = (s: number) => halfway(ring(HOLE, span(s).a0, span(s).a1).map((p) => p.split(",").map(Number)));
  const passage = !covered.length && game.fresh.length > TWISTED;
  const twisted = passage ? bySeat(counted(TWISTED)) : [];
  // where a system's first ships would sit
  const nearTo = (s: number) => (s === TWISTED ? [0, 10] : isGate(s) ? at(s, 0.5) : printed(s).ships);
  const inHole = twisted.length
    ? rearrange(
        `${seed} ${clusters.join()} ${TWISTED} ${counts}`,
        twisted.map(([f]) => f.seat),
        {
          area: { a0: 0, a1: 360, r0: -HOLE, r1: HOLE + 4 },
          gate: false,
          // its name, then the gates' numbers
          fixed: [[-26, -38, 26, -12], ...clusters.map((c) => tab(c * 4)).map(([x, y]) => [x - 12, y - 10, x + 12, y + 10])],
          fleets: twisted.map((f) => f.map(({ icon, k }) => ({ icon, k }))),
          tokens: [],
          near: nearTo(TWISTED),
          seed: TWISTED,
        },
      )
    : null;
  /** A fleet with a pose for each ship. */
  const posed = (f: Swimmer[], poses: number[][]) =>
    poses.map(([x, y, angle], j) => (
      <g key={`${f[0].seat} ${j}`} transform={`translate(${x} ${y})`}>
        <Fleets game={game} ships={[f[j]]} angle={angle} who={who} />
      </g>
    ));
  const [w, h] = [MAP_SIZE, MAP_SIZE];
  // each system's fleets by seat, filled while the systems draw, for move arrows to start from
  const fleetAt: Record<number, Record<number, { at: number[]; fleet: React.ReactNode; half: number[]; angle: number }>> = {};
  const berths: Berths = {};
  const tokensAt: Tokens = {};
  const launch = useEffectEvent(() => {
    if (flight && flight.fleets.every((f) => berths[flight.from]?.[f.seat])) setFlying({ flight, berths, tokensAt });
  });
  useEffect(() => {
    if (!flight) return;
    const timeout = setTimeout(launch, flight.delay);
    return () => clearTimeout(timeout);
  }, [flight]);
  const drew = useRef<{ berths: Berths; tokensAt: Tokens }>(null);
  const settle = useEffectEvent(() => {
    const from = drew.current;
    if (!step || !from) return;
    const systems = [...new Set([...shifts(from.berths, berths), ...slides(from.tokensAt, tokensAt)].flatMap((x) => (x.moved ? [x.system] : [])))];
    if (systems.length) setShifting({ step, systems, ...from });
  });
  useLayoutEffect(() => {
    settle();
    const timeout = setTimeout(() => setShifting(null), SHIFT * (step?.pace ?? 1));
    return () => clearTimeout(timeout);
  }, [step]);
  // after settle, which needs the last board's
  useLayoutEffect(() => {
    drew.current = { berths, tokensAt };
  });
  const mover = (s: number) => fleetAt[s]?.[game.turn?.seat ?? -1] ?? Object.values(fleetAt[s] ?? {})[0];
  const shown = Array.from({ length: SYSTEMS }, (_, s) => s).filter((s) => all || !out(s));
  // a move's arrows, from the picked system to each it can reach
  const moves = arrows ?? (!inAir && picked[0] != null && !(passage && picked[0] === TWISTED) ? [...lit].filter((s) => s !== picked[0] && shown.includes(facing(s, picked[0]!))).map((s) => [picked[0]!, s]) : []);
  // touching systems that aren't adjacent: a planet and the next cluster's first planet, and neighboring gates
  const cracks = clusters.flatMap((c, j) => {
    const next = clusters[(j + 1) % clusters.length];
    if (next === c) return [];
    return [
      [c * 4 + 3, next * 4 + 1],
      [c * 4, next * 4],
    ].filter(([a, b]) => !borders[a].includes(b));
  });
  const torn = ([a]: number[]) => {
    const { a1, r0, r1 } = span(a);
    return r1 === RIM ? cleft(a1) : crack(a1, r0, r1);
  };
  /** How far the rifts reach into `s` from each side. */
  const rifts = (s: number) => {
    const [before, after] = [cracks.find(([, b]) => b === s), cracks.find(([a]) => a === s)];
    return [before ? reaches(torn(before), span(before[0]).a1)[1] : null, after ? reaches(torn(after), span(s).a1)[0] : null];
  };
  // where neighboring clusters' planets touch, a planet and the next cluster's gate meet only at a corner
  const corners = clusters.flatMap((c, j) => {
    const next = clusters[(j + 1) % clusters.length];
    return next !== c && borders[c * 4 + 3].includes(next * 4 + 1) ? [c * 4 + 3] : [];
  });
  const twist = game instanceof Campaign ? game.twist : 0;
  const dead = (game instanceof Campaign ? game.dead : []).flatMap((k, seat) => (k ? [{ seat, k }] : []));
  return (
    <>
      <svg viewBox={`${-w / 2} ${-h / 2} ${w} ${h}`} width={w} height={h} className="overflow-visible" role="img" aria-label="The map">
        <defs>
          <radialGradient id="gate-vignette" gradientUnits="userSpaceOnUse" cx={0} cy={0} r={GATES}>
            <stop offset={HOLE / GATES} stopColor="#1d1a27" />
            <stop offset={0.88} stopColor="#26232f" />
            <stop offset={1} stopColor="#302c3b" />
          </radialGradient>
          <Fading id="rift" r={FAR} color="#cfc8b8" />
          <Fading id="lit" r={2 * RIM} color="var(--accent)" />
          <Fading id="picked" r={2 * RIM} color="white" />
          {Array.from({ length: 36 }, (_, i) => (
            <clipPath key={i} id={`token${i}`}>
              <circle cx={(i % 6) * CELL + CELL / 2} cy={Math.floor(i / 6) * CELL + CELL / 2} r={CELL / 2 - 1} />
            </clipPath>
          ))}
        </defs>
        {shown.map((s) => {
          const sys = drawn(s);
          const hole = sys !== s;
          const control = controller(game, sys);
          const gate = isGate(s);
          const planet = gate ? null : printed(s);
          const [tx, ty] = planet ? planet.icon : tab(s);
          // Gate Ports, Gate Stations and Cloud Cities build past the slots
          const slots = !hole ? Math.max(SLOTS[s], game.buildings[s].length) : s === covered[0] ? game.buildings[VOID].length : 0;
          const buildings = spots(s, slots).slice(0, slots);
          // the city under its cluster's Seat token, and the token's middle, its notch over the city's point
          const seated = game instanceof Campaign && game.seats[cluster(s)]?.[0] === sys ? buildings[game.seats[cluster(s)]![1]] : undefined;
          const throne = seated && [seated[0], seated[1] - CITY[1] / 2 - 4];
          const [lw, lh] = gate ? [24, 19.2] : [22, 22];
          const fixed = [
            [tx - lw / 2, ty - lh / 2, tx + lw / 2, ty + lh / 2],
            ...buildings.map(([bx, by]) => [bx - CITY[0] / 2, by - CITY[1] / 2, bx + CITY[0] / 2, by + CITY[1] / 2]),
            ...(throne ? [[throne[0] - ROUND / 2, throne[1] - ROUND / 2, throne[0] + ROUND / 2, throne[1] + ROUND / 2]] : []),
          ];
          // across the wedge, but along a planet's near 3 and 9 o'clock, where across would fall straight down or up. In a gate, level, facing left or right by cluster
          const middle = (span(s).a0 + span(s).a1) / 2;
          const heading = gate ? (cluster(s) % 2) * 180 : Math.abs(Math.sin(rad(middle))) < Math.sin(rad(15)) ? middle : middle + 90;
          const marks = tokens(game, s, seat, who);
          const near = nearTo(s);
          // a planet runs on past the rim
          const area = { ...span(s), r1: gate ? GATES : 2 * RIM, rifts: rifts(s) };
          // the Void's fleets spread over its planets
          const ships = bySeat(counted(sys)).filter((_, i) => !hole || i % covered.length === covered.indexOf(s));
          // a gate's tokens start in its outer corners, taking turns, and go before its fleet. A planet's go after
          const corners = (i: number) => [0, 1].map((o) => polarAt(GATES, (i + o) % 2 ? area.a1 : area.a0));
          const marked = marks.map((t, i) => ({ box: tokenBox(t), near: gate ? corners(i)[0] : at(s, 0.12) }));
          const alone = ships.map((f) => ({ box: fleetBox(f), turn: heading, near }));
          const packed = pack(area, fixed, gate ? [...marked, ...alone] : [...alone, ...marked]);
          const crowd =
            ships.length > 1 || (ships.length && !packed.clear)
              ? rearrange(
                  `${seed} ${clusters.join()} ${s} ${counts}`,
                  ships.map(([f]) => f.seat),
                  {
                    area,
                    gate,
                    fixed,
                    fleets: ships.map((f) => f.map(({ icon, k }) => ({ icon, k }))),
                    tokens: marks.map((t, i) => ({ wide: !!t.src && !t.small, near: gate ? corners(i) : [at(s, 0.12)] })),
                    near: planet ? planet.middle : near,
                    seed: s,
                  },
                )
              : null;
          const spotted = crowd?.tokens ?? (gate ? packed.slice(0, marks.length) : packed.slice(ships.length));
          return (
            <g key={s} className="cursor-pointer" data-system={name(sys)} opacity={out(s) ? 0.35 : 1} onClick={() => onPick(sys)}>
              {planet && (
                // a vignette: the planet's color brightest around it, turning toward its second color and darkening toward the system's edges
                <radialGradient id={`vignette-${s}`} gradientUnits="userSpaceOnUse" cx={planet.middle[0]} cy={planet.middle[1]} r={MURK}>
                  {[...VIGNETTE.map(([at, mix]) => [(at * 300) / MURK, mix, 1]), ...FADE.map(([at, opacity]) => [at, VIGNETTE.at(-1)![1], opacity])].map(([at, mix, opacity]) => (
                    <stop
                      key={at}
                      offset={at}
                      stopOpacity={opacity}
                      style={{ stopColor: `color-mix(in oklab, color-mix(in oklab, ${FIELDS[TYPE[s]!]} ${Math.round(Math.min(1, ((at * MURK) / 300) * 1.6) * 70)}%, ${RESOURCE_COLORS[TYPE[s]!]}) ${mix}%, var(--table))` }}
                    />
                  ))}
                </radialGradient>
              )}
              <path d={wedge(s, planet ? FAR : undefined)} fill={planet ? `url(#vignette-${s})` : "url(#gate-vignette)"}>
                {control !== null && <title>{capitalize(`${who(control)} controls ${place(sys, game)}`)}</title>}
              </path>
              {planet && (
                <>
                  <clipPath id={`clip-${s}`}>
                    <path d={wedge(s, FAR)} />
                  </clipPath>
                  <Wash
                    id={`planet ${s} ${clusters.join()}`}
                    clip={wedge(s, FAR)}
                    blots={smudges(s).map(([cx, cy, r], i) => [
                      cx,
                      cy,
                      r,
                      i % 3 === 2 ? RESOURCE_COLORS[TYPE[s]!] : mix(FIELDS[TYPE[s]!]!, "#0c0a1c", 0.35),
                      (i % 3 === 2 ? 0.18 : 0.45) * Math.min(1, Math.max(0, 2.4 - Math.hypot(cx, cy) / RIM)),
                    ])}
                    k={0.7}
                  />
                </>
              )}
              {planets && planet && (
                <g clipPath={`url(#clip-${s})`} opacity={0.8}>
                  <PlanetImage seed={look(seed, s)} {...orbit(look(seed, s), planet.middle)} r={26 + ((look(seed, s) * 37) % 11) * 4.4} color={RESOURCE_COLORS[TYPE[s]!]} accent={FIELDS[TYPE[s]!]} />
                </g>
              )}
              {hole && <path d={wedge(s, FAR)} fill="#12140f" fillOpacity={0.88} className="pointer-events-none" />}
              {gate && (
                <>
                  <clipPath id={`clip-${s}`}>
                    <path d={wedge(s)} />
                  </clipPath>
                  <Wash id={`gate ${s} ${clusters.join()}`} clip={wedge(s)} blots={clouds(s)} k={0.3} />
                </>
              )}
              {(gate || hole) &&
                stars(s).map(([sx, sy, size], i) => {
                  // every third is only an outline
                  const hollow = i % 3 === 0;
                  return (
                    <path
                      key={i}
                      d={STAR}
                      transform={`translate(${sx} ${sy}) scale(${size / 176}) translate(-112 -144)`}
                      fill={hollow ? "none" : "white"}
                      stroke={hollow ? "white" : undefined}
                      strokeWidth={0.8}
                      vectorEffect="non-scaling-stroke"
                      opacity={0.5}
                      className="pointer-events-none"
                    />
                  );
                })}
              {/* pale borders, tinted by the planet */}
              {planet && !hole && <Fading id={`border-${s}`} r={FAR} color={`color-mix(in oklab, ${RESOURCE_COLORS[game.planet(s)!]} 55%, #e8e2d4)`} />}
              <path d={sides(s, FAR)} fill="none" strokeWidth={1.6} strokeLinejoin="round" stroke={planet && !hole ? `url(#border-${s})` : "#bdb8c6"} strokeOpacity={0.6} className="pointer-events-none" />
              {control !== null && <path d={inner(s)} fill="none" stroke={tint(game, control)} strokeWidth={3} strokeLinecap="round" className="pointer-events-none" />}
              {planet && game instanceof Campaign && <IdTab s={s} a={(span(s).a0 + span(s).a1) / 2} />}
              {(lit.has(sys) || picked.includes(sys)) && (
                <path
                  d={wedge(s, planet ? 2 * RIM : undefined)}
                  className={`pointer-events-none ${picked.includes(sys) ? "" : "animate-pulse"}`}
                  fill={`url(#${picked.includes(sys) ? "picked" : "lit"})`}
                  fillOpacity={picked.includes(sys) ? 0.25 : 0.15}
                />
              )}
              {game.battle?.system === sys && (
                <g className="pointer-events-none animate-pulse" fill="none" strokeWidth={5}>
                  <path d={inner(s)} strokeLinecap="round" stroke={tint(game, game.battle.attacker)} strokeDasharray="10 18" />
                  <path d={inner(s)} strokeLinecap="round" stroke={tint(game, game.battle.defender)} strokeDasharray="10 18" strokeDashoffset={14} />
                </g>
              )}
              {gate ? (
                <g transform={`translate(${tx} ${ty}) scale(1.2)`}>
                  <rect x={-10} y={-8} width={20} height={16} rx={8} className="fill-(--table) stroke-white/15" />
                  <text y={3.5} textAnchor="middle" className="fill-white/60 text-[9.5px]">
                    {cluster(s) + 1}
                  </text>
                </g>
              ) : hole ? null : (
                <Resource r={game.planet(s)!} x={tx - 11} y={ty - 11} width={22} height={22} />
              )}
              {throne && (
                <g {...explain(`Seat of cluster ${cluster(s) + 1}`, "F1609")} transform={`translate(${throne.join(" ")})`}>
                  <Seat c={cluster(s)} />
                </g>
              )}
              {buildings.map(([bx, by], i) => {
                const b = game.buildings[sys][i];
                const [x0, y0] = [bx - CITY[0] / 2, by - CITY[1] / 2];
                if (!b) return <Building key={i} data-spot={slotAt(sys, i)} kind="city" x={x0} y={y0} width={CITY[0]} height={CITY[1]} />;
                return <Building key={i} data-spot={slotAt(sys, i)} kind={b.kind} color={tint(game, b.owner)} x={x0} y={y0} width={CITY[0]} height={CITY[1]} damaged={b.damaged} />;
              })}
              {boxes && ships.length > 0 && <circle cx={near[0]} cy={near[1]} r={3} fill="lime" className="pointer-events-none" />}
              {ships.map((f, i) => {
                const block = crowd?.fleets[i];
                const where = block ? [block.x, block.y] : packed[gate ? marks.length : 0];
                (berths[sys] ??= {})[f[0].seat] = block ? f.flatMap((ship, j) => berth([ship], block.poses[j])) : berth(f, [where[0], where[1], heading]);
                const fleet = block ? (
                  <g key={`fleet${f[0].seat}`} data-spot={fleetIn(sys, f[0].seat)} visibility={aloft(sys)}>
                    {posed(f, block.poses)}
                  </g>
                ) : (
                  <g key={`fleet${f[0].seat}`} data-spot={fleetIn(sys, f[0].seat)} visibility={aloft(sys)} transform={`translate(${where.join(" ")})`}>
                    <Fleets game={game} ships={f} angle={heading} boxes={boxes} who={who} />
                  </g>
                );
                const half = block?.half ?? blockSize(f).map((v, j) => v / 2 + ART[j]);
                (fleetAt[sys] ??= {})[f[0].seat] = { at: where, fleet, half: half.map((v) => v + 10), angle: block?.angle ?? heading };
                return fleet;
              })}
              {marks.map((t, i) => {
                const art = (
                  <g transform={`rotate(${jitter(`${s}:${i}:${t.title}`)})`}>
                    <TokenImage token={t} />
                    {/* agents on the token, along its bottom edge */}
                    {t.agents?.map((o, k) => (
                      <Icon key={o} name="agent" color={tint(game, o)} field={tint(game, o)} x={(k - (t.agents!.length - 1) / 2) * 10 - 5} y={ROUND / 2 - 9} width={10} height={10} />
                    ))}
                  </g>
                );
                (tokensAt[s] ??= [])[i] = { system: sys, title: t.title, at: spotted[i], art };
                return (
                  <g key={`token${i}`} {...explain(t.title, t.card)} visibility={aloft(sys)} transform={`translate(${spotted[i].join(" ")})`}>
                    {art}
                  </g>
                );
              })}
            </g>
          );
        })}
        {game.feature?.way && (
          <image
            href={`/tokens/${game.feature.way > 0 ? "current" : "counter"}.webp`}
            x={-24}
            y={-24}
            width={48}
            height={48}
            style={{ clipPath: "inset(0 round 12%)" }}
            {...explain(`The Current: in cleanup, ships in gates move one gate ${game.feature.way > 0 ? "clockwise" : "counterclockwise"}`, "current")}
          />
        )}
        {passage && (
          // the center's hole is the Twisted Passage: its name and the event die's symbol, with its ships below
          <g className="cursor-pointer" data-system={name(TWISTED)} onClick={() => onPick(TWISTED)}>
            <path d={`M${ring(HOLE, 0, 360).join("L")}Z`} fill="transparent" />
            {(lit.has(TWISTED) || picked.includes(TWISTED)) && (
              <path d={`M${ring(HOLE, 0, 360).join("L")}Z`} className={`pointer-events-none ${picked.includes(TWISTED) ? "fill-white/25" : "animate-pulse fill-accent/15"}`} />
            )}
            <text textAnchor="middle" className="fill-white/70 text-[11px]" {...explain("The Twisted Passage", "F2205")}>
              <tspan x={0} y={-28}>
                Twisted
              </tspan>
              <tspan x={twist ? -8 : 0} y={-16}>
                Passage
              </tspan>
            </text>
            {twist > 0 && (
              <g>
                <title>{`The event die shows ${symbol(twist)}: ships here may move to the ${symbol(twist)} planets`}</title>
                <Icon name={symbol(twist)} color="rgb(255 255 255 / 0.7)" field="rgb(255 255 255 / 0.7)" x={17} y={-27} width={13} height={13} />
              </g>
            )}
            {twisted.map((f, i) => {
              const { x, y, poses, half, angle } = inHole!.fleets[i];
              (berths[TWISTED] ??= {})[f[0].seat] = f.flatMap((ship, j) => berth([ship], poses[j]));
              const fleet = (
                <g key={`fleet${f[0].seat}`} data-spot={fleetIn(TWISTED, f[0].seat)} visibility={aloft(TWISTED)}>
                  {posed(f, poses)}
                </g>
              );
              (fleetAt[TWISTED] ??= {})[f[0].seat] = { at: [x, y], fleet, half, angle };
              return fleet;
            })}
            {dead.length > 0 && (
              // The Dead Live and its ships, as the boards show a card's ships: they come here fresh after scoring
              <foreignObject x={-HOLE} y={32} width={2 * HOLE} height={18}>
                <div className="flex justify-center text-[11px] text-white/70">
                  <CourtName name="The Dead Live" id="F2204" />
                  <span className="ml-1 inline-flex gap-2" data-tip="Ships on The Dead Live">
                    {dead.map((d) => (
                      <Pieces key={d.seat} color={tint(game, d.seat)} k={d.k} kind={shape(game, d.seat, "ship")} />
                    ))}
                  </span>
                </div>
              </foreignObject>
            )}
          </g>
        )}
        {cracks.map((c) => (
          <path key={c.join("-")} d={torn(c)} {...RIFT} />
        ))}
        {corners.map((s) => (
          <path key={s} d={nick(span(s).a1)} {...RIFT} />
        ))}
        {moves.length > 0 && (
          <g className="pointer-events-none" fill="none" stroke="#f2efe8" strokeWidth={3} strokeLinecap="round">
            <defs>
              <marker id="arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
                <path d="M0 1 9 5 0 9z" fill="#f2efe8" stroke="none" />
              </marker>
            </defs>
            {moves.map(([source, target]) => {
              const [from, s] = [facing(source, target), facing(target, source)];
              const m0 = mover(source);
              const [x0, y0] = m0?.at ?? at(from, 0.45);
              const { a0, a1, r0, r1 } = span(s);
              const [r, a] = [Math.hypot(x0, y0), (Math.atan2(y0, x0) * 180) / Math.PI];
              const turn = (b: number) => Math.abs(((((b - a) % 360) + 540) % 360) - 180);
              // stop just inside the destination: past a gate's outer edge, a planet's inner edge, or a same-kind neighbor's near side
              const [x1, y1] =
                isGate(from) === isGate(s)
                  ? polarAt(Math.min(Math.max(r, r0 + 12), r1 - 12), turn(a0) < turn(a1) ? a0 + Math.sign(a1 - a0) * 6 : a1 - Math.sign(a1 - a0) * 6)
                  : isGate(s)
                    ? polarAt(r1 - 14, turn((a0 + a1) / 2) < Math.abs(a1 - a0) / 2 - 6 ? a : turn(a0) < turn(a1) ? a0 + Math.sign(a1 - a0) * 6 : a1 - Math.sign(a1 - a0) * 6)
                    : polarAt(r0 + 18, (a0 + a1) / 2);
              const [dx, dy] = [x1 - x0, y1 - y0];
              const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
              // a same-kind neighbor bows away from the map's middle, along their ring. From a gate, head off along its ring, then turn out. From a planet, bow a little into the gate's near edge.
              const k = my * dx - mx * dy > 0 ? 0.25 : -0.25;
              const t = Math.atan2(y1, x1);
              const [bx, by] = isGate(from) === isGate(s) ? [mx - dy * k, my + dx * k] : isGate(from) ? [r * Math.cos(t), r * Math.sin(t)] : [mx - dy * k * 0.4, my + dx * k * 0.4];
              // how much of each curve's bow to keep
              const [cx, cy] = [mx + (bx - mx) * 0.6, my + (by - my) * 0.6];
              // start where the curve leaves the fleet's box
              const [c, sn] = [Math.cos(rad(m0?.angle ?? 0)), Math.sin(rad(m0?.angle ?? 0))];
              const [hd, hw] = m0?.half ?? [0, 0];
              const on = (u: number) => [(1 - u) ** 2 * x0 + 2 * u * (1 - u) * cx + u * u * x1, (1 - u) ** 2 * y0 + 2 * u * (1 - u) * cy + u * u * y1];
              const inside = ([x, y]: number[]) => Math.abs((x - x0) * c + (y - y0) * sn) < hd && Math.abs((y - y0) * c - (x - x0) * sn) < hw;
              let u = 0;
              while (u < 0.9 && inside(on(u))) u += 0.005;
              const [ax, ay] = on(u);
              const [qx, qy] = [(1 - u) * cx + u * x1, (1 - u) * cy + u * y1];
              return (
                <g key={`${source}-${target}`}>
                  {boxes && <path d={`M${x0} ${y0}Q${cx} ${cy} ${x1} ${y1}`} fill="none" stroke="lime" strokeWidth={2} strokeDasharray="6 4" />}
                  <path d={`M${ax} ${ay}Q${qx} ${qy} ${x1} ${y1}`} markerEnd="url(#arrow)" opacity={picked[1] == null || picked[1] === target ? 0.9 : 0.35} className={picked[1] == null ? "animate-pulse" : ""} />
                </g>
              );
            })}
          </g>
        )}
        <g className="pointer-events-none">
          {[...new Set(moves.map(([from]) => from))].map((from) => (
            <g key={from}>{mover(from)?.fleet}</g>
          ))}
        </g>
      </svg>
      {(inAir || shift) && (
        // over the map's SVG, since Safari repaints all of it for each frame of an animation inside
        <div key={inAir ? "flight" : "shift"} className="pointer-events-none absolute top-1/2 left-1/2" aria-hidden>
          {slides((inAir ?? shift!).tokensAt, tokensAt).map(({ system, key, path, art }) =>
            aloft(system) ? (
              <Glide key={key} path={path} duration={inAir?.flight.duration ?? SHIFT * (step?.pace ?? 1)}>
                {art}
              </Glide>
            ) : null,
          )}
          {(inAir ? routes(inAir, berths, (f) => fleet(game, f, counts)) : shifts(shift!.berths, berths).filter((x) => aloft(x.system))).map(({ ship, path }, i) => (
            <Fragment key={i}>
              <Glide path={path.map(hull(ship))} duration={inAir?.flight.duration ?? SHIFT * (step?.pace ?? 1)} flying>
                <Hull game={game} ship={ship} />
              </Glide>
              {ship.k !== undefined && (
                <Glide path={path.map(count)} duration={inAir?.flight.duration ?? SHIFT * (step?.pace ?? 1)}>
                  <Count game={game} ship={ship} />
                </Glide>
              )}
            </Fragment>
          ))}
        </div>
      )}
    </>
  );
}

/** Ships that fly after `delay` for `duration`, in ms. */
export type Flight = Move & { delay: number; duration: number };
/** Each seat's ships in a system, and each one's middle and heading. */
type Berth = { ship: Swimmer; pose: number[] };
type Berths = Record<number, Record<number, Berth[]>>;
/** A flight, and where everything was as it left. */
type Flying = { flight: Flight; berths: Berths; tokensAt: Tokens };
/** Each system's tokens, by where they're drawn. */
type Tokens = Record<number, { system: number; title: string; at: number[]; art: React.ReactNode }[]>;
/** The systems that `step` repacked, and where everything was before it. */
type Shift = { step: { pace: number }; systems: number[]; berths: Berths; tokensAt: Tokens };
/** How long a repacked system takes to settle, in ms. */
const SHIFT = 350;

/** `game` with its ships as they'll be once `move` lands. */
const landed = (game: Game, { from, to, fleets }: Move): Game => {
  const carry = (ships: number[][], k: "fresh" | "damaged") => ships.map((row, s) => (s === from || s === to ? row.map((n, seat) => n + (s === to ? 1 : -1) * (fleets.find((f) => f.seat === seat)?.[k] ?? 0)) : row));
  const flagship = game instanceof Campaign && game.flagship.map((x, seat) => (x && fleets.some((f) => f.flagship && f.seat === seat) ? { ...x, system: to } : x));
  return Object.assign(Object.create(game), { fresh: carry(game.fresh, "fresh"), damaged: carry(game.damaged, "damaged"), ...(flagship && { flagship }) });
};

/** Each ship to draw during a flight, and the poses it goes through: the ones that fly, and the ones that make room. */
function routes({ flight: { from, to, fleets }, berths: before }: Flying, after: Berths, drawn: (f: Fleet) => Swimmer[]) {
  // the `i`th ship like it, or the one that counts them all
  const like = (list: Berth[] = [], { icon }: Swimmer, i: number) => {
    const same = list.filter((b) => b.ship.icon === icon);
    return same[Math.min(i, same.length - 1)]?.pose;
  };
  const nth = (list: Swimmer[], i: number) => list.slice(0, i).filter((x) => x.icon === list[i].icon).length;
  const pair = (ship: Swimmer, a: number[] | undefined, b: number[] | undefined, flies: boolean) => (a && b ? [{ ship, path: course(a, b, flies) }] : []);
  const seats = (at: Berths[number] = {}) => Object.values(at).map((list) => list.map((b) => b.ship));
  return [
    ...seats(after[from]).flatMap((list) => list.flatMap((x, i) => pair(x, like(before[from]?.[x.seat], x, nth(list, i)), like(after[from][x.seat], x, nth(list, i)), false))),
    ...seats(before[to]).flatMap((list) => list.flatMap((x, i) => pair(x, like(before[to][x.seat], x, nth(list, i)), like(after[to]?.[x.seat], x, nth(list, i)), false))),
    ...fleets.flatMap((f) => {
      const list = drawn(f);
      const past = (at: Berth[] = [], x: Swimmer) => at.filter((b) => b.ship.icon === x.icon).length;
      return list.flatMap((x, i) => pair(x, like(before[from]?.[f.seat], x, past(after[from]?.[f.seat], x) + nth(list, i)), like(after[to]?.[f.seat], x, past(before[to]?.[f.seat], x) + nth(list, i)), true));
    }),
  ];
}

const apart = (a: number[], b: number[]) => a.some((v, i) => Math.abs(v - b[i]) > 0.5);

/** Every ship, from where it was to where it is. A new one stays put. */
const shifts = (before: Berths, after: Berths) =>
  Object.entries(after).flatMap(([s, seats]) =>
    Object.entries(seats).flatMap(([seat, list]) =>
      list.map(({ ship, pose }, i) => {
        const nth = list.slice(0, i).filter((x) => x.ship.icon === ship.icon).length;
        const was = before[+s]?.[+seat]?.filter((x) => x.ship.icon === ship.icon)[nth]?.pose ?? pose;
        return { system: +s, ship, path: course(was, pose, false), moved: apart(was, pose) };
      }),
    ),
  );

/** Every token, from where it was to where it is. A new one stays put. */
const slides = (before: Tokens, after: Tokens) =>
  Object.entries(after).flatMap(([s, tokens]) =>
    tokens.map(({ system, title, at, art }, i) => {
      const nth = tokens.slice(0, i).filter((t) => t.title === title).length;
      const was = before[+s]?.filter((t) => t.title === title)[nth]?.at ?? at;
      return { system, key: `${s} ${i}`, art, path: [was, at].map(([x, y]) => `translate(${x}px, ${y}px)`), moved: apart(was, at) };
    }),
  );

/** Poses from `a` to `b`. A ship that `flies` bows away from the map's middle, and heads the way it goes between. */
function course(a: number[], b: number[], flies: boolean) {
  const nearest = (angle: number, to: number) => to + ((((angle - to + 180) % 360) + 360) % 360) - 180;
  const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const bow = flies ? (Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.15) / Math.max(1, Math.hypot(mx, my)) : 0;
  const [cx, cy] = [mx * (1 + 2 * bow), my * (1 + 2 * bow)];
  const way = flies ? nearest((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI, a[2]) : a[2];
  const end = nearest(b[2], way);
  return Array.from({ length: 25 }, (_, i) => {
    const u = i / 24;
    const [x, y] = [0, 1].map((k) => (1 - u) ** 2 * a[k] + 2 * u * (1 - u) * [cx, cy][k] + u * u * b[k]);
    const angle = !flies ? way + (end - way) * u : u < 0.5 ? a[2] + (way - a[2]) * Math.min(1, u / 0.3) : way + (end - way) * Math.max(0, (u - 0.7) / 0.3);
    return [x, y, angle];
  });
}

/** Its children, gliding along `path`, a transform at a time. */
function Glide({ path, duration, flying, children }: { path: string[]; duration: number; flying?: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [transform] = useState(path);
  useLayoutEffect(() => {
    ref.current!.animate({ transform }, { duration, easing: "ease-in-out", fill: "both" });
  }, [transform, duration]);
  return (
    <div ref={ref} className="absolute" data-flying={flying}>
      <svg viewBox="-40 -40 80 80" width={80} height={80} className="absolute -top-10 -left-10 max-w-none overflow-visible">
        {children}
      </svg>
    </div>
  );
}

/** Where each building slot and fleet is drawn, from the map's middle. */
export function spotsNow() {
  const map = document.querySelector("svg[aria-label='The map']")?.getBoundingClientRect();
  if (!map) return {};
  const scale = map.width / MAP_SIZE;
  return Object.fromEntries(
    [...document.querySelectorAll<SVGElement>("[data-spot]")].map((e) => {
      const r = e.getBoundingClientRect();
      return [e.dataset.spot!, [r.x + r.width / 2 - map.x - map.width / 2, r.y + r.height / 2 - map.y - map.height / 2].map((v) => v / scale)];
    }),
  );
}

/** Marks what a pick changed on the map: a ring closes on a new or repaired piece, one opens from a piece that's hit, and a lost piece's copy swells and fades. `spots` are where pieces were before it. */
export function Marks({ before, game, move, spots, pace }: { before: Game; game: Game; move: Move | null; spots: Record<string, number[]>; pace: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [found, setFound] = useState<Record<string, number[]> | null>(null);
  const [marks] = useState(() => changes(before, game, move));
  useLayoutEffect(() => {
    if (marks.length) setFound({ ...spots, ...spotsNow() }); // eslint-disable-line react-hooks/set-state-in-effect -- it measures the map the pick just drew
  }, [marks, spots]);
  useLayoutEffect(() => {
    if (!found) return;
    for (const e of ref.current!.children) {
      const what = (e as HTMLElement).dataset.mark;
      const [from, to] = what === "gain" ? [2, 0.8] : what === "hit" ? [0.6, 1.8] : [1, 1.9];
      e.animate({ transform: [`scale(${from})`, `scale(${to})`], opacity: what === "gain" ? [0, 1, 0] : [1, 0] }, { duration: 450 * pace, easing: "ease-out", fill: "both" });
    }
  }, [found, pace]);
  if (!found) return null;
  return (
    <div ref={ref} className="pointer-events-none absolute top-1/2 left-1/2" aria-hidden>
      {marks.map((m) => {
        const at = found[m.at];
        if (!at) return null;
        const color = tint(game, m.seat);
        return (
          <div key={`${m.at} ${m.what}`} data-mark={m.what} className="absolute flex size-14 items-center justify-center" style={{ left: at[0] - 28, top: at[1] - 28 }}>
            {m.what !== "loss" ? (
              <div className="size-full rounded-full border-3" style={{ borderColor: m.what === "hit" ? "white" : color }} />
            ) : m.piece === "ship" ? (
              <svg viewBox="-28 -28 56 56" className="size-full overflow-visible">
                <Fleets game={game} ships={fleet(game, { seat: m.seat, fresh: +!m.damaged, damaged: +m.damaged, flagship: false }, false)} angle={0} who={seatName(game)} />
              </svg>
            ) : (
              <Building kind={m.piece} color={color} damaged={m.damaged} width={CITY[0]} height={CITY[1]} />
            )}
          </div>
        );
      })}
    </div>
  );
}

/** A small turn, up to 12° either way, that's the same for the same `key` on every render. */
const jitter = (key: string) => {
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (((h >>> 0) % 2401) / 100 - 12).toFixed(2);
};

/** Shows `title` on hover, or the image of `card` if it has one. A campaign's card has the title under it, for the token's state. */
const explain = (title: string, card?: string) => ({ "data-tip": title, ...(card && { "data-card": cardImage({ id: card }), "data-caption": /^(F|RA)/.test(card) ? title : undefined }) });

/** A token: its cell in arcs-ttpg's `set.jpg`, 6 by 6, in units of its half size, and whether it shows its back (`set-back.jpg`), or an image of its own. */
type Token = {
  title: string;
  /** The card that explains it, by its printed id. */ card?: string;
  cell?: number;
  back?: boolean;
  src?: string;
  /** Whether its image is as big as a round token. */ small?: boolean;
  faded?: boolean;
  agents?: number[];
  letter?: string;
  color?: string;
};
const SHEET = 822;
const CELL = SHEET / 6;
/** Sizes in arcs-ttpg's units, scaled by its city (2.51 across): round tokens are 2.7 across, and the Passage 4.5 by 2.5. */
const TTPG = CITY[0] / 2.50541;
const ROUND = 2.7 * TTPG;
const PASSAGE = [4.5 * TTPG, 2.5 * TTPG];

/** While Leaders & Lore are drafted, the letters the setup card has in `s`: each player's A, B and C, as on the leader cards. */
const starts = (game: Game, s: number, who: (s: number) => string): Token[] =>
  game.stack.some((t) => t.t === "setup")
    ? game.setup.seats.flatMap((systems, i) => {
        const seat = (game.initiative + i) % game.n;
        return systems.flatMap((x, j) => (x === s ? [{ title: `${who(seat)} starts here: their leader’s ${"ABC"[Math.min(j, 2)]}`, letter: "ABC"[Math.min(j, 2)], color: tint(game, seat) }] : []));
      })
    : [];

/** A campaign's tokens in `s`. Face-down Rumors, Sleeping Golems and damaged Banners and Bunkers show their backs. */
function tokens(game: Game, s: number, seat: number, who: (s: number) => string): Token[] {
  if (game.feature?.covered?.includes(s))
    return [{ title: "The Void: its controller may tax it for any resource, once a turn. Ships destroyed here go to its card.", card: "void", src: "/tokens/void.webp", small: true }];
  if (!(game instanceof Campaign))
    return game.feature?.gate === s ? [{ title: "Psionic Storm: anyone with ships here may tax 1 psionic a turn", card: "storm", src: "/tokens/storm.webp", small: true }, ...starts(game, s, who)] : starts(game, s, who);
  const each = (list: number[], token: Token) => list.filter((x) => x === s).map(() => token);
  const says = { false: 13, symbol: 14, cluster: 15 };
  return [
    ...game.golems.filter((g) => g.system === s).map((g) => (g.awake ? { title: `The ${GOLEMS[g.kind]} Golem, awake`, card: "F506", cell: 3 + g.kind } : { title: "A sleeping Golem", card: "F505", cell: 3, back: true })),
    ...(game.passages.includes(s) ? [{ title: "Passage", card: "F2205", src: "/tokens/passage.png" }] : []),
    ...game.clues.filter((c) => c.system === s).map((c) => ({ title: c.check ? "Clue ✓" : "Clue ✗", card: "F902", cell: 8, back: c.check })),
    ...(game.opened && game.portal === s ? [{ title: "Portal", card: "F908", cell: 10 }] : []),
    // the player to the Pathfinder's right wrote it down
    ...(!game.opened && game.portal === s && seat === (game.fate.indexOf("F9") + game.n - 1) % game.n ? [{ title: "The Portal, where you hid it. Only you can see it.", card: "F903", cell: 10, faded: true }] : []),
    ...each(game.pilgrims, { title: "Pilgrim", card: "F908", cell: 9, back: true }),
    ...(game.banners.includes(s) ? [game.tattered.includes(s) ? { title: "Banner, damaged", card: "F1003", cell: 11, back: true } : { title: "Banner", card: "F1003", cell: 11 }] : []),
    ...each(game.fragments, { title: "Hammer Fragment", card: "F1103A", cell: 12, back: true }),
    ...(game.hammer === s ? [{ title: "Hammer token, Prepared", card: "F1104", cell: 12, back: true }] : []),
    ...each(game.broken, { title: "Broken World", card: "F1103B", cell: 12 }),
    ...game.rumors
      .filter((r) => r.system === s)
      .map((r) => {
        const face = r.says === "false" ? "False Rumor" : `True Rumor: the ${r.says}`;
        const agents = r.agents.flatMap((k, o) => (k ? [o] : []));
        const on = agents.length ? `. Agents on it: ${agents.map(who).join(", ")}` : "";
        if (r.up) return { title: face + on, card: "F1211", cell: says[r.says], agents };
        // the Pirate may peek at Rumors, and a Rival at one with their Loyal agent
        if (seat >= 0 && (seat === game.fate.indexOf("F12") || r.agents[seat])) return { title: `A Rumor, face down. You peeked: ${face}${on}`, card: "F1211", cell: says[r.says], faded: true, agents };
        return { title: `A Rumor${on}`, card: "F1211", cell: 13, back: true, agents };
      }),
    ...game.bunkers.flatMap((b, i) => {
      if (b !== s) return [];
      const hits = game.worn[i];
      return [{ title: `Bunker${hits >= 2 ? ", damaged" : ""}${hits ? ` (${hits} of 4 hits)` : ""}`, card: "F1804", cell: 30, back: hits >= 2 }];
    }),
    ...game.cadres.flatMap((c, i) => {
      if (c.at !== s) return [];
      const hits = c.worn;
      return [{ title: `Cadre${hits >= 2 ? ", damaged" : ""}${hits ? ` (${hits} of 4 hits)` : ""}`, card: "RA02", src: `/tokens/cadre-${RESOURCES[i]}${hits >= 2 ? "-back" : ""}.webp`, small: true }];
    }),
    ...each(game.witnesses, { title: "Witness", card: "F1402", cell: 16, back: true }),
    // a cluster's Ceasefire sits in its gate: Peace on the back
    ...(isGate(s) && game.peace.length
      ? [
          game.peace[cluster(s)]
            ? { title: "Ceasefire: at Peace. Harming anything here but Loyal pieces and Blight costs a Weapon.", card: "F1508", cell: 17, back: true }
            : { title: "Ceasefire: at War", card: "F1508", cell: 17 },
        ]
      : []),
  ];
}

/** A token's box around its center, at its table size. */
const tokenBox = (t: Token) => {
  const [w, h] = t.src && !t.small ? PASSAGE : [ROUND, ROUND];
  return [-w / 2, -h / 2, w / 2, h / 2];
};

/** Cluster `c`'s Seat token centered on 0, as on the Seats & Fiefs card: notched to sit on a city's point. */
function Seat({ c }: { c: number }) {
  return (
    <g>
      <path d="M-6.1 12.8A14.2 14.2 0 1 1 6.1 12.8L2.2 5.2Q0 1.6 -2.2 5.2Z" fill="#c98374" stroke="#d2a63f" strokeWidth={1.2} strokeLinejoin="round" />
      <text x={-0.5} y={0.5} textAnchor="middle" fill="black" className="font-display text-[12.5px] font-bold">
        {c + 1}
        <tspan dy={-3.4} className="text-[6px]">
          {["ST", "ND", "RD", "TH", "TH", "TH"][c]}
        </tspan>
      </text>
      <ellipse cx={8} cy={7.6} rx={2} ry={0.7} fill="black" />
      <path d="M8 0L10.2 3.2L8 7.6L5.8 3.2Z" fill="#b5532f" />
      <circle cx={8} cy={3.1} r={0.8} fill="#f4e6da" />
    </g>
  );
}

/** A token centered on 0. */
function TokenImage({ token: t }: { token: Token }) {
  const [x, y, x1, y1] = tokenBox(t);
  if (t.src) return <image href={t.src} x={x} y={y} width={x1 - x} height={y1 - y} style={t.small ? { clipPath: "circle()" } : undefined} />;
  if (t.letter)
    return (
      <g>
        <circle r={ROUND / 2 - 1} fill="var(--table)" stroke={t.color} strokeWidth={2} />
        <text y={6} textAnchor="middle" fill={t.color} className="text-[17px] font-bold">
          {t.letter}
        </text>
      </g>
    );
  const cell = t.cell!;
  return (
    <svg x={x} y={y} width={ROUND} height={ROUND} opacity={t.faded ? 0.5 : undefined} viewBox={`${(cell % 6) * CELL} ${Math.floor(cell / 6) * CELL} ${CELL} ${CELL}`}>
      <image href={`/tokens/${t.back ? "set-back" : "set"}.webp`} width={SHEET} height={SHEET} clipPath={`url(#token${cell})`} />
    </svg>
  );
}

/**
 * Each ship icon's side, so its drawing is the piece's size in arcs-ttpg: a ship is 3.0 by 1.2, drawn on
 * the diagonal. An Imperial ship is 3.5 long, and its path is 318 long in a 277 box to the ship's 314 in 257.
 * The Flagship is 2.7 by 3.8. Each divides by how
 * much of its icon's box the drawing fills. Blight draws as its round token, 2.7 across: the shaded side
 * is damaged.
 */
const SIZES = { ship: 4.2 / Math.SQRT2 / 0.998, imperial: ((4.2 / Math.SQRT2 / 0.998) * 3.5 * 314 * 277) / (3 * 257 * 318), broken: 4.2 / Math.SQRT2 / 0.962, flagship: 3.8 / 0.966, blight: 2.7 };
/** Where each icon's nose points, in degrees clockwise from the right. */
const NOSE: Record<string, number> = { ship: -135, imperial: -135, broken: -135 };
/** Pieces that stay upright: they never turn with their group. */
const UPRIGHT = new Set(["flagship", "blight"]);

/** A ship in a system: its owner, and how it shows. */
type Swimmer = { seat: number; kind: "ship" | "broken"; icon: string; size: number; k?: number };

/** Each ship in `s`, a seat at a time, fresh then damaged. A campaign's Flagship is its seat's first fresh ship. With `counts`, each seat's fresh and damaged ships are one ship each, with their count. */
const swimmers = (game: Game, s: number, counts: boolean): Swimmer[] =>
  game.fresh[s].flatMap((fresh, seat) => fleet(game, { seat, fresh, damaged: game.damaged[s][seat], flagship: game instanceof Campaign && game.flagship[seat]?.system === s }, counts));

const fleet = (game: Game, { seat, fresh, damaged, flagship }: Fleet, counts: boolean): Swimmer[] =>
  Array.from({ length: fresh + damaged }, (_, i) => {
    const kind = i < fresh ? ("ship" as const) : ("broken" as const);
    const icon = i === 0 && flagship ? "flagship" : seat === game.n + 1 ? "blight" : seat === game.n && kind === "ship" ? "imperial" : kind;
    return { seat, kind, icon, size: SIZES[icon as keyof typeof SIZES] * TTPG, ...(counts && { k: kind === "ship" ? fresh : damaged }) };
  }).filter((_, i) => !counts || i === 0 || i === fresh);

/** A seat's fresh or damaged ships in a system. */
type Group = { ships: Swimmer[]; alone: boolean };
/** Ships abreast in a column, the gap between ships abreast, the gap between columns, and the gap between groups. */
const [ABREAST, ACROSS, ROW, APART] = [4, 21, 36, 4];
/** A ship's length along its heading and its beam across it, as the block counts them. */
const [LENGTH, BEAM] = [30, 13];
/** How far a count sits off its ship's top. */
const LABEL = 8;
/** How far a ship's art reaches past its slot in the block: along its heading and across. */
const ART = [5, 3];
/** How far a count sits toward its ship's bow. */
const BOW = 10;

/** A fleet's groups, fresh then damaged. */
const groups = (fleet: Swimmer[]): Group[] => [...globalThis.Map.groupBy(fleet, (f) => f.kind).values()].map((ships, _, all) => ({ ships, alone: all.length === 1 }));
/** How much bigger a group's ships are than a ship, and its rows and columns with them: Imperial ships are longer. */
const grow = (g: Group) => (g.ships[0].icon === "imperial" ? SIZES.imperial / SIZES.ship : 1);
/** A group's width across the block, every other column half a ship over, and room for its count. */
const wide = (g: Group) => ((abreast(g) - (columns(g) > 1 ? 0.5 : 1)) * ACROSS + BEAM) * grow(g) + APART + (g.ships[0].k === undefined ? 0 : LABEL);
/** A group's columns, as square as it goes but at most 2 until it needs more: 2 ships are side by side, or one behind the other beside the seat's other group, 4 are 2 by 2, 8 are 2 columns of 4, and never more than `ABREAST` side by side. */
const columns = (g: Group) => (g.ships.length === 1 || (g.ships.length === 2 && g.alone) ? 1 : Math.max(Math.min(2, Math.ceil(Math.sqrt(g.ships.length))), Math.ceil(g.ships.length / ABREAST)));
/** A group's ships side by side, as even across its columns as they go: 5 are 3 and 2. */
const abreast = (g: Group) => Math.ceil(g.ships.length / columns(g));
/** A system's ships' block, heading along x: its depth along the heading and its width across. */
const blockSize = (ships: Swimmer[]) => {
  const gs = groups(ships);
  return [Math.max(...gs.map((g) => ((columns(g) - 1) * ROW + LENGTH) * grow(g))), gs.reduce((t, g) => t + wide(g), -APART)];
};
/** The box around a fleet's ships heading along x, with room around it. */
const fleetBox = (ships: Swimmer[]): Box => {
  const [d, w] = blockSize(ships);
  return [-d / 2 - 4, -w / 2 - 4, d / 2 + 4, w / 2 + 4];
};

/** A diagnostic outline of `box`. */
const Outline = ({ box: [x0, y0, x1, y1], stroke }: { box: number[]; stroke: string }) => (
  <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="none" stroke={stroke} strokeWidth={0.8} strokeDasharray="3 2" className="pointer-events-none" />
);

/** Whether a ship heads right. Its art is right side up heading left, so heading right it mirrors. */
const rightward = (angle: number) => Math.cos(rad(angle)) > 1e-9;
/** Each ship's middle in its system's block, heading along x. */
const slots = (ships: Swimmer[], right: boolean) => {
  const [d, w] = blockSize(ships);
  const gs = groups(ships);
  return gs.flatMap((g, k) => {
    const top = gs.slice(0, k).reduce((t, g) => t + wide(g), -w / 2);
    return g.ships.map((f, i) => {
      const [col, row] = [Math.floor(i / abreast(g)), i % abreast(g)];
      return [d / 2 - (LENGTH / 2 + col * ROW) * grow(g), top + (f.k !== undefined && right ? LABEL : 0) + (BEAM / 2 + (row + (col % 2) / 2) * ACROSS) * grow(g)];
    });
  });
};
/** Where `ships` sit on the map, in a block at `x`, `y` that heads `angle`. */
const berth = (ships: Swimmer[], [x, y, angle]: number[]): Berth[] =>
  slots(ships, rightward(angle)).map(([sx, sy], i) => {
    const [c, s] = [Math.cos(rad(angle)), Math.sin(rad(angle))];
    return { ship: ships[i], pose: [x + c * sx - s * sy, y + s * sx + c * sy, angle] };
  });
/** A count's middle from its ship's, heading along x: the ship's top faces +y heading left and -y heading right, where it mirrors. */
const label = (right: boolean) => [BOW, right ? -LABEL : LABEL];
/** A flying ship's transform at a pose. */
const hull =
  ({ icon }: Swimmer) =>
  ([x, y, angle]: number[]) =>
    `translate(${x}px, ${y}px) rotate(${UPRIGHT.has(icon) ? 0 : angle}deg) scale(1, ${!UPRIGHT.has(icon) && rightward(angle) ? -1 : 1})`;
/** A flying ship's count's transform at a pose. */
const count = ([x, y, angle]: number[]) => {
  const [c, s] = [Math.cos(rad(angle)), Math.sin(rad(angle))];
  const [lx, ly] = label(rightward(angle));
  return `translate(${x + c * lx - s * ly}px, ${y + s * lx + c * ly}px)`;
};

/** A ship centered on 0, heading right before it mirrors. */
const Hull = ({ game, ship: f }: { game: Game; ship: Swimmer }) => {
  const colors = useContext(Colors);
  return f.icon === "blight" ? (
    <TokenImage token={{ title: f.kind === "ship" ? "Blight" : "Damaged Blight", cell: 35, back: f.kind === "ship" }} />
  ) : (
    <g transform={UPRIGHT.has(f.icon) ? undefined : `rotate(${-NOSE[f.icon]})`}>
      <Icon
        name={f.icon}
        color={tint(game, f.seat)}
        field={f.kind === "ship" ? tint(game, f.seat) : "none"}
        print={f.seat < game.n ? colors[f.seat] : f.icon === "imperial" ? 0 : undefined}
        x={-f.size / 2}
        y={-f.size / 2}
        width={f.size}
        height={f.size}
      />
    </g>
  );
};

/** How many ships a ship stands for, centered on 0. */
const Count = ({ game, ship: f }: { game: Game; ship: Swimmer }) => (
  <text y={4} textAnchor="middle" paintOrder="stroke" style={{ stroke: `color-mix(in oklab, ${tint(game, f.seat)} 45%, black)` }} strokeWidth={3} className="fill-white text-[11px] font-bold">
    {f.k}
  </text>
);

/** A fleet's ships in tight parallel rows, every ship heading `angle` degrees. Its fresh and damaged ships group apart. */
function Fleets({ game, ships, angle, boxes = false, who }: { game: Game; ships: Swimmer[]; angle: number; boxes?: boolean; who: (s: number) => string }) {
  const [d, w] = blockSize(ships);
  const right = rightward(angle);
  const at = slots(ships, right);
  const [lx, ly] = label(right);
  return (
    <g transform={`rotate(${angle})`}>
      {boxes && <Outline box={[-d / 2 - ART[0], -w / 2 - ART[1], d / 2 + ART[0], w / 2 + ART[1]]} stroke="lime" />}
      {boxes && <Outline box={[-d / 2 - ART[0] - 10, -w / 2 - ART[1] - 10, d / 2 + ART[0] + 10, w / 2 + ART[1] + 10]} stroke="cyan" />}
      {ships.map((f, i) => {
        const [x, y] = at[i];
        return (
          <g key={i}>
            <g
              data-tip={
                f.icon === "flagship" && game instanceof Campaign
                  ? capitalize(`${who(f.seat)}'s Flagship\n${outfitted(game.flagship[f.seat]!)}`)
                  : f.icon === "blight"
                    ? f.kind === "ship"
                      ? "Blight"
                      : "Damaged Blight"
                    : undefined
              }
              data-nowrap
              transform={`translate(${x} ${y}) ${UPRIGHT.has(f.icon) ? `rotate(${-angle})` : right ? "scale(1 -1)" : ""}`}
            >
              <Hull game={game} ship={f} />
            </g>
            {f.k !== undefined && (
              <g transform={`translate(${x + lx} ${y + ly}) rotate(${-angle})`}>
                <Count game={game} ship={f} />
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}

const polarAt = (r: number, a: number) => [r * Math.cos(rad(a)), r * Math.sin(rad(a))];

/** A box, `[x0, y0, x1, y1]`. */
type Box = number[];
/** `box`'s corners, turned `turn` degrees about its anchor and moved to `p`. */
const corners = (box: Box, turn: number, p: number[]) => {
  const [c, s] = [Math.cos(rad(turn)), Math.sin(rad(turn))];
  return [
    [box[0], box[1]],
    [box[2], box[1]],
    [box[2], box[3]],
    [box[0], box[3]],
  ].map(([x, y]) => [p[0] + c * x - s * y, p[1] + s * x + c * y]);
};
const bound = (q: number[][]): Box => [Math.min(...q.map(([x]) => x)), Math.min(...q.map(([, y]) => y)), Math.max(...q.map(([x]) => x)), Math.max(...q.map(([, y]) => y))];
/** Whether two convex shapes overlap: no edge of either separates them. */
const hits = (a: number[][], b: number[][]) =>
  [a, b].every((q) =>
    q.every(([x0, y0], i) => {
      const [x1, y1] = q[(i + 1) % q.length];
      const [nx, ny] = [y0 - y1, x1 - x0];
      const [pa, pb] = [a, b].map((r) => r.map(([x, y]) => x * nx + y * ny));
      return Math.max(...pa) > Math.min(...pb) && Math.max(...pb) > Math.min(...pa);
    }),
  );
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

/**
 * Places each of `pieces` (a box around its anchor, turned `turn` degrees, and the point it would rather be near) in the
 * system spanning `a0` to `a1` degrees and `r0` to `r1` out. In turn, each takes the free spot nearest
 * its point, inside the system and clear of `fixed` and the pieces before it. With no free
 * spot, it takes the one it overlaps least. Returns each piece's anchor, and whether every piece found a free spot.
 */
const pack = remember(function pack({ a0, a1, r0, r1, rifts }: Area, fixed: Box[], pieces: { box: Box; turn?: number; near: number[] }[]): number[][] & { clear: boolean } {
  // pieces keep off the borders so it's clear which system they're in
  const [lo, hi, side] = [r0 + 4, r1 - 4, 10];
  const inside = (x: number, y: number) => {
    const r = Math.hypot(x, y);
    const a = (((((Math.atan2(y, x) * 180) / Math.PI - a0) % 360) + 360) % 360) + a0;
    return r >= lo && r <= hi && a <= a1 && r * Math.sin(rad(a - a0)) >= Math.max(side, reach(rifts?.[0], r) + 4) && r * Math.sin(rad(a1 - a)) >= Math.max(side, reach(rifts?.[1], r) + 4);
  };
  const spots: number[][] = [];
  for (let r = lo; r <= hi; r += 4) for (let a = a0, da = (4 / r) * (180 / Math.PI); a <= a1; a += da) spots.push([r * Math.cos(rad(a)), r * Math.sin(rad(a))]);
  const taken = fixed.map((b) => corners([b[0] - 2, b[1] - 2, b[2] + 2, b[3] + 2], 0, [0, 0]));
  let clear = true;
  const placed = pieces.map(({ box, turn = 0, near }) => {
    const [c, sn] = [Math.cos(rad(turn)), Math.sin(rad(turn))];
    // the turned box's corners, edges' middles and center
    const points = [box[0], (box[0] + box[2]) / 2, box[2]].flatMap((x) => [box[1], (box[1] + box[3]) / 2, box[3]].map((y) => [c * x - sn * y, sn * x + c * y]));
    const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
    const bounds = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const at = (p: number[]) => [p[0] + bounds[0], p[1] + bounds[1], p[0] + bounds[2], p[1] + bounds[3]];
    const shape = (p: number[], pad = 0) => corners([box[0] - pad, box[1] - pad, box[2] + pad, box[3] + pad], turn, p);
    const fits = (p: number[]) => points.every(([x, y]) => inside(p[0] + x, p[1] + y));
    const distance = (p: number[]) => {
      const b = at(p);
      return Math.hypot((b[0] + b[2]) / 2 - near[0], (b[1] + b[3]) / 2 - near[1]);
    };
    // nearest first, so the first free spot is the one
    const order = spots.map((p) => ({ p, d: distance(p) })).sort((a, b) => a.d - b.d);
    let best = order[0];
    let least = Infinity;
    let free = false;
    for (const o of order) {
      const [b, q] = [at(o.p), shape(o.p)];
      const cost = (fits(o.p) ? 0 : 1e6) + taken.reduce((t, x) => t + (hits(q, x) ? overlap(b, bound(x)) || 1 : 0), 0);
      if (cost === 0) {
        [best, free] = [o, true];
        break;
      }
      if (cost < least) [best, least] = [o, cost];
    }
    clear &&= free;
    taken.push(shape(best.p, 3));
    return best.p;
  });
  return Object.assign(placed, { clear });
});

/** The map's menu, under its zoom buttons. Without `setAll`, no systems are out of play. */
export function MapMenu({
  all,
  setAll,
  invert,
  setInvert,
  counts,
  setCounts,
  planets,
  setPlanets,
}: {
  all: boolean;
  setAll?: (all: boolean) => void;
  invert: boolean;
  setInvert: (invert: boolean) => void;
  counts: boolean;
  setCounts: (counts: boolean) => void;
  planets: boolean;
  setPlanets: (planets: boolean) => void;
}) {
  const id = useId();
  const [at, setAt] = useState({ top: 0, right: 0 });
  const [centered, setCentered] = useStored("centerCards");
  const [hides, setHides] = useStored("hideDecisions");
  const [alt, setAlt] = useStored("altCards");
  // beside the button, from its place in the window
  const put = (e: React.MouseEvent) => {
    const { top, left } = e.currentTarget.getBoundingClientRect();
    setAt({ top, right: document.documentElement.clientWidth - left + 8 });
  };
  return (
    <div>
      <button className="zoom flex items-center justify-center" popoverTarget={id} onClick={put} title="Options">
        {/* Phosphor's gear (MIT, github.com/phosphor-icons/core) */}
        <svg viewBox="0 0 256 256" className="size-4" fill="currentColor">
          <path d="M128,76a52,52,0,1,0,52,52A52.06,52.06,0,0,0,128,76Zm0,80a28,28,0,1,1,28-28A28,28,0,0,1,128,156Zm92-27.21v-1.58l14-17.51a12,12,0,0,0,2.23-10.59A111.75,111.75,0,0,0,225,71.89,12,12,0,0,0,215.89,66L193.61,63.5l-1.11-1.11L190,40.1A12,12,0,0,0,184.11,31a111.67,111.67,0,0,0-27.23-11.27A12,12,0,0,0,146.3,22L128.79,36h-1.58L109.7,22a12,12,0,0,0-10.59-2.23A111.75,111.75,0,0,0,71.89,31.05,12,12,0,0,0,66,40.11L63.5,62.39,62.39,63.5,40.1,66A12,12,0,0,0,31,71.89,111.67,111.67,0,0,0,19.77,99.12,12,12,0,0,0,22,109.7l14,17.51v1.58L22,146.3a12,12,0,0,0-2.23,10.59,111.75,111.75,0,0,0,11.29,27.22A12,12,0,0,0,40.11,190l22.28,2.48,1.11,1.11L66,215.9A12,12,0,0,0,71.89,225a111.67,111.67,0,0,0,27.23,11.27A12,12,0,0,0,109.7,234l17.51-14h1.58l17.51,14a12,12,0,0,0,10.59,2.23A111.75,111.75,0,0,0,184.11,225a12,12,0,0,0,5.91-9.06l2.48-22.28,1.11-1.11L215.9,190a12,12,0,0,0,9.06-5.91,111.67,111.67,0,0,0,11.27-27.23A12,12,0,0,0,234,146.3Zm-24.12-4.89a70.1,70.1,0,0,1,0,8.2,12,12,0,0,0,2.61,8.22l12.84,16.05A86.47,86.47,0,0,1,207,166.86l-20.43,2.27a12,12,0,0,0-7.65,4,69,69,0,0,1-5.8,5.8,12,12,0,0,0-4,7.65L166.86,207a86.47,86.47,0,0,1-10.49,4.35l-16.05-12.85a12,12,0,0,0-7.5-2.62c-.24,0-.48,0-.72,0a70.1,70.1,0,0,1-8.2,0,12.06,12.06,0,0,0-8.22,2.6L99.63,211.33A86.47,86.47,0,0,1,89.14,207l-2.27-20.43a12,12,0,0,0-4-7.65,69,69,0,0,1-5.8-5.8,12,12,0,0,0-7.65-4L49,166.86a86.47,86.47,0,0,1-4.35-10.49l12.84-16.05a12,12,0,0,0,2.61-8.22,70.1,70.1,0,0,1,0-8.2,12,12,0,0,0-2.61-8.22L44.67,99.63A86.47,86.47,0,0,1,49,89.14l20.43-2.27a12,12,0,0,0,7.65-4,69,69,0,0,1,5.8-5.8,12,12,0,0,0,4-7.65L89.14,49a86.47,86.47,0,0,1,10.49-4.35l16.05,12.85a12.06,12.06,0,0,0,8.22,2.6,70.1,70.1,0,0,1,8.2,0,12,12,0,0,0,8.22-2.6l16.05-12.85A86.47,86.47,0,0,1,166.86,49l2.27,20.43a12,12,0,0,0,4,7.65,69,69,0,0,1,5.8,5.8,12,12,0,0,0,7.65,4L207,89.14a86.47,86.47,0,0,1,4.35,10.49l-12.84,16.05A12,12,0,0,0,195.88,123.9Z" />
        </svg>
      </button>
      <div id={id} popover="auto" style={at} className="panel fixed inset-auto m-0 flex-col gap-1 p-2 text-sm whitespace-nowrap text-white open:flex">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={counts} onChange={(e) => setCounts(e.target.checked)} />
          Show ship counts
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={planets} onChange={(e) => setPlanets(e.target.checked)} />
          Show planets
        </label>
        {setAll && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
            Show out-of-play systems
          </label>
        )}
        <label className="flex items-center gap-2 pointer-coarse:hidden">
          <input type="checkbox" checked={alt} onChange={(e) => setAlt(e.target.checked)} />
          Show hovered cards with {typeof navigator !== "undefined" && /Mac/.test(navigator.platform) ? "Option" : "Alt"}
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={centered} onChange={(e) => setCentered(e.target.checked)} />
          Show hovered cards centered
        </label>
        <label className="flex items-center gap-2 pointer-coarse:hidden">
          <input type="checkbox" checked={hides} onChange={(e) => setHides(e.target.checked)} />
          Auto-hide decisions
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={invert} onChange={(e) => setInvert(e.target.checked)} />
          Invert scroll zoom
        </label>
      </div>
    </div>
  );
}
