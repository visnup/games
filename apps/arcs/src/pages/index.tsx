import Head from "next/head";
import Image from "next/image";
import { useRouter } from "next/router";
import { randomTable } from "kit/words.ts";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { LEVELS } from "../components/Board";
import { snapshot, subscribe, visits } from "../tables.ts";
import { Replies } from "../components/Feedback";
import { useSky } from "../components/Sky";

export default function Home() {
  const router = useRouter();
  useSky();
  const tables = visits(useSyncExternalStore(subscribe, snapshot, () => null));
  const about = useQuery(api.usage.tables, { tables: tables.slice(0, 20).map((t) => t.table) });
  return (
    <main className="grid min-h-dvh justify-items-center p-4 pt-[max(1rem,calc(50dvh-14rem))]">
      <Head>
        <title>Arcs Online: Play the Board Game with Friends or Bots</title>
        <meta
          name="description"
          content="Play Arcs, the board game of fleets, cities and a fickle Court, online for free. 2 to 5 players, the base game, Leaders & Lore and the Blighted Reach campaign, with bots in the empty seats. Fan-made."
        />
      </Head>
      <section className="panel h-fit w-full max-w-sm px-6 pt-10 pb-6 text-center">
        <Image src="/favicon.svg" alt="" width={80} height={80} className="mx-auto mb-3 size-20" />
        <h1 className="font-display text-5xl font-bold tracking-wider [font-variant-caps:small-caps]">Arcs</h1>
        <p className="mt-3 mb-7 leading-relaxed text-balance opacity-80">A game of fleets, cities and a fickle Court, for 2 to 5. Play with friends online, with bots in the empty seats.</p>
        <button className="primary w-full py-2 text-lg" onClick={() => router.push(`/${randomTable()}`)}>
          Start a table
        </button>
        <p className="mt-3 mb-0 text-sm opacity-70">
          New to Arcs? Read the{" "}
          <a href="https://buriedgiant.visnup.com/arcs" className="underline">
            rules
          </a>
          .
        </p>
        {tables.length > 0 && (
          <>
            <h2 className="label mt-8 mb-3">Your tables</h2>
            <ul className="m-0 flex animate-[fade_0.2s] list-none flex-col gap-2.5 p-0 text-left text-sm">
              {tables.map(({ table, at }, i) => {
                const g = about?.[i];
                return (
                  <li key={table}>
                    <div className="flex items-baseline justify-between gap-2">
                      <Link href={`/${table}`} className="font-semibold">
                        {table}
                      </Link>
                      <span className="text-xs opacity-50">{new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                    </div>
                    {i < 20 && (
                      <div className="mt-0.5 min-h-4 text-xs opacity-60">
                        {g && (
                          <>
                            {g.campaign ? "Campaign" : g.leaders ? "Leaders & Lore" : "Base game"}
                            {g.over && ", over"} · {g.seats.map((s, j) => (s.bot ? LEVELS[s.bot].name : (s.name ?? `Player ${j + 1}`))).join(", ")}
                          </>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <p className="mt-8 mb-0 text-[11px] leading-snug text-balance opacity-40">A fan-made game, not affiliated with or endorsed by Buried Giant Studios or Leder Games. Arcs was designed by Cole Wehrle.</p>
      </section>
      <Replies tables={tables.slice(0, 20).map((t) => t.table)} />
    </main>
  );
}
