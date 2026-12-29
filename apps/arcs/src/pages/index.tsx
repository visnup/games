import Head from "next/head";
import Image from "next/image";
import { useRouter } from "next/router";
import { randomTable } from "kit/words.ts";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { Share } from "../components/Share";
import { LEVELS } from "../components/seats";
import { actName } from "../describe.ts";
import { FEATURES } from "../features.ts";
import { POLITICS } from "../politics.ts";
import { forget, snapshot, subscribe, visits } from "../tables.ts";
import { Bubbles, Chat, type Place, Unread, useChats } from "../components/Feedback";
import { useSky } from "../components/Sky";

type About = NonNullable<FunctionReturnType<typeof api.usage.tables>[number]>;
type Table = Omit<About, "table" | "finished" | "games">;

/** A length of `ms` in its two largest units: "42m", "1h 5m" or "2d 3h". */
function length(ms: number) {
  const m = Math.round(ms / 60e3);
  if (!(m > 0)) return "";
  const [d, h] = [Math.floor(m / 1440), Math.floor(m / 60) % 24];
  return d ? `${d}d ${h}h` : h ? `${h}h ${m % 60}m` : `${m}m`;
}

/** What a game was set to play with beyond its kind, like "New leaders" or "Bloody Politics". */
const extras = ({ kit, halls, vaults, artifacts, politics, feature, card }: Table) => [
  ...(card ? [card.replace(/^\d Player /, "")] : []),
  ...(vaults ? ["New Court deck"] : []),
  ...(artifacts ? ["New leaders"] : []),
  ...(politics ? [POLITICS.find((x) => x.id === politics)?.name ?? "Random Politics"] : []),
  ...(feature ? [FEATURES.find((x) => x.id === feature)?.name ?? "Random Reach Feature"] : []),
  ...(kit ? ["Kit One"] : []),
  ...(halls ? ["Beyond the Reach & Halls of Power"] : []),
];

/** A table's columns as its player `me` sees it: "Leaders & Lore", "3p vs Hard", "Chapter 2", or "Campaign", "4p with Ann, a friend", "Act II". `yours` when it waits on you and not on another person. */
function summary(table: Table, me: string | null) {
  const { campaign, leaders, lores = 1, seats, progress, winner, turn, time } = table;
  const seated = seats.filter((s) => s.id);
  // a table joined under an id this browser has since lost: its only person is you
  const you = seated.find((s) => s.id === me) ?? (seated.length === 1 ? seated[0] : undefined);
  const others = seats.filter((s) => s !== you);
  const levels = [...new Set(others.flatMap((s) => (s.bot ? [LEVELS[s.bot].name] : [])))];
  const people = others.filter((s) => !s.bot);
  const names = people.flatMap((s) => s.name || []);
  const unnamed = people.length - names.length;
  const friends = [...names, ...(unnamed ? [unnamed > 1 ? "friends" : "a friend"] : []), ...(levels.length ? ["bots"] : [])];
  const company = people.length ? `with ${friends.join(", ")}` : `vs ${levels.length > 1 ? "bots" : levels[0]}`;
  const standing = winner !== undefined ? (winner === null || !you ? "Over" : seats[winner] === you ? "You won" : "You lost") : progress && (progress.act ? actName(progress.act) : `Chapter ${progress.chapter}`);
  // a game against only bots always waits on you
  const yours = people.length > 0 && winner === undefined && !!you && turn !== undefined && seats[turn] === you;
  return {
    kind: campaign ? "Campaign" : leaders ? (lores > 1 ? `Leaders & ${lores} Lore` : "Leaders & Lore") : "Base",
    options: extras(table),
    company: `${seats.length}p ${company}`,
    standing: yours ? "Your turn" : standing,
    yours,
    time: length(time),
  };
}

/** Tables or games, one a row, each a link to `/<table>`, with the chats of your games at it. */
function Tables({ rows, remove }: { rows: ({ table: string; at: number; places?: Place[] } & Partial<ReturnType<typeof summary>>)[]; remove?: (table: string) => void }) {
  const [chats, see] = useChats(rows.flatMap((r) => r.places ?? []));
  return (
    <ul className="m-0 animate-[fade_0.2s] list-none divide-y divide-white/10 p-0 text-left text-xs">
      {rows.map(({ table, at, kind, options, company, standing, yours, time, places }) => {
        const here = chats.filter((c) => places?.some((p) => p.game === c.place.game));
        const last = here.at(-1);
        return (
          <li key={table} className="-mx-2 grid grid-cols-[1fr_auto] gap-x-3 px-2 hover:bg-white/10">
            <Link href={`/${table}`} className={`${remove ? "" : "col-span-full"} grid grid-cols-[1fr_auto] items-baseline gap-x-3 gap-y-1 py-2`}>
              <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                <span className="max-w-full truncate text-sm font-semibold">{table}</span>
                <span className="opacity-75">{company}</span>
              </span>
              <span className={`text-right ${yours ? "font-semibold" : "opacity-75"}`}>{standing}</span>
              <span className="-mx-1.5 flex flex-wrap items-baseline gap-1">
                <span className="px-1.5 opacity-75">{kind}</span>
                {options?.map((o) => (
                  <span key={o} className="rounded-sm bg-white/10 px-1.5 py-0.5 text-2xs text-white/75">
                    {o}
                  </span>
                ))}
              </span>
              <span className="text-right whitespace-nowrap opacity-50">{[time, new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" })].filter(Boolean).join(" · ")}</span>
            </Link>
            {remove && (
              <button className="-mx-2 self-stretch bg-transparent px-2 text-white opacity-50 hover:opacity-100" onClick={() => remove(table)} aria-label={`Remove ${table}`} title="Remove from this list">
                ✕
              </button>
            )}
            {last && (
              <details className="col-span-full pb-1" onToggle={(e) => e.currentTarget.open && here.forEach((c) => c.unread && see(c.place))}>
                <summary className={`cursor-pointer hover:opacity-100 ${here.some((c) => c.unread) ? "" : "opacity-75"}`}>
                  <Unread on={here.some((c) => c.unread)}>Your feedback</Unread>
                </summary>
                <div className="py-2">
                  {here.slice(0, -1).map((c) => (
                    <div key={c.place.game} className="mb-3">
                      <Bubbles messages={c.messages} you={c.place.seat} names={c.place.names} />
                    </div>
                  ))}
                  <Chat messages={last.messages} place={last.place} />
                </div>
              </details>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function Home() {
  const router = useRouter();
  useSky();
  const tables = visits(useSyncExternalStore(subscribe, snapshot, () => null));
  const copy = useMutation(api.lobbies.copy);
  const about = useQuery(api.usage.tables, { tables: tables.slice(0, 20).map((t) => t.table) });
  const rows = tables
    .map((t, i) => {
      const g = about?.[i];
      const me = localStorage.getItem(`player ${t.table}`) as Id<"players"> | null;
      const places =
        (me &&
          g?.games
            .map(({ id, seats }) => ({ game: id, player: me, seat: seats.findIndex((s) => s.id === me), names: seats.map((s) => s.name), shared: seats.filter((s) => s.id).length > 1 }))
            .filter((p) => p.seat >= 0)) ||
        [];
      return { ...t, places, ...(g && summary(g, me)) };
    })
    .toSorted((a, b) => +!!b.yours - +!!a.yours);
  // games you finished at a table that has started another since
  const finished = (about ?? [])
    .flatMap((t) => {
      const me = t && localStorage.getItem(`player ${t.table}`);
      return t ? t.finished.filter((g) => g.seats.some((s) => s.id === me)).map((g) => ({ ...summary(g, me), table: `${t.table}/${g.n}`, at: g.last })) : [];
    })
    .toSorted((a, b) => b.at - a.at)
    .slice(0, 5);
  const start = () => {
    const table = randomTable();
    if (tables.length) void copy({ from: tables[0].table, to: table });
    void router.push(`/${table}`);
  };
  return (
    <main className="grid min-h-dvh justify-items-center p-4 pt-[max(1rem,calc(50dvh-14rem))]">
      <Head>
        <title>Arcs Online</title>
        <meta
          name="description"
          content="Play Arcs, the board game of fleets, cities, and a fickle Court, online for free. 2 to 5 players, the base game, Leaders & Lore, and the Blighted Reach campaign, with bots in the empty seats. Fan-made."
        />
        <link rel="canonical" href="https://arcs.place/" />
      </Head>
      <Share title="Arcs Online" description="Fleets, cities, and a fickle Court, for 2 to 5. Play the board game online with friends or bots, for free." image="/share.jpg" />
      <section className="panel h-fit w-full max-w-md px-6 pt-10 pb-6 text-center">
        <Image src="/favicon.svg" alt="" width={80} height={80} className="mx-auto mb-3 size-20" />
        <h1 className="font-display text-5xl font-bold tracking-wider [font-variant-caps:small-caps]">Arcs</h1>
        <p className="mt-3 mb-7 leading-relaxed text-balance opacity-75">A game of fleets, cities, and a fickle Court, for 2 to 5. Play with friends online, with bots in the empty seats.</p>
        <button className="primary w-full py-2 text-lg" onClick={start}>
          Start a table
        </button>
        <p className="mt-3 mb-0 text-sm opacity-75">
          New to Arcs? Read the{" "}
          <a href="https://buriedgiant.visnup.com/arcs" className="underline">
            rules
          </a>
          .
        </p>
        {tables.length > 0 && (
          <>
            <h2 className="label mt-8 mb-3">Your tables</h2>
            <Tables rows={rows} remove={forget} />
            {finished.length > 0 && (
              <>
                <h2 className="label mt-6 mb-3">Finished games to review</h2>
                <Tables rows={finished} />
              </>
            )}
          </>
        )}
        <p className="mt-8 mb-0 text-2xs leading-snug text-balance opacity-40">
          A{" "}
          <a className="underline" href="https://github.com/visnup/games/tree/main/apps/arcs">
            fan-made game
          </a>
          , not affiliated with or endorsed by Buried Giant Studios. Arcs was designed by Cole Wehrle and illustrated by Kyle Ferrin.
        </p>
      </section>
    </main>
  );
}
