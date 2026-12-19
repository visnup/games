import Head from "next/head";
import { useQuery } from "convex/react";
import type { GetServerSideProps } from "next";
import Link from "next/link";
import { api } from "../../../convex/_generated/api";

const when = (t: number) => new Date(t).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const span = (ms: number) => (ms < 3600e3 ? `${Math.round(ms / 60e3)} min` : `${(ms / 3600e3).toFixed(1)} h`);

/** Without `?k=` matching `SECRET`, a 404. With no `SECRET` set, the page is public. */
export const getServerSideProps: GetServerSideProps = async ({ query }) => (!process.env.SECRET || query.k === process.env.SECRET ? { props: {} } : { notFound: true });

/** The newest games online, a row each, from Convex. */
export default function Games() {
  const games = useQuery(api.usage.games, {});
  return (
    <main className="p-6">
      <Head>
        <title>Games · Arcs</title>
      </Head>
      <h1 className="label m-0 mb-4">Games</h1>
      {!games ? (
        <p className="animate-pulse">Loading…</p>
      ) : (
        <table className="w-full border-collapse text-sm [&_td]:px-2 [&_td]:py-1 [&_th]:px-2 [&_td:first-child]:pl-0 [&_th:first-child]:pl-0 [&_th]:py-1 [&_th]:text-left [&_th]:font-semibold [&_tr]:border-b [&_tr]:border-white/10">
          <thead>
            <tr>
              <th>Started</th>
              <th>Table</th>
              <th>Game</th>
              <th>Seats</th>
              <th className="text-right!">People&apos;s picks</th>
              <th className="text-right!">Bots&apos; picks</th>
              <th className="text-right!">Lasted</th>
              <th>Result</th>
            </tr>
          </thead>
          <tbody>
            {games.map((g) => (
              <tr key={g.id}>
                <td className="whitespace-nowrap">{when(g.created)}</td>
                <td>
                  <Link href={`/${g.table}`}>{g.table}</Link>
                </td>
                <td>{g.campaign ? "Campaign" : g.leaders ? "Leaders & Lore" : "Base"}</td>
                <td>{g.seats.map((s, i) => ("bot" in s ? (s.bot === "hard" ? "Hard" : "Medium") : (s.name ?? `Player ${i + 1}`))).join(", ")}</td>
                <td className="text-right tabular-nums">{g.people}</td>
                <td className="text-right tabular-nums">{g.bots}</td>
                <td className="text-right whitespace-nowrap tabular-nums">{g.last ? span(g.last - g.created) : "—"}</td>
                <td>{g.winner === undefined ? "playing" : g.winner === null ? "ended" : `${"bot" in g.seats[g.winner] ? "bot" : "person"} won`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
