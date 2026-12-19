import Head from "next/head";
import { useConvex } from "convex/react";
import type { GetServerSideProps } from "next";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useState } from "react";
import { api } from "../../../convex/_generated/api";

export const getServerSideProps: GetServerSideProps = async ({ query }) => (!process.env.SECRET || query.k === process.env.SECRET ? { props: {} } : { notFound: true });

/** Errors from browsers, Next's server and the bots, the most recent first. */
export default function Errors() {
  // fetched once, not subscribed, like /test/games
  const convex = useConvex();
  const [errors, setErrors] = useState<FunctionReturnType<typeof api.errors.list>>();
  useEffect(() => void convex.query(api.errors.list, {}).then(setErrors), [convex]);
  return (
    <main className="p-6">
      <Head>
        <title>Errors · Arcs</title>
      </Head>
      <h1 className="label m-0 mb-4">Errors</h1>
      {!errors ? (
        <p className="animate-pulse">Loading…</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0 text-sm">
          {errors.map((e) => (
            <li key={e._id}>
              <details>
                <summary className="cursor-pointer">
                  {new Date(e.last).toLocaleString()} · {e.where} · ×{e.count} · <b>{e.message}</b> {e.url && <span className="opacity-60">{e.url}</span>} {e.game && <span className="opacity-60">game {e.game}</span>}
                </summary>
                {e.stack && <pre className="overflow-x-auto text-xs opacity-80">{e.stack}</pre>}
              </details>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
