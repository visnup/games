import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Board } from "../../../components/Board";
import { replay } from "../../../replay.ts";

/** Medium bots in every seat play a game from `?seed=` (1 by default) and the board shows it, at `?at=` decisions or at the end. `?players=`, `?campaign`, `?leaders` and `?split` set it up as the lobby would. `?seat=` watches from that seat, as a person, for the boxes only a seated person sees, like a chapter's scoring. `?then=` plays on to that decision a moment after loading, as if others had picked: past a chapter's end, the seat sees its scoring. */
export default function TestGame() {
  const { query, isReady } = useRouter();
  // the server renders no game: without a query, the router is ready on the client's first render and not on the server's
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [later, setLater] = useState(false);
  useEffect(() => {
    if (query.then === undefined) return;
    const timeout = setTimeout(() => setLater(true), 1000);
    return () => clearTimeout(timeout);
  }, [query.then]);
  const saved = useMemo(() => {
    if (!isReady || !hydrated) return null;
    const on = (k: string) => k in query && query[k] !== "0";
    const campaign = on("campaign");
    const players = Number(query.players ?? 3);
    const seed = Number(query.seed ?? 1);
    const seats = Array.from({ length: players }, () => ({ bot: "default" as const }));
    const setup = { players, seed, bots: seats.map((s) => s.bot), campaign, leaders: !campaign && on("leaders"), split: on("split") };
    const { made } = replay(setup, []);
    const at = Math.min(Number((later && query.then) || query.at) || made.length, made.length);
    const you = query.seat === undefined ? -1 : Number(query.seat);
    const seated = seats.map((s, i) => (i === you ? { player: "test" as Id<"players"> } : s));
    return { _id: "test" as Id<"games">, _creationTime: 0, table: "test", seed, seats: seated, campaign, leaders: setup.leaders, split: setup.split, log: made.slice(0, at), names: [] };
  }, [isReady, hydrated, query, later]);
  return (
    <main>
      <Head>
        <title>{`Test game · seed ${query.seed ?? 1}${query.at ? ` at ${query.at}` : ""} · Arcs`}</title>
      </Head>
      {saved && <Board game={saved} me={"test" as Id<"players">} />}
    </main>
  );
}
