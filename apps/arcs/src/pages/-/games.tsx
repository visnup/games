import Head from "next/head";
import { useConvex } from "convex/react";
import type { GetServerSideProps } from "next";
import Link from "next/link";
import * as Plot from "@observablehq/plot";
import type { FunctionReturnType } from "convex/server";
import { useCallback, useEffect, useRef, useState } from "react";
import { window } from "kit/players.ts";
import { api } from "../../../convex/_generated/api";
import { LEVELS } from "../../components/Board";

const day = (t: number) => new Date(t).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
const time = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const span = (ms: number) => (ms < 3600e3 ? `${Math.round(ms / 60e3)} min` : `${(ms / 3600e3).toFixed(1)} h`);

/** Names in seat order, a repeated name once with its count: "Player 1, Hard ×3". */
const names = (seats: string[]) => [...Map.groupBy(seats, (s) => s)].map(([s, all]) => (all.length > 1 ? `${s} ×${all.length}` : s)).join(", ");

type Row = FunctionReturnType<typeof api.usage.games>["page"][number];
const kind = (g: Row) => (g.campaign ? "Campaign" : g.leaders ? "Leaders & Lore" : "Base");
const isGone = (g: Row, now: number) => g.winner === undefined && g.seats.some((s) => "seen" in s && (s.seen ?? 0) <= now - window);
const result = (g: Row, gone: boolean) => (g.winner === undefined ? (gone ? "gone" : "playing") : g.winner === null ? "ended" : `${"bot" in g.seats[g.winner] ? "bot" : "person"} won`);
const people = (g: Row) => g.seats.filter((s) => !("bot" in s)).length;
const minutes = (g: Row) => (g.last ? (g.last - g.created) / 60e3 : 0);

/** A small Plot, drawn into its cell at the cell's width. */
function Chart({ plot }: { plot: (width: number) => Element }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const chart = plot(el.clientWidth);
    el.replaceChildren(chart);
  });
  return <div ref={ref} className="relative h-6 w-full font-sans font-normal tracking-normal normal-case [font-variant-caps:normal] hover:z-20" />;
}

const small = { height: 24, margin: 0, marginBottom: 1, style: "background: transparent; overflow: visible; --plot-background: var(--table)" };
/** How `values` spread, as a histogram with `[lo, hi]` fixed so days compare. */
const histogram = (values: number[], domain: [number, number], unit: string) => (width: number) =>
  Plot.plot({
    ...small,
    width,
    x: { domain, axis: null, label: unit },
    y: { type: "sqrt", axis: null, label: "games" },
    marks: [
      Plot.rectY(values, {
        ...Plot.binX({ y: "count" }, { x: (d: number) => Math.min(d, domain[1] - 1e-6), thresholds: Array.from({ length: 13 }, (_, i) => domain[0] + ((domain[1] - domain[0]) * i) / 12) }),
        fill: "currentColor",
        fillOpacity: 0.6,
        inset: 0.5,
        tip: true,
      }),
      Plot.ruleY([0], { strokeOpacity: 0.3 }),
    ],
  });
/** How `values` split, as one bar in segments, in `domain`'s order and colors. */
const segments = (values: string[], domain: string[], label: string, most: number) => (width: number) =>
  Plot.plot({
    ...small,
    width,
    x: { axis: null, label: "games", domain: [0, most] },
    color: { domain, scheme: "observable10", label },
    marks: [Plot.barX(values, Plot.groupZ({ x: "count" }, { fill: (d: string) => d, sort: { value: "fill" }, order: domain, insetTop: 8, insetBottom: 8, tip: true }))],
  });

/** The day's row: its date, then each column's spread over its games. */
function Summary({ day, games, now, most }: { day: string; games: Row[]; now: number; most: number }) {
  const hour = (t: number) => new Date(t).getHours() + new Date(t).getMinutes() / 60;
  return (
    <tr className="sticky top-0 z-10 bg-(--table) align-bottom">
      <th className="label text-right! whitespace-nowrap">
        {day}
        <Chart
          plot={histogram(
            games.map((g) => hour(g.created)),
            [0, 24],
            "h",
          )}
        />
      </th>
      <th className="font-normal! opacity-70">{games.length} games</th>
      <th>
        <Chart plot={segments(games.map(kind), ["Base", "Leaders & Lore", "Campaign"], "game", most)} />
      </th>
      <th>
        <Chart
          plot={segments(
            games.map((g) => `${people(g)} of ${g.seats.length}`),
            ["1 of 2", "1 of 3", "1 of 4", "1 of 5", "2 of 2", "2 of 3", "2 of 4", "2 of 5", "3 of 3", "3 of 4", "3 of 5", "4 of 4", "4 of 5", "5 of 5"],
            "people",
            most,
          )}
        />
      </th>
      <th>
        <Chart
          plot={histogram(
            games.map((g) => g.people),
            [0, 300],
            "picks",
          )}
        />
      </th>
      <th>
        <Chart
          plot={histogram(
            games.map((g) => g.bots),
            [0, 600],
            "picks",
          )}
        />
      </th>
      <th>
        <Chart plot={histogram(games.map(minutes), [0, 120], "min")} />
      </th>
      <th>
        <Chart
          plot={segments(
            games.map((g) => result(g, isGone(g, now))),
            ["playing", "gone", "person won", "bot won", "ended"],
            "result",
            most,
          )}
        />
      </th>
    </tr>
  );
}

/** Without `?k=` matching `SECRET`, a 404. With no `SECRET` set, the page is public. */
export const getServerSideProps: GetServerSideProps = async ({ query }) => (!process.env.SECRET || query.k === process.env.SECRET ? { props: {} } : { notFound: true });

/** The newest games online, a row each, from Convex. */
export default function Games() {
  // fetched once, not subscribed: a live query reran over every game's decisions on each pick or ping anywhere
  const convex = useConvex();
  const [games, setGames] = useState<Row[]>();
  const [cursor, setCursor] = useState<string | null>(null);
  const [status, setStatus] = useState<"CanLoadMore" | "LoadingMore" | "Exhausted">("LoadingMore");
  const loadMore = useCallback(
    (from: string | null) =>
      convex.query(api.usage.games, { paginationOpts: { numItems: 100, cursor: from } }).then((page) => {
        setGames((games) => [...(from ? (games ?? []) : []), ...page.page]);
        setCursor(page.continueCursor);
        setStatus(page.isDone ? "Exhausted" : "CanLoadMore");
      }),
    [convex],
  );
  useEffect(() => void loadMore(null), [loadMore]);
  const [now] = useState(Date.now);
  const [played, setPlayed] = useState(true);
  const shown = (games ?? []).filter((g) => !played || g.people > 0);
  const days = Map.groupBy(shown, (g) => day(g.created));
  // the busiest day's bars run the full width, and the others in proportion
  const most = Math.max(...[...days.values()].map((d) => d.length));
  return (
    <main className="p-6">
      <Head>
        <title>Games · Arcs</title>
      </Head>
      <h1 className="label m-0 mb-4">Games</h1>
      <div className="mb-4 flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={played} onChange={(e) => setPlayed(e.target.checked)} />A person picked at least once
        </label>
      </div>
      {!games ? (
        <p className="animate-pulse">Loading…</p>
      ) : (
        <table className="w-full border-collapse text-sm [&_td]:px-2 [&_td]:py-1 [&_th]:px-2 [&_td:first-child]:pl-0 [&_th:first-child]:pl-0 [&_th]:py-1 [&_th]:text-left [&_th]:font-semibold [&_tr]:border-b [&_tr]:border-white/10">
          <thead>
            <tr>
              <th className="text-right!">Started</th>
              <th>Table</th>
              <th>Game</th>
              <th>Seats</th>
              <th className="text-right!">People&apos;s picks</th>
              <th className="text-right!">Bots&apos; picks</th>
              <th className="text-right!">Lasted</th>
              <th>Result</th>
            </tr>
          </thead>
          {[...days].map(([d, games]) => (
            <tbody key={d}>
              <Summary day={d} games={games} now={now} most={most} />
              {games.map((g) => {
                const gone = isGone(g, now);
                return (
                  <tr key={g.id}>
                    <td className="text-right whitespace-nowrap tabular-nums">{time(g.created)}</td>
                    <td>
                      <Link href={`/${g.table}/${g.n}`}>{g.table}</Link>
                      {g.n > 1 && <span className="opacity-60"> #{g.n}</span>}
                    </td>
                    <td>{kind(g)}</td>
                    <td>{names(g.seats.map((s, i) => (s.bot ? LEVELS[s.bot].name : (s.name ?? `Player ${i + 1}`))))}</td>
                    <td className="text-right tabular-nums">{g.people}</td>
                    <td className="text-right tabular-nums">{g.bots}</td>
                    <td className="text-right whitespace-nowrap tabular-nums">{g.last ? span(g.last - g.created) : "—"}</td>
                    <td>{result(g, gone)}</td>
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      )}
      {status === "CanLoadMore" && (
        <button className="mx-auto mt-4 block" onClick={() => (setStatus("LoadingMore"), loadMore(cursor))}>
          Older games
        </button>
      )}
      {status === "LoadingMore" && games && <p className="mt-4 animate-pulse text-center">Loading…</p>}
    </main>
  );
}
