export type Resource = "material" | "fuel" | "weapon" | "relic" | "psionic";
export const RESOURCES: readonly Resource[] = ["material", "fuel", "weapon", "relic", "psionic"];

/**
 * The Reach: 6 clusters of 4 systems each. System `c * 4` is cluster `c + 1`'s gate, and
 * `c * 4 + k` its planet `k`, so ids match the setup cards' "cluster.system" names.
 */
export const SYSTEMS = 24;
/** The gate that planets under Void markers form, past the map's own systems. */
export const VOID = SYSTEMS;
export const name = (s: number) => `${Math.floor(s / 4) + 1}.${s % 4}`;
export const id = (n: string) => (+n.split(".")[0] - 1) * 4 + +n.split(".")[1];
export const cluster = (s: number) => Math.floor(s / 4);
export const isGate = (s: number) => s % 4 === 0;

/** Each planet's type and building slots, from arcs-ttpg's map snap points; gates have none. */
const PLANETS: Record<string, [Resource, number]> = {
  "1.1": ["weapon", 2],
  "1.2": ["fuel", 1],
  "1.3": ["material", 2],
  "2.1": ["psionic", 1],
  "2.2": ["weapon", 1],
  "2.3": ["relic", 2],
  "3.1": ["material", 1],
  "3.2": ["fuel", 1],
  "3.3": ["weapon", 2],
  "4.1": ["relic", 2],
  "4.2": ["fuel", 2],
  "4.3": ["material", 1],
  "5.1": ["weapon", 1],
  "5.2": ["relic", 1],
  "5.3": ["psionic", 2],
  "6.1": ["material", 1],
  "6.2": ["fuel", 2],
  "6.3": ["psionic", 1],
};
export const TYPE: (Resource | null)[] = Array.from({ length: SYSTEMS }, (_, s) => PLANETS[name(s)]?.[0] ?? null);
/** Each planet's ID symbol, which the campaign's event die rolls: `c.1` an arrow, `c.2` a moon, `c.3` a hex. Read off arcs-ttpg's `map.jpg`. */
const SYMBOL = ["", "▲", "☾", "⬡"] as const;
export const symbol = (s: number) => SYMBOL[s % 4];
export const SLOTS: number[] = Array.from({ length: SYSTEMS }, (_, s) => PLANETS[name(s)]?.[1] ?? 0);

/**
 * Planets run clockwise around the map, `c.1`–`c.2`–`c.3` in each cluster, and each is adjacent
 * to the planets it shares a thin border with. `c.1` and `c.3` don't touch. Neighboring clusters'
 * planets share a thin border only at 2.3–3.1 and 5.3–6.1. Thick cracks separate clusters 1|2,
 * 3|4, 4|5 and 6|1.
 */
const BRIDGES = [
  ["2.3", "3.1"],
  ["5.3", "6.1"],
];

/** Adjacency with the out-of-play `blocked` clusters removed: path markers join the gates on either side. */
export function adjacency(blocked: readonly number[]): number[][] {
  const out = (s: number) => blocked.includes(cluster(s));
  const adj: number[][] = Array.from({ length: SYSTEMS }, () => []);
  const link = (a: number, b: number) => {
    if (out(a) || out(b) || a === b || adj[a].includes(b)) return;
    adj[a].push(b);
    adj[b].push(a);
  };
  for (let c = 0; c < 6; c++) {
    for (let k = 1; k <= 3; k++) link(c * 4, c * 4 + k);
    link(c * 4 + 1, c * 4 + 2);
    link(c * 4 + 2, c * 4 + 3);
    let d = (c + 1) % 6;
    while (blocked.includes(d) && d !== c) d = (d + 1) % 6;
    link(c * 4, d * 4);
  }
  for (const [a, b] of BRIDGES) link(id(a), id(b));
  for (const a of adj) a.sort((x, y) => x - y);
  return adj;
}

/** A setup card: the out-of-play clusters (0-based), then each seat's A, B and C systems in turn order. */
export type Setup = { name: string; blocked: number[]; seats: number[][] };

/** The 12 setup cards, from arcs-ttpg's card metadata, and the 5 for five players. */
export const SETUPS: readonly Setup[] = (
  [
    ["2 Player Frontiers", "1 6\n5.3 4.3 3.0 3.3\n3.1 5.1 5.0 4.1"],
    ["2 Player Mix Up 1", "2 5\n4.2 3.2 1.0 6.1\n6.3 3.3 4.0 1.2"],
    ["2 Player Homelands", "1 4\n5.1 6.1 5.0 5.3\n3.3 3.1 3.0 2.1"],
    ["2 Player Mix Up 2", "1 4\n5.2 2.1 3.0 6.2\n2.2 6.1 5.0 3.3"],
    ["3 Player Mix Up", "1 4\n3.3 5.2 2.0\n5.3 2.1 3.0\n2.3 3.1 5.0"],
    ["3 Player Frontiers", "2 3\n1.3 4.3 6.0\n5.3 1.2 5.0\n4.2 6.1 1.0"],
    ["3 Player Homelands", "5 6\n2.3 3.2 3.0\n1.3 2.1 2.0\n1.1 4.3 4.0"],
    ["3 Player Core Conflict", "3 6\n1.3 2.2 1.0\n2.3 1.2 2.0\n1.1 2.1 4.0"],
    ["4 Player Mix Up 1", "3\n4.1 6.3 1.0\n4.3 5.3 6.0\n5.1 1.3 4.0\n6.1 1.1 5.0"],
    ["4 Player Mix Up 2", "4\n5.3 3.1 2.0\n3.3 5.2 1.0\n2.3 1.3 3.0\n1.1 2.1 5.0"],
    ["4 Player Frontiers", "5\n1.3 3.2 2.0\n2.3 6.3 3.0\n4.2 2.1 6.0\n1.1 6.1 4.0"],
    ["4 Player Mix Up 3", "6\n3.3 5.2 1.0\n1.1 3.1 2.0\n1.3 4.3 3.0\n4.1 2.2 5.0"],
    // read off the 5-player cards in the Beyond the Reach print-and-play. Mix Up 2 prints its 5B as a second 5C.
    ["5 Player Mix Up 1", "\n4.1 6.3 1.0\n4.3 5.3 3.0\n5.1 3.3 4.0\n6.1 1.1 5.0\n1.3 3.2 6.0"],
    ["5 Player Mix Up 2", "\n5.3 3.1 2.0\n3.3 5.2 1.0\n4.3 1.3 3.0\n1.1 2.1 5.0\n2.2 6.2 4.0"],
    ["5 Player Frontiers", "\n1.3 3.2 2.0\n2.3 6.3 3.0\n4.2 2.1 6.0\n1.1 6.1 4.0\n5.3 4.3 1.0"],
    ["5 Player Extension", "\n2.3 3.2 2.0\n1.3 2.1 1.0\n3.3 5.1 3.0\n5.3 6.3 5.0\n6.2 1.2 6.0"],
    ["5 Player Empires", "\n1.3 1.2 6.0\n2.3 2.2 6.0\n3.3 3.2 6.0\n4.1 4.3 6.0\n5.2 5.1 6.0"],
  ] as const
).map(([name, meta]) => {
  const [blocked, ...seats] = meta.split("\n");
  return { name, blocked: blocked ? blocked.split(" ").map((c) => +c - 1) : [], seats: seats.map((l) => l.split(" ").map(id)) };
});
export const setups = (players: number) => SETUPS.filter((s) => s.seats.length === players);
