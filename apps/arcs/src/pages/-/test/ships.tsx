import Head from "next/head";
import { Campaign } from "../../../campaign.ts";
import { Canvas } from "../../../components/Canvas";
import { Map, MAP_SIZE } from "../../../components/Map";
import { useRouter } from "next/router";
import { mulberry32 } from "../../../game.ts";
import { useHydrated } from "../../../components/hydrated";

/** A campaign map with fleets of every size and mix, to check how ships draw. `?out=2,5` takes those clusters out of play, counting from 1. `?gates=4,3` puts 4 of the first seat's ships and 3 of the second's in every gate. `?boxes` outlines the fleets. */
export default function Ships() {
  const { query } = useRouter();
  // the server's floats differ from the browser's in their last digits
  const hydrated = useHydrated();
  const g = new Campaign({ players: 3, rng: mulberry32(7), first: 0, fates: ["F5", "F2", "F3"] });
  const out = String(query.out ?? "")
    .split(",")
    .filter(Boolean)
    .map((c) => Number(c) - 1);
  g.setup = { ...g.setup, blocked: out };
  g.blocked = g.blocked.map((_, s) => out.includes(Math.floor(s / 4)));
  for (let d = g.decision(); d && g.era === 1 && g.chapter === 1 && d.options.some((o) => o.kind === "fate"); d = g.decision()) g.apply(d.options[0]);
  const shown = Array.from({ length: 24 }, (_, s) => s).filter((s) => !g.blocked[s]);
  const planets = shown.filter((s) => s % 4);
  for (const s of shown) (g.fresh[s].fill(0), g.damaged[s].fill(0));
  const [a, b, c, d, e, f] = planets;
  g.fresh[a][0] = 1;
  g.fresh[b][0] = 4;
  g.damaged[b][0] = 2;
  g.fresh[c][0] = 3;
  g.fresh[c][1] = 2;
  g.damaged[c][2] = 1;
  g.fresh[d][0] = 2;
  g.fresh[d][1] = 5;
  g.fresh[d][2] = 3;
  g.damaged[d][1] = 2;
  g.fresh[e][g.n] = 3;
  g.fresh[e][g.n + 1] = 2;
  g.damaged[e][g.n + 1] = 1;
  g.fresh[f][1] = 8;
  // 3.1, 5.3 and 6.1 sit by 3 and 9 o'clock, with 2.3
  g.fresh[9][0] = 3;
  g.fresh[9][2] = 2;
  g.fresh[19][1] = 4;
  g.damaged[19][1] = 1;
  g.fresh[21][2] = 5;
  g.fresh[21][0] = 1;
  const gates = shown.filter((s) => s % 4 === 0);
  [
    [[0, 2]],
    [
      [1, 4],
      [2, 1],
    ],
    [
      [0, 3],
      [1, 2],
      [2, 3],
    ],
    [[2, 6]],
    [
      [0, 1],
      [g.n, 2],
    ],
    [
      [1, 3],
      [0, 2],
      [2, 1],
      [g.n + 1, 2],
    ],
  ].forEach((fleet, i) => fleet.forEach(([seat, n]) => gates[i] !== undefined && (g.fresh[gates[i]][seat] = n)));
  if (gates.length > 2) ((g.damaged[gates[1]][1] = 2), (g.damaged[gates[2]][0] = 1));
  if (query.gates)
    for (const s of gates) {
      (g.fresh[s].fill(0), g.damaged[s].fill(0));
      String(query.gates)
        .split(",")
        .forEach((n, seat) => (g.fresh[s][seat] = Number(n)));
    }
  return (
    <main className="h-dvh">
      <Head>
        <title>Ships · Arcs</title>
      </Head>
      <Canvas width={MAP_SIZE} height={MAP_SIZE} className="h-full">
        {hydrated && <Map game={g} lit={new Set()} picked={[]} onPick={() => {}} all={false} boxes={"boxes" in query} />}
      </Canvas>
    </main>
  );
}
