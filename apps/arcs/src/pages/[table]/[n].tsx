import type { NextPageContext } from "next";
import Head from "next/head";
import { useRouter } from "next/router";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Board } from "../../components/Board";
import { Share } from "../../components/Share";

const notice = "m-0 grid min-h-dvh place-items-center text-xl font-semibold tracking-wide opacity-80";

/** The `n`th game at a table, counting from 1, to watch or look back on. */
export default function NthGame({ table, n }: { table: string; n: number }) {
  const { query } = useRouter();
  const game = useQuery(api.games.nth, { table, n });
  return (
    <main>
      <Head>
        <title>{`${table} #${n} · Arcs`}</title>
        <meta name="robots" content="noindex, follow" />
      </Head>
      <Share title={`${table} #${n} · Arcs`} description="Look back on the game." path={`${table}/${n}`} image={`/api/card?table=${encodeURIComponent(table)}&n=${n}`} />
      {game === undefined ? (
        <p className={`${notice} animate-pulse`}>Loading…</p>
      ) : game === null ? (
        <p className={notice}>No game {n} at this table.</p>
      ) : (
        <Board key={game._id} game={game} at={query.at === undefined ? undefined : Number(query.at)} />
      )}
    </main>
  );
}

// see `[table].tsx`
NthGame.getInitialProps = ({ query, res }: NextPageContext) => {
  res?.setHeader("Cache-Control", "public, max-age=0, s-maxage=31536000");
  return { table: String(query.table), n: Number(query.n) };
};
