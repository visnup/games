import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect } from "react";
import { Game } from "../components/Game";
import { visit } from "../tables.ts";

export default function TablePage() {
  const { query, isReady } = useRouter();
  useEffect(() => {
    if (isReady) visit(String(query.table));
  }, [isReady, query.table]);
  return (
    <main>
      <Head>
        <title>{isReady ? `${query.table} · Arcs` : "Arcs"}</title>
        <meta name="robots" content="noindex, follow" />
      </Head>
      {isReady && <Game table={String(query.table)} />}
    </main>
  );
}
