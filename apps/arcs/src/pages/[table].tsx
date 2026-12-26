import type { NextPageContext } from "next";
import Head from "next/head";
import { Game } from "../components/Game";
import { useHydrated } from "../components/hydrated";
import { Share } from "../components/Share";

export default function TablePage({ table }: { table: string }) {
  const hydrated = useHydrated();
  return (
    <main>
      <Head>
        <title>{`${table} · Arcs`}</title>
        <meta name="robots" content="noindex, follow" />
      </Head>
      <Share title={`${table} · Arcs`} description="Join the table, or watch the game." path={table} image={`/api/card?table=${encodeURIComponent(table)}`} />
      {hydrated && <Game table={table} />}
    </main>
  );
}

// for the preview's tags: the server puts the table in the page, and the CDN keeps it until the next deploy
TablePage.getInitialProps = ({ query, res }: NextPageContext) => {
  res?.setHeader("Cache-Control", "public, max-age=0, s-maxage=31536000");
  return { table: String(query.table) };
};
