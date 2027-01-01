import Head from "next/head";
import Image from "next/image";
import { useRouter } from "next/router";
import { randomTable } from "kit/words.ts";
import Link from "next/link";
import { Fragment, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { useAccount } from "../components/account";
import { Kind, length } from "../components/Kind";
import { Passkey } from "../components/Passkey";
import { Share } from "../components/Share";
import { useHydrated } from "../components/hydrated";
import { tick, useAround } from "../components/active";
import { useOpen } from "../components/opening";
import { type Level, LEVELS } from "../components/seats";
import { colorsOf } from "../colors.ts";
import { actName } from "../describe.ts";
import { key } from "../browser.ts";
import { setups } from "../map.ts";
import { Bubbles, Chat, type Place, Unread, useChats } from "../components/Feedback";
import { useSky } from "../components/Sky";

type About = NonNullable<FunctionReturnType<typeof api.usage.tables>[number]>;
type Table = Omit<About, "table" | "finished" | "games">;

/** A table's columns as its player sees it, by their ids there: "3p vs Hard", "Chapter 2", or "4p with Ann, a friend", "Act II". `yours` when it waits on you and not on another person. */
function summary(table: Table, me: Set<string>) {
  const { seats, progress, winner, turn, time } = table;
  const seated = seats.filter((s) => s.id);
  // a table joined under an id this account lost: its only person is you
  const you = seated.find((s) => me.has(s.id!)) ?? (seated.length === 1 ? seated[0] : undefined);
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
    game: table,
    company: `${seats.length}p ${company}`,
    standing: yours ? "Your turn" : standing,
    yours,
    time: length(time),
  };
}

// Phosphor's archive, box-arrow-up, and x (MIT, github.com/phosphor-icons/core)
const ARCHIVE =
  "M224,44H32A20,20,0,0,0,12,64V88a20,20,0,0,0,16,19.6V192a20,20,0,0,0,20,20H208a20,20,0,0,0,20-20V107.6A20,20,0,0,0,244,88V64A20,20,0,0,0,224,44ZM36,68H220V84H36ZM52,188V108H204v80Zm112-52a12,12,0,0,1-12,12H104a12,12,0,0,1,0-24h48A12,12,0,0,1,164,136Z";
const RESTORE =
  "M226.73,66.63l-16-32A12,12,0,0,0,200,28H56a12,12,0,0,0-10.73,6.63l-16,32A12,12,0,0,0,28,72V208a20,20,0,0,0,20,20H208a20,20,0,0,0,20-20V72A12,12,0,0,0,226.73,66.63ZM192.58,52l6,12H57.42l6-12ZM52,204V88H204V204Zm116.49-68.49a12,12,0,0,1-17,17L140,141v39a12,12,0,0,1-24,0V141l-11.51,11.52a12,12,0,0,1-17-17l32-32a12,12,0,0,1,17,0Z";

const LEAVE = "M208.49,191.51a12,12,0,0,1-17,17L128,145,64.49,208.49a12,12,0,0,1-17-17L111,128,47.51,64.49a12,12,0,0,1,17-17L128,111l63.51-63.52a12,12,0,0,1,17,17L145,128Z";

/** An action's icon. */
const Icon = ({ path }: { path: string }) => (
  <svg viewBox="0 0 256 256" className="block size-4" fill="currentColor" aria-hidden>
    <path d={path} />
  </svg>
);

/** A lobby you're in, by your ids there, with who else is there and what its game will be, outlined like an open seat there, with an ✕ to leave it. */
function Lobby({ table, me, leave }: { table: string; me: Set<string>; leave: (table: string) => void }) {
  const people = useAround(table) ?? [];
  const others = people.filter((p) => !me.has(p._id));
  const settings = useQuery(api.lobbies.get, { table });
  const { campaign, leaders, lores, kit, halls, vaults, artifacts, politics, feature } = settings ?? {};
  const bots = settings?.bots.slice(0, Math.max(0, (campaign ? 4 : 5) - people.length)) ?? [];
  const card = setups(people.length + bots.length).find((s) => s.name === settings?.card)?.name;
  // `games.start` leaves out what the other kind of game would play with.
  const game = campaign ? { campaign, leaders: false, kit, halls: kit && halls } : { campaign: false, leaders: !!leaders, lores, artifacts: leaders && artifacts, vaults, politics, feature, card };
  const levels = Object.entries(Object.groupBy(bots, (b) => b)).map(([level, bots]) => `${bots.length} ${LEVELS[level as Level].name}`);
  return (
    <li className="-mx-3 flex rounded-lg border-2 border-dashed border-white/30 px-[calc(0.75rem-2px)] hover:bg-white/10">
      <Link href={`/${table}`} className="grid min-w-0 flex-1 grid-cols-[1fr_auto] items-baseline gap-x-3 gap-y-1 py-2">
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <span className="max-w-full truncate text-sm font-semibold">{table}</span>
          {others.length > 0 && (
            <span className="opacity-75">
              with{" "}
              {others.map((p, i) => (
                <Fragment key={p._id}>
                  {i > 0 && ", "}
                  <span className={p.away ? "opacity-50" : ""} title={p.away ? "Away" : undefined}>
                    {p.name ?? `Player ${p.seat + 1}`}
                  </span>
                </Fragment>
              ))}
            </span>
          )}
        </span>
        <span className="text-right opacity-75">Not started</span>
        {settings ? <Kind game={game} /> : <span>&nbsp;</span>}
        <span className="text-right opacity-50">{levels.length > 0 && `${levels.join(", ")} bot${bots.length > 1 ? "s" : ""}`}</span>
      </Link>
      <button className="-mr-2 ml-1 self-stretch bg-transparent px-2 text-white opacity-50 hover:opacity-100" onClick={() => leave(table)} aria-label={`Leave ${table}`} title="Leave">
        <Icon path={LEAVE} />
      </button>
    </li>
  );
}

/** Tables or games, one a row, each a link to `/<table>`, with the chats of your games at it. */
function Tables({ rows, action }: { rows: ({ table: string; at: number; places?: Place[] } & Partial<ReturnType<typeof summary>>)[]; action?: { label: string; icon: string; run: (table: string) => void } }) {
  const [chats, see] = useChats(rows.flatMap((r) => r.places ?? []));
  return (
    <ul className="m-0 animate-[fade_0.2s] list-none divide-y divide-white/10 p-0 text-left text-xs">
      {rows.map(({ table, at, game, company, standing, yours, time, places }) => {
        const here = chats.filter((c) => places?.some((p) => p.game === c.place.game));
        const last = here.at(-1);
        return (
          <li key={table} className="-mx-2 grid grid-cols-[1fr_auto] gap-x-3 px-2 hover:bg-white/10">
            <Link href={`/${table}`} className={`${action ? "" : "col-span-full"} grid grid-cols-[1fr_auto] items-baseline gap-x-3 gap-y-1 py-2`}>
              <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                <span className="max-w-full truncate text-sm font-semibold">{table}</span>
                <span className="opacity-75">{company}</span>
              </span>
              <span className={`text-right ${yours ? "font-semibold" : "opacity-75"}`}>{standing}</span>
              {game ? <Kind game={game} /> : <span />}
              <span className="text-right whitespace-nowrap opacity-50">{[time, new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" })].filter(Boolean).join(" · ")}</span>
            </Link>
            {action && (
              <button className="-mx-2 self-stretch bg-transparent px-2 text-white opacity-50 hover:opacity-100" onClick={() => action.run(table)} aria-label={`${action.label} ${table}`} title={action.label}>
                <Icon path={action.icon} />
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
  const account = useAccount();
  const [archive, setArchive] = useState(false);
  const [most, setMost] = useState(20);
  const [now] = useState(tick);
  const lobbies = account?.tables.filter((t) => t.lobby) ?? [];
  const held = useQuery(api.players.held, lobbies.length ? { players: lobbies.map((t) => t.player), now } : "skip");
  const begun = useQuery(api.usage.tables, lobbies.length ? { tables: lobbies.map((t) => t.table) } : "skip");
  // a lobby is yours while it keeps you, or once its game starts with you
  const dealt = new Set(lobbies.filter((t, i) => begun?.[i]?.games.some((g) => !g.dropped && g.seats.some((s) => s.id === t.player))).map((t) => t.player));
  const waits = new Set(held?.filter((id) => !dealt.has(id)));
  const all = account?.tables.filter((t) => !t.lobby || dealt.has(t.player) || waits.has(t.player)) ?? [];
  // a browser that has sat somewhere likely has tables, so the page opens wide before they load
  const hydrated = useHydrated();
  const wide = account === undefined ? hydrated && Object.keys(localStorage).some((k) => k.startsWith("player ")) : all.length > 0;
  const archived = all.filter((t) => t.archived && !waits.has(t.player));
  const active = all.filter((t) => !t.archived && !waits.has(t.player));
  const open = [...new Set(all.filter((t) => waits.has(t.player)).map((t) => t.table))];
  // two seats at one table, from two browsers, are one row
  const listed = [...new Map((archive ? archived : active).toReversed().map((t) => [t.table, t])).values()].reverse();
  const tables = listed.slice(0, most);
  const mine = (table: string) => new Set<string>(all.filter((t) => t.table === table).map((t) => t.player));
  const sit = useOpen();
  const opened = useRef(false);
  const move = useMutation(api.accounts.archive).withOptimisticUpdate((store, { key, table, archived }) => {
    const now = store.getQuery(api.accounts.get, { key });
    if (now) store.setQuery(api.accounts.get, { key }, { ...now, tables: now.tables.map((t) => (t.table === table ? { ...t, archived: archived ? { chats: [] } : undefined } : t)) });
  });
  const leave = useMutation(api.players.remove).withOptimisticUpdate((store, { id }) => {
    for (const { args, value } of store.getAllQueries(api.players.held))
      if (value)
        store.setQuery(
          api.players.held,
          args,
          value.filter((p) => p !== id),
        );
  });
  const put = (archived: boolean) => (table: string) => void move({ key: key(), table, archived });
  const about = useQuery(api.usage.tables, tables.length ? { tables: tables.map((t) => t.table) } : "skip");
  const [news] = useChats(archived.flatMap((t) => t.archived!.chats.map(({ game, seat }) => ({ game, player: t.player, seat, names: [], shared: false }))));
  const rows = tables
    .map((t, i) => {
      const g = about?.[i];
      const ids = mine(t.table);
      const places = (g?.games ?? []).flatMap(({ id, seats }) => {
        const seat = seats.findIndex((s) => s.id && ids.has(s.id));
        return seat < 0 ? [] : [{ game: id, player: seats[seat].id as Id<"players">, seat, names: seats.map((s) => s.name), colors: colorsOf(seats), shared: seats.filter((s) => s.id).length > 1 }];
      });
      return { ...t, places, ...(g && summary(g, ids)) };
    })
    .toSorted((a, b) => +!!b.yours - +!!a.yours);
  // games you finished at a table that has started another since
  const finished = (about ?? [])
    .flatMap((t) => {
      const ids = mine(t?.table ?? "");
      return t ? t.finished.filter((g) => g.seats.some((s) => s.id && ids.has(s.id))).map((g) => ({ ...summary(g, ids), table: `${t.table}/${g.n}`, at: g.last })) : [];
    })
    .toSorted((a, b) => b.at - a.at)
    .slice(0, 5);
  const start = async () => {
    if (opened.current) return;
    opened.current = true;
    const table = randomTable();
    void router.prefetch(`/${table}`);
    await sit(table, (all.find((t) => !t.archived) ?? all[0])?.table);
    void router.push(`/${table}`);
  };
  return (
    <main className="grid min-h-dvh justify-items-center p-4 pt-[max(1rem,calc(50dvh-14rem))]">
      <Head>
        <title>Arcs Online</title>
        <meta
          name="description"
          content="Play Arcs, the board game, online for free. Raid, tax, and scheme against your friends in space. 1 to 5 players, with or without bots. The base game, Leaders & Lore, and the Blighted Reach campaign. Fan-made."
        />
        <link rel="canonical" href="https://arcs.place/" />
      </Head>
      <Share title="Arcs Online" description="Raid, tax, and scheme against your friends in space. Play the board game online for free, for 1 to 5 players, with or without bots." image="/share.jpg" />
      <section className={`panel h-fit w-full max-w-md px-6 pt-10 pb-6 text-center ${wide ? "md:grid md:max-w-3xl md:grid-cols-2 md:grid-rows-[auto_1fr] md:gap-x-10 md:px-8" : ""}`}>
        <div>
          <h1 className="font-display flex items-center justify-center gap-3 text-5xl font-bold tracking-wider [font-variant-caps:small-caps]">
            <Image src="/favicon.svg" alt="" width={56} height={56} className="size-14" />
            Arcs
          </h1>
          <p className="mt-3 mb-7 leading-relaxed text-balance opacity-75">Raid, tax, and scheme against your friends in space. For 1 to 5 players: send a link to play together, with or without bots.</p>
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
        </div>
        <div className="md:row-span-2 md:text-left">
          {all.length > 0 && (
            <>
              <h2 className="label mt-8 mb-3 flex justify-center gap-4 md:mt-0 md:justify-start">
                {[false, true].map((a) =>
                  archived.length || !a ? (
                    <button
                      key={String(a)}
                      className={`bg-transparent p-0 text-inherit [font:inherit] [font-variant-caps:inherit] tracking-[inherit] ${a === archive ? "" : "opacity-50 hover:opacity-100"}`}
                      aria-pressed={a === archive}
                      onClick={() => setArchive(a)}
                    >
                      <Unread on={a && news.some((c) => c.unread)}>{a ? "Archived" : "Your tables"}</Unread>
                    </button>
                  ) : null,
                )}
              </h2>
              {/* about 4.5 games */}
              <div className="md:-mx-3 md:max-h-68 md:overflow-y-auto md:px-3">
                {!archive && open.length > 0 && (
                  <ul className="m-0 mb-2 flex animate-[fade_0.2s] list-none flex-col gap-1.5 p-0 text-left text-xs">
                    {open.map((table) => (
                      <Lobby key={table} table={table} me={mine(table)} leave={(table) => mine(table).forEach((id) => waits.has(id as Id<"players">) && void leave({ id: id as Id<"players"> }))} />
                    ))}
                  </ul>
                )}
                <Tables rows={rows} action={archive ? { label: "Bring back", icon: RESTORE, run: put(false) } : { label: "Archive", icon: ARCHIVE, run: put(true) }} />
                {!rows.length && (archive || !open.length) && <p className="m-0 text-xs opacity-50">{archive ? "Nothing archived." : "All your tables are archived."}</p>}
                {listed.length > most && (
                  <button className="quiet mt-3 text-xs" onClick={() => setMost(most + 20)}>
                    Older tables
                  </button>
                )}
                {!archive && finished.length > 0 && (
                  <>
                    <h2 className="label mt-6 mb-3">Finished games to review</h2>
                    <Tables rows={finished} />
                  </>
                )}
              </div>
            </>
          )}
        </div>
        <div>{account !== undefined && <Passkey account={account && { ...account, tables: all }} />}</div>
        <p className="col-span-full mt-8 mb-0 text-2xs leading-snug text-balance opacity-40">
          A{" "}
          <a className="underline" href="https://github.com/visnup/games/tree/main/apps/arcs">
            fan-made game
          </a>
          , not affiliated with or endorsed by{" "}
          <a className="underline" href="https://www.buriedgiant.com">
            Buried Giant Studios
          </a>
          . Arcs was designed by Cole Wehrle and illustrated by Kyle Ferrin.
        </p>
      </section>
    </main>
  );
}
