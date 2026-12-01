import Head from "next/head";
import { useState } from "react";
import { back } from "../../back.ts";
import { Backs } from "../../components/Card";

// The card backs: a table's name picks the design and each game's seed varies it. Type a table to see its backs.

const TABLES = ["lynx", "crane", "heron", "moth", "panda", "otter", "viper", "newt"];

export default function TestBacks() {
  const [table, setTable] = useState("panda");
  const [seed, setSeed] = useState(1);
  return (
    <main className="flex flex-col gap-[1.6em] p-[1.6em] text-white">
      <Head>
        <title>Hilt · backs</title>
      </Head>
      <section className="flex flex-col gap-[0.8em]">
        <h2 className="label">A table</h2>
        <div className="flex flex-wrap items-center gap-[0.8em] text-sm">
          <label className="flex items-center gap-[0.4em]">
            table
            <input value={table} onChange={(e) => setTable(e.target.value)} className="rounded-md bg-white/10 px-[0.5em] py-[0.2em]" />
          </label>
          <label className="flex items-center gap-[0.4em]">
            game
            <input type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value))} className="w-[6em] rounded-md bg-white/10 px-[0.5em] py-[0.2em]" />
          </label>
        </div>
        <div className="flex items-end gap-[1.2em]">
          <span className="card border border-[#4d4d4d] bg-size-[100%_100%] text-[3rem]" style={{ backgroundImage: back(table, seed) }} />
          <Backs n={10} look={back(table, seed)} />
        </div>
      </section>
      <section className="flex flex-col gap-[0.8em]">
        <h2 className="label">By table and game</h2>
        <div className="flex flex-wrap gap-[1.2em]">
          {/* a table for each design, two for some */}
          {TABLES.map((t) => (
            <figure key={t} className="m-0 flex flex-col gap-[0.3em]">
              <div className="flex gap-[0.3em]">
                {[1, 2, 3].map((s) => (
                  <button key={s} onClick={() => (setTable(t), setSeed(s))} className="card border border-[#4d4d4d] bg-size-[100%_100%]" style={{ backgroundImage: back(t, s) }} />
                ))}
              </div>
              <figcaption className="text-xs opacity-70">{t}</figcaption>
            </figure>
          ))}
        </div>
      </section>
      <section className="flex flex-col gap-[0.8em]">
        <h2 className="label">The favicon</h2>
        <div className="flex items-end gap-[1.2em]">
          {[128, 32, 16].map((size) => (
            <span key={size} className="bg-[url(/favicon.svg)] bg-size-[100%_100%]" style={{ width: size, height: size }} />
          ))}
        </div>
      </section>
    </main>
  );
}
