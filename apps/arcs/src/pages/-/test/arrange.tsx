import Head from "next/head";
import { useState } from "react";
import { Swap } from "../../../components/Swap";
import { held } from "../../../components/slots.ts";
import { Campaign } from "../../../campaign.ts";
import { describe } from "../../../describe.ts";
import { Game, mulberry32 } from "../../../game.ts";
import type { Resource } from "../../../map.ts";

const CASES: { title: string; cities: number; slots: (Resource | null)[]; golems?: number[]; seventh?: true }[] = [
  { title: "Two resources", cities: 5, slots: ["fuel", "relic"] },
  { title: "One city built", cities: 4, slots: ["fuel", null, "relic"] },
  { title: "Two cities built", cities: 3, slots: ["fuel", "psionic", null, "relic"] },
  { title: "One slot empty", cities: 2, slots: ["material", "material", "weapon", "psionic", null, "fuel"] },
  { title: "Full", cities: 2, slots: ["material", "fuel", "weapon", "relic", "psionic", "fuel"] },
  { title: "Ancient Holdings", cities: 2, slots: ["material", "fuel", "weapon", "relic", "psionic", "fuel", "weapon"], seventh: true },
  { title: "Two Golems", cities: 2, slots: [null, "fuel", null, "relic", null, "psionic"], golems: [0, 2] },
];

const setup = ({ cities, slots, golems, seventh }: (typeof CASES)[number]) => {
  const g = golems ? new Campaign({ players: 3, rng: mulberry32(1), first: 0, fates: ["F1", "F2", "F3"] }) : new Game({ players: 3, rng: mulberry32(1), first: 0 });
  const p = g.players[0];
  p.cities = cities;
  p.slots = Array.from({ length: seventh ? 7 : 6 }, (_, i) => slots[i] ?? null);
  if (seventh) p.lore.push("L13");
  if (g instanceof Campaign) g.golems = golems!.map((slot, kind) => ({ kind, awake: kind > 0, system: null, seat: 0, slot }));
  g.exact = true;
  g.stack = [{ t: "arrange", seat: 0 }];
  return { game: g, decision: { seat: 0, options: g.options(g.stack[0])! } };
};

function Case(c: (typeof CASES)[number]) {
  const [{ game, decision }] = useState(() => setup(c));
  const [chips, setChips] = useState(() => held(game, 0));
  const [said, setSaid] = useState("");
  return (
    <section className="glass w-full max-w-88">
      <h2 className="label m-0 mb-2">Arrange your resources</h2>
      <Swap game={game} decision={decision} chips={chips} setChips={setChips} choose={(i) => setSaid(describe(game, 0, decision.options[i]))} />
      <p className="m-0 mt-2 text-sm opacity-75">
        {c.title}, {decision.options.length} options. {said}
      </p>
    </section>
  );
}

/** Slots to rearrange, and the option each arrangement picks. */
export default function Arranging() {
  return (
    <main className="flex min-h-dvh flex-col items-center gap-4 p-6">
      <Head>
        <title>Arrange · Arcs</title>
      </Head>
      {CASES.map((c) => (
        <Case key={c.title} {...c} />
      ))}
    </main>
  );
}
