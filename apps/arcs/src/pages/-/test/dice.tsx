import Head from "next/head";
import { useRouter } from "next/router";
import { useState } from "react";
import { DieSymbol, Roll, spread, SYMBOLS } from "../../../components/Dice";
import type { Laid } from "../../../components/throw.ts";

const KINDS = ["assault", "skirmish", "raid"] as const;

/** Any dice, to lay out and roll, against `fresh` defending ships. `?css` shows the ones for browsers without WebGL. */
export default function Dice() {
  const plain = "css" in useRouter().query;
  const [counts, setCounts] = useState({ assault: 3, skirmish: 2, raid: 1, fresh: 3 });
  const [thrown, setThrown] = useState<{ n: number; dice: Laid[] | null }>({ n: 0, dice: null });
  const roll = () => setThrown(({ n }) => ({ n: n + 1, dice: spread(counts).map(({ kind }) => ({ kind, face: Math.floor(Math.random() * 6), fresh: true })) }));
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
              onChange={(e) => {
                setCounts({ ...counts, [k]: Math.min(k === "fresh" ? 15 : 6, Math.max(0, +e.target.value)) });
                if (k !== "fresh") setThrown({ ...thrown, dice: null });
              }}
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
      <Roll key={String(plain)} plain={plain} dice={thrown.dice ?? spread(counts)} rolled={thrown.dice ? thrown.n : undefined} title={thrown.dice && `Roll ${thrown.n}`} intercept={counts.fresh} />
    </main>
  );
}
