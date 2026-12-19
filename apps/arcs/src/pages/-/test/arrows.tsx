import Head from "next/head";
import { useSyncExternalStore } from "react";
import { Canvas } from "../../../components/Canvas";
import { Map, MAP_SIZE } from "../../../components/Map";
import { Game, mulberry32 } from "../../../game.ts";

/** A ship in every system, with an arrow from each to every neighbor, to check how move arrows curve. */
export default function Arrows() {
  // the map's washes paint only in the browser
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const g = new Game({ players: 3, rng: mulberry32(1) });
  const shown = Array.from({ length: 24 }, (_, s) => s).filter((s) => !g.blocked[s]);
  for (const s of shown) (g.fresh[s].fill(0), g.damaged[s].fill(0), (g.fresh[s][0] = 1));
  const arrows = shown.flatMap((s) => g.adj[s].map((to) => [s, to]));
  return (
    <main className="h-dvh">
      <Head>
        <title>Arrows · Arcs</title>
      </Head>
      {hydrated && (
        <Canvas width={MAP_SIZE} height={MAP_SIZE} className="h-full">
          <Map game={g} lit={new Set()} picked={[]} onPick={() => {}} all={false} arrows={arrows} boxes />
        </Canvas>
      )}
    </main>
  );
}
