import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useMemo, useState } from "react";
import type { Example } from "../../../components/decisions.worker";
import { type Picking, Prompt } from "../../../components/Prompt";
import { CAMPAIGN_NAMES, SEAT_NAMES, SEATS } from "../../../components/seats";
import { replay } from "../../../replay.ts";

/** The decision box for every kind of option that random games reach in 10 seconds. `?kind=build` shows 24 decisions with that kind. */
export default function Decisions() {
  const { query, isReady } = useRouter();
  const kind = query.kind as string | undefined;
  const [{ of, list }, setFound] = useState<{ of?: string; list: Example[] }>({ list: [] });
  useEffect(() => {
    if (!isReady) return;
    const worker = new Worker(new URL("../../../components/decisions.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<Example>) => setFound((f) => ({ of: kind, list: f.of === kind ? [...f.list, data] : [data] }));
    worker.postMessage([kind, 10e3]);
    return () => worker.terminate();
  }, [kind, isReady]);
  return (
    <main className="columns-[23rem] gap-4 p-4">
      <Head>
        <title>Decisions · Arcs</title>
      </Head>
      {of === kind && list.map((e, i) => <Box key={`${kind} ${i}`} {...e} />)}
    </main>
  );
}

function Box({ setup, log, kinds }: Example) {
  const [picking, setPicking] = useState<Picking>({ at: null, to: null });
  const { game, decision } = useMemo(() => replay({ ...setup, bots: [] }, log), [setup, log]);
  if (!decision) return null;
  const who = (s: number) => (s < game.n ? SEAT_NAMES[s] : CAMPAIGN_NAMES[s - game.n]);
  return (
    <figure className="m-0 mb-4 break-inside-avoid">
      <figcaption className="mb-1 flex flex-wrap gap-x-2 text-xs opacity-75">
        {kinds.map((k) => (
          <Link key={k} href={`?kind=${k}`}>
            {k}
          </Link>
        ))}
      </figcaption>
      <section className="panel border-2 p-4 pt-2.5" style={{ borderColor: SEATS[decision.seat] }}>
        <Prompt game={game} seat={decision.seat} who={who} decision={decision} picking={picking} setPicking={setPicking} choose={() => setPicking({ at: null, to: null })} hints={false} />
      </section>
    </figure>
  );
}
