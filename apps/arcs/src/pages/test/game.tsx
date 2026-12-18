import { useRouter } from "next/router";
import { useMemo, useSyncExternalStore } from "react";
import type { Id } from "../../../convex/_generated/dataModel";
import { Board } from "../../components/Board";
import { replay } from "../../replay.ts";

/** Medium bots in every seat play a game from `?seed=` (1 by default) and the board shows it, at `?at=` decisions or at the end. `?players=`, `?campaign`, `?leaders` and `?split` set it up as the lobby would. */
export default function TestGame() {
  const { query, isReady } = useRouter();
  // the server renders no game: without a query, the router is ready on the client's first render and not on the server's
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const saved = useMemo(() => {
    if (!isReady || !hydrated) return null;
    const on = (k: string) => k in query && query[k] !== "0";
    const campaign = on("campaign");
    const players = Number(query.players ?? 3);
    const seed = Number(query.seed ?? 1);
    const seats = Array.from({ length: players }, () => ({ bot: "default" as const }));
    const setup = { players, seed, bots: seats.map((s) => s.bot), campaign, leaders: !campaign && on("leaders"), split: on("split") };
    const { made } = replay(setup, []);
    const at = query.at === undefined ? made.length : Math.min(Number(query.at), made.length);
    return { _id: "test" as Id<"games">, _creationTime: 0, table: "test", seed, seats, campaign, leaders: setup.leaders, split: setup.split, log: made.slice(0, at), names: [] };
  }, [isReady, hydrated, query]);
  return <main>{saved && <Board game={saved} />}</main>;
}
