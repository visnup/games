import Head from "next/head";
import { Campaign } from "../../../campaign.ts";
import { Map } from "../../../components/Map";
import { mulberry32 } from "../../../game.ts";

/** A campaign map with every token on it, face up and face down, to check how tokens draw. */
export default function Tokens() {
  const g = new Campaign({ players: 3, rng: mulberry32(7), first: 0, fates: ["F5", "F2", "F3"] });
  for (let d = g.decision(); d && g.golems.length === 0; d = g.decision()) g.apply(d.options[0]);
  g.golems[0].awake = true;
  const planets = Array.from({ length: 24 }, (_, s) => s).filter((s) => s % 4 && !g.blocked[s]);
  const [a, b, c, d, e, f] = planets;
  g.clues = [
    { system: a, check: true },
    { system: a, check: false },
  ];
  g.portal = b;
  g.opened = true;
  g.pilgrims = [b, b];
  g.banners = [c];
  g.fragments = [c];
  g.broken = [d];
  g.rumors = [
    { system: d, says: "cluster", up: true, agents: [0, 0, 0] },
    { system: e, says: "false", up: false, agents: [0, 0, 0] },
  ];
  g.bunkers = [e];
  g.witnesses = [f, f];
  g.seats[Math.floor(f / 4)] = [f, 0];
  return (
    <main className="p-6">
      <Head>
        <title>Tokens · Arcs</title>
      </Head>
      <Map game={g} lit={new Set()} picked={[]} onPick={() => {}} all={false} />
    </main>
  );
}
