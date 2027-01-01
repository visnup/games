import Head from "next/head";
import { useRouter } from "next/router";
import { Campaign } from "../../../campaign.ts";
import { Canvas } from "../../../components/Canvas";
import { useHydrated } from "../../../components/hydrated";
import { Map, MAP_SIZE } from "../../../components/Map";
import { mulberry32 } from "../../../game.ts";

const [RED, TEAL, GOLD, WHITE, IMPERIAL, BLIGHT] = [0, 1, 2, 3, 4, 5];

type Example = {
  /** Each owner's fresh and damaged ships. */
  ships?: Partial<Record<number, [fresh: number, damaged?: number]>>;
  /** Whose Flagship is here. */
  flagship?: number;
  /** Whose city is in each slot. */
  cities?: number[];
  place?: (game: Campaign, s: number) => void;
};

/** An example for each system: a cluster's gate, then its arrow, crescent and hex. Most are common in Medium's games. `crowds[n]` marks one of the fullest, from `crowds.json`. */
const EXAMPLES: Example[] = [
  // 1
  { ships: { [GOLD]: [2] } },
  { ships: { [RED]: [3] }, cities: [RED] },
  { ships: { [WHITE]: [2, 1] }, cities: [WHITE] },
  { ships: { [RED]: [3], [TEAL]: [6], [GOLD]: [3], [WHITE]: [9], [IMPERIAL]: [1] }, cities: [TEAL, TEAL] }, // crowds[22]
  // 2
  { ships: { [TEAL]: [1], [BLIGHT]: [1] }, place: (g, s) => g.passages.push(s) }, // crowds[21]
  { ships: { [RED]: [0, 1], [TEAL]: [4], [GOLD]: [8], [BLIGHT]: [1] }, flagship: GOLD, cities: [RED], place: (g, s) => ((g.portal = s), (g.opened = true), g.banners.push(s)) }, // crowds[15]
  { ships: { [IMPERIAL]: [1], [GOLD]: [3] }, cities: [GOLD] },
  { ships: { [TEAL]: [3] }, cities: [TEAL, WHITE] },
  // 3
  { ships: { [IMPERIAL]: [3], [RED]: [3] } },
  { ships: { [IMPERIAL]: [1] }, cities: [WHITE], place: (g, s) => (g.seats[2] = [s, 0]) },
  { place: (g, s) => (g.pilgrims.push(s, s), g.banners.push(s), g.witnesses.push(s)) },
  { ships: { [GOLD]: [8, 4], [WHITE]: [5] }, cities: [GOLD, WHITE] }, // crowds[26]
  // 4
  { ships: { [WHITE]: [14] } }, // crowds[24]
  { ships: { [BLIGHT]: [0, 1], [GOLD]: [1] }, cities: [GOLD] },
  { ships: { [WHITE]: [10], [TEAL]: [4] }, flagship: WHITE, place: (g, s) => g.banners.push(s) }, // crowds[6]
  { ships: { [BLIGHT]: [1] }, place: (g, s) => (g.golems.push({ kind: 1, awake: true, system: s, seat: null, slot: null }), g.clues.push({ system: s, check: true })) },
  // 5
  { ships: { [RED]: [5], [TEAL]: [6], [WHITE]: [3], [BLIGHT]: [0, 2] } }, // crowds[20]
  { ships: { [BLIGHT]: [1], [TEAL]: [1] }, flagship: TEAL },
  { ships: { [BLIGHT]: [1] } },
  { ships: { [WHITE]: [4], [RED]: [0, 2] }, cities: [WHITE, RED] },
  // 6
  { ships: { [IMPERIAL]: [1], [TEAL]: [1], [GOLD]: [3] } },
  { ships: { [GOLD]: [5] }, cities: [GOLD] },
  { ships: { [RED]: [5, 3], [BLIGHT]: [1] }, flagship: RED },
  { ships: { [TEAL]: [1], [WHITE]: [3] }, cities: [TEAL] },
];

/** A campaign map with an example in every system, to check how ships and tokens pack. `?out=2,5` takes those clusters out of play, counting from 1. `?counts` draws each kind of ship once, with its count. `?boxes` outlines the fleets. */
export default function Ships() {
  const { query } = useRouter();
  // the server's floats differ from the browser's in their last digits
  const hydrated = useHydrated();
  const g = new Campaign({ players: 4, rng: mulberry32(7), first: 0, fates: ["F5", "F2", "F3", "F1"] });
  const out = String(query.out ?? "")
    .split(",")
    .filter(Boolean)
    .map((c) => Number(c) - 1);
  g.setup = { ...g.setup, blocked: out };
  g.blocked = g.blocked.map((_, s) => out.includes(Math.floor(s / 4)));
  for (const [s, { ships = {}, flagship, cities = [], place }] of EXAMPLES.entries()) {
    g.fresh[s] = g.fresh[s].map((_, o) => ships[o]?.[0] ?? 0);
    g.damaged[s] = g.damaged[s].map((_, o) => ships[o]?.[1] ?? 0);
    g.buildings[s] = g.buildings[s].map((_, i) => (cities[i] === undefined ? null : { kind: "city", owner: cities[i], damaged: false }));
    if (flagship !== undefined) g.flagship[flagship] = { system: s, upgrades: Array(6).fill(null), armor: Array(6).fill(null) };
    // a Passage would keep its gate in play
    if (!g.blocked[s]) place?.(g, s);
  }
  return (
    <main className="h-dvh">
      <Head>
        <title>Ships · Arcs</title>
      </Head>
      <Canvas width={MAP_SIZE} height={MAP_SIZE} className="h-full">
        {hydrated && <Map game={g} lit={new Set()} picked={[]} onPick={() => {}} all={false} counts={"counts" in query} boxes={"boxes" in query} />}
      </Canvas>
    </main>
  );
}
