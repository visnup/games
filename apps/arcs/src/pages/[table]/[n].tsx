import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useQuery } from "convex/react";
import { useMemo } from "react";
import { api } from "../../../convex/_generated/api";
import { Board } from "../../components/Board";

const notice = "m-0 grid min-h-dvh place-items-center text-xl font-semibold tracking-wide opacity-80";

/** The `n`th game at a table, counting from 1, to watch or look back on. */
export default function NthGame() {
  const { query, isReady } = useRouter();
  const [table, n] = [String(query.table), Number(query.n)];
  const saved = useQuery(api.games.nth, isReady ? { table, n } : "skip");
  const names = useQuery(api.games.names, saved ? { game: saved._id } : "skip");
  const game = useMemo(() => saved && { ...saved, names: names ?? [] }, [saved, names]);
  return (
    <main>
      <Head>
        <title>{isReady ? `${table} #${n} · Arcs` : "Arcs"}</title>
        <meta name="robots" content="noindex, follow" />
      </Head>
      {game === undefined ? (
        <p className={`${notice} animate-pulse`}>Loading…</p>
      ) : game === null ? (
        <p className={notice}>No game {n} at this table.</p>
      ) : (
        <>
          <p className="m-0 pt-[0.8em] text-center text-sm opacity-80">
            Game {n} at this table. <Link href={`/${table}`}>Go to the table</Link>
          </p>
          <Board key={game._id} game={game} at={query.at === undefined ? undefined : Number(query.at)} />
        </>
      )}
    </main>
  );
}
