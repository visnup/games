import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { type ComponentProps, useEffect, useMemo, useState } from "react";
import type { Example } from "../../../components/decisions.worker";
import { type Picking, Prompt } from "../../../components/Prompt";
import { SEATS, seatName } from "../../../components/seats";
import { replay } from "../../../replay.ts";

/** The decision box for every kind of option that random games reach in 10 seconds. `?kind=build` shows 24 decisions with that kind. `?seed=2` plays other games. */
export default function Decisions() {
  const { query, isReady } = useRouter();
  const kind = query.kind as string | undefined;
  const seed = Number(query.seed) || 0;
  const key = `${kind} ${seed}`;
  const to = (kind: string | undefined, seed: number) => ({ query: { ...(kind && { kind }), ...(seed && { seed }) } });
  const [{ of, list }, setFound] = useState<{ of?: string; list: Example[] }>({ list: [] });
  useEffect(() => {
    if (!isReady) return;
    const worker = new Worker(new URL("../../../components/decisions.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<Example>) => setFound((f) => ({ of: key, list: f.of === key ? [...f.list, data] : [data] }));
    worker.postMessage([kind, seed, 10e3]);
    return () => worker.terminate();
  }, [kind, seed, key, isReady]);
  return (
    <main className="p-4">
      <Head>
        <title>Decisions · Arcs</title>
      </Head>
      <nav className="mb-4 flex gap-4 text-sm">
        <Link href={to(kind, seed + 1)}>More boxes</Link>
        {kind && <Link href={to(undefined, seed)}>Every kind</Link>}
      </nav>
      <div className="columns-[23rem] gap-4">{of === key && list.map((e, i) => <Box key={`${key} ${i}`} {...e} to={(k) => to(k, seed)} />)}</div>
    </main>
  );
}

function Box({ setup, log, kinds, to }: Example & { to: (kind: string) => ComponentProps<typeof Link>["href"] }) {
  const [picking, setPicking] = useState<Picking>({ at: null, to: null });
  const { game, decision } = useMemo(() => replay({ ...setup, bots: [] }, log), [setup, log]);
  if (!decision) return null;
  const who = seatName(game);
  return (
    <figure className="m-0 mb-4 break-inside-avoid">
      <figcaption className="mb-1 flex flex-wrap gap-x-2 text-xs opacity-75">
        {kinds.map((k) => (
          <Link key={k} href={to(k)}>
            {k}
          </Link>
        ))}
      </figcaption>
      <section className="panel border-2 p-4 pt-2.5" style={{ borderColor: SEATS[decision.seat], ["--accent" as string]: SEATS[decision.seat] }}>
        <Prompt
          game={game}
          seat={decision.seat}
          who={who}
          decision={decision}
          picking={picking}
          setPicking={setPicking}
          choose={() => setPicking({ at: null, to: null })}
          chooseAll={() => setPicking({ at: null, to: null })}
          isBot={() => true}
          hints={false}
        />
      </section>
    </figure>
  );
}
