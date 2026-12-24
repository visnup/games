import Head from "next/head";
import { useState } from "react";
import { Roll, SYMBOLS, DieSymbol } from "../../../components/Dice";
import type { Die } from "../../../dice.ts";

const KINDS = ["assault", "skirmish", "raid"] as const;

/** A roll of any dice, to watch and hear, against `fresh` defending ships. */
export default function Dice() {
  const [counts, setCounts] = useState({ assault: 3, skirmish: 2, raid: 1, fresh: 3 });
  const [thrown, setThrown] = useState<{ n: number; dice: Die[] }>({ n: 0, dice: [] });
  const roll = () => setThrown(({ n }) => ({ n: n + 1, dice: KINDS.flatMap((kind) => Array.from({ length: counts[kind] }, () => ({ kind, face: Math.floor(Math.random() * 6), fresh: true }))) }));
  return (
    <main className="flex min-h-dvh flex-col items-center gap-4 p-6">
      <Head>
        <title>Dice · Arcs</title>
      </Head>
      <div className="flex flex-wrap items-center gap-4">
        {[...KINDS, "fresh" as const].map((k) => (
          <label key={k} className="flex items-center gap-2 capitalize">
            {k === "fresh" ? "Fresh defenders" : k}
            <input
              type="number"
              min={0}
              max={k === "fresh" ? 15 : 6}
              value={counts[k]}
              onChange={(e) => setCounts({ ...counts, [k]: Math.min(k === "fresh" ? 15 : 6, Math.max(0, +e.target.value)) })}
              className="w-12 rounded-md bg-white/10 px-2 py-1 text-white"
            />
          </label>
        ))}
        <button className="primary px-4 py-1.5" onClick={roll}>
          Roll
        </button>
      </div>
      <div className="mt-auto flex flex-wrap justify-center gap-6">
        {SYMBOLS.map(([k, one]) => (
          <span key={k} className="flex items-center gap-2 text-sm">
            <DieSymbol symbol={k} className="size-6" /> {one}
          </span>
        ))}
      </div>
      {thrown.dice.length > 0 && <Roll key={thrown.n} dice={thrown.dice} title={`Roll ${thrown.n}`} intercept={counts.fresh} sound />}
    </main>
  );
}
